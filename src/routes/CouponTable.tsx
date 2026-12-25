import { createMemo, createSignal, For, Loading, Show } from "solid-js";

import { couponQuery } from "../coupon/couponQuery";
import { type Pick, toggleSign } from "../coupon/proposal";
import { setPick } from "../coupon/server";
import { PARTICIPANTS } from "../proof/participants";
import { fillCoupon } from "../proof/server";
import { SIGNS } from "../round/round";
import { roundQuery } from "../round/roundQuery";

export default function CouponTable(props: { id: string }) {
    const round = createMemo(() => roundQuery("stryktipset"));
    const coupon = createMemo(() => couponQuery(props.id));
    const [me, setMe] = createSignal(PARTICIPANTS[0]);

    const pickOf = (participant: string, match: number): Pick =>
        coupon().proposals[participant]?.[match] ?? [];

    return (
        <>
            <p>
                <label>
                    Jag är{" "}
                    <select onChange={(event) => setMe(event.currentTarget.value)}>
                        <For each={PARTICIPANTS}>{(name) => <option>{name}</option>}</For>
                    </select>
                </label>{" "}
                <button type="button" onClick={() => fillCoupon(props.id)}>
                    Fyll i allas förslag
                </button>
            </p>
            <Loading fallback={<p>Hämtar kupongen …</p>}>
                <Show when={round()} fallback={<p>Ingen omgång är öppen just nu.</p>}>
                    {(open) => (
                        <table>
                            <caption>
                                Stryktipset, omgång {open().number}. Stänger {open().closesAt}.
                            </caption>
                            <thead>
                                <tr>
                                    <th>Match</th>
                                    <th>Mitt tips</th>
                                    <For each={PARTICIPANTS}>{(name) => <th>{name}</th>}</For>
                                    <th>Svenska folket</th>
                                    <th>Odds</th>
                                </tr>
                            </thead>
                            <tbody>
                                <For each={open().matches}>
                                    {(match) => (
                                        <tr>
                                            <td>
                                                {match.number}. {match.home} - {match.away}
                                            </td>
                                            <td>
                                                <For each={SIGNS}>
                                                    {(sign) => (
                                                        <button
                                                            type="button"
                                                            aria-pressed={
                                                                pickOf(me(), match.number).includes(
                                                                    sign,
                                                                )
                                                                    ? "true"
                                                                    : "false"
                                                            }
                                                            onClick={() =>
                                                                setPick(
                                                                    props.id,
                                                                    me(),
                                                                    match.number,
                                                                    toggleSign(
                                                                        pickOf(me(), match.number),
                                                                        sign,
                                                                    ),
                                                                )
                                                            }
                                                        >
                                                            {sign}
                                                        </button>
                                                    )}
                                                </For>
                                            </td>
                                            <For each={PARTICIPANTS}>
                                                {(name) => (
                                                    <td>{pickOf(name, match.number).join("")}</td>
                                                )}
                                            </For>
                                            <td>
                                                {SIGNS.map((s) => match.svenskaFolket?.[s]).join(
                                                    " / ",
                                                )}
                                            </td>
                                            <td>{SIGNS.map((s) => match.odds?.[s]).join(" / ")}</td>
                                        </tr>
                                    )}
                                </For>
                            </tbody>
                        </table>
                    )}
                </Show>
            </Loading>
        </>
    );
}
