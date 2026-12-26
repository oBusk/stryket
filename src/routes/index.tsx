import { createRouter, defineRoute } from "@solidjs/router";

import { CouponPage } from "./CouponPage";
import { COUPON_ROUTE } from "./couponPath";
import { ProblemPage } from "./ProblemPage";
import { StartPage } from "./StartPage";

export const Router = createRouter({
    routes: [
        defineRoute({ path: "/", component: () => <StartPage /> }),
        defineRoute({
            path: COUPON_ROUTE,
            component: (props) => <CouponPage id={props.params.id} />,
        }),
        defineRoute({
            path: "*404",
            component: () => <ProblemPage status={404} heading="Sidan finns inte" />,
        }),
    ],
});
