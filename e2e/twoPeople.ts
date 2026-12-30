import type { Page } from "@playwright/test";

import { WEEK_52 } from "./fakeSvenskaSpel";
import { test as base } from "./fixtures";

/** `page` is Åsa's, and `friend` is Bo's page with the same coupon open. */
export const test = base.extend<{ friend: Page }>({
    friend: async ({ page, visit, svenskaSpel, storeCoupon }, use) => {
        svenskaSpel.openRounds(WEEK_52);
        const coupon = await storeCoupon({ Åsa: "", Bo: "" });
        const friend = await visit("about:blank");
        await Promise.all([coupon.openAs(page, "Åsa"), coupon.openAs(friend, "Bo")]);
        await use(friend);
    },
});
