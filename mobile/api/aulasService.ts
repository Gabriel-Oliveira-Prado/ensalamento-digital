import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Aula } from "../data/entities/aula";
import { formatarHora, paraISO } from "../data/formatacao";
import { ApiError, authenticated } from "./django";
import { mapSala, type ApiSala } from "./salasService";

type ApiAlocacao = {
    id: number;
    horario: { dia_semana: number; hora_inicio: string; hora_fim: string };
    semestre: { ano: number; periodo: number; data_inicio: string | null; data_fim: string | null };
    disciplina: { nome: string };
    sala: ApiSala | null;
    turma: { id: number; periodo: number; qtd_aluno: number | null; curso: { nome: string } } | null;
};

const chaveCache = (professor: number, mes: string) =>
    `django:aulas:${process.env.EXPO_PUBLIC_API_URL}:${professor}:${mes}`;

function aulasDoMes(alocacoes: ApiAlocacao[], mes: string): Aula[] {
    const [ano, numeroMes] = mes.split("-").map(Number);
    const dias = new Date(ano, numeroMes, 0).getDate();
    const aulas: Aula[] = [];
    for (let dia = 1; dia <= dias; dia++) {
        const data = new Date(ano, numeroMes - 1, dia);
        const iso = paraISO(data);
        for (const { id, horario, semestre, disciplina, turma, sala } of alocacoes) {
            if (horario.dia_semana !== (data.getDay() || 7)) continue;
            if (semestre.data_inicio && iso < semestre.data_inicio) continue;
            if (semestre.data_fim && iso > semestre.data_fim) continue;
            if (!semestre.data_inicio && !semestre.data_fim &&
                (semestre.ano !== ano || semestre.periodo !== (numeroMes <= 6 ? 1 : 2))) continue;
            aulas.push({
                id: String(id),
                disciplina: disciplina.nome,
                turma: turma ? { id: turma.id, nome: `${turma.curso.nome} · ${turma.periodo}º período`, qtd_alunos: turma.qtd_aluno } : null,
                sala: sala ? mapSala(sala) : null,
                horaInicio: formatarHora(horario.hora_inicio),
                horaFim: formatarHora(horario.hora_fim),
                data: iso,
                cor: "#9b1616ff",
            });
        }
    }
    return aulas.sort((a, b) => a.data.localeCompare(b.data) || a.horaInicio.localeCompare(b.horaInicio));
}

export async function buscarAulasDoMes(professor: number | undefined, mes: string, onOffline?: () => void): Promise<Aula[]> {
    if (professor === undefined) throw new Error("Professor não identificado.");
    const chave = chaveCache(professor, mes);
    let alocacoes;
    try {
        alocacoes = await authenticated<ApiAlocacao[]>("/ensalamento/alocacoes/");
    } catch (error) {
        if (!(error instanceof ApiError) || error.status >= 500) {
            const cache = await AsyncStorage.getItem(chave);
            if (cache) {
                onOffline?.();
                return JSON.parse(cache) as Aula[];
            }
        }
        throw error;
    }
    const aulas = aulasDoMes(alocacoes, mes);
    await AsyncStorage.setItem(chave, JSON.stringify(aulas)).catch(() => undefined);
    return aulas;
}
