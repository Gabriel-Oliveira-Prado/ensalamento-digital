import { Outlet } from "react-router-dom";

export function AuthLayout() {
    return (
        <div className="flex min-h-screen min-w-0 flex-col bg-white lg:flex-row">
            <Outlet />
        </div>
    );
}
