import { create } from "zustand";

// Registra e apaga usuário da memória local.
export type UserRole = "PROFESSOR" | "COORDENADOR" | "ADMINISTRADOR";

export interface User {
    id: number;
    nome: string;
    email?: string;
    tipo: UserRole;
}

export interface UserProfessor extends User {
    professor?: {
        id: number;
        email: string;
    };
}

export type SystemUser = User | UserProfessor;

interface AuthStore {
    user: SystemUser | null;
    access: string | null;
    refresh: string | null;
    login: (token: string, refresh: string) => void;
    setUser: (user: SystemUser) => void;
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
    setUser: (user: SystemUser) => set({ user }),
    logout: () => {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        set({ user: null, access: null, refresh: null });
    },
}));
