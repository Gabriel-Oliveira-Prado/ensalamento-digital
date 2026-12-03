import { createBrowserRouter, Navigate } from "react-router-dom";
import { ClassroomsForm } from "./components/classrooms.form";
import { CoursesForm } from "./components/courses.form";
import { HomeRedirect } from "./components/home.redirect";
import { ProfessorsForm } from "./components/professors.form";
import { ProtectedRoute } from "./components/protected.route";
import { ResourcesForm } from "./components/resources.form";
import { SchedulesForm } from "./components/schedules.form";
import { SubjectsForm } from "./components/subjects.form";
import { TurmasForm } from "./components/turmas.form";
import { AuthLayout } from "./layouts/auth.layout";
import { DashboardLayout } from "./layouts/dashboard.layout";
import { RootLayout } from "./layouts/root.layout";
import { LoginPage } from "./pages/admin/auth/login.page";
import { HistoryPage } from "./pages/admin/history.page";
import { HomePage } from "./pages/admin/home.page";
import { NotificationsPage } from "./pages/admin/notifications.page";
import { RegisterPage } from "./pages/admin/register.page";
import { RequestPage } from "./pages/admin/request.page";
import { PainelTvPage } from "./pages/tv/painel.page";

export const router = createBrowserRouter([
    {
        element: <RootLayout />,
        children: [
            {
                path: "/painel",
                element: <PainelTvPage />,
            },

            {
                element: <ProtectedRoute />,
                children: [{ path: "/avisos", element: <NotificationsPage /> }],
            },

            {
                path: "/admin",
                children: [
                    {
                        element: <ProtectedRoute />,
                        children: [
                            {
                                element: <DashboardLayout />,
                                children: [
                                    {
                                        index: true,
                                        element: <HomePage />,
                                    },
                                    {
                                        path: "cadastros",
                                        element: <RegisterPage />,
                                        children: [
                                            {
                                                path: "salas",
                                                element: <ClassroomsForm />,
                                            },
                                            {
                                                path: "recursos",
                                                element: <ResourcesForm />,
                                            },
                                            {
                                                path: "cursos",
                                                element: <CoursesForm />,
                                            },
                                            {
                                                path: "disciplinas",
                                                element: <SubjectsForm />,
                                            },
                                            {
                                                path: "turmas",
                                                element: <TurmasForm />,
                                            },
                                            {
                                                path: "professores",
                                                element: <ProfessorsForm />,
                                            },
                                            {
                                                path: "horarios",
                                                element: <SchedulesForm />,
                                            },
                                        ],
                                    },
                                    {
                                        path: "solicitacoes",
                                        element: <RequestPage />,
                                    },
                                    {
                                        path: "historico",
                                        element: <HistoryPage />,
                                    },
                                ],
                            },
                        ],
                    },
                    {
                        element: <AuthLayout />,
                        children: [
                            {
                                path: "auth",
                                element: <LoginPage />,
                            },
                        ],
                    },
                ],
            },

            // Página inicial da aplicação
            {
                path: "/",
                element: <HomeRedirect />,
            },

            // Qualquer endereço desconhecido volta para a página inicial
            {
                path: "*",
                element: <Navigate to={"/"} replace />,
            },
        ],
    },
]);
