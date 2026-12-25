// A browser that blocks site data throws as soon as `localStorage` is touched. The coupon works
// without it, but who you are is then forgotten when you leave.

const keyFor = (couponId: string) => `participant:${couponId}`;

/** The id of the participant this device was last used by on the coupon, or null. */
export function rememberedParticipant(couponId: string): string | null {
    try {
        return localStorage.getItem(keyFor(couponId));
    } catch {
        return null;
    }
}

/** Remembers the participant, if the browser allows it. */
export function rememberParticipant(couponId: string, participantId: string): void {
    try {
        localStorage.setItem(keyFor(couponId), participantId);
    } catch {
        // Nothing to do: the page itself still knows.
    }
}
