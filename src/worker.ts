import { exports } from "cloudflare:workers";
import app from "virtual:solid-ssr-handler";

import { LIVE_PATH } from "./coupon/liveProtocol";

export { Coupon } from "./coupon/Coupon";

const LIVE_COUPON = new URLPattern({ pathname: LIVE_PATH });

export default {
    fetch(request) {
        const id = LIVE_COUPON.exec(request.url)?.pathname.groups.id;
        if (id) return exports.Coupon.getByName(id).fetch(request);
        return app.fetch(request);
    },
} satisfies ExportedHandler;
