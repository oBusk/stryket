import { from } from "solid-js";

import { LIVE_PATH, PING, PONG } from "./liveProtocol";
import type { CouponState } from "./proposal";

const CHECK_EVERY_MS = 15_000;
const ANSWER_WITHIN_MS = 5_000;

/**
 * The coupon's state, now and after every change, for as long as the connection lasts. Fails
 * when the connection is lost. Runs in the browser only.
 *
 * A connection can die without the browser noticing, such as when a phone loses its signal, so
 * it is checked regularly.
 */
export function connectToCoupon(id: string): AsyncIterable<CouponState> {
    return from<CouponState>((next, fail) => {
        const socket = new WebSocket(liveAddress(id));
        const lost = () => fail(new Error("Lost the connection to the coupon"));
        let unanswered: ReturnType<typeof setTimeout> | undefined;

        function check() {
            // A socket that is still connecting can't send, but it has to answer all the same.
            if (socket.readyState === WebSocket.OPEN) socket.send(PING);
            unanswered ??= setTimeout(lost, ANSWER_WITHIN_MS);
        }

        socket.addEventListener("message", ({ data }) => {
            clearTimeout(unanswered);
            unanswered = undefined;
            if (data !== PONG) next(JSON.parse(data));
        });
        socket.addEventListener("close", lost);
        const regularly = setInterval(check, CHECK_EVERY_MS);

        return () => {
            clearInterval(regularly);
            clearTimeout(unanswered);
            socket.close();
        };
    });
}

/** A full address with ws: or wss:, since Safari before 17.3 accepts nothing else. */
function liveAddress(id: string): string {
    const address = new URL(LIVE_PATH.replace(":id", id), location.href);
    address.protocol = address.protocol.replace("http", "ws");
    return address.href;
}
