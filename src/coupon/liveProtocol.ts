// What the page and the coupon agree on for a live connection. The coupon sends its whole
// `CouponState` as JSON, on connecting and after every change.

/** Where to connect, with the coupon's id in place of `:id`. */
export const LIVE_PATH = "/kupong/:id/live";

/** What the page sends to check that the connection works, and what the coupon answers. */
export const PING = "ping";
export const PONG = "pong";
