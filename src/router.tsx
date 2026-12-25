import { createRouter, defineRoute } from "@solidjs/router";

import { NotFoundPage } from "./routes/NotFoundPage";
import { StartPage } from "./routes/StartPage";

export const Router = createRouter({
    routes: [
        defineRoute({ path: "/", component: () => <StartPage /> }),
        defineRoute({ path: "*404", component: () => <NotFoundPage /> }),
    ],
});
