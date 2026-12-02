import { create } from "zustand";

// Registra e apaga usuário da memória local.
export type UserRole = "PROFESSOR" | "COORDENADOR" | "ADMINISTRADOR";

export type User = {
    id: number;
    email: string;
    nome: string;
    tipo: UserRole;
};

interface AuthStore {
    user: User | null;
    access: string | null;
    refresh: string | null;
    login: (token: string, refresh: string) => void;
    setUser: (user: User) => void;
    logout: () => void;
}

const currentAccess = localStorage.getItem("access");
const currentRefresh = localStorage.getItem("refresh");

export const useAuthStore = create<AuthStore>((set) => ({
    user: null,
    access: currentAccess || null,
    refresh: currentRefresh || null,
    login: (access, refresh) => {
        localStorage.setItem("access", access);
        localStorage.setItem("refresh", refresh);
        set({ access, refresh });
    },
    setUser: (user: User) => set({ user }),
    logout: () => {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        set({ user: null, access: null, refresh: null });
    },
}));
