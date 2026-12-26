import { createMemo, Errored, Loading, Show } from "solid-js";

import { couponRoundQuery, couponStateQuery } from "../coupon/couponQuery";
import { Deadline } from "../round/Deadline";
import { roundName } from "../round/round";
import { browserOnly } from "./browserOnly";
import { CouponContent } from "./CouponContent";
import { PageHead } from "./PageHead";
import { ProblemPage } from "./ProblemPage";
import { ShareButton } from "./ShareButton";

const BrowserCouponContent = browserOnly(CouponContent);
const BrowserLiveDeadline = browserOnly(LiveDeadline);

export function CouponPage(props: { id: string }) {
    return (
        <Errored
            fallback={(_error, retry) => (
                <ProblemPage status={500} heading="Kupongen kunde inte hämtas">
                    <button
                        type="button"
                        onClick={retry}
                        class="mt-4 rounded-lg bg-brand px-4 py-3 font-semibold text-on-brand"
                    >
                        Försök igen
                    </button>
                </ProblemPage>
            )}
        >
            <Coupon id={props.id} />
        </Errored>
    );
}

function Coupon(props: { id: string }) {
    // The answer's status depends on whether the coupon exists, so nothing is sent before that.
    const round = createMemo(() => couponRoundQuery(props.id), { deferStream: true });
    let headingSlot!: HTMLDivElement;

    return (
        <Show when={round()} fallback={<ProblemPage status={404} heading="Kupongen finns inte" />}>
            {(found) => (
                <main>
                    <PageHead
                        title={roundName(found())}
                        description="Fyll i ditt förslag och jämför med de andras."
                    />
                    <header class="sticky top-0 z-10 -mx-4 -mt-4 bg-brand px-4 py-2 text-on-brand">
                        <div class="flex items-center justify-between gap-2">
                            <div>
                                <h1 class="text-2xl font-bold">{roundName(found())}</h1>
                                <Loading fallback={<Deadline closesAt={found().closesAt} />}>
                                    <BrowserLiveDeadline
                                        couponId={props.id}
                                        fallback={<Deadline closesAt={found().closesAt} />}
                                    />
                                </Loading>
                            </div>
                            <ShareButton couponId={props.id} title={roundName(found())} />
                        </div>
                        <div ref={(element) => (headingSlot = element)} />
                    </header>
                    <Loading fallback={<FetchingMatches />}>
                        <BrowserCouponContent
                            couponId={props.id}
                            headingSlot={() => headingSlot}
                            fallback={<FetchingMatches />}
                        />
                    </Loading>
                </main>
            )}
        </Show>
    );
}

/** The deadline as the coupon has it now, since Svenska Spel can move it. */
function LiveDeadline(props: { couponId: string }) {
    const state = createMemo(() => couponStateQuery(props.couponId));
    return <Deadline closesAt={state().round.closesAt} />;
}

function FetchingMatches() {
    return <p class="mt-4">Hämtar matcherna …</p>;
}
