import { useAllocations } from "@/hooks/allocations.hook";
import { useSchedules } from "@/hooks/schedules.hook";
import { Calendar } from "@/utils/date";
import { Ghost, Plus } from "lucide-react";
import { Fragment } from "react";
import { Link } from "react-router-dom";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyMedia, EmptyTitle } from "./ui/empty";
import { Item, ItemActions, ItemContent, ItemTitle } from "./ui/item";
import { Skeleton } from "./ui/skeleton";

interface HomeCalendarProps {
    currentDate: Date;
}

export function HomeCalendar({ currentDate }: HomeCalendarProps) {
    const { data: allocations } = useAllocations();
    const { data: schedules, isPending } = useSchedules();
    const c = new Calendar(currentDate);

    if (isPending) return <CalendarSkeleton />;
    if (!schedules || schedules.length === 0) return <EmptySchedule />;
    return (
        <div className="mt-4.5">
            <div className="grid h-full grid-cols-[80px_repeat(6,1fr)] grid-rows-[56px_repeat(4,1fr)] gap-2">
                <div />
                {c.daysOfWeek.map((date, index) => {
                    const isToday = c.isToday(date);
                    const dayName = date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
                    const dayNameCapitalized = dayName.charAt(0).toUpperCase() + dayName.slice(1);
                    const dayNumber = date.getDate();

                    return (
                        <Item
                            key={index}
                            variant="outline"
                            className="border-paragrafo/50 group data-[today=true]:bg-green-nassau items-center bg-white"
                            data-today={isToday}
                        >
                            <ItemContent>
                                <ItemTitle className="text-apoio font-bold group-data-[today=true]:text-white">
                                    {dayNameCapitalized}
                                </ItemTitle>
                            </ItemContent>
                            <ItemActions>
                                <span className="text-apoio text-lg font-bold group-data-[today=true]:text-white">
                                    {dayNumber}
                                </span>
                            </ItemActions>
                        </Item>
                    );
                })}
                {schedules.map((time) => (
                    <Fragment key={time.hora_inicio}>
                        <div className="text-apoio flex flex-col pt-2 text-center text-sm font-bold">
                            <span>{time.hora_inicio}</span>
                            <span className="text-apoio/60 font-normal">{time.hora_fim}</span>
                        </div>
                        {c.daysOfWeek.map((date, index) => {
                            const currAllocation = allocations?.find(
                                ({ horario }) =>
                                    horario.dia_semana === index % 7 && horario.hora_inicio === time.hora_inicio
                            );

                            return currAllocation ? (
                                <AllocationCard
                                    key={currAllocation.id}
                                    name={currAllocation.disciplina.nome}
                                    teacher={currAllocation.professor.nome}
                                    room={currAllocation.sala.nome}
                                    block={currAllocation.sala.bloco}
                                />
                            ) : (
                                <EmptyCard key={date.getTime()} />
                            );
                        })}
                    </Fragment>
                ))}
            </div>
        </div>
    );
}

function EmptyCard() {
    return (
        <Button
            variant="outline"
            size="lg"
            className="border-paragrafo outline-apoio flex h-full flex-1 cursor-pointer items-center justify-center border-2 border-dashed bg-transparent hover:bg-white active:bg-white"
        >
            <Plus size={14} className="text-apoio" />
        </Button>
    );
}

interface AllocationCardProps {
    name: string | undefined;
    teacher: string | undefined;
    room: string;
    block: string | undefined | null;
}

function AllocationCard({ name, teacher, room, block }: AllocationCardProps) {
    return (
        <Card className="border-paragrafo relative min-h-44 bg-white">
            <CardHeader>
                <CardTitle className="text-lg font-bold">{name}</CardTitle>
                <CardDescription>{teacher}</CardDescription>
            </CardHeader>
            <CardContent className="mt-auto">
                <Badge className="bg-black-nassau w-full py-4">
                    {room} · Bloco {block}
                </Badge>
            </CardContent>
            <div className="bg-green-nassau absolute top-1/2 left-0 h-2/3 w-1.5 -translate-y-1/2 rounded-full" />
        </Card>
    );
}

function EmptySchedule() {
    return (
        <Empty>
            <EmptyMedia>
                <Ghost className="text-apoio h-8 w-8" />
            </EmptyMedia>
            <EmptyTitle className="text-apoio">Nenhum horário disponível</EmptyTitle>
            <EmptyDescription className="text-apoio">
                Não há horários disponíveis para o período selecionado. Tente selecionar outro período ou registre um
                novo.
            </EmptyDescription>
            <EmptyContent>
                <Link to="/admin/cadastros/horarios">
                    <Button className="bg-green-nassau hover:bg-green-nassau">Cadastrar horário</Button>
                </Link>
            </EmptyContent>
        </Empty>
    );
}

function CalendarSkeleton() {
    const days = Array.from({ length: 6 });
    const rows = Array.from({ length: 4 });

    return (
        <div className="mt-4.5">
            <div className="grid h-full grid-cols-[80px_repeat(6,1fr)] grid-rows-[56px_repeat(4,1fr)] gap-2">
                <div />
                {days.map((_, index) => (
                    <Skeleton key={index} className="h-full w-full rounded-md" />
                ))}
                {rows.map((_, rowIndex) => (
                    <Fragment key={rowIndex}>
                        <div className="flex flex-col items-center gap-1.5 pt-2">
                            <Skeleton className="h-4 w-12" />
                            <Skeleton className="h-3.5 w-10" />
                        </div>
                        {days.map((_, colIndex) => (
                            <Skeleton key={colIndex} className="min-h-44 w-full rounded-xl" />
                        ))}
                    </Fragment>
                ))}
            </div>
        </div>
    );
}
