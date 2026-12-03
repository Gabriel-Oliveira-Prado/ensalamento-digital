import logo from "@/assets/dark.svg";
import { publicApi } from "@/services/api";
import { isAxiosError } from "axios";
import { LogIn, Minimize, Moon, Sun, Tv } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

type Situacao = "agendada" | "encerrada" | "em_andamento" | "proxima";

interface Aula {
    id: number;
    hora_inicio: string;
    hora_fim: string;
    sala: string;
    disciplina: string;
    professor: string;
    turma: string;
    situacao: Situacao;
}

interface PainelResponse {
    data: string;
    atualizado_em: string;
    aulas: Aula[];
}

const situacoes: Record<Situacao, { texto: string; estilo: string; linha: string }> = {
    agendada: {
        texto: "Agendada",
        estilo: "bg-sky-nassau/15 text-sky-nassau dark:bg-sky-nassau/50 dark:text-white",
        linha: "border-l-transparent",
    },
    encerrada: {
        texto: "Encerrada",
        estilo: "bg-slate-200 text-slate-700",
        linha: "border-l-transparent opacity-55",
    },
    em_andamento: {
        texto: "Em andamento",
        estilo: "bg-green-nassau text-white",
        linha: "border-l-green-nassau bg-green-nassau/10 dark:bg-green-nassau/25",
    },
    proxima: {
        texto: "Próxima",
        estilo: "bg-gold-nassau text-black-nassau",
        linha: "border-l-gold-nassau bg-gold-nassau/15",
    },
};

const situacaoDesconhecida = {
    texto: "—",
    estilo: "bg-slate-200 text-slate-700",
    linha: "border-l-transparent",
};

function obterDataAtual(): string {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");

    return `${ano}-${mes}-${dia}`;
}

function mensagemDeErro(error: unknown): string {
    if (isAxiosError(error)) {
        if (!error.response) {
            return "Sem conexão com o servidor. Verifique sua internet; o servidor pode estar iniciando.";
        }

        const detalhe = error.response.data?.detalhe ?? error.response.data?.detail;

        if (typeof detalhe === "string") {
            return detalhe;
        }

        if (error.response.status >= 500) {
            return "O servidor está indisponível no momento. Tente novamente em instantes.";
        }
    }

    return "Não foi possível carregar o painel.";
}

type Tema = "claro" | "escuro";

const CHAVE_TEMA = "painel-tema";

function temaInicial(): Tema {
    try {
        const salvo = localStorage.getItem(CHAVE_TEMA);
        if (salvo === "claro" || salvo === "escuro") return salvo;
    } catch {
        /* armazenamento indisponível: usa o padrão */
    }

    return "escuro";
}

// Endereço /painel?tv=1 abre direto no modo TV (útil para favoritar na TV).
const abrirEmModoTv = () => new URLSearchParams(window.location.search).get("tv") === "1";

const normalizar = (texto: string) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const horaAgora = (data: Date) => data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function PainelTvPage() {
    const [painel, setPainel] = useState<PainelResponse | null>(null);
    const [data, setData] = useState(obterDataAtual);
    const [busca, setBusca] = useState("");
    const [somenteAtivas, setSomenteAtivas] = useState(false);
    const [erro, setErro] = useState("");
    const [carregando, setCarregando] = useState(true);
    const [online, setOnline] = useState(() => navigator.onLine);
    const [tema, setTema] = useState<Tema>(temaInicial);
    const [modoTv, setModoTv] = useState(abrirEmModoTv);
    const [agora, setAgora] = useState(() => new Date());
    const requisicaoAtual = useRef<AbortController | null>(null);
    const ultimoHoje = useRef(obterDataAtual());
    const areaLista = useRef<HTMLDivElement | null>(null);
    const tvPorUrl = useRef(abrirEmModoTv());

    const alternarTema = () => {
        const proximo: Tema = tema === "escuro" ? "claro" : "escuro";
        setTema(proximo);

        try {
            localStorage.setItem(CHAVE_TEMA, proximo);
        } catch {
            /* sem persistência: vale só nesta visita */
        }
    };

    const entrarModoTv = () => {
        setModoTv(true);
        document.documentElement.requestFullscreen?.().catch(() => undefined);
    };

    const sairModoTv = () => {
        setModoTv(false);
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };

    const carregarPainel = useCallback(async () => {
        requisicaoAtual.current?.abort();
        const controller = new AbortController();
        requisicaoAtual.current = controller;
        setCarregando(true);

        try {
            const resposta = await publicApi.get<PainelResponse>("/ensalamento/painel/", {
                params: { data },
                signal: controller.signal,
            });

            if (controller.signal.aborted) return;

            setPainel(resposta.data);
            setErro("");
        } catch (error) {
            if (controller.signal.aborted) return;

            console.error("Erro ao carregar painel:", error);
            setErro(mensagemDeErro(error));
        } finally {
            if (requisicaoAtual.current === controller) {
                requisicaoAtual.current = null;
                setCarregando(false);
            }
        }
    }, [data]);

    useEffect(() => {
        const cargaInicial = window.setTimeout(() => void carregarPainel(), 0);
        const intervalo = window.setInterval(() => void carregarPainel(), 30000);
        const aoVoltarOnline = () => {
            setOnline(true);
            void carregarPainel();
        };
        const aoFicarOffline = () => setOnline(false);
        const aoVoltarParaAba = () => {
            if (document.visibilityState === "visible") void carregarPainel();
        };

        window.addEventListener("online", aoVoltarOnline);
        window.addEventListener("offline", aoFicarOffline);
        document.addEventListener("visibilitychange", aoVoltarParaAba);

        return () => {
            window.clearTimeout(cargaInicial);
            window.clearInterval(intervalo);
            window.removeEventListener("online", aoVoltarOnline);
            window.removeEventListener("offline", aoFicarOffline);
            document.removeEventListener("visibilitychange", aoVoltarParaAba);
            requisicaoAtual.current?.abort();
            requisicaoAtual.current = null;
        };
    }, [carregarPainel]);

    // Relógio e virada do dia: painel deixado aberto (TV) passa a mostrar o dia novo,
    // desde que o usuário não tenha escolhido outra data manualmente.
    useEffect(() => {
        const tick = window.setInterval(() => {
            setAgora(new Date());

            const hoje = obterDataAtual();
            const anterior = ultimoHoje.current;

            if (hoje === anterior) return;

            ultimoHoje.current = hoje;
            setData((atual) => (atual === anterior ? hoje : atual));
        }, 15000);

        return () => window.clearInterval(tick);
    }, []);

    // Escala fluida: o painel inteiro cresce com a tela (Full HD, 4K), e mais ainda no modo TV.
    useEffect(() => {
        const raiz = document.documentElement;
        const anterior = raiz.style.fontSize;

        raiz.style.fontSize = modoTv ? "clamp(18px, 1.3vw, 60px)" : "clamp(16px, 0.95vw, 44px)";

        return () => {
            raiz.style.fontSize = anterior;
        };
    }, [modoTv]);

    // Esc (ou botão do navegador) sai da tela cheia: sai do modo TV, exceto se veio por ?tv=1.
    useEffect(() => {
        const aoMudarTelaCheia = () => {
            if (!document.fullscreenElement && !tvPorUrl.current) setModoTv(false);
        };

        document.addEventListener("fullscreenchange", aoMudarTelaCheia);
        return () => document.removeEventListener("fullscreenchange", aoMudarTelaCheia);
    }, []);

    const aulasFiltradas = useMemo(() => {
        if (!painel) return [];

        const termo = normalizar(busca.trim());

        return painel.aulas.filter((aula) => {
            if (somenteAtivas && aula.situacao !== "em_andamento" && aula.situacao !== "proxima") {
                return false;
            }

            if (!termo) return true;

            return normalizar(`${aula.sala} ${aula.disciplina} ${aula.professor} ${aula.turma}`).includes(termo);
        });
    }, [painel, busca, somenteAtivas]);

    // Modo TV: se a lista não cabe na tela, "folheia" sozinha de tempos em tempos.
    useEffect(() => {
        if (!modoTv) return;

        const passo = window.setInterval(() => {
            const area = areaLista.current;
            if (!area || area.scrollHeight <= area.clientHeight + 4) return;

            const noFim = area.scrollTop + area.clientHeight >= area.scrollHeight - 4;
            area.scrollTo({ top: noFim ? 0 : area.scrollTop + area.clientHeight * 0.8, behavior: "smooth" });
        }, 9000);

        return () => window.clearInterval(passo);
    }, [modoTv, aulasFiltradas.length]);

    const resumo = useMemo(() => {
        const aulas = painel?.aulas ?? [];

        return {
            total: aulas.length,
            andamento: aulas.filter((aula) => aula.situacao === "em_andamento").length,
            proximas: aulas.filter((aula) => aula.situacao === "proxima").length,
        };
    }, [painel]);

    const dataFormatada = data
        ? new Date(`${data}T12:00:00`).toLocaleDateString("pt-BR", {
              weekday: "long",
              day: "2-digit",
              month: "long",
              year: "numeric",
          })
        : "";

    const atualizado = painel?.atualizado_em ? horaAgora(new Date(painel.atualizado_em)) : "--:--";
    const temAulas = Boolean(painel && painel.aulas.length > 0);

    return (
        <div className={tema === "escuro" ? "dark" : ""}>
            <main
                className={`bg-foreground-nassau text-black-nassau flex flex-col dark:bg-[#0b1430] dark:text-white ${
                    modoTv ? "h-dvh overflow-hidden" : "min-h-dvh"
                }`}
            >
                <header className="bg-blue-nassau border-b-gold-nassau flex flex-wrap items-end justify-between gap-4 border-b-4 px-4 py-4 text-white sm:px-6 md:gap-6 md:px-10 md:py-6">
                    <div className="min-w-0">
                        <img src={logo} alt="Uninassau" className="mb-3 w-40 md:w-56" />
                        <div className="bg-red-nassau mb-3 h-1 w-14 rounded-full" />

                        <h1 className="text-3xl font-bold md:text-5xl">Painel de aulas</h1>

                        <p className="mt-1 text-base text-white/80 first-letter:uppercase sm:text-lg">
                            {dataFormatada}
                        </p>
                    </div>

                    <div className="flex w-full flex-wrap items-end justify-between gap-4 sm:w-auto sm:justify-end sm:gap-6">
                        <div className="text-right">
                            <p className="text-xs tracking-widest text-white/70 uppercase">Agora</p>
                            <p className="text-gold-nassau text-4xl leading-none font-bold tabular-nums md:text-6xl">
                                {horaAgora(agora)}
                            </p>
                        </div>

                        <div className="flex items-end gap-2">
                            {!modoTv && (
                                <div className="flex flex-col gap-1">
                                    <label htmlFor="data-painel" className="text-sm text-white/80">
                                        Consultar data
                                    </label>

                                    <input
                                        id="data-painel"
                                        type="date"
                                        value={data}
                                        onChange={(event) => {
                                            if (!event.target.value) return;
                                            setPainel(null);
                                            setErro("");
                                            setData(event.target.value);
                                        }}
                                        className="text-black-nassau h-12 rounded-lg border border-white/30 bg-white px-3 scheme-light"
                                    />
                                </div>
                            )}

                            {!modoTv && (
                                <Link
                                    to="/admin/auth"
                                    aria-label="Área da coordenação (entrar)"
                                    title="Área da coordenação"
                                    className="flex size-12 shrink-0 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
                                >
                                    <LogIn className="size-5" />
                                </Link>
                            )}

                            <button
                                type="button"
                                onClick={alternarTema}
                                aria-label={tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"}
                                title={tema === "escuro" ? "Tema claro" : "Tema escuro"}
                                className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-white/30 bg-white/10 text-white hover:bg-white/20"
                            >
                                {tema === "escuro" ? <Sun className="size-5" /> : <Moon className="size-5" />}
                            </button>

                            <button
                                type="button"
                                onClick={modoTv ? sairModoTv : entrarModoTv}
                                aria-label={modoTv ? "Sair do modo TV" : "Entrar no modo TV (tela cheia)"}
                                title={modoTv ? "Sair do modo TV" : "Modo TV (tela cheia)"}
                                className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-white/30 bg-white/10 text-white hover:bg-white/20"
                            >
                                {modoTv ? <Minimize className="size-5" /> : <Tv className="size-5" />}
                            </button>
                        </div>
                    </div>
                </header>

                <div className="flex min-h-0 flex-1 flex-col px-4 py-5 sm:px-6 md:px-10">
                    {!online && (
                        <div
                            role="status"
                            className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-500 dark:bg-amber-950 dark:text-amber-200"
                        >
                            Você está offline. Exibindo os últimos dados carregados.
                        </div>
                    )}

                    {erro && (
                        <div
                            role="alert"
                            className="mb-4 rounded-lg border border-red-300 bg-red-50 p-4 text-red-800 dark:border-red-500 dark:bg-red-950 dark:text-red-200"
                        >
                            <p>{erro}</p>

                            <button
                                type="button"
                                onClick={() => void carregarPainel()}
                                className="mt-2 font-bold underline"
                            >
                                Tentar novamente
                            </button>
                        </div>
                    )}

                    {temAulas && (
                        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm font-semibold">
                            <span className="bg-green-nassau rounded-full px-4 py-1.5 text-white">
                                {resumo.andamento} em andamento
                            </span>
                            <span className="bg-gold-nassau text-black-nassau rounded-full px-4 py-1.5">
                                {resumo.proximas} {resumo.proximas === 1 ? "próxima" : "próximas"}
                            </span>
                            <span className="bg-blue-nassau/10 text-blue-nassau rounded-full px-4 py-1.5 dark:bg-white/10 dark:text-white">
                                {resumo.total} {resumo.total === 1 ? "aula" : "aulas"} no dia
                            </span>
                        </div>
                    )}

                    {temAulas && !modoTv && (
                        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                            <div className="flex-1">
                                <label htmlFor="busca-painel" className="sr-only">
                                    Buscar por sala, disciplina, professor ou turma
                                </label>

                                <input
                                    id="busca-painel"
                                    type="search"
                                    value={busca}
                                    onChange={(event) => setBusca(event.target.value)}
                                    placeholder="Buscar aula, sala ou professor"
                                    className="dark:border-sky-nassau/60 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 placeholder:text-slate-500 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400"
                                />
                            </div>

                            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                                <input
                                    type="checkbox"
                                    checked={somenteAtivas}
                                    onChange={(event) => setSomenteAtivas(event.target.checked)}
                                    className="accent-green-nassau size-5"
                                />
                                Só em andamento e próximas
                            </label>
                        </div>
                    )}

                    {carregando && !painel ? (
                        <p role="status" className="py-16 text-center text-xl text-slate-600 dark:text-slate-300">
                            Carregando aulas...
                        </p>
                    ) : aulasFiltradas.length > 0 ? (
                        <>
                            {/* Celular: cards empilhados */}
                            <ul className="space-y-3 md:hidden">
                                {aulasFiltradas.map((aula) => {
                                    const situacao = situacoes[aula.situacao] ?? situacaoDesconhecida;

                                    return (
                                        <li
                                            key={aula.id}
                                            className={`dark:border-sky-nassau/50 dark:bg-blue-nassau/40 rounded-xl border border-l-4 border-slate-300 bg-white p-4 ${situacao.linha}`}
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <p className="text-blue-nassau dark:text-gold-nassau font-bold">
                                                    {aula.hora_inicio} – {aula.hora_fim}
                                                </p>

                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap ${situacao.estilo}`}
                                                >
                                                    {situacao.texto}
                                                </span>
                                            </div>

                                            <p className="mt-2 text-lg font-semibold">{aula.disciplina}</p>
                                            <p className="text-sm text-slate-600 dark:text-slate-300">
                                                {aula.professor}
                                            </p>

                                            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                                                <dt className="text-slate-500 dark:text-slate-400">Sala</dt>
                                                <dd className="font-bold">{aula.sala}</dd>
                                                <dt className="text-slate-500 dark:text-slate-400">Turma</dt>
                                                <dd>{aula.turma}</dd>
                                            </dl>
                                        </li>
                                    );
                                })}
                            </ul>

                            {/* Tablet, desktop e TV: tabela */}
                            <div
                                ref={areaLista}
                                className={`dark:border-sky-nassau/50 hidden rounded-xl border border-slate-300 md:block ${
                                    modoTv ? "min-h-0 flex-1 overflow-y-auto" : "overflow-clip"
                                }`}
                            >
                                <table className="w-full border-collapse text-left">
                                    <thead className="bg-blue-nassau sticky top-0 z-10 text-xs tracking-wider text-white uppercase">
                                        <tr>
                                            <th className="px-5 py-3.5">Horário</th>
                                            <th className="px-5 py-3.5">Sala</th>
                                            <th className="px-5 py-3.5">Disciplina / Professor</th>
                                            <th className="px-5 py-3.5">Turma</th>
                                            <th className="px-5 py-3.5">Situação</th>
                                        </tr>
                                    </thead>

                                    <tbody className="dark:divide-sky-nassau/30 divide-y divide-slate-200">
                                        {aulasFiltradas.map((aula) => {
                                            const situacao = situacoes[aula.situacao] ?? situacaoDesconhecida;

                                            return (
                                                <tr key={aula.id} className={`border-l-4 ${situacao.linha}`}>
                                                    <td className="text-blue-nassau dark:text-gold-nassau px-5 py-4 text-lg font-bold whitespace-nowrap tabular-nums">
                                                        {aula.hora_inicio} – {aula.hora_fim}
                                                    </td>
                                                    <td className="px-5 py-4">
                                                        <span className="bg-blue-nassau dark:bg-gold-nassau dark:text-black-nassau inline-block rounded-lg px-3 py-1 text-lg font-bold whitespace-nowrap text-white">
                                                            {aula.sala}
                                                        </span>
                                                    </td>
                                                    <td className="px-5 py-4">
                                                        <p className="text-lg font-semibold">{aula.disciplina}</p>
                                                        <p className="text-sm text-slate-600 dark:text-slate-300">
                                                            {aula.professor}
                                                        </p>
                                                    </td>
                                                    <td className="px-5 py-4 text-slate-700 dark:text-slate-200">
                                                        {aula.turma}
                                                    </td>
                                                    <td className="px-5 py-4">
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
                        </>
                    ) : (
                        !erro &&
                        painel && (
                            <div className="dark:border-sky-nassau/50 dark:bg-blue-nassau/40 rounded-xl border border-slate-300 bg-white px-6 py-16 text-center md:py-20">
                                <h2 className="text-2xl font-bold">Nenhuma aula encontrada</h2>

                                <p className="mt-3 text-slate-500 dark:text-slate-400">
                                    {temAulas
                                        ? "Nenhuma aula corresponde à busca ou ao filtro."
                                        : "Não existem aulas cadastradas para esta data."}
                                </p>
                            </div>
                        )
                    )}

                    <footer className="mt-4 flex flex-wrap justify-between gap-3 text-sm text-slate-500 dark:text-slate-400">
                        <span>Atualização automática a cada 30 segundos</span>
                        <span>Última atualização: {atualizado}</span>
                    </footer>
                </div>
            </main>
        </div>
    );
}
