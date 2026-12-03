import { AllocationForm } from "@/components/allocation.form";
import { HomeCalendar } from "@/components/home.calendar";
import { InputSelect } from "@/components/input.select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
    Pagination,
    PaginationContent,
    PaginationItem,
    PaginationNext,
    PaginationPrevious,
} from "@/components/ui/pagination";
import { toast } from "@/components/ui/toast";
import { useClassrooms } from "@/hooks/classroom.hook";
import { useCourses } from "@/hooks/courses.hook";
import { useSemesters } from "@/hooks/semesters.hook";
import type { Allocation } from "@/services/allocations";
import { usePageHeaderStore } from "@/stores/header.store";
import { ALL, type CalendarFilters } from "@/utils/calendar.filters";
import { Calendar, formatDateRange } from "@/utils/date";
import { useEffect, useMemo, useState } from "react";

type FormState = { mode: "new" } | { mode: "swap"; allocation: Allocation } | null;

function currentSemesterLabel(date: Date) {
    return `${date.getFullYear()}.${date.getMonth() < 6 ? 1 : 2}`;
}

export function HomePage() {
    const setPageHeader = usePageHeaderStore((s) => s.setPageHeader);
    const resetPageHeader = usePageHeaderStore((s) => s.resetPageHeader);
    const [currentDate, setCurrentDate] = useState(() => new Date());
    const [bloco, setBloco] = useState(ALL);
    const [curso, setCurso] = useState(ALL);
    const [semestreEscolhido, setSemestreEscolhido] = useState<string | null>(null);
    const [form, setForm] = useState<FormState>(null);

    const { data: dataCourses } = useCourses();
    const { data: dataSemesters } = useSemesters();
    const { data: dataClassrooms } = useClassrooms();

    const blocks = useMemo(() => {
        const unique = [...new Set((dataClassrooms ?? []).map((room) => room.bloco?.trim()).filter(Boolean))].sort();
        return [{ label: "Todos", value: ALL }, ...unique.map((b) => ({ label: b as string, value: b as string }))];
    }, [dataClassrooms]);

    const courses = useMemo(
        () => [
            { label: "Todos", value: ALL },
            ...(dataCourses ?? []).map((c) => ({ label: c.sigla || c.nome, value: c.sigla || c.nome })),
        ],
        [dataCourses]
    );

    const semesters = useMemo(
        () => [
            { label: "Todos", value: ALL },
            ...(dataSemesters ?? []).map((s) => ({ label: `${s.ano}.${s.periodo}`, value: `${s.ano}.${s.periodo}` })),
        ],
        [dataSemesters]
    );

    // Sem escolha do usuário: semestre vigente, se cadastrado; senão, todos.
    const semestre = useMemo(() => {
        if (semestreEscolhido) return semestreEscolhido;
        const atual = currentSemesterLabel(currentDate);
        return semesters.some((s) => s.value === atual) ? atual : ALL;
    }, [semestreEscolhido, semesters, currentDate]);

    const filters: CalendarFilters = { bloco, curso, semestre };

    useEffect(() => {
        let timeoutId: number;

        const scheduleMidnightUpdate = () => {
            const now = new Date();
            const nextMidnight = new Date(now);
            nextMidnight.setHours(24, 0, 0, 0);

            timeoutId = window.setTimeout(() => {
                setCurrentDate(new Date());
                scheduleMidnightUpdate();
            }, nextMidnight.getTime() - now.getTime());
        };

        scheduleMidnightUpdate();
        return () => window.clearTimeout(timeoutId);
    }, []);

    useEffect(() => {
        setPageHeader({
            shortTitle: "Ensalamento",
            spanTitle: " semanal",
            shortDescription: semestre === ALL ? "Todos os semestres" : `Semestre ${semestre}`,
            spanDescription: " · alocação de turmas por dia e horário",
        });

        return () => {
            resetPageHeader();
        };
    }, [setPageHeader, resetPageHeader, semestre]);

    const handleChangeWeek = (direction: number) => {
        setCurrentDate((prev) => new Calendar(prev).changeWeek(direction));
    };

    const calendar = new Calendar(currentDate);
    const rangeLabel = formatDateRange(calendar.daysOfWeek[0], calendar.daysOfWeek.at(-1)!);

    return (
        <div className="flex min-w-0 flex-1 flex-col pb-20 sm:pb-0">
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="grid grid-cols-3 gap-2 sm:contents">
                    <InputSelect label="Bloco:" items={blocks} value={bloco} onValueChange={setBloco} />
                    <InputSelect label="Curso:" items={courses} value={curso} onValueChange={setCurso} />
                    <InputSelect
                        label="Semestre:"
                        items={semesters}
                        value={semestre}
                        onValueChange={setSemestreEscolhido}
                    />
                </div>
                <Pagination className="mx-auto w-auto sm:mx-0 sm:ml-5">
                    <PaginationContent>
                        <PaginationItem>
                            <PaginationPrevious
                                onClick={() => handleChangeWeek(-1)}
                                className="border-paragrafo/50 flex h-fit cursor-pointer items-center justify-center rounded-full bg-white p-2.5!"
                            />
                        </PaginationItem>
                        <span className="px-2 text-sm font-bold">{rangeLabel}</span>
                        <PaginationItem>
                            <PaginationNext
                                onClick={() => handleChangeWeek(1)}
                                className="border-paragrafo/50 flex h-fit cursor-pointer items-center justify-center rounded-full bg-white p-2.5!"
                            />
                        </PaginationItem>
                    </PaginationContent>
                </Pagination>
                <Button
                    className="bg-green-nassau fixed right-4 bottom-5 z-30 h-12 w-auto rounded-full px-5 font-bold shadow-lg sm:static sm:ml-auto sm:h-11 sm:w-full sm:max-w-45 sm:rounded-lg sm:shadow-none"
                    onClick={() => setForm({ mode: "new" })}
                >
                    Nova Alocação
                </Button>
            </div>

            <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
                <DialogContent>
                    {form && (
                        <>
                            <DialogTitle>
                                {form.mode === "swap" ? `Trocar ${form.allocation.disciplina.nome}` : "Nova alocação"}
                            </DialogTitle>
                            <DialogDescription>
                                {form.mode === "swap"
                                    ? "Escolha a nova sala e/ou o novo horário e informe o motivo da troca."
                                    : "Preencha os dados para alocar a aula. Conflitos são validados ao salvar."}
                            </DialogDescription>
                            <AllocationForm
                                key={form.mode === "swap" ? form.allocation.id : "new"}
                                allocation={form.mode === "swap" ? form.allocation : undefined}
                                onClose={() => setForm(null)}
                                onSaved={(message) => {
                                    toast.add({ title: message, type: "success" });
                                    setForm(null);
                                }}
                            />
                        </>
                    )}
                </DialogContent>
            </Dialog>

            <HomeCalendar
                currentDate={currentDate}
                filters={filters}
                onCreate={() => setForm({ mode: "new" })}
                onSwap={(allocation) => setForm({ mode: "swap", allocation })}
            />
        </div>
    );
}
