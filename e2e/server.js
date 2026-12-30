// What the browser tests start instead of the app: the built app, with a clock that they can move.
// It keeps running from one test to the next, since a restart takes
// half a second.
// The app itself is deployed without it. This is JavaScript because it imports the build, which
// doesn't exist when types are checked.

import { WorkerEntrypoint } from "cloudflare:workers";

import app from "../dist/server/server.js";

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
    fetch(request) {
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
