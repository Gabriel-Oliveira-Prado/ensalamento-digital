import { domain } from "@/services/allocations";
import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface NotificationItem {
    id: number;
    titulo: string;
    mensagem: string;
    lida: boolean;
    criada_em: string;
}

export const notificationsKey = ["notificacoes"] as const;

export function useNotifications() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: [...notificationsKey, access],
        queryFn: async ({ signal }) => {
            const res = await api.get<NotificationItem[]>(`${domain}notificacoes/`, { signal });
            return [...res.data].sort((a, b) => {
                const diff = new Date(b.criada_em).getTime() - new Date(a.criada_em).getTime();
                return diff !== 0 ? diff : b.id - a.id;
            });
        },
        staleTime: 1000 * 30,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}

export function useMarkNotificationRead() {
    const queryClient = useQueryClient();
    const access = useAuthStore((s) => s.access);

    return useMutation({
        mutationFn: async (id: number) => {
            await api.patch(`${domain}notificacoes/${id}/lida/`);
            return id;
        },
        onSuccess: (id) => {
            queryClient.setQueryData<NotificationItem[]>([...notificationsKey, access], (current) =>
                current?.map((item) => (item.id === id ? { ...item, lida: true } : item))
            );
            void queryClient.invalidateQueries({ queryKey: notificationsKey });
        },
    });
}

export function useMarkAllNotificationsRead() {
    const queryClient = useQueryClient();
    const access = useAuthStore((s) => s.access);

    return useMutation({
        mutationFn: async (ids: number[]) => {
            const results = await Promise.allSettled(ids.map((id) => api.patch(`${domain}notificacoes/${id}/lida/`)));
            const succeededIds = ids.filter((_, index) => results[index]?.status === "fulfilled");
            if (succeededIds.length === 0 && ids.length > 0) {
                throw new Error("Não foi possível marcar as notificações como lidas.");
            }
            return succeededIds;
        },
        onSuccess: (succeededIds) => {
            const marked = new Set(succeededIds);
            queryClient.setQueryData<NotificationItem[]>([...notificationsKey, access], (current) =>
                current?.map((item) => (marked.has(item.id) ? { ...item, lida: true } : item))
            );
            void queryClient.invalidateQueries({ queryKey: notificationsKey });
        },
    });
}
