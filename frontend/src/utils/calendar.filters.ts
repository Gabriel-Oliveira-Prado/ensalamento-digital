export interface CalendarFilters {
    bloco: string;
    curso: string;
    semestre: string;
}

export const ALL = "all";

export function matchesFilters(
    allocation: {
        sala: { bloco?: string | null } | null;
        semestre: { ano: number; periodo: number };
        turma: { curso: { sigla: string | null; nome: string } } | null;
        disciplina: { curso?: { sigla: string | null; nome: string } | null };
    },
    { bloco, curso, semestre }: CalendarFilters
) {
    if (bloco !== ALL && (allocation.sala?.bloco ?? "") !== bloco) return false;
    if (semestre !== ALL && `${allocation.semestre.ano}.${allocation.semestre.periodo}` !== semestre) return false;
    if (curso !== ALL) {
        const c = allocation.turma?.curso ?? allocation.disciplina.curso;
        if (!c || (c.sigla || c.nome) !== curso) return false;
    }
    return true;
}
