"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { api, ApiError, useResource } from "@/lib/client-api";
import type { Availability, Booking, EventData } from "@/lib/client-types";
import { bookingItemQuantityLimit } from "@/shared/booking";
import {
  Empty,
  ErrorNotice,
  Loading,
  money,
  PageHeading,
} from "@/components/ui";
import { VenueView } from "@/components/venue-view";

export function BookingPicker({
  slug,
  paymentMode,
}: {
  slug: string;
  paymentMode: "sandbox" | "live" | null;
}) {
  const router = useRouter();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const loginHref = `/login?next=${encodeURIComponent(`/events/${encodeURIComponent(slug)}/booking`)}`;
  const eventResource = useResource<EventData>(
    `/api/events?slug=${encodeURIComponent(slug)}`,
  );
  const event = eventResource.data;
  const availability = useResource<Availability>(
    event ? `/api/events/${event.id}/availability` : null,
    7000,
  );
  const [selected, setSelected] = useState<string[]>([]);
  const [ticketQuantities, setTicketQuantities] = useState<
    Record<string, number>
  >({});
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const intent = useRef<{ payload: string; key: string } | null>(null);
  const data = availability.data;
  const units = data?.units.filter((u) => u.sellingMode === "TABLE") ?? [];
  const selectedUnits = units.filter((unit) => selected.includes(unit.id));
  const ticketTypes = data?.ticketTypes ?? [];
  const hasTickets = Boolean(
    ticketTypes.length ||
    event?.zones?.some((zone) => zone.sellingMode === "GENERAL_ADMISSION"),
  );
  const showTablePicker = units.length > 0 || !hasTickets;
  const now = Date.parse(data?.serverNow ?? "");
  const eventOnSale =
    data?.eventStatus === "PUBLISHED" &&
    Boolean(
      event &&
      Date.parse(event.saleStartsAt) <= now &&
      Date.parse(event.saleEndsAt) > now &&
      Date.parse(event.endsAt) > now,
    );
  const pools = new Map(data?.pools.map((pool) => [pool.id, pool]));
  const poolQuantities = new Map<string, number>();
  for (const ticket of ticketTypes) {
    poolQuantities.set(
      ticket.poolId,
      (poolQuantities.get(ticket.poolId) ?? 0) +
        (ticketQuantities[ticket.id] ?? 0),
    );
  }
  const offers = ticketTypes.map((ticket) => {
    const quantity = ticketQuantities[ticket.id] ?? 0;
    const pool = pools.get(ticket.poolId);
    const available = pool?.zoneId === ticket.zoneId ? pool.available : 0;
    const poolQuantity = poolQuantities.get(ticket.poolId) ?? 0;
    const startsAt = Date.parse(ticket.saleStartsAt);
    const onSale =
      eventOnSale &&
      ticket.active &&
      startsAt <= now &&
      Date.parse(ticket.saleEndsAt) > now;
    const status = onSale
      ? available > 0
        ? null
        : "บัตรหมด"
      : startsAt > now
        ? "ยังไม่เปิดขาย"
        : "ปิดการขาย";
    return {
      ticket,
      quantity,
      status,
      canAdd:
        onSale &&
        poolQuantity < available &&
        quantity < bookingItemQuantityLimit,
      canBook: onSale && poolQuantity <= available,
    };
  });
  const selectedTickets = offers.filter(({ quantity }) => quantity > 0);
  const ticketSelectionUnavailable =
    selectedTickets.length !==
      Object.values(ticketQuantities).filter((quantity) => quantity > 0)
        .length || selectedTickets.some(({ canBook }) => !canBook);
  const estimatedTotal =
    selectedUnits.reduce((sum, unit) => sum + unit.priceSatang, 0) +
    selectedTickets.reduce(
      (sum, { ticket, quantity }) => sum + ticket.priceSatang * quantity,
      0,
    );
  const admissions =
    selectedUnits.reduce((sum, unit) => sum + unit.admissionCount, 0) +
    selectedTickets.reduce((sum, { quantity }) => sum + quantity, 0);
  const canProceed =
    accepted &&
    admissions > 0 &&
    !pending &&
    !sessionPending &&
    !ticketSelectionUnavailable;

  function changeQuantity(id: string, difference: number) {
    setTicketQuantities((quantities) => ({
      ...quantities,
      [id]: Math.max(
        0,
        Math.min(bookingItemQuantityLimit, (quantities[id] ?? 0) + difference),
      ),
    }));
  }
  function toggle(id: string) {
    setSelected((values) =>
      values.includes(id) ? values.filter((v) => v !== id) : [...values, id],
    );
  }
  async function book() {
    if (!session?.user) {
      router.push(loginHref);
      return;
    }
    if (!event || !canProceed) return;
    const payload = {
      eventId: event.id,
      items: [
        ...selected.map((unitId) => ({ unitId, quantity: 1 })),
        ...selectedTickets.map(({ ticket, quantity }) => ({
          ticketTypeId: ticket.id,
          quantity,
        })),
      ],
    };
    const canonical = JSON.stringify(payload);
    if (intent.current?.payload !== canonical)
      intent.current = { payload: canonical, key: crypto.randomUUID() };
    setPending(true);
    setError(null);
    try {
      const booking = await api<Booking>("/api/bookings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": intent.current.key,
        },
        body: canonical,
      });
      router.push(`/checkout/${booking.id}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        router.push(loginHref);
        return;
      }
      setError(e instanceof Error ? e : new Error("สร้างการจองไม่สำเร็จ"));
      if (e instanceof ApiError && e.code === "INVENTORY_UNAVAILABLE") {
        await availability.reload();
        setSelected([]);
        setTicketQuantities({});
        intent.current = null;
      }
      if (e instanceof ApiError && e.code === "EVENT_NOT_ON_SALE")
        await Promise.all([eventResource.reload(), availability.reload()]);
    } finally {
      setPending(false);
    }
  }
  if (eventResource.loading) return <Loading />;
  if (eventResource.error)
    return (
      <div className="mongkol-page customer-page">
        <div className="mongkol-container section">
          <ErrorNotice
            error={eventResource.error}
            retry={eventResource.reload}
          />
        </div>
      </div>
    );
  if (!event) return null;
  return (
    <div className="mongkol-page customer-page event-detail-page">
      <div className="event-detail-backdrop" aria-hidden="true">
        <Image
          src={event.posterUrl || "/concert-hero.png"}
          alt=""
          fill
          sizes="100vw"
          unoptimized={!!event.posterUrl?.startsWith("https:")}
        />
      </div>
      <div className="mongkol-container section event-detail-content">
        <Link
          href={`/events/${slug}`}
          className="view-all-button customer-back-link"
        >
          <ArrowLeft size={17} />
          <span>กลับไปดูรายละเอียดอีเวนต์</span>
        </Link>
        <div style={{ marginTop: 26 }}>
          <PageHeading
            title={
              hasTickets
                ? showTablePicker
                  ? "เลือกโต๊ะและบัตร"
                  : "เลือกบัตรเข้างาน"
                : "เลือกโต๊ะและที่นั่งของคุณ"
            }
            description={event.title}
          />
        </div>
        <div className="booking-workspace">
          <div className="stack">
            <div className="notice">
              ระบบจะกันสิทธิ์ให้เมื่อสร้างการจองสำเร็จ
            </div>
            {hasTickets && (
              <section
                className="customer-card"
                aria-labelledby="ticket-types-heading"
              >
                <div className="between floorplan-card-head">
                  <h3
                    id="ticket-types-heading"
                    className="floorplan-section-title"
                  >
                    ประเภทบัตร
                  </h3>
                  <button
                    type="button"
                    className="floorplan-refresh-pill"
                    onClick={availability.reload}
                  >
                    <RefreshCw size={14} />
                    <span>อัปเดตบัตร</span>
                  </button>
                </div>
                <ErrorNotice
                  error={availability.error}
                  retry={availability.reload}
                />
                {availability.loading ? (
                  <Loading />
                ) : offers.length > 0 ? (
                  <ul className="booking-ticket-list">
                    {offers.map(({ ticket, quantity, status, canAdd }) => (
                      <li key={ticket.id}>
                        <div>
                          <strong>{ticket.name}</strong>
                          <p className="muted">
                            {money(ticket.priceSatang)} / ใบ
                          </p>
                          {status && <p className="muted">{status}</p>}
                        </div>
                        <div
                          className="booking-ticket-quantity"
                          role="group"
                          aria-label={ticket.name}
                        >
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`ลดจำนวน ${ticket.name}`}
                            disabled={pending || quantity === 0}
                            onClick={() => changeQuantity(ticket.id, -1)}
                          >
                            <Minus size={16} />
                          </button>
                          <output aria-live="polite">{quantity}</output>
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`เพิ่มจำนวน ${ticket.name}`}
                            disabled={pending || !canAdd}
                            onClick={() => changeQuantity(ticket.id, 1)}
                          >
                            <Plus size={16} />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  !availability.error && (
                    <Empty title="ไม่มีประเภทบัตรที่เปิดให้เลือก" />
                  )
                )}
              </section>
            )}
            {showTablePicker ? (
              <div className="customer-card">
                <div className="between floorplan-card-head">
                  <div>
                    <h3 className="floorplan-section-title">เลือกโต๊ะของคุณ</h3>
                    <p
                      className="muted"
                      style={{ fontSize: 12.5, marginTop: 2 }}
                    >
                      คลิกเลือกโต๊ะว่างสีเขียวจากผังด้านล่าง
                    </p>
                  </div>
                  <button
                    type="button"
                    className="floorplan-refresh-pill"
                    onClick={availability.reload}
                  >
                    <RefreshCw size={14} />
                    <span>อัปเดตผัง</span>
                  </button>
                </div>
                <div
                  className="floorplan-legend"
                  aria-label="สัญลักษณ์สถานะการจองโต๊ะ"
                >
                  <span className="floorplan-legend-item">
                    <i
                      className="floorplan-swatch is-available"
                      aria-hidden="true"
                    />
                    <span>ว่าง</span>
                  </span>
                  <span className="floorplan-legend-item">
                    <i
                      className="floorplan-swatch is-sold"
                      aria-hidden="true"
                    />
                    <span>จองแล้ว</span>
                  </span>
                  <span className="floorplan-legend-item">
                    <i
                      className="floorplan-swatch is-selected"
                      aria-hidden="true"
                    />
                    <span>เลือกแล้ว</span>
                  </span>
                  {units.length > 0 ? (
                    <span
                      className="muted"
                      style={{
                        marginLeft: "auto",
                        fontSize: 12.5,
                        fontWeight: 600,
                      }}
                    >
                      โต๊ะว่าง{" "}
                      {
                        units.filter(
                          (u) =>
                            (u.status || u.inventory?.status) === "AVAILABLE",
                        ).length
                      }{" "}
                      / {units.length} โต๊ะ
                    </span>
                  ) : null}
                </div>
                <ErrorNotice
                  error={availability.error}
                  retry={availability.reload}
                />
                {availability.loading && !data?.layout ? (
                  <Loading />
                ) : data?.layout ? (
                  <VenueView
                    layout={data.layout}
                    units={units}
                    selected={selected}
                    onSelect={toggle}
                    tablesOnly
                  />
                ) : (
                  <Empty title="ยังไม่มีผังโต๊ะเปิดขาย" />
                )}
              </div>
            ) : (
              data?.layout && <VenueView layout={data.layout} />
            )}
          </div>
          <aside className="panel sticky-panel customer-sticky-card">
            <div className="section-kicker" style={{ marginBottom: 8 }}>
              <span /> BOOKING SUMMARY
            </div>
            <h2>การจองของคุณ</h2>
            <div className="guest-mode-banner">
              <UserCheck size={18} />
              <div>
                <strong>
                  จองในนามสมาชิก: {session?.user.name ?? "กำลังตรวจสอบบัญชี"}
                </strong>
                <small>
                  บันทึกประวัติการจองและดูบัตรย้อนหลังได้ในเมนู{" "}
                  <Link href="/account/bookings" className="text-link">
                    การจองของฉัน
                  </Link>
                </small>
              </div>
            </div>
            {admissions > 0 ? (
              <ul className="summary-list">
                {selectedUnits.map((u) => (
                  <li key={u.id}>
                    <span>
                      {u.name || u.code}
                      <small>1 โต๊ะ · {u.admissionCount} ที่นั่ง</small>
                    </span>
                    <strong>{money(u.priceSatang)}</strong>
                  </li>
                ))}
                {selectedTickets.map(({ ticket, quantity }) => (
                  <li key={ticket.id}>
                    <span>
                      {ticket.name}
                      <small>{quantity} ใบ</small>
                    </span>
                    <strong>{money(ticket.priceSatang * quantity)}</strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted" style={{ fontSize: 13 }}>
                {hasTickets
                  ? showTablePicker
                    ? "เลือกโต๊ะหรือระบุจำนวนบัตร"
                    : "เลือกประเภทบัตรและระบุจำนวน"
                  : "คลิกเลือกโต๊ะว่างจากผังด้านซ้าย"}
              </p>
            )}
            {ticketSelectionUnavailable && (
              <div className="notice" role="status">
                สถานะหรือจำนวนบัตรเปลี่ยนแล้ว กรุณาเลือกใหม่
                <button
                  type="button"
                  className="button button-outline button-small"
                  onClick={() => setTicketQuantities({})}
                >
                  ล้างบัตรที่เลือก
                </button>
              </div>
            )}
            <div className="summary-row">
              <span className="muted">จำนวนสิทธิ์เข้า</span>
              <strong>{admissions} คน</strong>
            </div>
            <div className="summary-row summary-total">
              <div>
                <span className="muted">ยอดประมาณจากราคาปัจจุบัน</span>
                <br />
                <small className="muted">ยอดยืนยันแสดงในขั้นตอนถัดไป</small>
              </div>
              <strong>{money(estimatedTotal)}</strong>
            </div>
            <label className="check-label">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
              />
              <span>
                {paymentMode
                  ? "รับทราบเงื่อนไขการจอง และจะเปิดหน้าชำระเงิน Me-Coin ภายในเวลาที่ระบบแสดง (สูงสุด 5 นาที)"
                  : "รับทราบเงื่อนไขการจอง และจะทดสอบชำระเงินผ่าน QR ภายใน 5 นาที (เดโม ไม่มีการรับเงินจริง)"}
                {paymentMode === "sandbox" &&
                  " (โหมดทดสอบ ไม่มีการรับเงินจริง)"}
              </span>
            </label>
            <ErrorNotice error={error} />
            <button
              className="mongkol-button button-wide"
              style={{ marginTop: 16 }}
              disabled={!canProceed}
              onClick={book}
            >
              {pending ? "กำลังสร้างการจอง" : "ยืนยันและไปชำระเงิน"}
              <ArrowRight size={17} />
            </button>
            {error && !(error instanceof ApiError) ? (
              <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
                การเชื่อมต่ออาจขัดข้อง
                กดอีกครั้งด้วยรายการเดิมเพื่อตรวจผลเดิมอย่างปลอดภัย
              </p>
            ) : null}
          </aside>
        </div>
      </div>
    </div>
  );
}
