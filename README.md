# Stryket

> [!NOTE]
> **This project is largely written by AI.** Nearly all code and documentation was made with
> Claude, directed by me. Judge and use it with that in mind.

Compare Stryktipset proposals with your friends on a shared coupon, at
[stryket.obusk.se](https://stryket.obusk.se). The app is in Swedish.

<img src="docs/screenshot.png" width="320" alt="A coupon where Anna, Bosse and Cissi have picked signs for the first matches. The matches they agree on are marked “Alla eniga”.">

[Stryktipset](https://www.svenskaspel.se/stryktipset) is a Swedish pools bet, where you pick home
win, draw or away win in 13 football matches. Friends who play together often compare screenshots
in a chat. Here they fill in the same coupon instead:

1. Someone creates a coupon for the week's round and shares the link.
2. Everyone with the link adds their own proposal, without an account.
3. Picks show up live for the others, with the odds, what each proposal costs and where everyone
   agrees.
4. One of them places the bet with Svenska Spel.

## Not affiliated with Svenska Spel

This is an independent hobby project. It takes no bets and handles no money. Rounds, odds and
Svenska folket (the share of bets on each sign) come from Svenska Spel's undocumented API, so it
can stop working without notice.

## How it's built

- [Solid](https://www.solidjs.com/) 2, rendered on
  [Cloudflare Workers](https://developers.cloudflare.com/workers/), with Tailwind CSS
- One [Durable Object](https://developers.cloudflare.com/durable-objects/) for each coupon, which
  stores it and sends every change to those who have it open. See
  [ADR 0001](docs/adr/0001-coupon-as-durable-object.md)
- Browser tests with Playwright, against a fake Svenska Spel

[`GLOSSARY.md`](GLOSSARY.md) explains the words used in the code, and
[`docs/proof-findings.md`](docs/proof-findings.md) the measurements behind the design.

## Development

- `pnpm dev` starts the app with the current round from Svenska Spel
- `pnpm dev:round` starts it with a saved round that is always open
- `pnpm dev:no-round` starts it as it is between rounds, when none is open

Svenska Spel's API only has one of these answers at a time. The last two are for testing the
other one, or for when the API can't be reached. They use the browser tests' fake Svenska Spel.

`pnpm screenshots before` saves pictures of the app in `screenshots/before`. After a change,
`pnpm screenshots --compare before` takes new ones and lists which differ.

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

## Contributing

Issues are welcome, but this is a hobby project, so there are no promises of answers or fixes.
Coupon links are secret, so leave them out of public issues.

## License

[MIT-0](LICENSE): do what you like with it, without attribution and without warranty. This doesn't
cover the saved answers from Svenska Spel in `src/round/fixtures`, used for tests and development,
which aren't mine to license.
