import "server-only";
import { z } from "zod";
import { invariant } from "@/server/errors";

const paymentSchema = z.object({
  reference: z.string().regex(/^PAY_[A-Z0-9_]{5,100}$/),
  externalReference: z.string(),
  amountSatang: z.union([z.number(), z.string()]),
  currency: z.literal("thb"),
  status: z.string(),
  checkoutSessionId: z.string().optional(),
  checkoutUrl: z.string().nullable().optional(),
  expiresAt: z.iso.datetime(),
  completedAt: z.iso.datetime().nullable(),
});

export const meCoinCheckoutWindowMs = 35 * 60_000;

export function assertMeCoinAmount(totalSatang: number) {
  invariant(
    totalSatang >= 1_000 && totalSatang <= 99_999_999,
    "VALIDATION_ERROR",
    "ยอดชำระผ่าน Me-Coin ต้องอยู่ระหว่าง 10 ถึง 999,999.99 บาท",
    422,
  );
}

export function meCoinMode() {
  const mode = process.env.ME_COIN_MODE;
  if (mode === "sandbox" || mode === "live") return mode;
  return null;
}

function canonicalOrigin(raw: string | undefined) {
  const url = new URL(raw ?? "");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.href !== url.origin + "/"
  ) {
    throw new Error("Me-Coin requires HTTPS origins");
  }
  return url.origin;
}

export function meCoinClient() {
  const mode = meCoinMode();
  const clientId = process.env.ME_COIN_CLIENT_ID?.trim();
  const secret = process.env.ME_COIN_CLIENT_SECRET?.trim();
  if (!mode || !clientId || !secret || clientId.includes(":")) {
    throw new Error("Me-Coin configuration is incomplete");
  }
  const apiBase = canonicalOrigin(process.env.ME_COIN_API_BASE_URL);
  const appOrigin = canonicalOrigin(process.env.BETTER_AUTH_URL);
  const authorization =
    "Basic " + Buffer.from(`${clientId}:${secret}`).toString("base64");

  async function request(path: string, body?: object, key?: string) {
    const response = await fetch(apiBase + "/v1/integrations" + path, {
      method: body ? "POST" : "GET",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
      headers: {
        Accept: "application/json",
        Authorization: authorization,
        ...(body && { "Content-Type": "application/json" }),
        ...(key && { "Idempotency-Key": key }),
      },
      body: body && JSON.stringify(body),
    });
    if (
      response.status === 404 &&
      path.startsWith("/checkout-sessions/by-idempotency/")
    ) {
      const data = await response.json();
      if (
        data.code === "PAYMENT_NOT_FOUND" ||
        data.error?.code === "PAYMENT_NOT_FOUND"
      )
        return null;
      throw new Error("ME Coin lookup endpoint is unavailable");
    }
    if (!response.ok)
      throw new Error(`Me-Coin request failed with HTTP ${response.status}`);
    return response.json();
  }

  return {
    mode,
    appOrigin,
    async check() {
      const { service, scopes } = await request("/service");
      if (
        service?.code !== "ONE_VENT_ONE" ||
        service.domain !== new URL(appOrigin).hostname ||
        service.environment !== (mode === "live" ? "PRODUCTION" : "SANDBOX") ||
        service.status !== "ACTIVE" ||
        !Array.isArray(scopes) ||
        !["payments:create", "payments:read"].every((scope) =>
          scopes.includes(scope),
        )
      ) {
        throw new Error("Me-Coin service does not match this deployment");
      }
      await request("/checkout-sessions/by-idempotency/oneventone:readiness-probe");
    },
    async create(key: string, body: object) {
      return paymentSchema.parse(
        (await request("/checkout-sessions", body, key)).payment,
      );
    },
    async read(key: string, reference: string | null) {
      const data = await request(
        reference
          ? "/payments/" + encodeURIComponent(reference)
          : "/checkout-sessions/by-idempotency/" + encodeURIComponent(key),
      );
      return data === null ? null : paymentSchema.parse(data.payment);
    },
  };
}

export type MeCoinPayment = z.infer<typeof paymentSchema>;
