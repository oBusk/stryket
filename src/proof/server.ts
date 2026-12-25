"use server";

import { respond } from "@solidjs/web";
import { env } from "cloudflare:workers";

import { SIGNS } from "../round/round";
import { PARTICIPANTS } from "./participants";
import { listProbes, runProbe } from "./probe";
import type { ProbeResult } from "./ProbeLog";

export async function getProbes(): Promise<ProbeResult[]> {
    return listProbes();
}

export async function probeNow() {
    await runProbe("page");
    return respond(null, { revalidate: "probes" });
}

/** Gives every made-up participant a pick on every match, so pages are realistically large. */
export async function fillCoupon(id: string) {
    const coupon = env.COUPON.getByName(id);
    for (const [p, participant] of PARTICIPANTS.entries()) {
        for (let match = 1; match <= 13; match++) {
            const pick = SIGNS.filter((_, s) => (match + p + s) % 3 === 0 || (match * p) % 5 === s);
            await coupon.setPick(participant, match, pick.length ? pick : ["1"]);
        }
    }
    return respond(null, { revalidate: "" });
}
