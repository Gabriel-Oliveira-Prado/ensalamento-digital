import { HomeCalendar } from "@/components/home.calendar";
import { InputSelect } from "@/components/input.select";
import { Button } from "@/components/ui/button";
import {
    Pagination,
    PaginationContent,
    PaginationItem,
    PaginationNext,
    PaginationPrevious,
} from "@/components/ui/pagination";
import { useCourses } from "@/hooks/courses.hook";
import { useSemesters } from "@/hooks/semesters.hook";
import { usePageHeaderStore } from "@/stores/header.store";
import { Calendar, formatDateRange } from "@/utils/date";
import { useEffect, useState } from "react";

export function HomePage() {
    const setPageHeader = usePageHeaderStore((s) => s.setPageHeader);
    const resetPageHeader = usePageHeaderStore((s) => s.resetPageHeader);
    const [currentDate, setCurrentDate] = useState(() => new Date());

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
            shortDescription: "Semestre 2026.2",
            spanDescription: " · alocação de turmas por dia e horário",
        });

        return () => {
            resetPageHeader();
        };
    }, [setPageHeader, resetPageHeader]);

    const handleChangeWeek = (direction: number) => {
        setCurrentDate((prev) => new Calendar(prev).changeWeek(direction));
    };

    return (
        <div className="flex flex-1 flex-col">
            <Header currentDate={currentDate} onChangeWeek={handleChangeWeek} />
            <HomeCalendar currentDate={currentDate} />
        </div>
    );
}

const blocks = [
    { label: "Todos", value: "all" },
    { label: "A", value: "a" },
    { label: "B", value: "b" },
];

function Header({ currentDate, onChangeWeek }: { currentDate: Date; onChangeWeek: (direction: number) => void }) {
    const { data: dataCourses } = useCourses();
    const { data: dataSemesters } = useSemesters();
    const calendar = new Calendar(currentDate);
    const firstDay = calendar.daysOfWeek[0];
    const lastDay = calendar.daysOfWeek.at(-1)!;
    const rangeLabel = formatDateRange(firstDay, lastDay);

    const courses = dataCourses?.map((c) => ({ label: c.sigla || c.nome, value: c.sigla || c.nome })) ?? [];
    courses.unshift({ label: "Todos", value: "all" });
    const semester =
        dataSemesters?.map((s) => ({ label: `${s.ano}.${s.periodo}`, value: `${s.ano}.${s.periodo}` })) ?? [];
    semester.unshift({ label: "Todos", value: "all" });

    return (
        <div className="flex gap-3">
            <InputSelect label="Bloco:" items={blocks} defaultValue={blocks[0].value} />
            <InputSelect label="Curso:" items={courses} defaultValue={courses[0].value} />
            <InputSelect label="Semestre:" items={semester} defaultValue={semester[0].value} />
            <Pagination className="ml-5 w-auto">
                <PaginationContent>
                    <PaginationItem>
                        <PaginationPrevious
                            onClick={() => onChangeWeek(-1)}
                            className="border-paragrafo/50 flex h-fit cursor-pointer items-center justify-center rounded-full bg-white p-2.5!"
                        />
                    </PaginationItem>
                    <span className="px-2 text-sm font-bold">{rangeLabel}</span>
                    <PaginationItem>
                        <PaginationNext
                            onClick={() => onChangeWeek(1)}
                            className="border-paragrafo/50 flex h-fit cursor-pointer items-center justify-center rounded-full bg-white p-2.5!"
                        />
                    </PaginationItem>
                </PaginationContent>
            </Pagination>
            <Button className="bg-green-nassau ml-auto h-11 w-full max-w-45 font-bold">Nova Alocação</Button>
        </div>
    );
}
