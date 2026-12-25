import { createRouter, defineRoute } from "@solidjs/router";

import { CouponPage } from "./CouponPage";
import { ProblemPage } from "./ProblemPage";
import { StartPage } from "./StartPage";

export const Router = createRouter({
    routes: [
        defineRoute({ path: "/", component: () => <StartPage /> }),
        defineRoute({
            path: "/kupong/:id",
            component: (props) => <CouponPage id={props.params.id} />,
        }),
        defineRoute({
            path: "*404",
            component: () => <ProblemPage status={404} heading="Sidan finns inte" />,
        }),
    ],
});
