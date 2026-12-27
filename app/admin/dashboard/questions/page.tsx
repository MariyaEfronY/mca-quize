"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    ArrowRight,
    BookOpen,
    Image as ImageIcon,
    Zap,
    Trophy,
    Layers3,
    ClipboardList,
    CheckCircle2,
    RefreshCw,
    ChevronDown,
    Loader2,
    AlertCircle,
} from "lucide-react";

const STORAGE_KEY = "bootfete_selected_event";

type EventItem = {
    _id: string;
    eventName: string;
    eventCode?: string;
    status: string;
};

type RoundStats = {
    total: number;
    draft: number;
    active: number;
    archived: number;
};

const emptyStats: RoundStats = {
    total: 0,
    draft: 0,
    active: 0,
    archived: 0,
};

const rounds = [
    {
        number: 1,
        title: "Visual Quiz",
        subtitle: "Multiple Choice Questions",
        description:
            "Create image-based and text-based MCQs with four answer options.",
        icon: ImageIcon,
        features: [
            "Text questions",
            "Image questions",
            "Four answer options",
            "Correct answer selection",
            "Marks configuration",
        ],
        href: "/admin/dashboard/questions/round-1",
    },
    {
        number: 2,
        title: "Rapid Fire",
        subtitle: "Team-Based Questions",
        description:
            "Manage rapid-fire questions and configure questions for each team.",
        icon: Zap,
        features: [
            "Five questions per team",
            "Question ordering",
            "Team timer configuration",
            "Manual evaluation",
            "Correct, wrong and skipped answers",
        ],
        href: "/admin/dashboard/questions/round-2",
    },
    {
        number: 3,
        title: "Final Round",
        subtitle: "Advanced Quiz Questions",
        description:
            "Create and organize questions for the final competition round.",
        icon: Trophy,
        features: [
            "Question management",
            "Answer configuration",
            "Marks allocation",
            "Question ordering",
            "Round preparation",
        ],
        href: "/admin/dashboard/questions/round-3",
    },
];

export default function QuestionsPage() {
    const [events, setEvents] = useState<EventItem[]>([]);
    const [selectedEvent, setSelectedEvent] = useState("");
    const [stats, setStats] = useState<Record<number, RoundStats>>({
        1: { ...emptyStats },
        2: { ...emptyStats },
        3: { ...emptyStats },
    });

    const [loadingEvents, setLoadingEvents] = useState(true);
    const [loadingStats, setLoadingStats] = useState(false);
    const [error, setError] = useState("");

    // =====================================
    // FETCH EVENTS
    // =====================================

    const fetchEvents = useCallback(async () => {
        try {
            setLoadingEvents(true);
            setError("");

            const response = await fetch("/api/events", {
                credentials: "include",
                cache: "no-store",
            });

            const result = await response.json();

            if (!response.ok || result.success === false) {
                throw new Error(result.message || "Unable to fetch events.");
            }

            const eventList: EventItem[] = Array.isArray(result.events)
                ? result.events
                : Array.isArray(result.data)
                    ? result.data
                    : Array.isArray(result)
                        ? result
                        : [];

            setEvents(eventList);

            const savedEvent =
                typeof window !== "undefined"
                    ? localStorage.getItem(STORAGE_KEY)
                    : null;

            const validSavedEvent = eventList.some(
                (event) => event._id === savedEvent
            );

            if (validSavedEvent) {
                setSelectedEvent(savedEvent!);
            } else if (eventList.length > 0) {
                setSelectedEvent(eventList[0]._id);
            }
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Unable to load events."
            );
        } finally {
            setLoadingEvents(false);
        }
    }, []);

    // =====================================
    // FETCH ROUND STATISTICS
    // =====================================

    const fetchRoundStats = useCallback(async (eventId: string) => {
        try {
            setLoadingStats(true);
            setError("");

            const roundResults = await Promise.all(
                [1, 2, 3].map(async (roundNumber) => {
                    const statuses = ["draft", "active", "archived"];

                    const responses = await Promise.all(
                        statuses.map(async (status) => {
                            const params = new URLSearchParams({
                                eventId,
                                roundNumber: String(roundNumber),
                                status,
                                page: "1",
                                limit: "1",
                            });

                            const response = await fetch(
                                `/api/questions?${params.toString()}`,
                                {
                                    credentials: "include",
                                    cache: "no-store",
                                }
                            );

                            const result = await response.json();

                            if (!response.ok || result.success === false) {
                                throw new Error(
                                    result.message ||
                                    `Unable to fetch Round ${roundNumber}.`
                                );
                            }

                            return result.pagination?.total ?? 0;
                        })
                    );

                    return {
                        roundNumber,
                        stats: {
                            total: responses.reduce(
                                (sum, count) => sum + count,
                                0
                            ),
                            draft: responses[0],
                            active: responses[1],
                            archived: responses[2],
                        },
                    };
                })
            );

            const updatedStats: Record<number, RoundStats> = {};

            roundResults.forEach(({ roundNumber, stats }) => {
                updatedStats[roundNumber] = stats;
            });

            setStats(updatedStats);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load question statistics."
            );
        } finally {
            setLoadingStats(false);
        }
    }, []);

    // =====================================
    // INITIALIZE
    // =====================================

    useEffect(() => {
        const timer = window.setTimeout(() => {
            void fetchEvents();
        }, 0);

        return () => window.clearTimeout(timer);
    }, [fetchEvents]);

    // =====================================
    // EVENT SELECTION
    // =====================================

    useEffect(() => {
        if (!selectedEvent) return;

        localStorage.setItem(STORAGE_KEY, selectedEvent);

        const timer = window.setTimeout(() => {
            void fetchRoundStats(selectedEvent);
        }, 0);

        return () => window.clearTimeout(timer);
    }, [selectedEvent, fetchRoundStats]);

    const currentEvent = events.find(
        (event) => event._id === selectedEvent
    );

    const totalQuestions = Object.values(stats).reduce(
        (sum, item) => sum + item.total,
        0
    );

    const handleRefresh = () => {
        if (selectedEvent) {
            fetchRoundStats(selectedEvent);
        }
    };

    return (
        <div className="space-y-8">

            {/* HEADER */}

            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

                <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-indigo-600">
                        <BookOpen size={17} />
                        Competition Configuration
                    </div>

                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
                        Question Management
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Create, organize and manage questions across all competition rounds.
                    </p>
                </div>

                <button
                    onClick={handleRefresh}
                    disabled={!selectedEvent || loadingStats}
                    className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw
                        size={16}
                        className={loadingStats ? "animate-spin" : ""}
                    />
                    Refresh
                </button>

            </div>

            {/* EVENT SELECTOR */}

            <div className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm">

                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

                    <div>
                        <h2 className="font-bold text-slate-900">
                            Select Competition Event
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Choose an event to manage its questions.
                        </p>
                    </div>

                    <div className="relative w-full sm:max-w-sm">

                        <select
                            value={selectedEvent}
                            onChange={(e) => setSelectedEvent(e.target.value)}
                            disabled={loadingEvents || events.length === 0}
                            className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-10 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:opacity-50"
                        >
                            <option value="">
                                {loadingEvents
                                    ? "Loading events..."
                                    : "Select an event"}
                            </option>

                            {events.map((event) => (
                                <option key={event._id} value={event._id}>
                                    {event.eventName}
                                    {event.eventCode
                                        ? ` (${event.eventCode})`
                                        : ""}
                                </option>
                            ))}
                        </select>

                        <ChevronDown
                            size={17}
                            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                        />

                    </div>

                </div>

                {currentEvent && (
                    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">

                        <span className="text-sm text-slate-500">
                            Selected event:
                        </span>

                        <span className="font-semibold text-indigo-700">
                            {currentEvent.eventName}
                        </span>

                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase text-slate-600">
                            {currentEvent.status}
                        </span>

                    </div>
                )}

            </div>

            {/* ERROR */}

            {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={19} className="mt-0.5 shrink-0" />

                    <div>
                        <p className="font-semibold">Something went wrong</p>
                        <p className="mt-1">{error}</p>
                    </div>
                </div>
            )}

            {/* OVERVIEW */}

            <div className="grid gap-4 sm:grid-cols-3">

                <OverviewCard
                    icon={<Layers3 size={21} />}
                    title="Total Rounds"
                    value="03"
                    description="Competition structure"
                />

                <OverviewCard
                    icon={<ClipboardList size={21} />}
                    title="Total Questions"
                    value={
                        loadingStats
                            ? "..."
                            : totalQuestions.toString()
                    }
                    description="Across all competition rounds"
                />

                <OverviewCard
                    icon={<CheckCircle2 size={21} />}
                    title="Question Bank"
                    value={selectedEvent ? "Connected" : "Waiting"}
                    description={
                        selectedEvent
                            ? "Event question bank"
                            : "Select an event first"
                    }
                />

            </div>

            {/* ROUND CARDS */}

            <div>

                <div className="mb-5">

                    <h2 className="text-lg font-bold text-slate-900">
                        Competition Rounds
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        Select a round to manage its questions.
                    </p>

                </div>

                <div className="grid gap-6 xl:grid-cols-3">

                    {rounds.map((round) => {
                        const Icon = round.icon;
                        const roundStats = stats[round.number];

                        const href = `${round.href}?eventId=${selectedEvent}`;

                        return (
                            <div
                                key={round.number}
                                className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 transition-all hover:-translate-y-1 hover:border-indigo-200 hover:shadow-lg"
                            >

                                {/* ICON */}

                                <div className="flex items-center justify-between">

                                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                                        <Icon size={24} />
                                    </div>

                                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                                        ROUND {round.number}
                                    </span>

                                </div>

                                {/* INFORMATION */}

                                <div className="mt-6">

                                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                                        {round.subtitle}
                                    </p>

                                    <h3 className="mt-2 text-xl font-bold text-slate-900">
                                        {round.title}
                                    </h3>

                                    <p className="mt-3 min-h-12 text-sm leading-6 text-slate-500">
                                        {round.description}
                                    </p>

                                </div>

                                {/* QUESTION STATISTICS */}

                                <div className="mt-5 grid grid-cols-2 gap-2">

                                    <StatBox
                                        label="Total"
                                        value={
                                            loadingStats
                                                ? "..."
                                                : roundStats.total
                                        }
                                    />

                                    <StatBox
                                        label="Draft"
                                        value={
                                            loadingStats
                                                ? "..."
                                                : roundStats.draft
                                        }
                                    />

                                    <StatBox
                                        label="Active"
                                        value={
                                            loadingStats
                                                ? "..."
                                                : roundStats.active
                                        }
                                    />

                                    <StatBox
                                        label="Archived"
                                        value={
                                            loadingStats
                                                ? "..."
                                                : roundStats.archived
                                        }
                                    />

                                </div>

                                {/* FEATURES */}

                                <div className="mt-6 flex-1 space-y-3 border-t border-slate-100 pt-5">

                                    {round.features.map((feature) => (
                                        <div
                                            key={feature}
                                            className="flex items-center gap-2 text-sm text-slate-600"
                                        >
                                            <CheckCircle2
                                                size={15}
                                                className="shrink-0 text-emerald-500"
                                            />

                                            {feature}
                                        </div>
                                    ))}

                                </div>

                                {/* NAVIGATION */}

                                <Link
                                    href={href}
                                    aria-disabled={!selectedEvent}
                                    onClick={(e) => {
                                        if (!selectedEvent) {
                                            e.preventDefault();
                                        }
                                    }}
                                    className={`mt-7 flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white transition ${selectedEvent
                                        ? "bg-indigo-600 hover:bg-indigo-700"
                                        : "cursor-not-allowed bg-slate-300"
                                        }`}
                                >
                                    Manage Questions

                                    <ArrowRight
                                        size={17}
                                        className="transition-transform group-hover:translate-x-1"
                                    />

                                </Link>

                            </div>
                        );
                    })}

                </div>

            </div>

            {/* INFORMATION */}

            <div className="rounded-2xl border border-blue-100 bg-blue-50 p-5">

                <div className="flex gap-3">

                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
                        <BookOpen size={20} />
                    </div>

                    <div>

                        <h3 className="font-semibold text-blue-900">
                            Question Management Guidelines
                        </h3>

                        <p className="mt-2 text-sm leading-6 text-blue-800">
                            Prepare questions before publishing a competition round.
                            Validate question configurations and assignments before
                            making them available for the live competition.
                        </p>

                    </div>

                </div>

            </div>

            {loadingEvents && (
                <div className="flex items-center justify-center gap-2 text-sm text-slate-500">
                    <Loader2 size={16} className="animate-spin" />
                    Loading competition events...
                </div>
            )}

            {!loadingEvents && events.length === 0 && !error && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                    No events found. Create an event before managing questions.
                </div>
            )}

        </div>
    );
}

function OverviewCard({
    icon,
    title,
    value,
    description,
}: {
    icon: React.ReactNode;
    title: string;
    value: string;
    description: string;
}) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">

            <div className="flex items-center justify-between">

                <div className="text-sm font-medium text-slate-500">
                    {title}
                </div>

                <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                    {icon}
                </div>

            </div>

            <div className="mt-3 text-2xl font-bold text-slate-900">
                {value}
            </div>

            <p className="mt-1 text-xs text-slate-500">
                {description}
            </p>

        </div>
    );
}

function StatBox({
    label,
    value,
}: {
    label: string;
    value: number | string;
}) {
    return (
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="mt-1 text-lg font-bold text-slate-900">
                {value}
            </p>
        </div>
    );
}