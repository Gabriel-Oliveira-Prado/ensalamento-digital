import { useClassrooms, type ClassroomType } from "@/hooks/classroom.hook";
import { School2Icon, Skull } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader } from "./ui/card";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "./ui/empty";
import { Input } from "./ui/input";
import { Skeleton } from "./ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

export function ClassroomsForm() {
    const [isRoomForm, setIsRoomForm] = useState(false);
    const { data, isPending, error } = useClassrooms();

    const renderContent = () => {
        if (isPending) return <SkeletonClassroom />;
        if (error) return <ErrorClassroom error={error} />;
        if (!data?.length) return <EmptyList />;
        return <ClassroomTable classrooms={data} />;
    };

    return (
        <div
            className="group grid grid-cols-1 gap-6 transition-all data-[new-classroom=false]:grid-cols-1! lg:grid-cols-3"
            data-new-classroom={isRoomForm}
        >
            <Card className="col-span-2 ring-0 transition-all">
                <CardHeader>
                    <div className="flex h-full items-center">
                        <Input
                            placeholder="Buscar sala"
                            className="bg-foreground-nassau text-apoio placeholder:text-apoio h-full max-w-75"
                        />
                        <Button
                            onClick={() => setIsRoomForm((prev) => !prev)}
                            variant="default"
                            className="bg-green-nassau hover:bg-green-nassau ml-auto w-fit px-6 py-6 font-bold"
                        >
                            Nova Sala
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="px-0">{renderContent()}</CardContent>
            </Card>

            <Card className="ring-0 group-data-[new-classroom=false]:hidden"></Card>
        </div>
    );
}

function ClassroomTable({ classrooms }: { classrooms: ClassroomType[] }) {
    return (
        <Table>
            <TableHeader className="bg-foreground-nassau">
                <TableHead className="text-apoio pl-4 font-bold">Sala</TableHead>
                <TableHead className="text-apoio w-48 font-bold">Tipo</TableHead>
                <TableHead className="text-apoio w-32 font-bold">Cap.</TableHead>
            </TableHeader>
            <TableBody>
                {classrooms.map((room) => (
                    <TableRow key={room.id} className="hover:bg-white">
                        <TableCell className="flex items-center gap-1 pl-4 font-bold">
                            <div className="bg-red-nassau h-6 w-1 rounded-full"></div>
                            {room.nome}
                        </TableCell>
                        <TableCell>{room.tipo}</TableCell>
                        <TableCell>{room.capacidade}</TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}

function EmptyList() {
    return (
        <Empty className="h-full">
            <EmptyMedia variant="icon">
                <School2Icon />
            </EmptyMedia>
            <EmptyTitle className="font-bold">Sem salas registradas</EmptyTitle>
            <EmptyDescription className="text-apoio max-w-xs text-pretty">
                Não foi possível encontrar registros de sala. Crie uma ou reinicie a página.
            </EmptyDescription>
        </Empty>
    );
}

function ErrorClassroom({ error }: { error?: Error | null }) {
    return (
        <Empty className="h-full">
            <EmptyMedia variant="icon">
                <Skull className="text-destructive" />
            </EmptyMedia>
            <EmptyTitle className="font-bold">Algo deu errado</EmptyTitle>
            <EmptyDescription className="text-apoio max-w-xs text-pretty">
                Erro: {error ? error.message : "sem mensagem de erro."}
            </EmptyDescription>
        </Empty>
    );
}

function SkeletonClassroom() {
    return (
        <Table>
            <TableHeader className="bg-foreground-nassau">
                <TableHead className="text-apoio pl-4 font-bold">Sala</TableHead>
                <TableHead className="text-apoio w-48 font-bold">Tipo</TableHead>
                <TableHead className="text-apoio w-32 font-bold">Cap.</TableHead>
            </TableHeader>
            <TableBody>
                {Array.from({ length: 10 }).map((_, index) => (
                    <TableRow key={index} className="hover:bg-white">
                        <TableCell className="pl-4">
                            <Skeleton className="bg-foreground-nassau h-6 w-full" />
                        </TableCell>
                        <TableCell>
                            <Skeleton className="bg-foreground-nassau h-6 w-full" />
                        </TableCell>
                        <TableCell>
                            <Skeleton className="bg-foreground-nassau h-6 w-full" />
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
