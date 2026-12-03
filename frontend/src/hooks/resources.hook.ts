import { api } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useResourcesStore } from "@/stores/resources.store";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export interface Resource {
    id: number;
    nome: string;
}

export type CreateResourcePayload = Omit<Resource, "id">;

export type UpdateResourcePayload = {
    id: number;
    data: Partial<CreateResourcePayload>;
};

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

export function useCreateResource() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (payload: CreateResourcePayload) => {
            const res = await api.post<Resource>("/ensalamento/recursos/", payload);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["resources"] });
        },
    });
}

export function useUpdateResource() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, data }: UpdateResourcePayload) => {
            const res = await api.patch<Resource>(`/ensalamento/recursos/${id}/`, data);
            return res.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["resources"] });
            queryClient.invalidateQueries({ queryKey: ["classrooms"] });
            queryClient.invalidateQueries({ queryKey: ["subjects"] });
        },
    });
}

export function useDeleteResource() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: number) => {
            await api.delete(`/ensalamento/recursos/${id}/`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["resources"] });
            queryClient.invalidateQueries({ queryKey: ["classrooms"] });
            queryClient.invalidateQueries({ queryKey: ["subjects"] });
        },
    });
}
