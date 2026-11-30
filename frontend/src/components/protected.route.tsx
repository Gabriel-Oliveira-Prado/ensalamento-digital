import { useAuthStore } from "@/stores/auth.store";
import { Navigate, Outlet, useLocation } from "react-router-dom";

export function ProtectedRoute() {
    const { pathname } = useLocation();
    const token = useAuthStore((s) => s.access);

    if (!token) {
        return <Navigate to="/admin/auth" state={{ abrirAvisos: pathname === "/avisos" }} replace />;
    }

    return <Outlet />;
}
