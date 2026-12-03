import logo from "@/assets/dark.svg";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuthStore } from "@/stores/auth.store";
import { FormProvider, useForm, type UseFormReturn } from "react-hook-form";
import { Link, Navigate, useLocation } from "react-router-dom";

import serEduLogo from "@/assets/ser_educacional.png";
import { InputText } from "@/components/input.text";
import { Spinner } from "@/components/ui/spinner";
import { useLogin } from "@/hooks/auth.hook";
import { Eye, EyeClosed, LayoutDashboard } from "lucide-react";
import { useEffect, useState } from "react";

interface Login {
    email: string;
    password: string;
}

export function LoginPage() {
    const { state } = useLocation();
    const token = useAuthStore((s) => s.access);

    const form = useForm<Login>({
        mode: "onChange",
        defaultValues: { email: "", password: "" },
    });

    if (token) {
        return <Navigate to={state?.abrirAvisos ? "/avisos" : "/admin"} replace />;
    }

    return (
        <>
            <Sidebar />
            <AuthCard form={form} />
        </>
    );
}

function Sidebar() {
    return (
        <div className="bg-blue-nassau flex-1 lg:min-h-screen">
            <div className="mx-auto flex h-full flex-col justify-between px-6 py-8 lg:px-16 lg:py-16">
                <div className="space-y-8 lg:space-y-16">
                    <div className="w-48 lg:w-72">
                        <img src={logo} alt="Logo uninassau branca" />
                    </div>
                    <div className="space-y-4">
                        <div className="bg-red-nassau h-1.25 w-14 rounded-full" />
                        <div>
                            <h1 className="font-heading text-3xl leading-none font-bold text-white lg:text-[40px]">
                                Ensalamento sem conflitos.
                            </h1>
                            <h1 className="font-heading text-gold-nassau text-3xl font-bold lg:text-[40px]">
                                Todo professor na sala certa.
                            </h1>
                        </div>
                        <p className="text-foreground-nassau hidden max-w-xl text-lg lg:block">
                            Cadastre turmas, aloque salas e acompanhe as trocas em um só lugar, com validação automática
                            de horários.
                        </p>
                    </div>
                </div>
                <footer className="text-foreground-nassau hidden text-sm lg:block">
                    &copy; 2026 Uninassau. Todos os direitos reservados.
                </footer>
            </div>
        </div>
    );
}

interface AuthCardType {
    form: UseFormReturn<Login>;
}

function AuthCard({ form }: AuthCardType) {
    const { mutate, isPending, isError, error } = useLogin();
    const [showPassword, setShowPassword] = useState(false);

    useEffect(() => {
        if (isError) {
            form.setError("password", { message: "Email ou senha inválidos" });
        }
    }, [error?.message, form, isError]);

    const onSubmit = async (data: Login) => {
        if (!data.email || !data.password) {
            form.setError("password", { message: "Email ou senha inválidos" });
            return;
        }

        mutate(data);
    };

    const handleShowPassword = () => {
        setShowPassword((prev) => !prev);
    };

    return (
        <div className="bg-foreground-nassau relative flex flex-1 items-start justify-center p-4 pt-14 lg:min-h-screen lg:items-center lg:pt-4">
            <Link
                to="/painel"
                title="Ver o painel de aulas (sem login)"
                className="text-apoio hover:text-black-nassau absolute top-4 right-4 flex items-center gap-1.5 rounded-md px-2 py-1 text-xs hover:underline"
            >
                <LayoutDashboard className="size-3.5" aria-hidden />
                Painel de aulas
            </Link>
            <div className="absolute top-16 right-0 hidden w-32 md:block">
                <img className="object-cover" src={serEduLogo} alt="Ser Educacional Logo" />
            </div>
            <Card className="w-full max-w-125 p-6 ring-0 sm:p-8">
                <CardHeader>
                    <CardTitle className="text-black-nassau text-2xl font-bold">Área da coordenação</CardTitle>
                    <CardDescription className="text-apoio">
                        Entre para gerenciar o ensalamento do semestre.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <FormProvider {...form}>
                        <form onSubmit={form.handleSubmit(onSubmit)} className="gap-2 space-y-4 py-4" id="form">
                            <InputText
                                name="email"
                                control={form.control}
                                label="E-mail"
                                id="form-login"
                                autoComplete="email"
                                placeholder="Digite seu e-mail"
                                rules={{
                                    required: true,
                                }}
                            />
                            <InputText
                                name="password"
                                control={form.control}
                                label="Senha"
                                id="form-password"
                                autoComplete="current-password"
                                placeholder="Digite sua Senha"
                                type={showPassword ? "text" : "password"}
                                rules={{
                                    required: true,
                                }}
                            >
                                <button
                                    className="text-green-nassau absolute top-1/2 right-0 -translate-y-1/2 cursor-pointer px-3"
                                    type="button"
                                    onClick={handleShowPassword}
                                >
                                    {showPassword ? <Eye /> : <EyeClosed />}
                                </button>
                            </InputText>
                        </form>
                    </FormProvider>
                    <p className="text-apoio text-right text-xs">Esqueceu sua senha? Procure a coordenação do curso.</p>
                    <Button
                        type="submit"
                        form="form"
                        disabled={!form.formState.isValid || form.formState.isSubmitting}
                        className="bg-green-nassau hover:bg-green-nassau/75 mt-1 h-12.5 w-full cursor-pointer"
                    >
                        {isPending && <Spinner />}
                        {isPending ? "Entrando..." : "Entrar"}
                    </Button>
                </CardContent>
                <CardFooter className="flex-col gap-3 bg-transparent">
                    <p className="text-apoio text-xs">
                        Aplicativo institucional. Uso exclusivo da comunidade acadêmica.
                    </p>
                </CardFooter>
            </Card>
        </div>
    );
}
