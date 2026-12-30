import { WorkerEntrypoint } from "cloudflare:workers";

import app from "../dist/server/server.js";

export * from "../dist/server/server.js";

const RealDate = Date;
let aheadMs = 0;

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

    moveClock(ms) {
        aheadMs += ms;
    }
}
