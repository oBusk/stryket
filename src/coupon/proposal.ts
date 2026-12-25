/** A person on a coupon. The id stays the same if they change their name. */
export interface Participant {
    id: string;
    name: string;
}

/** Everything on a coupon that its participants change. */
export interface CouponState {
    /** Goes up with every change, so that of two states it's clear which is newer. */
    version: number;
    /** In the order they joined. */
    participants: Participant[];
}
