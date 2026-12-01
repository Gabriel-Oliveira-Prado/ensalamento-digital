import type { Professor } from "../data/entities/professor";
import type { SessaoUsuario } from "./authContext";
import { ApiError, request, type Tokens } from "./django";

export type MotivoErro = "credenciais" | "sem_professor" | "falha";

type LoginProps = {
    email: string;
    password: string;
    onError: (motivo: MotivoErro) => void;
    onSuccess: (sessao: SessaoUsuario) => void;
};

export async function handleLogin({ email, password, onError, onSuccess }: LoginProps) {
    try {
        const tokens = await request<Tokens>("/auth/token/", undefined, { email: email.trim(), password });
        const perfil = await request<{ id: number; tipo: string; professor: Professor | null }>(
            "/usuarios/me/", tokens.access
        );
        if (perfil.tipo !== "PROFESSOR" || !perfil.professor) {
            onError("sem_professor");
            return;
        }
        onSuccess({ userId: perfil.id, professor: perfil.professor, tokens });
    } catch (error) {
        onError(error instanceof ApiError && error.status === 401 ? "credenciais" : "falha");
    }
}
