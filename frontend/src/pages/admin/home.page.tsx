import { AllocationForm } from "@/components/allocation.form";
import { HomeCalendar } from "@/components/home.calendar";
import { Button } from "@/components/ui/button";
import { allocationsKey, list, semesterLabel, type Allocation } from "@/services/allocations";
import { usePageHeaderStore } from "@/stores/header.store";
import { Calendar } from "@/utils/date";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

export function HomePage() {
    const setPageHeader = usePageHeaderStore((s) => s.setPageHeader);
    const resetPageHeader = usePageHeaderStore((s) => s.resetPageHeader);
    const [currentDate, setCurrentDate] = useState(() => new Date());
    const [form, setForm] = useState<Allocation | "create" | null>(null);
    const [message, setMessage] = useState("");
    const [block, setBlock] = useState("");
    const [course, setCourse] = useState("");
    const [semester, setSemester] = useState("");
    const query = useQuery({
        queryKey: allocationsKey,
        queryFn: ({ signal }) => list<Allocation>("alocacoes", signal),
    });

    useEffect(() => {
        setPageHeader({
            shortTitle: "Ensalamento",
            shortDescription: "Gerencie a grade de alocações.",
        });
        return () => resetPageHeader();
    }, [setPageHeader, resetPageHeader]);

    const calendar = new Calendar(currentDate);
    const allocations = query.data ?? [];
    const blocks = [...new Set(allocations.flatMap(({ sala }) => (sala?.bloco ? [sala.bloco] : [])))].sort();
    const courses = new Map(allocations.map(({ disciplina }) => [disciplina.curso.id, disciplina.curso.nome]));
    const semesters = new Map(allocations.map(({ semestre }) => [semestre.id, semesterLabel(semestre)]));
    const filtered = allocations.filter(
        (item) =>
            (!block || item.sala?.bloco === block) &&
            (!course || String(item.disciplina.curso.id) === course) &&
            (!semester || String(item.semestre.id) === semester)
    );
    const label = (date: Date) => date.toLocaleDateString("pt-BR");

    return (
        <div className="flex flex-1 flex-col">
            <div className="flex flex-wrap items-center gap-3">
                <label>
                    Bloco{" "}
                    <select value={block} onChange={(event) => setBlock(event.target.value)}>
                        <option value="">Todos</option>
                        {blocks.map((value) => (
                            <option key={value}>{value}</option>
                        ))}
                    </select>
                </label>
                <label>
                    Curso{" "}
                    <select value={course} onChange={(event) => setCourse(event.target.value)}>
                        <option value="">Todos</option>
                        {[...courses].map(([id, name]) => (
                            <option key={id} value={id}>
                                {name}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    Semestre{" "}
                    <select value={semester} onChange={(event) => setSemester(event.target.value)}>
                        <option value="">Todos</option>
                        {[...semesters].map(([id, name]) => (
                            <option key={id} value={id}>
                                {name}
                            </option>
                        ))}
                    </select>
                </label>
                <Button variant="outline" onClick={() => setCurrentDate(calendar.changeWeek(-1))}>
                    Semana anterior
                </Button>
                <span>
                    {label(calendar.daysOfWeek[0])} a {label(calendar.daysOfWeek[5])}
                </span>
                <Button variant="outline" onClick={() => setCurrentDate(calendar.changeWeek(1))}>
                    Próxima semana
                </Button>
                <Button className="ml-auto" onClick={() => setForm("create")}>
                    Nova Alocação
                </Button>
            </div>
            {message && (
                <p className="mt-2" role="status">
                    {message}
                </p>
            )}
            {form && (
                <AllocationForm
                    key={form === "create" ? form : form.id}
                    allocation={form === "create" ? undefined : form}
                    onClose={() => setForm(null)}
                    onSaved={(result) => {
                        setMessage(result);
                        setForm(null);
                    }}
                />
            )}
            {query.isPending && <p role="status">Carregando alocações…</p>}
            {query.isError && (
                <button onClick={() => void query.refetch()}>Falha ao carregar a grade. Tentar novamente</button>
            )}
            {query.data && <HomeCalendar currentDate={currentDate} allocations={filtered} onSwap={setForm} />}
        </div>
    );
}
