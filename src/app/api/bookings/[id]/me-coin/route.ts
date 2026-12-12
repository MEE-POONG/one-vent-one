import { requireCustomerOrGuestActor } from "@/server/auth";
import { api, idempotencyKey } from "@/server/http";
import { objectIdSchema } from "@/shared/booking";
import { openMeCoinCheckout } from "@/server/services/me-coin-checkout";
import { rateLimit } from "@/server/rate-limit";

export const runtime = "nodejs";
export const POST = api(async (request, context) => {
  const actor = await requireCustomerOrGuestActor(request);
  await rateLimit(actor.id, "me-coin-checkout", 20);
  idempotencyKey(request);
  return openMeCoinCheckout(
    actor,
    objectIdSchema.parse((await context.params).id),
  );
});
