import { liveQuery } from "@solidjs/router";
import { from } from "solid-js";

import type { CouponState } from "./proposal";

/** Delay between attempts until the first state; after that `liveQuery` backs off. */
const FIRST_CONNECT_RETRY_MS = 2_000;

/** A coupon that stays up to date for as long as something on the page reads it. */
export const couponQuery = liveQuery(connect, "coupon");

function connect(id: string) {
    return from<CouponState>((next, error) => {
        let connected = false;
        let socket: WebSocket;
        let retry: ReturnType<typeof setTimeout> | undefined;

        const open = () => {
            socket = new WebSocket(`/kupong/${encodeURIComponent(id)}/live`);
            socket.addEventListener("message", (event) => {
                connected = true;
                next(JSON.parse(event.data));
            });
            socket.addEventListener("close", () => {
                if (connected) error(new Error("Lost the connection to the coupon"));
                else retry = setTimeout(open, FIRST_CONNECT_RETRY_MS);
            });
        };
        open();

        return () => {
            clearTimeout(retry);
            socket.close();
        };
    });
}
