"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import {
    CalendarDays,
    ArrowUpRight,
    Plus,
    Activity,
    Clock3,
    Trophy,
    RefreshCw,
} from "lucide-react";

import { getEvents, type EventData } from "@/lib/api-client";
import { useAuth } from "@/components/admin/auth-provider";

export default function DashboardPage() {
    const { admin } = useAuth();

    const [events, setEvents] = useState<EventData[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadDashboard = useCallback(async (isCancelled?: () => boolean) => {
        if (isCancelled?.()) return;

        setLoading(true);
        setError("");

        try {
            const response = await getEvents();
            if (isCancelled?.()) return;

            setEvents(response.events || []);
        } catch (err) {
            if (isCancelled?.()) return;

            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load dashboard data.",
            );
        } finally {
            if (!isCancelled?.()) {
                setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        const timer = window.setTimeout(() => {
            void loadDashboard(() => cancelled);
        }, 0);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [loadDashboard]);

    const activeEvents = events.filter(
        (event) => event.status === "ongoing",
    ).length;

    const completedEvents = events.filter(
        (event) => event.status?.toLowerCase() === "completed",
    ).length;

    const stats = [
        {
            title: "Total Events",
            value: events.length,
            description: "Events accessible to you",
            icon: CalendarDays,
        },
        {
            title: "Active Events",
            value: activeEvents,
            description: "Events currently active",
            icon: Activity,
        },
        {
            title: "Completed Events",
            value: completedEvents,
            description: "Events completed",
            icon: Trophy,
        },
        {
            title: "Other Events",
            value: events.length - activeEvents - completedEvents,
            description: "Upcoming or other statuses",
            icon: Clock3,
        },
    ];

    return (
        <div className="mx-auto max-w-7xl space-y-8 text-slate-900 [color-scheme:light]">

            {/* Page heading */}
            <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">

                <div>
                    <p className="text-sm font-medium text-emerald-600">
                        OVERVIEW
                    </p>

                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                        Dashboard
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Welcome back, {admin?.name}. Here&apos;s your competition overview.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void loadDashboard()}
                    disabled={loading}
                    className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw
                        size={16}
                        className={loading ? "animate-spin" : ""}
                    />
                    Refresh
                </button>

            </section>

            {/* Error message */}
            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {/* Statistics */}
            <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

                {stats.map((stat) => {
                    const Icon = stat.icon;

                    return (
                        <div
                            key={stat.title}
                            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                        >
                            <div className="flex items-center justify-between">

                                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                    <Icon size={21} />
                                </div>

                                <ArrowUpRight size={18} className="text-slate-300" />

                            </div>

                            <p className="mt-5 text-sm font-medium text-slate-500">
                                {stat.title}
                            </p>

                            <h2 className="mt-1 text-3xl font-bold text-slate-900">
                                {loading ? "—" : stat.value}
                            </h2>

                            <p className="mt-2 text-xs text-slate-400">
                                {stat.description}
                            </p>

                        </div>
                    );
                })}

            </section>

            {/* Events section */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-6 sm:flex-row sm:items-center">

                    <div>
                        <h2 className="text-lg font-bold text-slate-900">
                            Event Management
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Manage your symposium events and competitions.
                        </p>
                    </div>

                    {admin?.role === "super_admin" && (
                        <Link
                            href="/events"
                            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-600"
                        >
                            <Plus size={17} />
                            Manage Events
                        </Link>
                    )}

                </div>

                {loading ? (
                    <div className="p-12 text-center text-sm text-slate-400">
                        Loading events...
                    </div>
                ) : events.length === 0 ? (
                    <div className="p-12 text-center">

                        <CalendarDays
                            size={35}
                            className="mx-auto text-slate-300"
                        />

                        <h3 className="mt-4 font-semibold text-slate-800">
                            No events found
                        </h3>

                        <p className="mt-2 text-sm text-slate-500">
                            There are currently no events available for your account.
                        </p>

                    </div>
                ) : (
                    <div className="overflow-x-auto">

                        <table className="w-full text-left">

                            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="px-6 py-4 font-semibold">
                                        Event
                                    </th>
                                    <th className="px-6 py-4 font-semibold">
                                        Event Code
                                    </th>
                                    <th className="px-6 py-4 font-semibold">
                                        Status
                                    </th>
                                    <th className="px-6 py-4 font-semibold">
                                        Created
                                    </th>
                                    <th className="px-6 py-4 font-semibold">
                                        Action
                                    </th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">

                                {events.map((event) => (
                                    <tr
                                        key={event._id}
                                        className="transition hover:bg-slate-50"
                                    >

                                        <td className="px-6 py-5">
                                            <p className="font-semibold text-slate-800">
                                                {event.eventName}
                                            </p>

                                            {event.description && (
                                                <p className="mt-1 max-w-xs truncate text-xs text-slate-400">
                                                    {event.description}
                                                </p>
                                            )}
                                        </td>

                                        <td className="px-6 py-5 text-sm text-slate-500">
                                            {event.eventCode || "—"}
                                        </td>

                                        <td className="px-6 py-5">

                                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize text-slate-600">
                                                {event.status || "Not specified"}
                                            </span>

                                        </td>

                                        <td className="px-6 py-5 text-sm text-slate-500">
                                            {event.createdAt
                                                ? new Date(event.createdAt).toLocaleDateString()
                                                : "—"}
                                        </td>

                                        <td className="px-6 py-5">
                                            <Link
                                                href={`/events/${event._id}`}
                                                className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-600 hover:text-emerald-700"
                                            >
                                                Manage
                                                <ArrowUpRight size={15} />
                                            </Link>
                                        </td>

                                    </tr>
                                ))}

                            </tbody>

                        </table>

                    </div>
                )}

            </section>

        </div>
    );
}