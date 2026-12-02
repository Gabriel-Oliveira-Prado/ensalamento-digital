export class Calendar {
    currentDate: Date;
    startOfWeek: Date;
    daysOfWeek: Date[];

    constructor(currentDate: Date) {
        this.currentDate = currentDate;
        this.startOfWeek = this.getStartOfWeek();
        this.daysOfWeek = this.getDaysOfWeek();
    }

    changeWeek(direction: number): Date {
        const newDate = new Date(this.currentDate);
        newDate.setDate(newDate.getDate() + direction * 7);
        return newDate;
    }

    getStartOfWeek(): Date {
        const startDate = new Date(this.currentDate);
        const dayOfWeek = startDate.getDay();
        startDate.setDate(startDate.getDate() - dayOfWeek + 1); // Segunda a sábado; no domingo avança para a próxima segunda
        return startDate;
    }

    isToday(date: Date): boolean {
        return isSameDay(date, new Date());
    }

    isSameWeek(date: Date): boolean {
        if (Number.isNaN(date.getTime())) return false;
        const otherWeekStart = new Calendar(date).startOfWeek;
        return isSameDay(this.startOfWeek, otherWeekStart);
    }

    getDaysOfWeek(): Date[] {
        return Array.from({ length: 6 }, (_, i) => {
            const date = new Date(this.startOfWeek);
            date.setDate(date.getDate() + i);
            return date;
        });
    }
}

export function isSameDay(dateA: Date, dateB: Date): boolean {
    return (
        dateA.getDate() === dateB.getDate() &&
        dateA.getMonth() === dateB.getMonth() &&
        dateA.getFullYear() === dateB.getFullYear()
    );
}

export function normalizeTime(time: string | undefined | null): string {
    if (!time) return "";
    const match = time.match(/(\d{2}:\d{2})/);
    return match ? match[1] : time.slice(0, 5);
}

export function formatDateTimeBR(isoString: string): string {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export function formatDateRange(startDate: Date, endDate: Date) {
    const startMonth = startDate.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
    const endMonth = endDate.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
    const startDay = startDate.getDate();
    const endDay = endDate.getDate();
    const startYear = startDate.getFullYear();
    const endYear = endDate.getFullYear();

    if (startYear !== endYear) {
        return `${startDay} ${startMonth} ${startYear} a ${endDay} ${endMonth} ${endYear}`;
    }

    if (startDate.getMonth() !== endDate.getMonth()) {
        return `${startDay} ${startMonth} a ${endDay} ${endMonth} ${endYear}`;
    }

    return `${startDay} a ${endDay} ${endMonth} ${endYear}`;
}
