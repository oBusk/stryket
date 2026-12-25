import { DurableObject } from "cloudflare:workers";

import type { Round } from "../round/round";

/**
 * A group's shared page for one round, see docs/adr/0001-coupon-as-durable-object.md.
 * Every id leads to one of these, also an id that was never handed out. Only `create` may
 * store anything in an object that is still empty, or mistyped links would leave data behind.
 */
export class Coupon extends DurableObject {
    create(round: Round): void {
        this.ctx.storage.kv.put("round", round);
    }

    /** The coupon's own copy of its round, or null if the coupon was never created. */
    getRound(): Round | null {
        return this.ctx.storage.kv.get<Round>("round") ?? null;
    }
}
