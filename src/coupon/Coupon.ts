import { DurableObject } from "cloudflare:workers";

import { type Sign, SIGNS } from "../round/round";
import type { CouponState, Pick } from "./proposal";

/**
 * One coupon: owns its proposals and tells everyone who has it open when they change.
 * See docs/adr/0001-coupon-as-durable-object.md.
 */
export class Coupon extends DurableObject<Env> {
    constructor(ctx: DurableObjectState, env: Env) {
        super(ctx, env);
        ctx.storage.sql.exec(`
            CREATE TABLE IF NOT EXISTS pick (
                participant TEXT NOT NULL,
                match INTEGER NOT NULL,
                signs TEXT NOT NULL,
                PRIMARY KEY (participant, match)
            ) WITHOUT ROWID
        `);
        // Sockets that are already open here have survived hibernation.
        console.log({ event: "coupon-started", openSockets: ctx.getWebSockets().length });
    }

    private getState(): CouponState {
        const state: CouponState = { proposals: {} };
        const rows = this.ctx.storage.sql.exec<{
            participant: string;
            match: number;
            signs: string;
        }>("SELECT participant, match, signs FROM pick");
        for (const { participant, match, signs } of rows) {
            const proposal = (state.proposals[participant] ??= {});
            proposal[match] = [...signs] as Sign[];
        }
        return state;
    }

    setPick(participant: string, match: number, pick: Pick): void {
        const signs = SIGNS.filter((sign) => pick.includes(sign)).join("");
        if (signs) {
            this.ctx.storage.sql.exec(
                "INSERT OR REPLACE INTO pick (participant, match, signs) VALUES (?, ?, ?)",
                participant,
                match,
                signs,
            );
        } else {
            this.ctx.storage.sql.exec(
                "DELETE FROM pick WHERE participant = ? AND match = ?",
                participant,
                match,
            );
        }
        const message = JSON.stringify(this.getState());
        for (const socket of this.ctx.getWebSockets()) socket.send(message);
    }

    /** Opens a live connection, which gets the whole state now and again after every change. */
    override fetch(request: Request): Response {
        if (request.headers.get("Upgrade") !== "websocket") {
            return new Response("Expected a WebSocket", { status: 426 });
        }
        const { 0: client, 1: server } = new WebSocketPair();
        // Not server.accept(): that would keep this object in memory, and billed, for as
        // long as anyone has the coupon open.
        this.ctx.acceptWebSocket(server);
        server.send(JSON.stringify(this.getState()));
        return new Response(null, { status: 101, webSocket: client });
    }
}
