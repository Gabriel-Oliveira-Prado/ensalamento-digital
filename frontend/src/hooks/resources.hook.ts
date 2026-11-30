import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useQuery } from "@tanstack/react-query";

export interface Resource {
    id: number;
    nome: string;
}

export function useResources() {
    const access = useAuthStore((s) => s.access);

    return useQuery({
        queryKey: ["classrooms", access],
        queryFn: async () => (await api.get<Resource[]>("/ensalamento/resources/")).data,
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}
