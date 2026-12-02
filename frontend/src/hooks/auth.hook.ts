import { api } from "@/services/api";
import { useAuthStore, type User } from "@/stores/auth.store";
import { useMutation, useQuery } from "@tanstack/react-query";

export function useLogin() {
    const login = useAuthStore((s) => s.login);

    return useMutation({
        mutationFn: (data: { email: string; password: string }) =>
            api.post<{ access: string; refresh: string }>("/auth/token/", data),
        onSuccess: (res) => {
            const { access, refresh } = res.data;
            login(access, refresh);
        },
    });
}

export function useMe() {
    const access = useAuthStore((s) => s.access);
    const setUser = useAuthStore((s) => s.setUser);

    return useQuery({
        queryKey: ["perfil", access],
        queryFn: async () => {
            const res = await api.get<User>("/usuarios/me/");
            setUser(res.data);
            return res.data;
        },
        enabled: !!access,
        retry: false,
    });
}

export function useUsers(enabled = true) {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["users", access],
        queryFn: async () => {
            const res = await api.get<User[]>("/usuarios/lista/");
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access && enabled,
    });
}
