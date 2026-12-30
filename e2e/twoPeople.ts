import type { Page } from "@playwright/test";

import { createCouponAs, join } from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { test as base } from "./fixtures";

/** `page` is Åsa's, and `friend` is Bo's page with the same coupon open. */
export const test = base.extend<{ friend: Page }>({
    friend: async ({ page, visit, svenskaSpel }, use) => {
        svenskaSpel.openRounds(WEEK_52);
        await createCouponAs(page, "Åsa");
        const friend = await visit(page.url());
        await join(friend, "Bo");
        await use(friend);
    },
});
