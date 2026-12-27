
"use client";

import { useEffect, useState } from "react";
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

    const [mobileMenu, setMobileMenu] = useState(false);

    useEffect(() => {
        if (!loading && !admin) {
            router.replace("/admin/login");
        }
    }, [admin, loading, router]);

    useEffect(() => {
        setMobileMenu(false);
    }, [pathname]);

    if (loading || !admin) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-slate-50">
                <div className="text-center">
                    <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
                    <p className="mt-4 text-sm text-slate-500">
                        Verifying organizer session...
                    </p>
                </div>
            </div>
        );
    }

    const visibleNavigation = navigation.filter(
        (group) =>
            !group.superAdminOnly || admin.role === "super_admin"
    );

    const currentPage = navigation
        .flatMap((group) => group.items)
        .find(
            (item) =>
                pathname === item.href ||
                pathname.startsWith(item.href + "/")
        );

    return (
        <div className="min-h-screen bg-[#f7f9fc]">

            {/* Mobile Header */}
            <header className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-5 lg:hidden">

                <Link
                    href="/admin/dashboard"
                    className="font-black tracking-wide text-slate-900"
                >
                    BOOTFETE{" "}
                    <span className="text-emerald-600">2K27</span>
                </Link>

                <button
                    onClick={() => setMobileMenu(!mobileMenu)}
                    aria-label="Toggle navigation"
                    aria-expanded={mobileMenu}
                    className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
                >
                    {mobileMenu ? <X size={22} /> : <Menu size={22} />}
                </button>
            </header>

            {/* Sidebar */}
            <aside
                className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#101c2e] text-white transition-transform duration-300 lg:translate-x-0 ${mobileMenu ? "translate-x-0" : "-translate-x-full"
                    }`}
            >

                {/* Branding */}
                <Link
                    href="/admin/dashboard"
                    className="flex h-20 shrink-0 items-center gap-3 border-b border-white/10 px-6"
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

                    <button
                        onClick={(event) => {
                            event.preventDefault();
                            setMobileMenu(false);
                        }}
                        className="ml-auto text-slate-400 lg:hidden"
                        aria-label="Close navigation"
                    >
                        <X size={20} />
                    </button>
                </Link>

                {/* Navigation */}
                <nav className="flex-1 overflow-y-auto px-4 py-6">

                    {visibleNavigation.map((group) => (
                        <div key={group.title} className="mb-8">

                            <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500">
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
                                            onClick={() => setMobileMenu(false)}
                                            aria-current={active ? "page" : undefined}
                                            className={`group flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${active
                                                ? "bg-emerald-500 text-white shadow-lg shadow-emerald-900/20"
                                                : "text-slate-400 hover:bg-white/5 hover:text-white"
                                                }`}
                                        >
                                            <Icon size={18} />

                                            <span className="flex-1">
                                                {item.label}
                                            </span>

                                            {active && (
                                                <ChevronRight size={16} />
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

                    <div className="mb-4 flex items-center gap-3 rounded-xl bg-white/5 p-3">

                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-400/20 text-emerald-300">
                            <ShieldCheck size={18} />
                        </div>

                        <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">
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
                        onClick={logout}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-red-300 transition hover:bg-red-500/10"
                    >
                        <LogOut size={18} />
                        Sign out
                    </button>

                </div>
            </aside>

            {/* Mobile Backdrop */}
            {mobileMenu && (
                <button
                    aria-label="Close navigation overlay"
                    onClick={() => setMobileMenu(false)}
                    className="fixed inset-0 z-40 bg-black/50 lg:hidden"
                />
            )}

            {/* Main Workspace */}
            <main className="min-h-screen pt-16 lg:ml-64 lg:pt-0">

                {/* Desktop Header */}
                <header className="sticky top-0 z-30 hidden h-20 items-center justify-between border-b border-slate-200 bg-white/95 px-8 backdrop-blur lg:flex">

                    <div>
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                            <span>BOOTFETE 2K27</span>
                            <ChevronRight size={13} />
                            <span>Organizer Portal</span>

                            {currentPage && (
                                <>
                                    <ChevronRight size={13} />
                                    <span className="font-semibold text-emerald-600">
                                        {currentPage.label}
                                    </span>
                                </>
                            )}
                        </div>

                        <p className="mt-1 text-sm font-semibold text-slate-700">
                            Competition Management
                        </p>
                    </div>

                    <div className="flex items-center gap-3">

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
                <div className="p-5 sm:p-8">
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