import type { Resource } from "@/hooks/resources.hook";
import { create } from "zustand";

// Registra e apaga usuário da memória local.
interface ResourcesStore {
    resources: Resource[];
    setResources: (resources: Resource[]) => void;
    getResource: (id: number) => Resource | undefined;
}

export const useResourcesStore = create<ResourcesStore>((set, get) => ({
    resources: [],
    setResources: (resources: Resource[]) => {
        set({ resources });
    },
    getResource: (id: number) => {
        const resource = get().resources.find((r) => r.id === id);
        return resource;
    },
}));
