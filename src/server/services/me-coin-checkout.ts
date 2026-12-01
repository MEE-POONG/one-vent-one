import "server-only";
import type { Booking, MeCoinCheckout } from "@prisma/client";
import { prisma } from "@/server/db";
import type { Actor } from "@/server/auth";
import { DomainError, invariant } from "@/server/errors";
import { meCoinClient, type MeCoinPayment } from "@/server/me-coin";
import { ownedBooking } from "./booking";
import { moveInventory } from "./inventory";
import { issueTickets } from "./ticket";
import { transaction } from "./transaction";

const checkoutWindow = 35 * 60_000;
const paymentKey = (bookingId: string) => `oneventone:${bookingId}`;
const cancelWindow = 5 * 60_000;

function assertMatches(
  checkout: MeCoinCheckout,
  booking: Booking,
  payment: MeCoinPayment,
) {
  const expectedSession =
    checkout.environment === "live" ? "cs_live_" : "cs_test_";
  invariant(
    payment.externalReference === booking.id &&
      String(payment.amountSatang) === String(booking.totalSatang) &&
      Date.parse(payment.expiresAt) === checkout.expiresAt.getTime() &&
      (!checkout.reference || checkout.reference === payment.reference) &&
      (!payment.checkoutSessionId ||
        payment.checkoutSessionId.startsWith(expectedSession)),
    "SERVICE_UNAVAILABLE",
    "ผลการชำระเงินไม่ตรงกับรายการจอง",
    503,
  );
}

export async function openMeCoinCheckout(actor: Actor, bookingId: string) {
  const client = meCoinClient();
  await client.check();

  const { booking, checkout } = await transaction(async (tx) => {
    const booking = await ownedBooking(tx, actor, bookingId);
    const snapshot = booking.snapshot as {
      paymentMode?: string;
      meCoinSandbox?: boolean;
    };
    invariant(
      snapshot.paymentMode === "ME_COIN" &&
        snapshot.meCoinSandbox === (client.mode === "sandbox"),
      "INVALID_TRANSITION",
      "ช่องทางชำระเงินไม่ตรงกับรายการจอง",
    );
    invariant(
      booking.status === "PENDING_PAYMENT",
      "INVALID_TRANSITION",
      "รายการนี้ไม่อยู่ในสถานะรอชำระ",
    );
    const existing = await tx.meCoinCheckout.findUnique({
      where: { bookingId },
    });
    if (existing) return { booking, checkout: existing };
    const now = new Date();
    invariant(
      booking.holdExpiresAt > now,
      "HOLD_EXPIRED",
      "หมดเวลาจอง กรุณาเลือกที่นั่งใหม่",
    );
    invariant(
      booking.totalSatang >= 1000 && booking.totalSatang <= 99_999_999,
      "VALIDATION_ERROR",
      "ยอดชำระอยู่นอกช่วงที่ Me-Coin รองรับ",
      422,
    );
    const expiresAt = new Date(
      Math.floor((now.getTime() + checkoutWindow) / 1000) * 1000,
    );
    const event = await tx.event.findUniqueOrThrow({
      where: { id: booking.eventId },
    });
    invariant(
      event.status === "PUBLISHED" && event.endsAt > expiresAt,
      "INVALID_TRANSITION",
      "งานนี้ปิดรับชำระเงินออนไลน์แล้ว",
    );
    const locked = await tx.booking.updateMany({
      where: {
        id: bookingId,
        version: booking.version,
        status: "PENDING_PAYMENT",
        holdExpiresAt: { gt: now },
      },
      data: { holdExpiresAt: expiresAt, version: { increment: 1 } },
    });
    invariant(
      locked.count === 1,
      "CONFLICT",
      "รายการจองเปลี่ยนแปลง กรุณาลองใหม่",
    );
    await tx.unitInventory.updateMany({
      where: { holdBookingId: bookingId, status: "HELD" },
      data: { holdExpiresAt: expiresAt },
    });
    const checkout = await tx.meCoinCheckout.create({
      data: {
        bookingId,
        environment: client.mode,
        expiresAt,
        returnUrl: new URL(`/checkout/${bookingId}`, client.appOrigin).href,
      },
    });
    return { booking, checkout };
  });

  invariant(
    !checkout.closedAt && checkout.expiresAt > new Date(),
    "HOLD_EXPIRED",
    "หมดเวลาเปิดหน้าชำระเงิน กรุณารอผลยืนยัน",
  );
  const key = paymentKey(bookingId);
  const needsRecovery =
    checkout.expiresAt.getTime() - Date.now() <= 31 * 60_000;
  const existing =
    checkout.reference || needsRecovery
      ? await client.read(key, checkout.reference)
      : null;
  const payment =
    existing?.checkoutSessionId || needsRecovery
      ? existing
      : await client.create(key, {
          amountSatang: booking.totalSatang,
          externalReference: booking.id,
          description: `OneVentOne ${booking.bookingNumber}`,
          successUrl: checkout.returnUrl,
          cancelUrl: checkout.returnUrl,
          checkoutExpiresAt: checkout.expiresAt
            .toISOString()
            .replace(".000Z", "Z"),
        });
  invariant(
    payment,
    "HOLD_EXPIRED",
    "ไม่สามารถเปิดหน้าชำระเงินได้ กรุณารอระบบตรวจสอบ",
  );
  assertMatches(checkout, booking, payment);
  await prisma.meCoinCheckout.updateMany({
    where: {
      id: checkout.id,
      OR: [
        { reference: null },
        { reference: { isSet: false } },
        { reference: payment.reference },
      ],
    },
    data: { reference: payment.reference },
  });
  const url = payment.checkoutUrl ? new URL(payment.checkoutUrl) : null;
  invariant(
    ["CREATED", "PROCESSING", "FAILED", "REQUIRES_ACTION"].includes(
      payment.status,
    ) &&
      payment.checkoutSessionId &&
      url?.origin === "https://checkout.stripe.com" &&
      !url.username &&
      !url.password,
    "INVALID_TRANSITION",
    "กำลังตรวจสอบผลการชำระเงิน กรุณารอสักครู่",
  );
  return { checkoutUrl: url.href };
}

async function settle(checkout: MeCoinCheckout, payment: MeCoinPayment | null) {
  return transaction(async (tx) => {
    const current = await tx.meCoinCheckout.findUniqueOrThrow({
      where: { id: checkout.id },
    });
    if (current.closedAt) return;
    const booking = await tx.booking.findUniqueOrThrow({
      where: { id: current.bookingId },
      include: { items: true },
    });
    if (payment) assertMatches(current, booking, payment);
    const now = new Date();
    const paid =
      payment?.status === "SUCCEEDED" &&
      payment.checkoutSessionId &&
      payment.completedAt
        ? new Date(payment.completedAt)
        : null;
    const expired =
      payment?.status === "EXPIRED" ||
      (!payment?.checkoutSessionId &&
        !paid &&
        (!payment || ["CREATED", "FAILED"].includes(payment.status)) &&
        now.getTime() > current.expiresAt.getTime() + cancelWindow);
    if (!paid && !expired) {
      await tx.meCoinCheckout.update({
        where: { id: current.id },
        data: {
          reconciledAt: now,
          ...(payment && { reference: payment.reference }),
        },
      });
      return;
    }

    const event = await tx.event.findUniqueOrThrow({
      where: { id: booking.eventId },
    });
    const canFulfill = Boolean(
      paid &&
      booking.status === "PENDING_PAYMENT" &&
      (event.status === "PUBLISHED" || event.status === "CLOSED") &&
      event.endsAt > now,
    );
    if (canFulfill) {
      const eventFence = await tx.event.updateMany({
        where: { id: event.id, version: event.version, status: event.status },
        data: { version: { increment: 1 } },
      });
      invariant(eventFence.count === 1, "CONFLICT", "สถานะงานเปลี่ยนแปลง");
    }

    const confirmedPayment =
      paid && payment
        ? await tx.paymentAttempt.create({
            data: {
              bookingId: booking.id,
              providerReference: payment.reference,
              declaredAmountSatang: booking.totalSatang,
              status: "VERIFIED",
              transferTime: paid,
              reviewedAt: now,
              reviewReason:
                current.environment === "sandbox"
                  ? "Me-Coin Sandbox (ทดสอบ)"
                  : "ยืนยันโดย Me-Coin",
              receivedAmountSatang:
                current.environment === "sandbox" ? 0 : booking.totalSatang,
            },
          })
        : null;
    const refundRequired = Boolean(
      confirmedPayment && !canFulfill && current.environment === "live",
    );
    if (booking.status === "PENDING_PAYMENT" || confirmedPayment) {
      const changed = await tx.booking.updateMany({
        where: { id: booking.id, version: booking.version },
        data: {
          version: { increment: 1 },
          ...(canFulfill
            ? { status: "CONFIRMED", confirmedAt: now }
            : booking.status === "PENDING_PAYMENT"
              ? {
                  status: paid ? "CANCELLED" : "EXPIRED",
                  reason: paid
                    ? "งานปิดแล้ว กรุณาติดต่อผู้ดูแล"
                    : "หมดเวลาชำระเงิน",
                }
              : {}),
          ...(confirmedPayment &&
            current.environment === "live" && {
              verifiedPaymentId: confirmedPayment.id,
              verifiedAmountSatang: booking.totalSatang,
            }),
        },
      });
      invariant(changed.count === 1, "CONFLICT", "สถานะรายการจองเปลี่ยนแปลง");
    }
    if (booking.status === "PENDING_PAYMENT")
      await moveInventory(
        tx,
        booking,
        "HELD",
        canFulfill ? "SOLD" : "RELEASED",
      );
    if (canFulfill) await issueTickets(tx, booking.id);
    if (refundRequired && confirmedPayment) {
      await tx.refundRecord.upsert({
        where: { bookingId: booking.id },
        create: {
          bookingId: booking.id,
          paymentId: confirmedPayment.id,
          amountSatang: booking.totalSatang,
          reason: "Me-Coin ยืนยันยอดแล้วหลังงานหรือรายการจองปิด",
        },
        update: {},
      });
    }
    await tx.meCoinCheckout.update({
      where: { id: current.id },
      data: {
        closedAt: now,
        reconciledAt: now,
        ...(payment && { reference: payment.reference }),
      },
    });
    await tx.auditLog.create({
      data: {
        action: canFulfill
          ? "ME_COIN_CONFIRMED"
          : refundRequired
            ? "ME_COIN_REFUND_REQUIRED"
            : "ME_COIN_CHECKOUT_CLOSED",
        entity: "Booking",
        entityId: booking.id,
        changes: {
          reference: payment?.reference ?? null,
          sandbox: current.environment === "sandbox",
        },
      },
    });
  });
}

export async function reconcileMeCoinCheckouts() {
  const checkouts = await prisma.meCoinCheckout.findMany({
    where: { OR: [{ closedAt: null }, { closedAt: { isSet: false } }] },
    orderBy: { reconciledAt: "asc" },
    take: 25,
  });
  if (!checkouts.length) return { checked: 0, failed: 0 };
  const client = meCoinClient();
  await client.check();
  let failed = 0;
  for (const checkout of checkouts) {
    try {
      if (checkout.environment !== client.mode)
        throw new DomainError("CONFLICT", "Me-Coin environment has changed");
      const payment = await client.read(
        paymentKey(checkout.bookingId),
        checkout.reference,
      );
      await settle(checkout, payment);
    } catch {
      failed++;
      await prisma.meCoinCheckout.updateMany({
        where: {
          id: checkout.id,
          OR: [{ closedAt: null }, { closedAt: { isSet: false } }],
        },
        data: { reconciledAt: new Date() },
      });
    }
  }
  return { checked: checkouts.length, failed };
}
