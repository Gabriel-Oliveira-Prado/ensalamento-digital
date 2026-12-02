import { useMe } from "@/hooks/auth.hook";
import { useAuthStore } from "@/stores/auth.store";
import { Navigate, Outlet } from "react-router-dom";

export function ProtectedRoute() {
    const token = useAuthStore((s) => s.access);
    const { isPending, isError } = useMe();

    if (!token) {
        return <Navigate to="/admin/auth" replace />;
    }

    // TODO fazer tela de loading
    if (isPending) return <p role="status">Verificando perfil…</p>;
    if (isError) return <Navigate to="/admin/auth" replace />;

    return <Outlet />;
}
