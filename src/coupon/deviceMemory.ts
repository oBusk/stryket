// What this device remembers between visits. A browser that blocks site data throws as soon as
// `localStorage` is touched. The app works without it, but forgets everything when you leave.

const OPENED_KEY = "openedCoupons";
const MAX_OPENED = 10;

const participantKey = (couponId: string) => `participant:${couponId}`;

/** The id of the participant this device was last used by on the coupon, or null. */
export function rememberedParticipant(couponId: string): string | null {
    return read(participantKey(couponId));
}

/** Remembers the participant, if the browser allows it. */
export function rememberParticipant(couponId: string, participantId: string): void {
    write(participantKey(couponId), participantId);
}

/** The ids of the coupons last opened on this device, the latest first. */
export function openedCoupons(): string[] {
    try {
        const ids: unknown = JSON.parse(read(OPENED_KEY) ?? "[]");
        return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
    } catch {
        return [];
    }
}

/** Puts the coupon first among those opened, if the browser allows it. */
export function rememberOpened(couponId: string): void {
    const others = openedCoupons().filter((id) => id !== couponId);
    write(OPENED_KEY, JSON.stringify([couponId, ...others].slice(0, MAX_OPENED)));
}

function read(key: string): string | null {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function write(key: string, value: string): void {
    try {
        localStorage.setItem(key, value);
    } catch {
        // Nothing to do: the page itself still knows.
    }
}
