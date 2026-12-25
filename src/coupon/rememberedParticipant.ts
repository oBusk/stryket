const keyFor = (couponId: string) => `participant:${couponId}`;

/** The id of the participant this device was last used by on the coupon, or null. */
export function rememberedParticipant(couponId: string): string | null {
    return localStorage.getItem(keyFor(couponId));
}

export function rememberParticipant(couponId: string, participantId: string): void {
    localStorage.setItem(keyFor(couponId), participantId);
}
