# Findings from the deployed proof

Measured on 2026-12-25 with a throwaway Worker, `stryket-proof`, on Cloudflare's free plan. The Worker was deleted on 2026-12-30. The code is on the `proof` branch and is a reference, not a starting point to merge.

## Decided

**The server renders the page frame only.** The browser loads the round and the picks. A coupon page is a partial exception: the server reads the coupon's round for the 404 and the heading, and sends it along, but only the browser renders the matches. The frame is enough for the title and preview tags that Messenger reads (checked in the HTML, but not yet in Messenger itself). The cost is that picks appear a moment after the page.

The reason is CPU time. The free plan allows 10 ms per request:

| Server renders                  | Loads measured                    | Median | p95   | Max   | Over 10 ms |
| ------------------------------- | --------------------------------- | ------ | ----- | ----- | ---------- |
| Everything, with 5 participants | 50                                | 6 ms   | 20 ms | 32 ms | 7          |
| Page frame only                 | 46 of 50 (4 missing from the log) | 1 ms   | 9 ms  | 18 ms | 1          |

- Slow loads are mostly the first on a fresh server, which is the usual case for a small group.
- Cloudflare tolerates occasional overruns and stops consistent ones. It stopped none of these.
- If requests start failing with error 1102, the next step is to turn SSR off and let the Worker add only the title and preview tags.

## Confirmed

- **One Durable Object per coupon works**, see [ADR 0001](adr/0001-coupon-as-durable-object.md). A pick reached another browser tab in under 0.1 s, and an open tab reconnected by itself after deploys.
- **Idle connections hibernate on the free plan.** After 30 s idle the object had been unloaded, and the same connection still got the next update.
- **Solid's server functions work in the Workers runtime**, both locally and deployed.
- **Svenska Spel answers Cloudflare.** All 125 hourly checks from 2026-12-25 15:00 to 2026-12-30 19:00 UTC answered 200. They cover the end of round 4985, the gap after it, and the opening of round 4986 between 17:00 and 18:00 UTC on 2026-12-28.
- **Between rounds the API answers 200 with an empty list of draws.** Nothing in the answer says when the next round opens. Seen on 2026-12-27, the night after round 4985 closed, and saved in `src/round/fixtures/stryktipset-between-rounds.json`.

## The app must handle

- **Lost quick taps.** Each tap sends the whole pick for a match, computed from what the screen shows. A second tap before the first has come back overwrites it. Update the screen immediately and compute the next pick from that. Found by reading the code, not reproduced.
- **Reads that only the browser makes.** A server function used in a `query` must be defined inside that shared `query` module. Defined in a separate server module, it answers 405 when the server never renders the query.
- **Unknown pages** answered 200 instead of 404 in the proof.

## Still unproven

- **Real phones**, including Messenger's built-in browser: live updates, and reconnecting after the phone has been locked.
- **Messenger link previews.**
