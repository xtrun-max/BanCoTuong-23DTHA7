import { Outlet } from "react-router";

import AppHeader from "./AppHeader";
import AppFooter from "./AppFooter";
import AppleBottomDock from "./AppleBottomDock";

function AppLayout() {
    return (
        <div className="app-shell">
            <AppHeader />

            <Outlet />

            <AppFooter />

            <AppleBottomDock />
        </div>
    );
}

export default AppLayout;
