import { createMemo, Errored, For, Loading, type ParentProps, Show } from "solid-js";

import { fetchCouponSummary } from "../coupon/couponQuery";
import { openedCoupons } from "../coupon/deviceMemory";
import { couponPath } from "./couponPath";

/** The way back to the coupons opened on this device. */
export function OpenedCoupons() {
    return (
        // Hidden while it has no coupons, also when those it had can't be found.
        <section class="mt-10 hidden has-[li]:block">
            <h2 class="text-2xl/7 font-bold">Dina kuponger</h2>
            <p class="mt-1">Listan sparas bara på den här enheten.</p>
            <ul class="mt-3 grid gap-2">
                <For each={openedCoupons()}>
                    {(id) => (
                        // One for each coupon, so that a problem with one doesn't affect the rest.
                        <Errored
                            fallback={
                                <CouponLink couponId={id}>Kupongen kunde inte hämtas</CouponLink>
                            }
                        >
                            <Loading
                                fallback={<CouponLink couponId={id}>Hämtar kupongen …</CouponLink>}
                            >
                                <OpenedCoupon couponId={id} />
                            </Loading>
                        </Errored>
                    )}
                </For>
            </ul>
        </section>
    );
}

/** A coupon by its round and participants, or nothing if there is no such coupon. */
function OpenedCoupon(props: { couponId: string }) {
    const summary = createMemo(() => fetchCouponSummary(props.couponId));

    return (
        <Show when={summary()}>
            {(found) => (
                <CouponLink couponId={props.couponId}>
                    {found().roundName}{" "}
                    <Show when={found().names.length > 0}>
                        <span class="block font-normal text-lead">{found().names.join(", ")}</span>
                    </Show>
                </CouponLink>
            )}
        </Show>
    );
}

function CouponLink(props: ParentProps<{ couponId: string }>) {
    return (
        <li>
            <a
                href={couponPath(props.couponId)}
                class="block rounded-sm bg-box px-4 py-3 font-semibold wrap-anywhere"
            >
                {props.children}
            </a>
        </li>
    );
}
