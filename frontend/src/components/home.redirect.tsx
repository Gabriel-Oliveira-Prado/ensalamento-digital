import { useAuthStore } from "@/stores/auth.store";
import { Navigate } from "react-router-dom";

// Página inicial do app (e do PWA): o painel do aluno, que não exige login.
// Quem já tem sessão de coordenação/professor segue direto para a área logada.
export function HomeRedirect() {
    const token = useAuthStore((s) => s.access);

    return <Navigate to={token ? "/admin" : "/painel"} replace />;
}
