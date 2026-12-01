import type { Aviso } from "../data/entities/aviso";
import { authenticated } from "./django";

type Notificacao = {
    id: number;
    titulo: string;
    mensagem: string;
    criada_em: string;
    lida: boolean;
};

const endpoint = "/ensalamento/notificacoes/";

export async function buscarAvisos(): Promise<Aviso[]> {
    const avisos = await authenticated<Notificacao[]>(endpoint);
    return avisos.map(({ id, titulo, mensagem, criada_em, lida }) => ({ id, titulo, mensagem, criadoEm: criada_em, lido: lida }));
}

export async function marcarAvisoComoLido(id: number): Promise<void> {
    await authenticated(`${endpoint}${id}/lida/`, undefined, "PATCH");
}
