import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { api } from "@/services/api";
import { ativarPush, consultarPush, desativarPush, suportaPush, temChavePush } from "@/services/web.push";

type Aviso = {
    id: number;
    titulo: string;
    mensagem: string;
    lida: boolean;
    criada_em: string;
};

export function NotificationsPage() {
    const [avisos, setAvisos] = useState<Aviso[] | null>(null);
    const [ativo, setAtivo] = useState(false);
    const [ocupado, setOcupado] = useState(true);
    const [erro, setErro] = useState("");
    const [erroLista, setErroLista] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        api.get<Aviso[]>("/ensalamento/notificacoes/", { signal: controller.signal })
            .then(({ data }) => setAvisos(data))
            .catch(() => {
                if (!controller.signal.aborted) setErroLista(true);
            });
        consultarPush()
            .then((inscricao) => setAtivo(Boolean(inscricao)))
            .catch(() => setErro("Não foi possível consultar os avisos deste dispositivo."))
            .finally(() => setOcupado(false));
        return () => controller.abort();
    }, []);

    async function alternarPush() {
        setOcupado(true);
        setErro("");
        try {
            if (ativo) await desativarPush();
            else await ativarPush();
            setAtivo(!ativo);
        } catch {
            setErro(
                suportaPush && Notification.permission === "denied"
                    ? "Libere as notificações nas configurações do navegador."
                    : "Não foi possível alterar os avisos deste dispositivo."
            );
        } finally {
            setOcupado(false);
        }
    }

    async function marcarLida(id: number) {
        setErro("");
        try {
            await api.patch(`/ensalamento/notificacoes/${id}/lida/`);
            setAvisos((atuais) => atuais?.map((aviso) => (aviso.id === id ? { ...aviso, lida: true } : aviso)) ?? null);
        } catch {
            setErro("Não foi possível marcar o aviso como lido.");
        }
    }

    return (
        <main className="bg-background mx-auto w-full max-w-2xl space-y-4 rounded-xl p-6">
            <Link className="text-sm underline" to="/admin">
                Voltar ao painel
            </Link>
            <h1 className="text-2xl font-bold">Avisos</h1>
            {suportaPush && temChavePush ? (
                <Button disabled={ocupado} onClick={alternarPush}>
                    {ativo ? "Desativar notificações neste dispositivo" : "Ativar notificações neste dispositivo"}
                </Button>
            ) : (
                <p>Notificações push indisponíveis neste navegador ou ambiente.</p>
            )}
            {erro && <p role="alert">{erro}</p>}
            {erroLista && <p role="alert">Não foi possível carregar os avisos.</p>}
            {!erroLista && avisos === null && <p>Carregando avisos…</p>}
            {avisos?.length === 0 && <p>Nenhum aviso recebido.</p>}
            <ul className="space-y-3">
                {avisos?.map((aviso) => (
                    <li className="space-y-2 rounded-md border p-4" key={aviso.id}>
                        <h2 className="font-semibold">{aviso.titulo}</h2>
                        <p>{aviso.mensagem}</p>
                        <time className="block text-sm" dateTime={aviso.criada_em}>
                            {new Date(aviso.criada_em).toLocaleString("pt-BR")}
                        </time>
                        {!aviso.lida && (
                            <Button variant="outline" size="sm" onClick={() => marcarLida(aviso.id)}>
                                Marcar como lido
                            </Button>
                        )}
                    </li>
                ))}
            </ul>
        </main>
    );
}
