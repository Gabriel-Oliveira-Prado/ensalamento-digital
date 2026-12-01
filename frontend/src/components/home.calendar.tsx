import type { Allocation } from "@/services/allocations";
import { Calendar } from "@/utils/date";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

function occursOn(allocation: Allocation, date: Date, weekday: number) {
    if (allocation.horario.dia_semana !== weekday) return false;
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const iso = `${year}-${String(month).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const { data_inicio, data_fim, ano, periodo } = allocation.semestre;
    if (data_inicio || data_fim) {
        return (!data_inicio || iso >= data_inicio) && (!data_fim || iso <= data_fim);
    }
    return year === ano && periodo === (month <= 6 ? 1 : 2);
}

export function HomeCalendar({
    currentDate,
    allocations,
    onSwap,
}: {
    currentDate: Date;
    allocations: Allocation[];
    onSwap: (allocation: Allocation) => void;
}) {
    const calendar = new Calendar(currentDate);
    return (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
            {calendar.daysOfWeek.map((date, index) => {
                const lessons = allocations
                    .filter((item) => occursOn(item, date, index + 1))
                    .sort((a, b) => a.horario.hora_inicio.localeCompare(b.horario.hora_inicio));
                return (
                    <section className="space-y-2" key={date.toDateString()}>
                        <h2 className="rounded border bg-white p-2 font-bold">
                            {date.toLocaleDateString("pt-BR", {
                                weekday: "short",
                                day: "numeric",
                                month: "numeric",
                            })}
                        </h2>
                        {lessons.length === 0 && <p className="text-apoio p-2 text-sm">Sem alocações</p>}
                        {lessons.map((item) => (
                            <Card key={item.id} className="bg-white">
                                <CardHeader>
                                    <CardTitle>{item.disciplina.nome}</CardTitle>
                                    <CardDescription>{item.professor.nome}</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    <p>
                                        {item.horario.hora_inicio.slice(0, 5)}–{item.horario.hora_fim.slice(0, 5)}
                                    </p>
                                    <p>
                                        {item.sala?.nome ?? "Sem sala"}
                                        {item.sala?.bloco ? ` · Bloco ${item.sala.bloco}` : ""}
                                    </p>
                                    {item.aviso_capacidade && (
                                        <p className="text-sm text-amber-800">{item.aviso_capacidade}</p>
                                    )}
                                    <Button variant="outline" size="sm" onClick={() => onSwap(item)}>
                                        Trocar
                                    </Button>
                                </CardContent>
                            </Card>
                        ))}
                    </section>
                );
            })}
        </div>
    );
}
