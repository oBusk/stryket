# Each coupon is a Durable Object that owns its own data

A coupon is only ever opened through its link, by a handful of people, and they should see each other's picks change in real time. We therefore make each coupon one Cloudflare Durable Object, which stores the coupon in its built-in SQLite storage and pushes changes to everyone connected to it. There is no central database.

## Considered Options

- **D1 with periodic refreshes:** simpler at first, but adding realtime later would mean a second system next to the database, with two places that need to agree on a coupon's state.

## Consequences

- Nothing can query across coupons. Features that need to, such as long-lived teams or statistics over time, require a separate index.
- Schema changes run per coupon, when it is next opened, rather than once for all of them.
- The app is tied to Cloudflare. Moving to Vercel would mean replacing both the storage and the realtime layer.
