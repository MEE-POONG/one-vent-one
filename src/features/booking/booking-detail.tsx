"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  Clock3,
<<<<<<< HEAD
=======
  Upload,
>>>>>>> master
  CheckCircle2,
  Ticket as TicketIcon,
  ScanLine,
  Smartphone,
  ExternalLink,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { useMutation, useResource } from "@/lib/client-api";
<<<<<<< HEAD
import type { Booking, Ticket } from "@/lib/client-types";
=======
import type { Booking, Business, Ticket } from "@/lib/client-types";
>>>>>>> master
import {
  dateTime,
  Empty,
  ErrorNotice,
<<<<<<< HEAD
=======
  Field,
  JsonFacts,
>>>>>>> master
  Loading,
  money,
  PageHeading,
  Status,
} from "@/components/ui";

function HoldTimer({
  expiry,
  serverNow,
  onElapsed,
<<<<<<< HEAD
=======
  demo = false,
>>>>>>> master
}: {
  expiry: string;
  serverNow: string;
  onElapsed: () => void;
<<<<<<< HEAD
=======
  demo?: boolean;
>>>>>>> master
}) {
  const [remaining, setRemaining] = useState(
    Math.max(0, Date.parse(expiry) - Date.parse(serverNow)),
  );
  const elapsed = useRef(false);
  useEffect(() => {
    const started = performance.now();
    const duration = Date.parse(expiry) - Date.parse(serverNow);
    elapsed.current = false;
    const tick = () => {
      const left = Math.max(0, duration - (performance.now() - started));
      setRemaining(left);
      if (!left && !elapsed.current) {
        elapsed.current = true;
        onElapsed();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiry, serverNow, onElapsed]);
  return (
    <div className="countdown">
      <div className="actions">
        <Clock3 size={20} />
        <span>
<<<<<<< HEAD
          {remaining > 0 ? "ชำระเงินภายใน" : "หมดเวลาชำระเงิน"}
=======
          {remaining > 0
            ? demo
              ? "ชำระเงินภายใน"
              : "ส่งหลักฐานภายใน"
            : "หมดเวลาชำระเงิน"}
>>>>>>> master
        </span>
      </div>
      <strong>
        {`${Math.floor(Math.ceil(remaining / 1000) / 60)}`.padStart(2, "0")}:
        {`${Math.ceil(remaining / 1000) % 60}`.padStart(2, "0")}
      </strong>
    </div>
  );
}
<<<<<<< HEAD
function QrPayment({
=======
function MeCoinPayment({
  booking,
  reload,
}: {
  booking: Booking;
  reload: () => Promise<void>;
}) {
  const payment = useMutation();
  const [elapsed, setElapsed] = useState(false);
  const onElapsed = useCallback(() => {
    setElapsed(true);
    void reload();
  }, [reload]);
  const hold = booking.meCoinCheckout?.expiresAt ?? booking.holdExpiresAt;
  const expired = elapsed || Date.parse(hold) <= Date.parse(booking.serverNow);
  return (
    <section className="panel customer-card stack-sm">
      <h2>ชำระผ่าน Me-Coin</h2>
      <p>เลือกชำระด้วยบัตรหรือ PromptPay ยอด {money(booking.totalSatang)}</p>
      {booking.snapshot?.meCoinSandbox && (
        <p className="notice">โหมดทดสอบ ไม่มีการเรียกเก็บเงินจริง</p>
      )}
      {!expired && (
        <HoldTimer
          expiry={hold}
          serverNow={booking.serverNow}
          onElapsed={onElapsed}
          demo
        />
      )}
      {booking.meCoinCheckout && (
        <p role="status">
          ระบบกำลังรอผลจาก Me-Coin และจะออกบัตรเมื่อยืนยันการชำระเงิน
        </p>
      )}
      <ErrorNotice error={payment.error} />
      {!expired && (
        <button
          type="button"
          className="mongkol-button"
          disabled={payment.pending}
          onClick={async () => {
            try {
              const result = await payment.run<{ checkoutUrl: string }>(
                `/api/bookings/${booking.id}/me-coin`,
                {},
              );
              window.location.assign(result.checkoutUrl);
            } catch {
              await reload();
            }
          }}
        >
          {payment.pending
            ? "กำลังเปิดหน้าชำระเงิน…"
            : booking.meCoinCheckout
              ? "กลับไปหน้าชำระเงิน"
              : "เปิดหน้าชำระเงิน Me-Coin"}
        </button>
      )}
    </section>
  );
}

function DemoPayment({
>>>>>>> master
  booking,
  reload,
}: {
  booking: Booking;
  reload: () => Promise<void>;
}) {
  const payment = useMutation();
  const [expired, setExpired] = useState(
    Date.parse(booking.holdExpiresAt) <= Date.parse(booking.serverNow),
  );
  const [paid, setPaid] = useState(false);
  const onElapsed = useCallback(() => {
    setExpired(true);
    void reload();
  }, [reload]);
  return (
    <section className="panel customer-card demo-payment">
      <div className="between">
        <div className="section-kicker">
          <span /> QR PAYMENT
        </div>
<<<<<<< HEAD
      </div>
      <h2>สแกน QR Code เพื่อชำระเงิน</h2>
      <p className="muted">
        กรุณาสแกนชำระเงินภายในเวลา 5 นาที ระบบจะยืนยันสิทธิ์และออกบัตรเข้างานอัตโนมัติ
=======
        <span className="demo-payment-badge">DEMO</span>
      </div>
      <h2>สแกน QR เพื่อชำระเงิน</h2>
      <p className="muted">
        QR สำหรับรายการนี้สร้างให้อัตโนมัติ และมีอายุ 5 นาที
>>>>>>> master
      </p>
      <HoldTimer
        expiry={booking.holdExpiresAt}
        serverNow={booking.serverNow}
        onElapsed={onElapsed}
<<<<<<< HEAD
=======
        demo
>>>>>>> master
      />
      <div className="demo-payment-body">
        {!expired && !paid ? (
          <div className="demo-payment-qr">
            <QRCodeSVG
              value={JSON.stringify({
<<<<<<< HEAD
                type: "ONEVENTONE_QR_PAYMENT",
=======
                type: "ONEVENTONE_DEMO_PAYMENT",
>>>>>>> master
                booking: booking.bookingNumber,
                amountSatang: booking.totalSatang,
                expiresAt: booking.holdExpiresAt,
              })}
              size={224}
              marginSize={4}
              level="M"
<<<<<<< HEAD
              title="QR Code สำหรับชำระเงิน"
=======
              title="QR ชำระเงินเดโม ไม่มีการรับเงินจริง"
>>>>>>> master
            />
          </div>
        ) : (
          <div className="demo-payment-ended" role="status">
            {paid ? <CheckCircle2 size={40} /> : <Clock3 size={40} />}
<<<<<<< HEAD
            <h3>{paid ? "ชำระเงินสำเร็จ" : "QR Code หมดอายุแล้ว"}</h3>
=======
            <h3>{paid ? "ชำระเงินเดโมสำเร็จ" : "QR หมดอายุแล้ว"}</h3>
>>>>>>> master
            <p>
              {paid
                ? "กำลังโหลดบัตรเข้างานของคุณ"
                : "กรุณาเลือกที่นั่งและสร้างรายการจองใหม่"}
            </p>
          </div>
        )}
        <p className="muted">ยอดชำระเต็มจำนวน</p>
        <strong className="demo-payment-amount">
          {money(booking.totalSatang)}
        </strong>
        <small className="muted">{booking.bookingNumber}</small>
      </div>
      <div className="notice">
        <ScanLine size={22} />
        <p>
<<<<<<< HEAD
          เมื่อสแกนชำระเงินตามยอดด้านบนเรียบร้อยแล้ว กดปุ่มยืนยันการชำระเงินด้านล่าง
          ระบบจะยืนยันการจองและออกบัตรเข้างานดิจิทัลให้ทันที
=======
          โหมดทดสอบ — QR นี้ไม่สามารถใช้โอนเงินจริงได้
          กดปุ่มด้านล่างเพื่อจำลองการชำระสำเร็จ
          ระบบจะยืนยันการจองและออกบัตรให้อัตโนมัติ
>>>>>>> master
        </p>
      </div>
      <ErrorNotice error={payment.error} />
      {expired ? (
        <Link className="mongkol-button" href={`/events/${booking.event.slug}`}>
<<<<<<< HEAD
          เลือกรายการจองใหม่
=======
          เลือกที่นั่งใหม่
>>>>>>> master
        </Link>
      ) : (
        <button
          className="mongkol-button"
          disabled={payment.pending || paid}
          onClick={async () => {
            try {
              await payment.run(`/api/bookings/${booking.id}/demo-payment`, {});
              setPaid(true);
              await reload();
            } catch {
              await reload();
            }
          }}
        >
          <CheckCircle2 size={18} />
          {payment.pending
            ? "กำลังยืนยันการชำระเงิน…"
            : paid
<<<<<<< HEAD
              ? "ชำระเงินสำเร็จ"
              : "ยืนยันการชำระเงิน"}
=======
              ? "ชำระเงินเดโมสำเร็จ"
              : "ยืนยันว่าชำระแล้ว (ทดสอบ)"}
>>>>>>> master
        </button>
      )}
    </section>
  );
}
<<<<<<< HEAD
=======
function PaymentForm({
  booking,
  reload,
}: {
  booking: Booking;
  reload: () => Promise<void>;
}) {
  const upload = useMutation();
  const payment = useMutation();
  const [assetId, setAssetId] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const pending = upload.pending || payment.pending;
  return (
    <section className="panel">
      <h2>
        {booking.status === "ACTION_REQUIRED"
          ? "ส่งหลักฐานที่แก้ไข"
          : "ส่งหลักฐานชำระเงิน"}
      </h2>
      {success ? (
        <p className="notice success-notice">ส่งหลักฐานแล้ว รอผู้ดูแลตรวจสอบ</p>
      ) : (
        <form
          className="stack-sm"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            try {
              let asset = assetId;
              if (!asset) {
                const file = form.get("file");
                if (!(file instanceof File) || !file.size)
                  throw new Error("กรุณาเลือกไฟล์หลักฐาน");
                const body = new FormData();
                body.set("file", file);
                const uploaded = await upload.run<{ id: string }>(
                  `/api/bookings/${booking.id}/uploads`,
                  body,
                );
                asset = uploaded.id;
                setAssetId(asset);
              }
              await payment.run(`/api/bookings/${booking.id}/payments`, {
                assetId: asset,
                declaredAmountSatang: Math.round(
                  Number(form.get("amount")) * 100,
                ),
                transferTime: new Date(
                  String(form.get("transferTime")),
                ).toISOString(),
              });
              setSuccess(true);
              await reload();
            } catch (error) {
              if (!upload.error && !payment.error)
                payment.setError(
                  error instanceof Error
                    ? error
                    : new Error("ส่งหลักฐานไม่สำเร็จ"),
                );
            }
          }}
        >
          <Field
            label="ภาพหลักฐานการโอน"
            hint="JPEG, PNG หรือ WebP ไม่เกิน 5 MB"
          >
            <input
              type="file"
              name="file"
              accept="image/jpeg,image/png,image/webp"
              required={!assetId}
              onChange={() => setAssetId(null)}
            />
          </Field>
          <div className="form-grid">
            <Field label="ยอดที่โอน (บาท)">
              <input
                name="amount"
                type="number"
                min="0.01"
                step="0.01"
                required
                defaultValue={booking.totalSatang / 100}
              />
            </Field>
            <Field label="วันและเวลาโอน (ตามเวลาบนอุปกรณ์)">
              <input name="transferTime" type="datetime-local" required />
            </Field>
          </div>
          <ErrorNotice error={upload.error || payment.error} />
          <p className="muted" style={{ fontSize: 12 }}>
            หลักฐานเป็นข้อมูลส่วนตัว
            เจ้าของรายการและผู้ดูแลที่มีสิทธิ์เท่านั้นที่เปิดดูได้
          </p>
          <button type="submit" className="mongkol-button" disabled={pending}>
            <Upload size={17} />
            {pending ? "กำลังส่งหลักฐาน" : "ส่งหลักฐานให้ผู้ดูแลตรวจสอบ"}
          </button>
        </form>
      )}
    </section>
  );
}
>>>>>>> master
function Tickets({ bookingId }: { bookingId: string }) {
  const resource = useResource<{ tickets: Ticket[] }>(
    `/api/bookings/${bookingId}/tickets`,
  );
  return (
    <section>
      <div className="section-head">
<<<<<<< HEAD
        <h2>บัตรเข้างานของคุณ</h2>
=======
        <h2>บัตรประจำโต๊ะของคุณ</h2>
>>>>>>> master
        <TicketIcon size={24} />
      </div>
      <div className="ticket-save-advisory">
        <div className="ticket-save-advisory-icon">
          <Smartphone size={22} />
        </div>
        <div>
<<<<<<< HEAD
          <strong>บัตรหนึ่งใบใช้ได้ตามจำนวนสิทธิ์ของรายการ</strong>
          <p>
            ระบบออกบัตรตามรายการโต๊ะ ที่นั่ง หรือโซนที่คุณจอง
            หากมาด้วยกันหลายท่าน ให้กด “เปิดดูบัตรเข้างาน”
            แล้วพลิกด้านหลังบัตรเพื่อแคปหน้าจอ (ที่มี QR Code และรหัสบัตร 8
            หลัก) ใช้แสดงต่อเจ้าหน้าที่ตอนเข้างาน
            โดยเก็บข้อมูลด้านหลังบัตรเป็นส่วนตัว
=======
          <strong>
            1 โต๊ะ = 1 บัตรเข้างาน (แคปหน้าจอส่งให้เพื่อนร่วมโต๊ะได้)
          </strong>
          <p>
            ไม่ว่าโต๊ะจะมีกี่ที่นั่ง ระบบจะออกบัตรประจำโต๊ะเพียงใบเดียว
            หากมาด้วยกันหลายท่าน ให้กด “เปิดดูบัตรเข้างาน”
            แล้วพลิกด้านหลังบัตรเพื่อแคปหน้าจอ (ที่มี QR Code และรหัสบัตร 8
            หลัก) ส่งให้เพื่อนในโต๊ะใช้แสดงต่อเจ้าหน้าที่ตอนเข้างานได้เลย
>>>>>>> master
          </p>
        </div>
      </div>
      <ErrorNotice error={resource.error} retry={resource.reload} />
      {resource.loading ? (
        <Loading />
      ) : resource.data?.tickets.length ? (
        <div className="ticket-grid">
          {resource.data.tickets.map((ticket) => {
            const totalSeats = ticket.totalAdmissions || 1;
            const checkedIn = ticket.checkedInCount ?? 0;
            const remaining =
              ticket.remainingAdmissions ?? Math.max(0, totalSeats - checkedIn);
            return (
              <article className="ticket-card" key={ticket.id}>
                <div className="between" style={{ gap: 10, flexWrap: "wrap" }}>
                  <h3>{ticket.itemLabel || "บัตรประจำโต๊ะ"}</h3>
                  <Status value={ticket.status} />
                </div>
                <p className="muted" style={{ fontSize: 13, marginTop: 4 }}>
<<<<<<< HEAD
                  บัตรเข้างานสำหรับ <strong>{totalSeats} สิทธิ์</strong> ·
=======
                  บัตรประจำโต๊ะสำหรับ <strong>{totalSeats} ที่นั่ง</strong> ·
>>>>>>> master
                  เช็กอินแล้ว{" "}
                  <strong>
                    {checkedIn} / {totalSeats} ท่าน
                  </strong>{" "}
<<<<<<< HEAD
                  (คงเหลือ {remaining} สิทธิ์)
                </p>
=======
                  (คงเหลือ {remaining} ที่นั่ง)
                </p>
                {ticket.ticketCode ? (
                  <div
                    className="ticket-code-row"
                    style={{
                      marginTop: 12,
                      padding: "10px 14px",
                      borderRadius: 12,
                      background: "#09090eb3",
                      border: "1px solid #ffffff1f",
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <small className="muted">
                      รหัสบัตร 8 หลัก (กรอกหน้างาน)
                    </small>
                    <strong
                      style={{
                        fontFamily:
                          "ui-monospace, SFMono-Regular, Menlo, monospace",
                        fontSize: 16,
                        letterSpacing: "0.08em",
                        color: "#fbbf24",
                      }}
                    >
                      {ticket.ticketCode}
                    </strong>
                  </div>
                ) : null}
>>>>>>> master
                {ticket.status !== "ACTIVE" ? (
                  <p style={{ marginTop: 14, fontSize: 13 }} className="muted">
                    {ticket.usedAt
                      ? `เช็กอินครบทุกที่นั่งเมื่อ ${dateTime(ticket.usedAt)}`
                      : "บัตรนี้ไม่พร้อมใช้งาน"}
                  </p>
                ) : null}
                {ticket.token ? (
                  <Link
                    href={`/tickets/verify/${encodeURIComponent(ticket.token)}`}
                    className="mongkol-button ticket-verify-link"
                    style={{ marginTop: 14 }}
                  >
                    <TicketIcon size={16} />
                    <span>เปิดดูบัตรเข้างาน (QR & รหัส 8 หลัก)</span>
                    <ExternalLink size={14} />
                  </Link>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : (
        <Empty title="ยังไม่มีบัตรพร้อมแสดง" />
      )}
    </section>
  );
}
export function BookingDetail({
  bookingId,
  checkout = false,
}: {
  bookingId: string;
  checkout?: boolean;
}) {
  const { data: session } = authClient.useSession();
  const resource = useResource<Booking>(`/api/bookings/${bookingId}`, 10000);
<<<<<<< HEAD
=======
  const business = useResource<Business>("/api/business-profile");
>>>>>>> master
  const cancel = useMutation();
  const booking = resource.data;
  if (resource.loading) return <Loading />;
  if (resource.error)
    return (
      <div className="mongkol-page customer-page">
        <div className="mongkol-container section">
          <ErrorNotice error={resource.error} retry={resource.reload} />
        </div>
      </div>
    );
  if (!booking) return null;
<<<<<<< HEAD
=======
  const isDemo = booking.snapshot?.paymentMode === "DEMO_QR";
  const isMeCoin = booking.snapshot?.paymentMode === "ME_COIN";
>>>>>>> master
  const canPay = ["PENDING_PAYMENT", "ACTION_REQUIRED"].includes(
    booking.status,
  );
  return (
    <div className="mongkol-page customer-page event-detail-page">
      <div className="event-detail-backdrop" aria-hidden="true">
        <Image
          src={booking.event?.posterUrl || "/concert-hero.png"}
          alt=""
          fill
          sizes="100vw"
          unoptimized={!!booking.event?.posterUrl?.startsWith("https:")}
        />
      </div>
      <div className="mongkol-container section event-detail-content">
        <Link
          href={
            session?.user
              ? "/account/bookings"
              : `/events/${booking.event.slug}`
          }
          className="view-all-button customer-back-link"
        >
          <ArrowLeft size={17} />
          <span>
            {session?.user
              ? "กลับไปการจองของฉัน"
              : "กลับไปหน้ารายละเอียดอีเวนต์"}
          </span>
        </Link>
        <div style={{ marginTop: 26 }}>
          <div className="section-kicker" style={{ marginBottom: 8 }}>
            <span />{" "}
            {checkout && canPay ? "CHECKOUT & PAYMENT" : "BOOKING PASS"}
          </div>
          <PageHeading
            title={
              checkout && canPay
                ? "อีกขั้นเดียว ก่อนคืนพิเศษ"
                : "รายละเอียดการจอง"
            }
            description={`เลขการจอง ${booking.bookingNumber}`}
            action={<Status value={booking.status} />}
          />
        </div>
        <div className="checkout-layout">
          <div className="stack">
<<<<<<< HEAD
            {booking.reason ? (
              <div className="notice">
                <p>หมายเหตุ: {booking.reason}</p>
=======
            {booking.status === "PENDING_PAYMENT" && !isDemo && !isMeCoin ? (
              <HoldTimer
                expiry={booking.holdExpiresAt}
                serverNow={booking.serverNow}
                onElapsed={resource.reload}
              />
            ) : null}
            {["PENDING_REVIEW", "ACTION_REQUIRED"].includes(booking.status) ? (
              <div className="notice">
                <Clock3 size={20} />
                <div>
                  <p>
                    {booking.status === "PENDING_REVIEW"
                      ? "ส่งหลักฐานแล้ว รอผู้ดูแลตรวจสอบ"
                      : "กรุณาแก้ไขหลักฐานตามคำแนะนำของผู้ดูแล"}
                  </p>
                  <p>
                    ระบบคงสิทธิ์ของคุณระหว่างตรวจสอบ จะออกบัตรหลังผู้ดูแลอนุมัติ
                  </p>
                </div>
              </div>
            ) : null}
            {booking.reason ? (
              <div className="notice">
                <p>ข้อความจากผู้ดูแล: {booking.reason}</p>
>>>>>>> master
              </div>
            ) : null}
            {booking.status === "CONFIRMED" ? (
              <div className="notice success-notice">
                <CheckCircle2 size={20} />
                <p>
<<<<<<< HEAD
                  ชำระเงินสำเร็จ ระบบยืนยันการจองและออกบัตรเข้างานเรียบร้อยแล้ว
=======
                  {isDemo
                    ? "ชำระเงินเดโมสำเร็จ ระบบยืนยันการจองและออกบัตรให้อัตโนมัติแล้ว (ไม่มีการรับเงินจริง)"
                    : "ยืนยันการจองแล้ว กดดูบัตรเข้างานได้ด้านล่าง"}
>>>>>>> master
                </p>
              </div>
            ) : null}
            {["EXPIRED", "REJECTED", "CANCELLED"].includes(booking.status) ? (
              <div className="notice">
                <p>
<<<<<<< HEAD
                  รายการนี้หมดเวลาชำระเงินหรือถูกยกเลิกแล้ว กรุณาเลือกรายการและสร้างการจองใหม่
                </p>
                <Link
                  className="text-link"
                  href={`/events/${booking.event.slug}`}
                >
                  จองใหม่
                </Link>
              </div>
            ) : null}
            {canPay ? (
              <QrPayment booking={booking} reload={resource.reload} />
=======
                  {isDemo
                    ? "รายการนี้สิ้นสุดแล้ว QR ไม่สามารถใช้ได้ กรุณาสร้างรายการจองใหม่เพื่อทดสอบชำระเงิน"
                    : "รายการนี้ไม่สามารถส่งหลักฐานเพิ่มเติมได้ หากโอนเงินแล้ว กรุณาติดต่อผู้ดูแลพร้อมเลขการจองเพื่อให้ตรวจสอบ"}
                </p>
                {isDemo ? (
                  <Link
                    className="text-link"
                    href={`/events/${booking.event.slug}`}
                  >
                    จองใหม่
                  </Link>
                ) : null}
              </div>
            ) : null}
            {canPay && isMeCoin ? (
              <MeCoinPayment
                key={booking.meCoinCheckout?.expiresAt ?? booking.id}
                booking={booking}
                reload={resource.reload}
              />
            ) : canPay && isDemo ? (
              <DemoPayment booking={booking} reload={resource.reload} />
            ) : canPay ? (
              <>
                <section className="panel customer-card">
                  <div className="section-kicker" style={{ marginBottom: 8 }}>
                    <span /> BANK TRANSFER
                  </div>
                  <h2>ช่องทางโอนเงิน</h2>
                  <ErrorNotice error={business.error} retry={business.reload} />
                  {business.loading &&
                  !booking.snapshot?.paymentInstructions ? (
                    <Loading />
                  ) : null}
                  {booking.snapshot?.paymentInstructions || business.data ? (
                    <>
                      <JsonFacts
                        value={
                          booking.snapshot?.paymentInstructions ||
                          business.data?.paymentInstructions
                        }
                      />
                      <div className="summary-row summary-total">
                        <span>ยอดชำระเต็มจำนวน</span>
                        <strong>{money(booking.totalSatang)}</strong>
                      </div>
                    </>
                  ) : null}
                </section>
                <PaymentForm booking={booking} reload={resource.reload} />
              </>
>>>>>>> master
            ) : null}
            {booking.status === "CONFIRMED" ? (
              <Tickets bookingId={booking.id} />
            ) : null}
<<<<<<< HEAD
=======
            {booking.payments?.length ? (
              <section className="panel customer-card">
                <h2>ประวัติหลักฐาน</h2>
                <ul className="history-list">
                  {booking.payments.map((payment, index) => (
                    <li key={payment.id}>
                      <div className="between">
                        <strong>
                          {payment.providerReference
                            ? "Me-Coin"
                            : `หลักฐาน #${index + 1}`}
                        </strong>
                        <Status value={payment.status} />
                      </div>
                      <p>
                        ยอดแจ้ง {money(payment.declaredAmountSatang)} ·{" "}
                        {dateTime(payment.transferTime)}
                      </p>
                      {payment.reviewReason ? (
                        <p>{payment.reviewReason}</p>
                      ) : null}
                      {payment.assetId && (
                        <a
                          className="text-link"
                          href={`/api/private-assets/${payment.assetId}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          เปิดหลักฐาน
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
>>>>>>> master
            {booking.refunds?.length ? (
              <section className="panel customer-card">
                <h2>การคืนเงิน</h2>
                <p className="muted">
<<<<<<< HEAD
                  รายการคืนเงินของคำสั่งซื้อนี้
=======
                  ผู้ดูแลดำเนินการคืนเงินภายนอกและบันทึกผลในระบบ
>>>>>>> master
                </p>
                {booking.refunds.map((refund) => (
                  <div className="price-row" key={refund.id}>
                    <div>
                      <Status value={refund.status} />
                      <small>{refund.reason}</small>
                    </div>
                    <strong>{money(refund.amountSatang)}</strong>
                  </div>
                ))}
              </section>
            ) : null}
          </div>
          <aside className="panel sticky-panel customer-sticky-card">
            <div className="section-kicker" style={{ marginBottom: 8 }}>
              <span /> ORDER ITEMS
            </div>
            <h2>{booking.event?.title || "สรุปการจอง"}</h2>
            {booking.event?.startsAt ? (
              <p className="muted">{dateTime(booking.event.startsAt)}</p>
            ) : null}
            <ul className="summary-list">
              {booking.items.map((item) => (
                <li key={item.id}>
                  <span>
                    {String(
                      item.snapshot.unitName ||
                        item.snapshot.ticketTypeName ||
                        item.snapshot.unitCode ||
                        item.snapshot.zoneName ||
                        "บัตรเข้าชม",
                    )}
                    <small>
                      {item.quantity} รายการ · {item.admissionCount} สิทธิ์เข้า
                    </small>
                  </span>
                  <strong>{money(item.subtotalSatang)}</strong>
                </li>
              ))}
            </ul>
            <div className="summary-row summary-total">
              <span>ยอดรวม</span>
              <strong>{money(booking.totalSatang)}</strong>
            </div>
<<<<<<< HEAD
            {booking.status === "PENDING_PAYMENT" ? (
=======
            {booking.status === "PENDING_PAYMENT" && !booking.meCoinCheckout ? (
>>>>>>> master
              <>
                <ErrorNotice error={cancel.error} />
                <button
                  className="text-link"
                  disabled={cancel.pending}
                  onClick={async () => {
                    if (
                      !window.confirm("ยกเลิกการจองนี้และคืนสิทธิ์ที่พักไว้?")
                    )
                      return;
                    try {
                      await cancel.run(`/api/bookings/${booking.id}/cancel`, {
                        version: booking.version,
                        reason: "ลูกค้ายกเลิกการจองก่อนชำระเงิน",
                      });
                      await resource.reload();
                    } catch {}
                  }}
                >
                  ยกเลิกการจองนี้
                </button>
              </>
            ) : null}
          </aside>
        </div>
      </div>
    </div>
  );
}
