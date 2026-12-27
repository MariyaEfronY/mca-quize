"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import {
    Plus,
    Search,
    CalendarDays,
    ArrowUpRight,
    Trash2,
    X,
    RefreshCw,
    Layers3,
    Clock3,
    Trophy,
    AlertCircle,
    Loader2,
    Settings2,
} from "lucide-react";

import {
    deleteEvent,
    getEvents,
    type EventData,
    type EventStatus,
} from "@/lib/api-client";

import { useAuth } from "@/components/admin/auth-provider";

type RoundSettings = {
    teamTimeLimitSeconds: number | null;
    allowSkip: boolean;
    allowPause: boolean;
    showAnswerAfterQuestion: boolean;
};

type RoundForm = {
    roundNumber: number;
    roundName: string;
    description: string;
    settings: RoundSettings;
};

type EventForm = {
    eventName: string;
    eventCode: string;
    description: string;
    eventDate: string;
    totalRounds: number;
};

const statusStyles: Record<EventStatus, string> = {
    draft: "bg-slate-100 text-slate-700 ring-1 ring-slate-200/80",
    published: "bg-blue-50 text-blue-700 ring-1 ring-blue-200/80",
    ongoing: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
    completed: "bg-purple-50 text-purple-700 ring-1 ring-purple-200/80",
};

const initialForm: EventForm = {
    eventName: "",
    eventCode: "",
    description: "",
    eventDate: "",
    totalRounds: 3,
};

const fieldInputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 disabled:cursor-not-allowed disabled:bg-slate-100";

function createInitialRounds(totalRounds: number): RoundForm[] {
    return Array.from({ length: totalRounds }, (_, index) => ({
        roundNumber: index + 1,
        roundName: `Round ${index + 1}`,
        description: "",

        settings: {
            teamTimeLimitSeconds: 60,
            allowSkip: false,
            allowPause: false,
            showAnswerAfterQuestion: true,
        },
    }));
}

function formatDuration(seconds: number | null): string {
    if (seconds === null) return "No Time Limit";

    if (seconds < 60) return `${seconds} seconds`;

    const minutes = seconds / 60;

    return `${minutes} minute${minutes === 1 ? "" : "s"}`;
}

export default function EventsPage() {
    const { admin } = useAuth();

    const [events, setEvents] = useState<EventData[]>([]);
    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");
    const [modalError, setModalError] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const [showModal, setShowModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [deletingId, setDeletingId] = useState<string | null>(null);

    const [form, setForm] = useState<EventForm>(initialForm);
    const [rounds, setRounds] = useState<RoundForm[]>(
        createInitialRounds(3),
    );

    const isSuperAdmin = admin?.role === "super_admin";

    const loadEvents = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const response = await getEvents();
            setEvents(response.events || []);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load events.",
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadEvents();
    }, [loadEvents]);

    useEffect(() => {
        if (!showModal) return;

        function onKeyDown(e: KeyboardEvent) {
            if (e.key === "Escape" && !submitting) {
                setShowModal(false);
            }
        }

        window.addEventListener("keydown", onKeyDown);

        return () => {
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [showModal, submitting]);

    function openCreateModal() {
        setModalError("");
        setForm(initialForm);
        setRounds(createInitialRounds(initialForm.totalRounds));
        setShowModal(true);
    }

    function updateRound(
        roundNumber: number,
        updates: Partial<RoundForm>,
    ) {
        setRounds((previous) =>
            previous.map((round) =>
                round.roundNumber === roundNumber
                    ? { ...round, ...updates }
                    : round,
            ),
        );
    }

    function updateRoundSettings(
        roundNumber: number,
        updates: Partial<RoundSettings>,
    ) {
        setRounds((previous) =>
            previous.map((round) =>
                round.roundNumber === roundNumber
                    ? {
                        ...round,
                        settings: {
                            ...round.settings,
                            ...updates,
                        },
                    }
                    : round,
            ),
        );
    }

    function handleTotalRoundsChange(totalRounds: number) {
        setForm((previous) => ({
            ...previous,
            totalRounds,
        }));

        setRounds((previous) => {
            const nextRounds = createInitialRounds(totalRounds);

            return nextRounds.map((nextRound) => {
                const existing = previous.find(
                    (round) =>
                        round.roundNumber === nextRound.roundNumber,
                );

                return existing || nextRound;
            });
        });
    }

    const filteredEvents = events.filter((event) => {
        const searchValue = search.trim().toLowerCase();

        const matchesSearch =
            !searchValue ||
            event.eventName.toLowerCase().includes(searchValue) ||
            event.eventCode.toLowerCase().includes(searchValue);

        const matchesStatus =
            statusFilter === "all" ||
            event.status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    async function handleCreateEvent(
        e: React.FormEvent<HTMLFormElement>,
    ) {
        e.preventDefault();

        setSubmitting(true);
        setModalError("");

        try {
            const payload = {
                event: {
                    eventName: form.eventName.trim(),
                    eventCode: form.eventCode.trim().toUpperCase(),
                    description: form.description.trim(),
                    eventDate: form.eventDate,
                    totalRounds: Number(form.totalRounds),
                },

                rounds: rounds.map((round) => ({
                    roundNumber: round.roundNumber,
                    roundName: round.roundName.trim(),
                    description: round.description.trim(),

                    settings: {
                        teamTimeLimitSeconds:
                            round.settings.teamTimeLimitSeconds,

                        allowSkip: round.settings.allowSkip,
                        allowPause: round.settings.allowPause,

                        showAnswerAfterQuestion:
                            round.settings.showAnswerAfterQuestion,
                    },
                })),
            };

            const response = await fetch("/api/events", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                credentials: "include",
                body: JSON.stringify(payload),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to create event.",
                );
            }

            setForm(initialForm);
            setRounds(createInitialRounds(3));
            setShowModal(false);

            await loadEvents();
        } catch (err) {
            setModalError(
                err instanceof Error
                    ? err.message
                    : "Unable to create event.",
            );
        } finally {
            setSubmitting(false);
        }
    }

    async function handleDelete(event: EventData) {
        if (event.status !== "draft") return;

        const confirmed = window.confirm(
            `Delete draft event "${event.eventName}"? This cannot be undone.`,
        );

        if (!confirmed) return;

        try {
            setDeletingId(event._id);
            setError("");

            await deleteEvent(event._id);
            await loadEvents();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to delete event.",
            );
        } finally {
            setDeletingId(null);
        }
    }

    const statistics = [
        {
            label: "Total Events",
            value: events.length,
            icon: CalendarDays,
        },
        {
            label: "Published",
            value: events.filter((e) => e.status === "published").length,
            icon: Layers3,
        },
        {
            label: "Ongoing",
            value: events.filter((e) => e.status === "ongoing").length,
            icon: Clock3,
        },
        {
            label: "Completed",
            value: events.filter((e) => e.status === "completed").length,
            icon: Trophy,
        },
    ];

    return (
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">

            {/* PAGE HEADING */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
                        Management
                    </p>

                    <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-slate-900">
                        Events
                    </h1>

                    <p className="mt-1.5 text-sm text-slate-500">
                        Create and manage BOOTFETE symposium events.
                    </p>
                </div>

                {isSuperAdmin && (
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                    >
                        <Plus size={18} />
                        Create Event
                    </button>
                )}
            </div>

            {/* STATISTICS */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {statistics.map((stat) => {
                    const Icon = stat.icon;

                    return (
                        <div
                            key={stat.label}
                            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                        >
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-medium text-slate-500">
                                    {stat.label}
                                </p>

                                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                                    <Icon size={19} />
                                </div>
                            </div>

                            <p className="mt-4 text-3xl font-bold tabular-nums text-slate-900">
                                {loading ? "—" : stat.value}
                            </p>
                        </div>
                    );
                })}
            </section>

            {/* ERROR */}
            {error && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    <div className="flex items-center gap-2.5">
                        <AlertCircle size={18} />
                        <span>{error}</span>
                    </div>

                    <button
                        type="button"
                        onClick={() => setError("")}
                        aria-label="Dismiss error"
                        className="rounded-lg p-1 hover:bg-red-100"
                    >
                        <X size={18} />
                    </button>
                </div>
            )}

            {/* SEARCH AND FILTERS */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-col gap-3 md:flex-row">
                    <div className="relative flex-1">
                        <Search
                            size={18}
                            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                        />

                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search event name or event code..."
                            className={`${fieldInputClass} pl-11`}
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        aria-label="Filter events by status"
                        className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 outline-none focus:border-emerald-500"
                    >
                        <option value="all">All statuses</option>
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="ongoing">Ongoing</option>
                        <option value="completed">Completed</option>
                    </select>

                    <button
                        type="button"
                        onClick={loadEvents}
                        disabled={loading}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                        <RefreshCw
                            size={16}
                            className={loading ? "animate-spin" : ""}
                        />
                        Refresh
                    </button>
                </div>
            </section>

            {/* EVENTS TABLE */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                    <div>
                        <h2 className="font-semibold text-slate-900">
                            All Events
                        </h2>

                        <p className="mt-0.5 text-xs text-slate-500">
                            {filteredEvents.length} event(s) found
                        </p>
                    </div>
                </div>

                {loading ? (
                    <div className="flex items-center justify-center gap-2.5 p-16 text-sm text-slate-500">
                        <Loader2
                            size={18}
                            className="animate-spin text-emerald-600"
                        />
                        Loading events...
                    </div>
                ) : filteredEvents.length === 0 ? (
                    <div className="p-16 text-center">
                        <CalendarDays
                            size={38}
                            className="mx-auto text-slate-300"
                        />

                        <h3 className="mt-4 font-semibold text-slate-800">
                            No events found
                        </h3>

                        <p className="mt-1.5 text-sm text-slate-500">
                            Try changing your search or status filter.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                                <tr>
                                    <th className="px-6 py-3.5">Event</th>
                                    <th className="px-6 py-3.5">Code</th>
                                    <th className="px-6 py-3.5">Date</th>
                                    <th className="px-6 py-3.5">Rounds</th>
                                    <th className="px-6 py-3.5">Status</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {filteredEvents.map((event) => (
                                    <tr
                                        key={event._id}
                                        className="transition hover:bg-slate-50/80"
                                    >
                                        <td className="px-6 py-4">
                                            <p className="font-semibold text-slate-900">
                                                {event.eventName}
                                            </p>

                                            <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                                                {event.description || "No description"}
                                            </p>
                                        </td>

                                        <td className="whitespace-nowrap px-6 py-4">
                                            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold tracking-wide text-slate-700">
                                                {event.eventCode}
                                            </span>
                                        </td>

                                        <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-600">
                                            {event.eventDate
                                                ? new Date(event.eventDate).toLocaleDateString()
                                                : "—"}
                                        </td>

                                        <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-700">
                                            {event.totalRounds}
                                        </td>

                                        <td className="whitespace-nowrap px-6 py-4">
                                            <span
                                                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyles[event.status]}`}
                                            >
                                                {event.status}
                                            </span>
                                        </td>

                                        <td className="whitespace-nowrap px-6 py-4 text-right">
                                            <div className="inline-flex items-center justify-end gap-2">
                                                <Link
                                                    href={`/events/${event._id}`}
                                                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-emerald-600 hover:bg-emerald-50"
                                                >
                                                    Manage
                                                    <ArrowUpRight size={15} />
                                                </Link>

                                                {isSuperAdmin && event.status === "draft" && (
                                                    <button
                                                        type="button"
                                                        disabled={deletingId === event._id}
                                                        onClick={() => handleDelete(event)}
                                                        title="Delete draft event"
                                                        aria-label={`Delete ${event.eventName}`}
                                                        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                                    >
                                                        {deletingId === event._id ? (
                                                            <Loader2 size={16} className="animate-spin" />
                                                        ) : (
                                                            <Trash2 size={16} />
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>

            {/* CREATE EVENT MODAL */}
            {showModal && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="create-event-title"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !submitting) {
                            setShowModal(false);
                        }
                    }}
                    className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm"
                >
                    <div className="my-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-2xl">

                        {/* MODAL HEADER */}
                        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                            <div>
                                <h2
                                    id="create-event-title"
                                    className="text-xl font-bold text-slate-900"
                                >
                                    Create New Event
                                </h2>

                                <p className="mt-1 text-xs text-slate-500">
                                    Configure event details and individual round settings.
                                </p>
                            </div>

                            <button
                                type="button"
                                disabled={submitting}
                                onClick={() => setShowModal(false)}
                                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 disabled:opacity-50"
                                aria-label="Close modal"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <form
                            onSubmit={handleCreateEvent}
                            className="max-h-[80vh] space-y-6 overflow-y-auto p-6"
                        >
                            {modalError && (
                                <div
                                    role="alert"
                                    className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700"
                                >
                                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                                    <span>{modalError}</span>
                                </div>
                            )}

                            {/* EVENT DETAILS */}
                            <section className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <CalendarDays size={18} className="text-emerald-600" />

                                    <h3 className="font-semibold text-slate-900">
                                        Event Details
                                    </h3>
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Event Name *
                                    </label>

                                    <input
                                        required
                                        minLength={3}
                                        maxLength={150}
                                        value={form.eventName}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                eventName: e.target.value,
                                            })
                                        }
                                        placeholder="BOOTFETE 2K27"
                                        className={fieldInputClass}
                                    />
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Event Code *
                                    </label>

                                    <input
                                        required
                                        minLength={3}
                                        maxLength={30}
                                        pattern="[A-Za-z0-9_-]+"
                                        value={form.eventCode}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                eventCode: e.target.value.toUpperCase(),
                                            })
                                        }
                                        placeholder="BOOTFETE27"
                                        className={`${fieldInputClass} uppercase`}
                                    />

                                    <p className="mt-1.5 text-xs text-slate-400">
                                        Only letters, numbers, underscores, and hyphens.
                                    </p>
                                </div>

                                <div>
                                    <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                        Description
                                    </label>

                                    <textarea
                                        rows={3}
                                        maxLength={1000}
                                        value={form.description}
                                        onChange={(e) =>
                                            setForm({
                                                ...form,
                                                description: e.target.value,
                                            })
                                        }
                                        placeholder="Describe your symposium event..."
                                        className={`${fieldInputClass} resize-none`}
                                    />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div>
                                        <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                            Event Date *
                                        </label>

                                        <input
                                            required
                                            type="date"
                                            value={form.eventDate}
                                            onChange={(e) =>
                                                setForm({
                                                    ...form,
                                                    eventDate: e.target.value,
                                                })
                                            }
                                            className={fieldInputClass}
                                        />
                                    </div>

                                    <div>
                                        <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                            Total Rounds *
                                        </label>

                                        <select
                                            value={form.totalRounds}
                                            onChange={(e) =>
                                                handleTotalRoundsChange(
                                                    Number(e.target.value),
                                                )
                                            }
                                            className={fieldInputClass}
                                        >
                                            <option value={1}>1 Round</option>
                                            <option value={2}>2 Rounds</option>
                                            <option value={3}>3 Rounds</option>
                                        </select>
                                    </div>
                                </div>
                            </section>

                            {/* ROUND CONFIGURATIONS */}
                            <section className="space-y-4 border-t border-slate-100 pt-6">
                                <div className="flex items-center gap-2">
                                    <Settings2 size={18} className="text-emerald-600" />

                                    <div>
                                        <h3 className="font-semibold text-slate-900">
                                            Round Configurations
                                        </h3>

                                        <p className="mt-0.5 text-xs text-slate-500">
                                            Configure each round independently.
                                        </p>
                                    </div>
                                </div>

                                {rounds.map((round) => (
                                    <div
                                        key={round.roundNumber}
                                        className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
                                    >
                                        <div className="flex items-center justify-between">
                                            <h4 className="font-bold text-slate-900">
                                                Round {round.roundNumber}
                                            </h4>

                                            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                                                Configuration
                                            </span>
                                        </div>

                                        <div>
                                            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                                Round Name *
                                            </label>

                                            <input
                                                required
                                                maxLength={100}
                                                value={round.roundName}
                                                onChange={(e) =>
                                                    updateRound(
                                                        round.roundNumber,
                                                        { roundName: e.target.value },
                                                    )
                                                }
                                                placeholder={`Round ${round.roundNumber}`}
                                                className={fieldInputClass}
                                            />
                                        </div>

                                        <div>
                                            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                                Round Description
                                            </label>

                                            <textarea
                                                rows={2}
                                                maxLength={500}
                                                value={round.description}
                                                onChange={(e) =>
                                                    updateRound(
                                                        round.roundNumber,
                                                        { description: e.target.value },
                                                    )
                                                }
                                                placeholder="Describe this round..."
                                                className={`${fieldInputClass} resize-none`}
                                            />
                                        </div>

                                        {/* TIME LIMIT */}
                                        <div>
                                            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
                                                Team Time Limit
                                            </label>

                                            <select
                                                value={
                                                    round.settings.teamTimeLimitSeconds === null
                                                        ? "null"
                                                        : String(round.settings.teamTimeLimitSeconds)
                                                }
                                                onChange={(e) => {
                                                    const value = e.target.value;

                                                    updateRoundSettings(
                                                        round.roundNumber,
                                                        {
                                                            teamTimeLimitSeconds:
                                                                value === "null"
                                                                    ? null
                                                                    : Number(value),
                                                        },
                                                    );
                                                }}
                                                className={fieldInputClass}
                                            >
                                                <option value="null">
                                                    No Time Limit
                                                </option>

                                                <option value="30">30 Seconds</option>
                                                <option value="60">1 Minute</option>
                                                <option value="120">2 Minutes</option>
                                                <option value="180">3 Minutes</option>
                                                <option value="300">5 Minutes</option>
                                                <option value="600">10 Minutes</option>
                                            </select>

                                            <p className="mt-1.5 text-xs text-slate-500">
                                                Selected: {formatDuration(
                                                    round.settings.teamTimeLimitSeconds,
                                                )}
                                            </p>
                                        </div>

                                        {/* ROUND OPTIONS */}
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            {[
                                                {
                                                    key: "allowSkip" as const,
                                                    label: "Allow Skip",
                                                    description: "Allow the team to skip a question.",
                                                },
                                                {
                                                    key: "allowPause" as const,
                                                    label: "Allow Pause",
                                                    description: "Allow the organizer to pause the round.",
                                                },
                                                {
                                                    key: "showAnswerAfterQuestion" as const,
                                                    label: "Show Answer",
                                                    description: "Reveal the answer after each question.",
                                                },
                                            ].map((option) => (
                                                <label
                                                    key={option.key}
                                                    className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={round.settings[option.key]}
                                                        onChange={(e) =>
                                                            updateRoundSettings(
                                                                round.roundNumber,
                                                                {
                                                                    [option.key]: e.target.checked,
                                                                },
                                                            )
                                                        }
                                                        className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                                    />

                                                    <span>
                                                        <span className="block text-sm font-semibold text-slate-800">
                                                            {option.label}
                                                        </span>

                                                        <span className="mt-0.5 block text-xs text-slate-500">
                                                            {option.description}
                                                        </span>
                                                    </span>
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </section>

                            {/* FORM ACTIONS */}
                            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                                <button
                                    type="button"
                                    disabled={submitting}
                                    onClick={() => setShowModal(false)}
                                    className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {submitting && (
                                        <Loader2 size={16} className="animate-spin" />
                                    )}

                                    {submitting
                                        ? "Creating Event..."
                                        : "Create Event & Rounds"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}