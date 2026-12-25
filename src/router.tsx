import { createRouter, defineRoute } from "@solidjs/router";

import { ProofPage } from "./proof/ProofPage";
import { CouponPage } from "./routes/CouponPage";

export const Router = createRouter({
    routes: [
        defineRoute({ path: "/", component: () => <ProofPage /> }),
        defineRoute({
            path: "/kupong/:id",
            component: (props) => <CouponPage id={props.params.id} />,
        }),
        defineRoute({ path: "*404", component: () => <p>Sidan finns inte.</p> }),
    ],
});
