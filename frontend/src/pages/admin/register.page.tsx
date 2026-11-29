import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { Separator } from "@/components/ui/separator";
import { usePageHeaderStore } from "@/stores/header.store";
import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";

type ApiRecord = { id: number } & Record<string, string | number>;

type FieldConfig = {
    name: string;
    label: string;
    type?: "text" | "number" | "date" | "time";
};

type EntityConfig = {
    key: string;
    label: string;
    endpoint: string;
    fields: FieldConfig[];
};

const entities: EntityConfig[] = [
    {
        key: "recursos",
        label: "Recursos",
        endpoint: "/ensalamento/recursos/",
        fields: [{ name: "nome", label: "Nome" }],
    },
    {
        key: "salas",
        label: "Salas",
        endpoint: "/ensalamento/salas/",
        fields: [
            { name: "nome", label: "Nome" },
            { name: "capacidade", label: "Capacidade", type: "number" },
            { name: "tipo", label: "Tipo" },
        ],
    },
    {
        key: "disciplinas",
        label: "Disciplinas",
        endpoint: "/ensalamento/disciplinas/",
        fields: [{ name: "nome", label: "Nome" }],
    },
    {
        key: "turmas",
        label: "Turmas",
        endpoint: "/ensalamento/turmas/",
        fields: [
            { name: "qtd_aluno", label: "Quantidade de alunos", type: "number" },
            { name: "ano", label: "Ano", type: "number" },
            { name: "periodo", label: "Período", type: "number" },
        ],
    },
    {
        key: "horarios",
        label: "Horários",
        endpoint: "/ensalamento/horarios/",
        fields: [
            { name: "dia", label: "Dia", type: "date" },
            { name: "hora_inicio", label: "Início", type: "time" },
            { name: "hora_fim", label: "Fim", type: "time" },
        ],
    },
];

export function RegisterPage() {
    const setPageHeader = usePageHeaderStore((state) => state.setPageHeader);
    const resetPageHeader = usePageHeaderStore((state) => state.resetPageHeader);
    const [selectedKey, setSelectedKey] = useState(entities[0].key);

    useEffect(() => {
        setPageHeader({
            shortTitle: "Cadastros",
            shortDescription: "Registre e edite informações.",
            spanDescription: " Salas, blocos, etc.",
        });

        return () => resetPageHeader();
    }, [setPageHeader, resetPageHeader]);

    const handleClick = (item: EntityConfig) => {
        setSelectedKey(item.key);
    };

    return (
        <div className="flex-1 flex-col">
            <ButtonGroup className="flex *:data-slot:rounded-r-none [&>[data-slot]:not(:has(~[data-slot]))]:rounded-r-none!">
                {entities.map((item) => {
                    const isActive = selectedKey === item.key;
                    return (
                        <Button
                            className="text-apoio data-[active=true]:border-b-green-nassau data-[active=true]:text-black-nassau rounded-none border-b-4 border-b-transparent px-8 hover:bg-transparent data-[active=true]:font-bold"
                            data-active={isActive}
                            variant="ghost"
                            onClick={() => handleClick(item)}
                        >
                            {item.label}
                        </Button>
                    );
                })}
            </ButtonGroup>
            <Separator />
            <div className="">
                <Outlet />
            </div>
        </div>
    );
}
