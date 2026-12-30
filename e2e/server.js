// What the browser tests start instead of the app: the built app, with a clock that they can move
// and a way to store coupons. It keeps running from one test to the next, since a restart takes
// half a second.
// The app itself is deployed without it. This is JavaScript because it imports the build, which
// doesn't exist when types are checked.

import { exports, WorkerEntrypoint } from "cloudflare:workers";

import app from "../dist/server/server.js";
import { fetchOpenRound } from "../src/round/openRound";

export * from "../dist/server/server.js";

const RealDate = Date;
let aheadMs = 0;

// Locally, coupons run in the same isolate as the rest of the server, so they get this clock too.
// If that changes, the tests in lock.spec.ts where the server refuses something fail.
globalThis.Date = class extends RealDate {
    constructor(...args) {
        super(...(args.length > 0 ? args : [Date.now()]));
    }

    static now() {
        return RealDate.now() + aheadMs;
    }
};

// Cloudflare's cache can't be emptied, so every test gets one of its own.
let testNumber = 0;
const openCache = caches.open.bind(caches);
caches.open = (name) => openCache(`${name}-${testNumber}`);

export default class extends WorkerEntrypoint {
    async fetch(request) {
        // Not a method like those below: the test's process stands still while it waits for one,
        // and then the fake Svenska Spel there can't answer.
        if (new URL(request.url).pathname === "/test/create-coupon")
            return Response.json(await createCoupon(await request.json()));
        return app.fetch(request, this.env, this.ctx);
    }

    /** Moves the clock forward, until `startOver`. */
    moveClock(ms) {
        aheadMs += ms;
    }

    /**
     * Forgets what one test could leave behind for the next: a moved clock and cached answers.
     * Coupons stay, but nobody comes across one without its random id.
     */
    startOver() {
        aheadMs = 0;
        testNumber++;
    }
}

/**
 * Stores a coupon for the open round. See `Proposals` in fixtures.ts. Returns the ids of the coupon
 * and of its participants, by name.
 */
async function createCoupon(proposals) {
    const round = await fetchOpenRound();
    if (!round) throw new Error("Open a round before creating a coupon");
    const id = crypto.randomUUID();
    const coupon = exports.Coupon.getByName(id);
    await coupon.create(round);
    const participantIds = {};
    for (const [name, picks] of Object.entries(proposals)) {
        const { participant } = await coupon.join(name);
        participantIds[name] = participant.id;
        for (const [index, pick] of picks.split(" ").entries())
            // Anything that isn't a sign is left out.
            await coupon.setPick(participant.id, round.matches[index].number, [...pick]);
    }
    return { id, participantIds };
}
