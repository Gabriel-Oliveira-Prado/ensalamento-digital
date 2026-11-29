import { School2Icon } from "lucide-react";
import { useState } from "react";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader } from "./ui/card";
import { Empty, EmptyDescription, EmptyMedia, EmptyTitle } from "./ui/empty";
import { Input } from "./ui/input";

export function ClassroomsForm() {
    const [isRoomForm, setIsRoomForm] = useState(false);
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
                <CardContent>
                    <Empty className="h-full">
                        <EmptyMedia variant="icon">
                            <School2Icon />
                        </EmptyMedia>
                        <EmptyTitle className="font-bold">Sem salas registradas</EmptyTitle>
                        <EmptyDescription className="text-apoio max-w-xs text-pretty">
                            Não foi possível encontrar registros de sala. Crie uma ou reinicie a página.
                        </EmptyDescription>
                    </Empty>
                </CardContent>
            </Card>

            <Card className="ring-0 group-data-[new-classroom=false]:hidden"></Card>
        </div>
    );
}
