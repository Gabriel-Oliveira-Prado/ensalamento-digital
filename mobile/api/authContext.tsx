import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from "react";

import type { Professor } from "../data/entities/professor";
import { setSession, type Tokens } from "./django";

export type SessaoUsuario = {
    userId: number;
    professor: Professor;
    tokens: Tokens;
};

type SessaoContextValue = {
    userId: number | null;
    professor: Professor | null;

    iniciarSessao: (sessao: SessaoUsuario) => void;

    encerrarSessao: () => void;
};


const SessaoContext = createContext<SessaoContextValue | undefined>(undefined);

export function SessaoProvider({ children }: { children: ReactNode }) {
    const [sessao, setSessao] = useState<SessaoUsuario | null>(null);

    
    const iniciarSessao = useCallback((nova: SessaoUsuario) => {
        setSession(nova.tokens, () => setSessao(null));
        setSessao(nova);
    }, []);
    const encerrarSessao = useCallback(() => {
        setSession();
        setSessao(null);
    }, []);

    
    const value = useMemo<SessaoContextValue>(
        () => ({
            userId: sessao?.userId ?? null,
            professor: sessao?.professor ?? null,
            iniciarSessao,
            encerrarSessao,
        }),
        [sessao, iniciarSessao, encerrarSessao],
    );

    return <SessaoContext.Provider value={value}>{children}</SessaoContext.Provider>;
}


export function useAuth(): SessaoContextValue {
    const contexto = useContext(SessaoContext);
    if (!contexto) {
        throw new Error("useSessao deve ser usado dentro de <SessaoProvider>");
    }
    return contexto;
}
