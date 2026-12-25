import { clientOnly } from "@solidjs/web";

// Rendered on a cold server, the picks take about 20 ms of CPU. The free plan allows 10.
const CouponTable = clientOnly(() => import("./CouponTable"));

export function CouponPage(props: { id: string }) {
    return (
        <main>
            <h1>Provkupong</h1>
            <CouponTable id={props.id} fallback={<p>Hämtar kupongen …</p>} />
        </main>
    );
}
