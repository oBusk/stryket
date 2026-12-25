"use server";

import { respond } from "@solidjs/web";
import { env } from "cloudflare:workers";

import { SIGNS } from "../round/round";
import type { Pick } from "./proposal";

export async function setPick(id: string, participant: string, match: number, pick: Pick) {
    if (!participant.trim() || !Number.isInteger(match) || !pick.every((s) => SIGNS.includes(s))) {
        throw new Error("Invalid pick");
    }
    await env.COUPON.getByName(id).setPick(participant, match, pick);
    // The change reaches every browser, this one included, over the live connection.
    return respond(null, { revalidate: "" });
}
