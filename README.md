# Stryket

Compare Stryktipset proposals on a shared coupon, at [stryket.obusk.se](https://stryket.obusk.se).

## Development

- `pnpm dev` starts the app with the current round from Svenska Spel
- `pnpm dev:round` starts it with a saved round that is always open
- `pnpm dev:no-round` starts it as it is between rounds, when none is open

Svenska Spel's API only has one of these answers at a time. The last two are for testing the
other one, or for when the API can't be reached. They use the browser tests' fake Svenska Spel.

## Deployment

Hosted on [Cloudflare Workers](https://developers.cloudflare.com/workers/), configured in
[`wrangler.jsonc`](wrangler.jsonc).

Deployed by [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/):

- `main` runs `pnpm run deploy`
- Other branches run `pnpm run preview`, which creates a
  [Preview](https://developers.cloudflare.com/workers/previews/) with its own URL on
  `workers.dev`, and comments it on the pull request

These two commands are set in the Cloudflare dashboard, under the Worker's build settings.
There is no separate build command, since both scripts build first.
