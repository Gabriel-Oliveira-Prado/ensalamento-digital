import { usePageHeaderStore } from "@/stores/header.store";
import { NotificationsPopover } from "./notifications.popover";
import { SidebarTrigger } from "./ui/sidebar";

export function AdminHeader() {
    const metadata = usePageHeaderStore((s) => s.metadata);

    return (
        <header className="flex w-full items-center gap-2 p-4 md:p-8">
            <SidebarTrigger className="-ml-2.5 shrink-0 md:hidden" />
            <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                <div className="items-left flex min-w-0 flex-col justify-center">
                    <h1 className="truncate text-2xl leading-none font-bold">
                        {metadata.shortTitle}
                        <span className="hidden md:inline">{metadata.spanTitle}</span>
                    </h1>
                    <span className="text-apoio mt-1 truncate text-xs">
                        {metadata.shortDescription}
                        <span className="hidden md:inline">{metadata.spanDescription}</span>
                    </span>
                </div>
                <NotificationsPopover />
            </div>
        </header>
    );
}
