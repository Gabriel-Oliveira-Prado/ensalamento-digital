import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useResourcesStore } from "@/stores/resources.store";
import { useQuery } from "@tanstack/react-query";

export interface Resource {
    id: number;
    nome: string;
}

export function useResources() {
    const access = useAuthStore((s) => s.access);
    const setResources = useResourcesStore((s) => s.setResources);

    return useQuery({
        queryKey: ["resources", access],
        queryFn: async () => {
            const res = await api.get<Resource[]>("/ensalamento/recursos/");
            setResources(res.data);
            return res.data;
        },
        staleTime: 1000 * 60,
        refetchOnWindowFocus: true,
        enabled: !!access,
    });
}
