"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import {
    LayoutDashboard,
    CalendarDays,
    Users,
    CircleHelp,
    Settings2,
    Trophy,
    MonitorPlay,
    LogOut,
    Menu,
    X,
    ShieldCheck,
    ClipboardList,
    Image,
    UserCog,
    ChevronRight,
    Layers3,
    ImagePlus,
} from "lucide-react";

import { AuthProvider, useAuth } from "@/components/admin/auth-provider";

const navigation = [
    {
        title: "Overview",
        items: [
            {
                label: "Dashboard",
                href: "/admin/dashboard",
                icon: LayoutDashboard,
            },
            {
                label: "Events",
                href: "/admin/dashboard/events",
                icon: CalendarDays,
            },
        ],
    },
    {
        title: "Competition Management",
        items: [
            {
                label: "Teams",
                href: "/admin/dashboard/teams",
                icon: Users,
            },
            {
                label: "Questions",
                href: "/admin/dashboard/questions",
                icon: CircleHelp,
            },
            {
                label: "Create Question",
                href: "/admin/dashboard/questions/create",
                icon: ImagePlus,
            },
            {
                label: "Assignments",
                href: "/admin/dashboard/assignments",
                icon: Settings2,
            },
            {
                label: "Round Configuration",
                href: "/admin/dashboard/rounds",
                icon: Layers3,
            },
        ],
    },
    {
        title: "Live Competition",
        items: [
            {
                label: "Live Control",
                href: "/admin/dashboard/live-control",
                icon: MonitorPlay,
            },
            {
                label: "Evaluation",
                href: "/admin/dashboard/evaluation",
                icon: ClipboardList,
            },
            {
                label: "Leaderboard",
                href: "/admin/dashboard/leaderboard",
                icon: Trophy,
            },
        ],
    },
    {
        title: "Administration",
        superAdminOnly: true,
        items: [
            {
                label: "Admin Management",
                href: "/admin/dashboard/admins/create",
                icon: UserCog,
            },
            {
                label: "Audit Logs",
                href: "/admin/dashboard/audit-logs",
                icon: ClipboardList,
            },
        ],
    },
    {
        title: "System",
        items: [
            {
                label: "Media Management",
                href: "/admin/dashboard/media",
                icon: Image,
            },
            {
                label: "Settings",
                href: "/admin/dashboard/settings",
                icon: Settings2,
            },
        ],
    },
];

function DashboardShell({
    children,
}: {
    children: React.ReactNode;
}) {
    const { admin, loading, logout } = useAuth();

    const router = useRouter();
    const pathname = usePathname();

    const [menuState, setMenuState] = useState<{
        open: boolean;
        pathname: string;
    }>({
        open: false,
        pathname,
    });

    const mobileMenu = menuState.open && menuState.pathname === pathname;

    useEffect(() => {
        if (!loading && !admin) {
            router.replace("/admin/login");
        }
    }, [admin, loading, router]);

    useEffect(() => {
        if (!mobileMenu) return;

        function onKeyDown(e: KeyboardEvent) {
            if (e.key === "Escape") {
                setMenuState({ open: false, pathname });
            }
        }

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [mobileMenu, pathname]);

    const visibleNavigation = useMemo(
        () =>
            navigation.filter(
                (group) =>
                    !group.superAdminOnly || admin?.role === "super_admin"
            ),
        [admin?.role]
    );

    const currentPage = useMemo(
        () =>
            navigation
                .flatMap((group) => group.items)
                .find(
                    (item) =>
                        pathname === item.href ||
                        (item.href !== "/admin/dashboard" &&
                            pathname.startsWith(item.href + "/"))
                ),
        [pathname]
    );

    if (loading || !admin) {
        return (
            <div className="flex min-h-dvh items-center justify-center bg-slate-50 text-slate-900 [color-scheme:light]">
                <div className="text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
                    <p className="mt-4 text-sm text-slate-500">
                        Verifying organizer session...
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-dvh bg-[#f7f9fc] text-slate-900 [color-scheme:light]">

            {/* Mobile Header */}
            <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:hidden">
                <div className="flex min-w-0 items-center gap-2.5">
                    <Link
                        href="/admin/dashboard"
                        onClick={() => setMenuState({ open: false, pathname })}
                        className="flex shrink-0 items-center gap-2 font-black tracking-wide text-slate-900"
                    >
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#101c2e] text-sm font-black text-emerald-400">
                            B
                        </span>
                        <span>
                            BOOTFETE <span className="text-emerald-600">2K27</span>
                        </span>
                    </Link>

                    {currentPage && (
                        <span className="truncate rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            {currentPage.label}
                        </span>
                    )}
                </div>

                <button
                    type="button"
                    onClick={() =>
                        setMenuState({ open: !mobileMenu, pathname })
                    }
                    aria-label="Toggle navigation"
                    aria-expanded={mobileMenu}
                    className="shrink-0 rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50"
                >
                    {mobileMenu ? <X size={20} /> : <Menu size={20} />}
                </button>
            </header>

            {/* Sidebar */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-72 max-w-[85vw] flex-col bg-[#101c2e] text-white shadow-2xl transition-transform duration-300 lg:w-64 lg:translate-x-0 lg:shadow-none ${mobileMenu ? "translate-x-0" : "-translate-x-full"
                    }`}
            >

                {/* Branding */}
                <div className="flex h-20 shrink-0 items-center justify-between border-b border-white/10 px-5">
                    <Link
                        href="/admin/dashboard"
                        onClick={() => setMenuState({ open: false, pathname })}
                        className="flex items-center gap-3"
                    >
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400 text-lg font-black text-[#101c2e]">
                            B
                        </div>

                        <div>
                            <h1 className="text-lg font-black tracking-wide">
                                BOOTFETE
                            </h1>

                            <p className="text-[10px] tracking-[0.3em] text-emerald-400">
                                2K27 PORTAL
                            </p>
                        </div>
                    </Link>

                    <button
                        type="button"
                        onClick={() => setMenuState({ open: false, pathname })}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
                        aria-label="Close navigation"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Navigation */}
                <nav className="flex-1 overflow-y-auto overscroll-contain px-4 py-5">

                    {visibleNavigation.map((group) => (
                        <div key={group.title} className="mb-7">

                            <p className="mb-2.5 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                                {group.title}
                            </p>

                            <div className="space-y-1">

                                {group.items.map((item) => {
                                    const Icon = item.icon;

                                    const active =
                                        pathname === item.href ||
                                        (item.href !== "/admin/dashboard" &&
                                            pathname.startsWith(item.href + "/"));

                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            onClick={() =>
                                                setMenuState({
                                                    open: false,
                                                    pathname: item.href,
                                                })
                                            }
                                            aria-current={active ? "page" : undefined}
                                            className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${active
                                                    ? "bg-emerald-500 text-white shadow-lg shadow-emerald-950/30"
                                                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                                                }`}
                                        >
                                            <Icon size={18} className="shrink-0" />

                                            <span className="flex-1 truncate">
                                                {item.label}
                                            </span>

                                            {active && (
                                                <ChevronRight size={16} className="shrink-0" />
                                            )}
                                        </Link>
                                    );
                                })}

                            </div>
                        </div>
                    ))}

                </nav>

                {/* User Information */}
                <div className="shrink-0 border-t border-white/10 p-4">

                    <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/5 p-3">

                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-300">
                            <ShieldCheck size={18} />
                        </div>

                        <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">
                                {admin.name}
                            </p>

                            <p className="text-xs text-slate-400">
                                {admin.role === "super_admin"
                                    ? "Super Admin"
                                    : "Event Admin"}
                            </p>
                        </div>

                    </div>

                    <button
                        type="button"
                        onClick={() => void logout()}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-300 transition hover:bg-red-500/10"
                    >
                        <LogOut size={18} />
                        Sign out
                    </button>

                </div>
            </aside>

            {/* Mobile Backdrop */}
            {mobileMenu && (
                <button
                    type="button"
                    aria-label="Close navigation overlay"
                    onClick={() => setMenuState({ open: false, pathname })}
                    className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[1px] lg:hidden"
                />
            )}

            {/* Main Workspace */}
            <main className="min-h-dvh pt-16 lg:ml-64 lg:pt-0">

                {/* Desktop Header */}
                <header className="sticky top-0 z-30 hidden h-20 items-center justify-between border-b border-slate-200 bg-white/95 px-8 backdrop-blur lg:flex">

                    <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                            <span>BOOTFETE 2K27</span>
                            <ChevronRight size={13} />
                            <span>Organizer Portal</span>

                            {currentPage && (
                                <>
                                    <ChevronRight size={13} />
                                    <span className="truncate font-semibold text-emerald-600">
                                        {currentPage.label}
                                    </span>
                                </>
                            )}
                        </div>

                        <p className="mt-1 truncate text-sm font-semibold text-slate-700">
                            {currentPage?.label || "Competition Management"}
                        </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">

                        <div className="text-right">
                            <p className="text-sm font-semibold text-slate-800">
                                {admin.name}
                            </p>

                            <p className="text-xs text-slate-400">
                                {admin.email}
                            </p>
                        </div>

                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-700">
                            {admin.name.charAt(0).toUpperCase()}
                        </div>

                    </div>
                </header>

                {/* Page Content */}
                <div className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
                    {children}
                </div>

            </main>
        </div>
    );
}

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <AuthProvider>
            <DashboardShell>{children}</DashboardShell>
        </AuthProvider>
    );
}