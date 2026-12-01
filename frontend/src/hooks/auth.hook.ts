import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery } from "@tanstack/react-query";
import axios from "axios";

export type UserRole = "PROFESSOR" | "COORDENADOR" | "ADMINISTRADOR";

export interface SystemUser {
    id: number;
    email: string;
    nome: string;
    matricula: string | null;
    tipo: UserRole;
}

function getUserIdFromToken(token: string | null): number | null {
    if (!token) return null;
    try {
        const [, payloadBase64] = token.split(".");
        if (!payloadBase64) return null;
        const normalized = payloadBase64.replace(/-/g, "+").replace(/_/g, "/");
        const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
        const payload = JSON.parse(atob(padded)) as { user_id?: number | string };
        const id = Number(payload.user_id);
        return Number.isInteger(id) && id > 0 ? id : null;
    } catch {
        return null;
    }
}

export function useLogin() {
    const login = useAuthStore((s) => s.login);

    return useMutation({
        mutationFn: (data: { email: string; password: string }) =>
            api.post<{ access: string; refresh: string }>("/auth/token/", data),
        onSuccess: (res, data) => {
            const { access, refresh } = res.data;
            login({ email: data.email }, access, refresh);
        },
    });
}

export function useCurrentUser() {
    const access = useAuthStore((s) => s.access);
    const userId = getUserIdFromToken(access);

    return useQuery({
        queryKey: ["current-user", userId, access],
        queryFn: async () => {
            try {
                const res = await api.get<SystemUser>(`/usuarios/${userId}/`);
                return res.data;
            } catch (err) {
                if (axios.isAxiosError(err) && err.response?.status === 403) {
                    return null;
                }
                throw err;
            }
        },
        staleTime: 1000 * 60 * 5,
        retry: false,
        enabled: !!access && userId !== null,
    });
}

export function useUsers(enabled = true) {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["users", access],
        queryFn: async () => {
            const res = await api.get<SystemUser[]>("/usuarios/lista/");
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access && enabled,
    });
}
