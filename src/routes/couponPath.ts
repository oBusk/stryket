export const COUPON_ROUTE = "/kupong/:id";

/** The address of a coupon within the app. */
export const couponPath = (couponId: string) => COUPON_ROUTE.replace(":id", couponId);
