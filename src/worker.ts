import app from "virtual:solid-ssr-handler";

import { runProbe } from "./proof/probe";

export { Coupon } from "./coupon/Coupon";
export { ProbeLog } from "./proof/ProbeLog";

const LIVE_COUPON = new URLPattern({ pathname: "/kupong/:id/live" });

export default {
    fetch(request, env) {
        const id = LIVE_COUPON.exec(request.url)?.pathname.groups.id;
        if (id) return env.COUPON.getByName(decodeURIComponent(id)).fetch(request);
        return app.fetch(request);
    },
    async scheduled() {
        await runProbe("timer");
    },
} satisfies ExportedHandler<Env>;
