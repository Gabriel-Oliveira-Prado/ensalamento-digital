import { useAuthStore } from "@/stores/auth.store";
import { api } from "@/services/api";
import { useQuery } from "@tanstack/react-query";
import { Navigate, Outlet, useLocation } from "react-router-dom";

export function ProtectedRoute() {
    const { pathname } = useLocation();
    const token = useAuthStore((s) => s.access);
    const admin = pathname === "/admin" || pathname.startsWith("/admin/");
    const profile = useQuery({
        queryKey: ["perfil", token],
        queryFn: async () => (await api.get<{ tipo: string }>("/usuarios/me/")).data,
        enabled: Boolean(token) && admin,
        retry: false,
    });

    if (!token) {
        return <Navigate to="/admin/auth" state={{ abrirAvisos: pathname === "/avisos" }} replace />;
    }

    if (admin && profile.isPending) return <p role="status">Verificando perfil…</p>;
    if (admin && profile.isError) {
        return (
            <button onClick={() => void profile.refetch()}>
                Não foi possível verificar o perfil. Tentar novamente
            </button>
        );
    }
    if (admin && !["ADMINISTRADOR", "COORDENADOR"].includes(profile.data?.tipo ?? "")) {
        return <Navigate to="/avisos" replace />;
    }

    return <Outlet />;
}
