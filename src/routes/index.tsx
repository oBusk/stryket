import { createRouter, defineRoute } from "@solidjs/router";

import { CouponPage } from "./CouponPage";
import { NotFoundPage } from "./NotFoundPage";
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
            component: () => <NotFoundPage heading="Sidan finns inte" />,
        }),
    ],
});
