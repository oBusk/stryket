import { createMemo, Errored, For, Loading, type ParentProps, Show } from "solid-js";

import { couponRoundQuery, couponStateQuery } from "../coupon/couponQuery";
import { openedCoupons } from "../coupon/deviceMemory";
import { roundName } from "../round/round";
import { couponPath } from "./couponPath";

/** The way back to the coupons opened on this device. */
export function OpenedCoupons() {
    return (
        // Hidden while it has no coupons, also when those it had can't be found.
        <section class="mt-6 hidden has-[li]:block">
            <h2 class="text-xl font-bold">Dina kuponger</h2>
            <ul class="mt-2 grid gap-2">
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
    const round = createMemo(() => couponRoundQuery(props.couponId));
    const state = createMemo(() => couponStateQuery(props.couponId));
    const names = () =>
        state()
            .participants.map(({ name }) => name)
            .join(", ");

    return (
        <Show when={round()}>
            {(found) => (
                <CouponLink couponId={props.couponId}>
                    {[roundName(found()), names()].filter(Boolean).join(" · ")}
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
                class="block rounded-lg bg-button p-3 font-semibold wrap-anywhere"
            >
                {props.children}
            </a>
        </li>
    );
}
