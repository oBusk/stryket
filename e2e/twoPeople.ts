import type { Browser, Page } from "@playwright/test";

import { createCoupon, join } from "./couponPage";
import { WEEK_52 } from "./fakeSvenskaSpel";
import { test as base } from "./fixtures";

/** `page` is Åsa's, and `friend` is Bo's page with the same coupon open. */
export const test = base.extend<{ friend: Page }>({
    friend: async ({ page, browser, baseURL, svenskaSpel }, use) => {
        svenskaSpel.openRounds(WEEK_52);
        await createCoupon(page);
        await join(page, "Åsa");
        const friend = await openCoupon(browser, baseURL!, page.url());
        await join(friend, "Bo");
        await use(friend);
        await friend.close();
    },
});

export async function openCoupon(browser: Browser, baseURL: string, url: string): Promise<Page> {
    const page = await browser.newPage({ baseURL });
    await page.goto(url);
    return page;
}
