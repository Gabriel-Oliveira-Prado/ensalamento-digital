import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/services/api";

interface Aula {
    id: number;
    hora_inicio: string;
    hora_fim: string;
    sala: string;
    disciplina: string;
    professor: string;
    turma: string;
    situacao: "agendada" | "encerrada" | "em_andamento" | "proxima";
}

interface PainelResponse {
    data: string;
    atualizado_em: string;
    aulas: Aula[];
}

const situacoes: Record<Aula["situacao"], { texto: string; estilo: string }> = {
    agendada: {
        texto: "Agendada",
        estilo: "bg-blue-100 text-blue-800",
    },
    encerrada: {
        texto: "Encerrada",
        estilo: "bg-slate-200 text-slate-700",
    },
    em_andamento: {
        texto: "Em andamento",
        estilo: "bg-green-100 text-green-800",
    },
    proxima: {
        texto: "Próxima",
        estilo: "bg-amber-100 text-amber-800",
    },
};

function obterDataAtual(): string {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

export function PainelTvPage() {
    const [painel, setPainel] = useState<PainelResponse | null>(null);
    const [data, setData] = useState(obterDataAtual);
    const [erro, setErro] = useState("");
    const [carregando, setCarregando] = useState(true);
    const requisicaoAtual = useRef<AbortController | null>(null);

    const carregarPainel = useCallback(async () => {
        requisicaoAtual.current?.abort();
        const controller = new AbortController();
        requisicaoAtual.current = controller;
        setCarregando(true);

        try {
            const resposta = await api.get<PainelResponse>("/ensalamento/painel/", {
                params: { data },
                signal: controller.signal,
            });

            if (controller.signal.aborted) {
                return;
            }

            setPainel(resposta.data);
            setErro("");
        } catch (error) {
            if (controller.signal.aborted) {
                return;
            }

            console.error("Erro ao carregar painel:", error);

            if (error instanceof Error) {
                setErro(error.message);
            } else {
                setErro("Não foi possível carregar o painel.");
            }
        } finally {
            if (requisicaoAtual.current === controller) {
                requisicaoAtual.current = null;
                setCarregando(false);
            }
        }
    }, [data]);

    useEffect(() => {
        const cargaInicial = window.setTimeout(() => {
            void carregarPainel();
        }, 0);
        const intervalo = window.setInterval(() => {
            void carregarPainel();
        }, 30000);

        return () => {
            window.clearTimeout(cargaInicial);
            window.clearInterval(intervalo);
            requisicaoAtual.current?.abort();
            requisicaoAtual.current = null;
        };
    }, [carregarPainel]);

    const dataFormatada = data
        ? new Date(`${data}T12:00:00`).toLocaleDateString("pt-BR", {
              weekday: "long",
              day: "2-digit",
              month: "long",
              year: "numeric",
          })
        : "";

    const atualizado = painel?.atualizado_em
        ? new Date(painel.atualizado_em).toLocaleTimeString("pt-BR", {
              hour: "2-digit",
              minute: "2-digit",
          })
        : "--:--";

    return (
        <main className="min-h-screen bg-slate-950 p-6 text-white md:p-10">
            <header className="mb-10 flex flex-wrap items-center justify-between gap-6 border-b border-slate-700 pb-6">
                <div>
                    <p className="mb-2 text-sm font-semibold tracking-[0.3em] text-amber-400 uppercase">
                        Ensalamento Digital
                    </p>

                    <h1 className="text-3xl font-bold md:text-5xl">Painel de aulas</h1>

                    <p className="mt-2 text-lg text-slate-300 capitalize">{dataFormatada}</p>
                </div>

                <div className="flex flex-col gap-2">
                    <label htmlFor="data-painel" className="text-sm text-slate-300">
                        Consultar data
                    </label>

                    <input
                        id="data-painel"
                        type="date"
                        value={data}
                        onChange={(event) => {
                            setPainel(null);
                            setErro("");
                            setData(event.target.value);
                        }}
                        className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-3 text-white"
                    />
                </div>
            </header>

            {erro && (
                <div className="mb-6 rounded-lg border border-red-500 bg-red-950 p-4 text-red-200">
                    <p>{erro}</p>

                    <button type="button" onClick={() => void carregarPainel()} className="mt-2 font-bold underline">
                        Tentar novamente
                    </button>
                </div>
            )}

            {carregando && !painel ? (
                <p className="py-16 text-center text-xl text-slate-300">Carregando aulas...</p>
            ) : painel && painel.aulas.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-slate-700">
                    <table className="w-full min-w-[850px] text-left">
                        <thead className="bg-slate-800 text-sm text-slate-300 uppercase">
                            <tr>
                                <th className="px-5 py-4">Horário</th>
                                <th className="px-5 py-4">Sala</th>
                                <th className="px-5 py-4">Disciplina</th>
                                <th className="px-5 py-4">Professor</th>
                                <th className="px-5 py-4">Turma</th>
                                <th className="px-5 py-4">Situação</th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-800">
                            {painel.aulas.map((aula) => {
                                const situacao = situacoes[aula.situacao];

                                return (
                                    <tr key={aula.id} className="transition-colors hover:bg-slate-900">
                                        <td className="px-5 py-5 font-bold whitespace-nowrap text-amber-400">
                                            {aula.hora_inicio} – {aula.hora_fim}
                                        </td>

                                        <td className="px-5 py-5 font-semibold">{aula.sala}</td>

                                        <td className="px-5 py-5">{aula.disciplina}</td>

                                        <td className="px-5 py-5">{aula.professor}</td>

                                        <td className="px-5 py-5">{aula.turma}</td>

                                        <td className="px-5 py-5">
                                            <span
                                                className={`inline-block rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap ${situacao.estilo}`}
                                            >
                                                {situacao.texto}
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : (
                !erro && (
                    <div className="rounded-xl border border-slate-700 bg-slate-900 px-6 py-20 text-center">
                        <h2 className="text-2xl font-bold">Nenhuma aula encontrada</h2>

                        <p className="mt-3 text-slate-400">Não existem aulas cadastradas para esta data.</p>
                    </div>
                )
            )}

            <footer className="mt-8 flex flex-wrap justify-between gap-3 text-sm text-slate-400">
                <span>Atualização automática a cada 30 segundos</span>
                <span>Última atualização: {atualizado}</span>
            </footer>
        </main>
    );
}
