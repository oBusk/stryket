import { createRouter, defineRoute } from "@solidjs/router";

import { NotFoundPage } from "./NotFoundPage";
import { StartPage } from "./StartPage";

export const Router = createRouter({
    routes: [
        defineRoute({ path: "/", component: () => <StartPage /> }),
        defineRoute({ path: "*404", component: () => <NotFoundPage /> }),
    ],
});
