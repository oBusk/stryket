// What the browser tests start instead of the app: the built app, with a clock that they can move.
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

export default class extends WorkerEntrypoint {
    fetch(request) {
        return app.fetch(request, this.env, this.ctx);
    }

    /** Moves the clock forward. It's back to the real time once the server is reset. */
    moveClock(ms) {
        aheadMs += ms;
    }
}
