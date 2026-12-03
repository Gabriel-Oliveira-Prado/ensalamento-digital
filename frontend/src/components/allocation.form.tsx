import { Button } from "@/components/ui/button";
import {
    allocationsKey,
    domain,
    formatApiError,
    groupLabel,
    historyKey,
    list,
    semesterLabel,
    type Allocation,
    type Group,
    type Named,
    type Room,
    type Schedule,
    type Semester,
} from "@/services/allocations";
import { api } from "@/services/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

type Option = { id: number; label: string };
type Field = {
    name: string;
    label: string;
    options: Option[];
    optional?: boolean;
};
const days = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const names = (rows: Named[]) => rows.map(({ id, nome }) => ({ id, label: nome }));
const selectClass = "border-input h-10 w-full rounded-lg border bg-white px-3 text-sm";

export function AllocationForm({
    allocation,
    onClose,
    onSaved,
}: {
    allocation?: Allocation;
    onClose: () => void;
    onSaved: (message: string) => void;
}) {
    const client = useQueryClient();
    const [error, setError] = useState("");
    const swapping = Boolean(allocation);
    const options = useQuery({
        queryKey: ["opcoes-alocacao", swapping],
        queryFn: async ({ signal }) => {
            const [rooms, schedules, teachers, subjects, groups, semesters] = await Promise.all([
                list<Room>("salas", signal),
                list<Schedule>("horarios", signal),
                swapping ? [] : list<Named>("professores", signal),
                swapping ? [] : list<Named>("disciplinas", signal),
                swapping ? [] : list<Group>("turmas", signal),
                swapping ? [] : list<Semester>("semestres", signal),
            ]);
            return { rooms, schedules, teachers, subjects, groups, semesters };
        },
    });
    const save = useMutation({
        mutationFn: async (data: Record<string, number | string>) => {
            if (allocation) {
                return (await api.post<{ alocacao: Allocation }>(`${domain}alocacoes/${allocation.id}/trocar/`, data))
                    .data.alocacao;
            }
            return (await api.post<Allocation>(`${domain}alocacoes/`, data)).data;
        },
        onSuccess: async (item) => {
            await Promise.all([
                client.invalidateQueries({ queryKey: allocationsKey }),
                client.invalidateQueries({ queryKey: historyKey }),
            ]);
            onSaved(item.aviso_capacidade ?? (swapping ? "Troca registrada." : "Alocação cadastrada."));
        },
        onError: (failure) => setError(formatApiError(failure)),
    });

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const data: Record<string, number | string> = {};
        form.forEach((value, key) => {
            if (value) data[key] = key === "motivo" ? String(value).trim() : Number(value);
        });
        if (swapping && (!data.motivo || (!data.sala && !data.horario))) {
            setError("Informe o motivo e selecione uma nova sala ou um novo horário.");
            return;
        }
        setError("");
        save.mutate(data);
    }

    const fields: Field[] = [];
    if (options.data) {
        const { rooms, schedules, teachers, subjects, groups, semesters } = options.data;
        fields.push(
            {
                name: "horario",
                label: "Horário",
                optional: swapping,
                options: schedules
                    .filter(({ id }) => id !== allocation?.horario.id)
                    .map(({ id, dia_semana, hora_inicio, hora_fim }) => ({
                        id,
                        label: `${days[dia_semana - 1]} ${hora_inicio.slice(0, 5)}–${hora_fim.slice(0, 5)}`,
                    })),
            },
            {
                name: "sala",
                label: "Sala",
                optional: true,
                options: names(rooms.filter(({ ativa, id }) => ativa && id !== allocation?.sala?.id)),
            }
        );
        if (!swapping)
            fields.push(
                { name: "professor", label: "Professor", options: names(teachers) },
                { name: "disciplina", label: "Disciplina", options: names(subjects) },
                {
                    name: "turma",
                    label: "Turma",
                    optional: true,
                    options: groups.map((group) => ({
                        id: group.id,
                        label: groupLabel(group),
                    })),
                },
                {
                    name: "semestre",
                    label: "Semestre",
                    options: semesters.map((semester) => ({
                        id: semester.id,
                        label: semesterLabel(semester),
                    })),
                }
            );
    }

    return (
        <section aria-label={swapping ? "Trocar alocação" : "Nova alocação"}>
            {options.isPending && <p role="status">Carregando opções…</p>}
            {options.isError && (
                <button onClick={() => void options.refetch()}>Falha ao carregar opções. Tentar novamente</button>
            )}
            {options.data && (
                <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
                    {fields.map((field) => (
                        <label key={field.name} className="grid gap-1.5 text-sm font-bold">
                            {field.label}
                            <select
                                className={selectClass}
                                name={field.name}
                                required={!field.optional}
                                defaultValue=""
                            >
                                <option value="">
                                    {swapping ? "Manter atual" : field.optional ? "Sem vínculo" : "Selecione"}
                                </option>
                                {field.options.map(({ id, label }) => (
                                    <option key={id} value={id}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        </label>
                    ))}
                    {swapping && (
                        <label className="grid gap-1.5 text-sm font-bold sm:col-span-2">
                            Motivo
                            <textarea
                                name="motivo"
                                required
                                rows={3}
                                className={selectClass + " h-auto py-2 font-normal"}
                            />
                        </label>
                    )}
                    {error && (
                        <p role="alert" className="text-sm text-red-700 sm:col-span-2">
                            {error}
                        </p>
                    )}
                    <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
                        <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={save.isPending}>
                            Salvar
                        </Button>
                    </div>
                </form>
            )}
        </section>
    );
}
