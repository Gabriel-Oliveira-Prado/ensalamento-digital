import type { Allocation } from "@/hooks/allocations.hook";
import type { ClassroomType } from "@/hooks/classroom.hook";
import type { HistoryRoomSummary, HistoryTurma } from "@/hooks/history.hook";
import type { SwapRequest } from "@/hooks/requests.hook";
import { normalizeTime } from "@/utils/date";

const WEEKDAY_SHORT: Record<number, string> = {
    1: "Seg",
    2: "Ter",
    3: "Qua",
    4: "Qui",
    5: "Sex",
    6: "Sáb",
};

export function formatWeekdayShort(dayOfWeek: number): string {
    return WEEKDAY_SHORT[dayOfWeek] ?? `Dia ${dayOfWeek}`;
}

export function formatTurmaShort(turma: HistoryTurma | null | undefined): string | null {
    if (!turma) return null;
    const courseCode = turma.curso.sigla?.trim() || turma.curso.nome;
    const groupSuffix =
        turma.grupo >= 1 && turma.grupo <= 26 ? String.fromCharCode(64 + turma.grupo) : String(turma.grupo);
    return `${courseCode}-${turma.periodo}${groupSuffix}`;
}

export function formatBlockLabel(bloco: string | null | undefined): string | null {
    const trimmed = bloco?.trim();
    if (!trimmed) return null;
    if (/^bloco\b/i.test(trimmed)) return trimmed;
    return `Bloco ${trimmed}`;
}

export function formatProfessorTitle(nome: string): string {
    const trimmed = nome.trim();
    if (!trimmed) return "Professor";
    if (/^prof(\.|essor|essora)\b/i.test(trimmed)) return trimmed;
    return `Prof. ${trimmed}`;
}

export function getNameInitials(nome: string): string {
    const cleaned = nome
        .trim()
        .replace(/^prof(\.|essor|essora)\s+/i, "")
        .trim();

    if (!cleaned) return "PR";

    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
        return parts[0].slice(0, 2).toUpperCase();
    }

    return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function toLocalDateKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function parseDateSafe(raw: string): { date: Date; hasTime: boolean } | null {
    if (!raw) return null;
    const dateOnlyMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnlyMatch) {
        const year = Number(dateOnlyMatch[1]);
        const month = Number(dateOnlyMatch[2]) - 1;
        const day = Number(dateOnlyMatch[3]);
        return { date: new Date(year, month, day), hasTime: false };
    }
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return null;
    return { date: parsed, hasTime: true };
}

export function formatRelativeRequestDate(raw: string, now: Date = new Date()): string {
    const parsed = parseDateSafe(raw);
    if (!parsed) return "";

    const { date, hasTime } = parsed;

    if (hasTime) {
        const diffMs = now.getTime() - date.getTime();
        if (diffMs >= 0) {
            const diffMin = Math.floor(diffMs / 60000);
            if (diffMin < 1) return "agora";
            if (diffMin < 60) return `há ${diffMin} min`;
            const diffHours = Math.floor(diffMin / 60);
            if (diffHours < 24) return `há ${diffHours} h`;
        }
    }

    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfTarget = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diffDays = Math.round((startOfToday.getTime() - startOfTarget.getTime()) / 86400000);

    if (diffDays === 0) return "Hoje";
    if (diffDays === 1) return "Ontem";
    if (diffDays > 1 && diffDays < 30) return `há ${diffDays} dias`;

    const day = String(date.getDate()).padStart(2, "0");
    const month = date.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "").toLowerCase();
    return `${day} ${month}`;
}

export function formatHistoryDateTime(isoString: string): string {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "—";

    const day = String(date.getDate()).padStart(2, "0");
    const month = date.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "").toLowerCase();
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${day} ${month} · ${hours}:${minutes}`;
}

export interface SwapValidationResult {
    kind: "ok" | "warning" | "conflict";
    label: string;
}

function schedulesOverlap(
    a: { dia_semana: number; hora_inicio: string; hora_fim: string },
    b: { dia_semana: number; hora_inicio: string; hora_fim: string }
): boolean {
    if (a.dia_semana !== b.dia_semana) return false;
    const aStart = normalizeTime(a.hora_inicio);
    const aEnd = normalizeTime(a.hora_fim);
    const bStart = normalizeTime(b.hora_inicio);
    const bEnd = normalizeTime(b.hora_fim);
    return aStart < bEnd && aEnd > bStart;
}

export function evaluateSwapRequest(
    request: SwapRequest,
    allocations: Allocation[] | undefined,
    classrooms: ClassroomType[] | undefined
): SwapValidationResult {
    const origem = request.alocacao_origem;
    const destino = request.alocacao_destino;

    const targetRoom: ClassroomType | HistoryRoomSummary | null =
        request.tipo_troca === "HORARIO"
            ? origem.sala
            : request.tipo_troca === "SALA" && destino
              ? destino.sala
              : request.sala_desejada;

    const targetSchedule = request.tipo_troca === "SALA" ? origem.horario : (destino?.horario ?? origem.horario);

    if (targetRoom && !targetRoom.ativa) {
        return {
            kind: "conflict",
            label: `${targetRoom.nome} está inativa`,
        };
    }

    const ignoredIds = new Set<number>([origem.id]);
    if (destino) ignoredIds.add(destino.id);

    if (allocations && allocations.length > 0) {
        const overlapping = allocations.filter(
            (alloc) =>
                !ignoredIds.has(alloc.id) &&
                alloc.semestre.id === origem.semestre.id &&
                schedulesOverlap(alloc.horario, targetSchedule)
        );

        if (targetRoom) {
            const roomConflict = overlapping.find((alloc) => alloc.sala?.id === targetRoom.id);
            if (roomConflict) {
                return {
                    kind: "conflict",
                    label: `${targetRoom.nome} ocupado: ${roomConflict.disciplina.nome}`,
                };
            }
        }

        if (request.tipo_troca !== "SALA") {
            const profConflict = overlapping.find((alloc) => alloc.professor.id === origem.professor.id);
            if (profConflict) {
                return {
                    kind: "conflict",
                    label: `Professor ocupado: ${profConflict.disciplina.nome}`,
                };
            }

            if (origem.turma) {
                const turmaConflict = overlapping.find((alloc) => alloc.turma?.id === origem.turma?.id);
                if (turmaConflict) {
                    return {
                        kind: "conflict",
                        label: `Turma ocupada: ${turmaConflict.disciplina.nome}`,
                    };
                }
            }
        }

        if (destino) {
            const destTargetRoom = request.tipo_troca === "SALA" ? origem.sala : destino.sala;
            const destTargetSchedule = request.tipo_troca === "SALA" ? destino.horario : origem.horario;

            if (destTargetRoom && !destTargetRoom.ativa) {
                return {
                    kind: "conflict",
                    label: `${destTargetRoom.nome} está inativa`,
                };
            }

            const destOverlapping = allocations.filter(
                (alloc) =>
                    !ignoredIds.has(alloc.id) &&
                    alloc.semestre.id === destino.semestre.id &&
                    schedulesOverlap(alloc.horario, destTargetSchedule)
            );

            if (destTargetRoom) {
                const destRoomConflict = destOverlapping.find((alloc) => alloc.sala?.id === destTargetRoom.id);
                if (destRoomConflict) {
                    return {
                        kind: "conflict",
                        label: `${destTargetRoom.nome} ocupado: ${destRoomConflict.disciplina.nome}`,
                    };
                }
            }
        }
    }

    if (targetRoom && classrooms && origem.disciplina.recursos.length > 0) {
        const fullRoom = classrooms.find((room) => room.id === targetRoom.id);
        if (fullRoom) {
            const availableIds = new Set(fullRoom.recursos.map((r) => r.id));
            const missing = origem.disciplina.recursos
                .filter((reqRes) => !availableIds.has(reqRes.id))
                .map((reqRes) => reqRes.nome);

            if (missing.length > 0) {
                return {
                    kind: "conflict",
                    label: `Sem recurso: ${missing.join(", ")}`,
                };
            }
        }
    }

    const studentsCount = origem.turma?.qtd_aluno;
    if (studentsCount != null && targetRoom && studentsCount > targetRoom.capacidade) {
        return {
            kind: "warning",
            label: `Capacidade ${targetRoom.capacidade} para ${studentsCount} alunos (aviso)`,
        };
    }

    return {
        kind: "ok",
        label: "Sem conflito",
    };
}
