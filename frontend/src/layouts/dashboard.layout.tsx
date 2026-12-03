import { AdminHeader } from "@/components/admin.header";
import { AppSidebar } from "@/components/app.sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Outlet } from "react-router-dom";

export function DashboardLayout() {
    return (
        <SidebarProvider>
            <AppSidebar />
            <SidebarInset className="min-w-0">
                <div className="bg-foreground-nassau flex min-h-screen min-w-0 flex-col">
                    <AdminHeader />
                    <div className="flex min-w-0 flex-1 px-4 pb-6 sm:px-6 lg:px-8">
                        <Outlet />
                    </div>
                </div>
            </SidebarInset>
        </SidebarProvider>
    );
}
