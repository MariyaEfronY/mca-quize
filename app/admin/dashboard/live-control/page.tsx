"use client";

import { useEffect, useState, useCallback } from "react";
import {
    Activity,
    AlertCircle,
    ArrowRight,
    CheckCircle2,
    Eye,
    Loader2,
    Pause,
    Play,
    RefreshCw,
    Square,
    Users,
} from "lucide-react";

import {
    getEvents,
    apiRequest,
    type EventData,
} from "@/lib/api-client";

interface LiveSession {
    roundNumber: number;
    status?: string;
    isRunning?: boolean;
    isPaused?: boolean;
    currentQuestion?: number;
    currentTeam?: string;
    totalQuestions?: number;
    totalTeams?: number;
    [key: string]: unknown;
}

interface LiveResponse {
    success: boolean;
    session?: LiveSession;
    liveSession?: LiveSession;
    data?: LiveSession;
    message?: string;
}

type LiveAction =
    | "start"
    | "pause"
    | "resume"
    | "next"
    | "next-team"
    | "reveal"
    | "complete"
    | "stop";

const ACTIONS: {
    action: LiveAction;
    label: string;
    description: string;
}[] = [
        {
            action: "start",
            label: "Start Session",
            description: "Start the selected round.",
        },
        {
            action: "pause",
            label: "Pause",
            description: "Temporarily pause the session.",
        },
        {
            action: "resume",
            label: "Resume",
            description: "Continue a paused session.",
        },
        {
            action: "next",
            label: "Next Question",
            description: "Move to the next question.",
        },
        {
            action: "next-team",
            label: "Next Team",
            description: "Move to the next participating team.",
        },
        {
            action: "reveal",
            label: "Reveal Answer",
            description: "Reveal the current answer.",
        },
        {
            action: "complete",
            label: "Complete Round",
            description: "Complete the current round.",
        },
        {
            action: "stop",
            label: "Stop Session",
            description: "Stop the live session.",
        },
    ];

export default function LiveControlPage() {
    const [events, setEvents] = useState<EventData[]>([]);
    const [eventId, setEventId] = useState("");
    const [roundNumber, setRoundNumber] = useState(1);

    const [session, setSession] = useState<LiveSession | null>(null);

    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function initialize() {
            try {
                setLoading(true);

                const response = await getEvents();
                if (cancelled) return;

                setEvents(response.events || []);

                if (response.events?.length) {
                    setEventId(response.events[0]._id);
                }
            } catch (err) {
                if (cancelled) return;
                setError(
                    err instanceof Error ? err.message : "Unable to load events."
                );
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        void initialize();

        return () => {
            cancelled = true;
        };
    }, []);

    const loadSession = useCallback(async () => {
        if (!eventId) return;

        try {
            const response = await apiRequest<LiveResponse>(
                `/api/live/${roundNumber}?eventId=${encodeURIComponent(eventId)}`
            );

            setSession(
                response.session || response.liveSession || response.data || null
            );
            setError("");
        } catch (err) {
            setSession(null);
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to retrieve live session."
            );
        }
    }, [eventId, roundNumber]);

    useEffect(() => {
        if (!eventId) return;

        const initialTimer = window.setTimeout(() => {
            void loadSession();
        }, 0);

        const interval = window.setInterval(() => {
            void loadSession();
        }, 5000);

        return () => {
            window.clearTimeout(initialTimer);
            window.clearInterval(interval);
        };
    }, [eventId, roundNumber, loadSession]);

    async function performAction(action: LiveAction) {
        if (!eventId) {
            setError("Select an event first.");
            return;
        }

        const confirmationRequired = [
            "start",
            "complete",
            "stop",
        ].includes(action);

        if (
            confirmationRequired &&
            !window.confirm(`Are you sure you want to ${action} this session?`)
        ) {
            return;
        }

        try {
            setActionLoading(true);
            setError("");
            setMessage("");

            await apiRequest<LiveResponse>(
                `/api/live/${roundNumber}/${action}`,
                {
                    method: "POST",
                    body: JSON.stringify({ eventId }),
                }
            );

            setMessage(`${action.replace("-", " ")} action completed.`);

            await loadSession();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : `Unable to execute ${action}.`
            );
        } finally {
            setActionLoading(false);
        }
    }

    const status = session?.isPaused
        ? "Paused"
        : session?.isRunning
            ? "Running"
            : session?.status || "Not Started";

    const statusColor =
        status.toLowerCase() === "running"
            ? "bg-green-100 text-green-700"
            : status.toLowerCase() === "paused"
                ? "bg-yellow-100 text-yellow-700"
                : "bg-gray-100 text-gray-700";

    if (loading) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
        );
    }

    return (
        <main className="mx-auto max-w-7xl space-y-8 p-6 text-slate-900 [color-scheme:light]">
            <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-sm font-semibold text-indigo-600">
                        ORGANIZER CONTROL ROOM
                    </p>

                    <h1 className="mt-1 text-3xl font-bold text-gray-900">
                        Live Quiz Control
                    </h1>

                    <p className="mt-2 text-sm text-gray-500">
                        Control the live quiz session and monitor its progress.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void loadSession()}
                    disabled={!eventId}
                    className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                    <RefreshCw size={16} />
                    Refresh Status
                </button>
            </header>

            {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="shrink-0" />
                    {error}
                </div>
            )}

            {message && (
                <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                    <CheckCircle2 size={18} className="shrink-0" />
                    {message}
                </div>
            )}

            <section className="grid gap-4 rounded-2xl border border-gray-200 bg-white p-5 sm:grid-cols-2">
                <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                        Select Event
                    </label>

                    <select
                        value={eventId}
                        onChange={(e) => setEventId(e.target.value)}
                        className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-indigo-500"
                    >
                        <option value="" className="bg-white text-gray-900">
                            Choose event
                        </option>

                        {events.map((event) => (
                            <option
                                key={event._id}
                                value={event._id}
                                className="bg-white text-gray-900"
                            >
                                {event.eventName}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="mb-2 block text-sm font-semibold text-gray-700">
                        Select Round
                    </label>

                    <select
                        value={roundNumber}
                        onChange={(e) => setRoundNumber(Number(e.target.value))}
                        className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-indigo-500"
                    >
                        <option value={1} className="bg-white text-gray-900">
                            Round 1 - Visual MCQ
                        </option>
                        <option value={2} className="bg-white text-gray-900">
                            Round 2 - Rapid Fire
                        </option>
                        <option value={3} className="bg-white text-gray-900">
                            Round 3 - Final Round
                        </option>
                    </select>
                </div>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="flex items-center gap-3">
                        <div className="rounded-xl bg-indigo-100 p-3 text-indigo-700">
                            <Activity size={24} />
                        </div>

                        <div>
                            <h2 className="text-xl font-bold text-gray-900">
                                Live Session Status
                            </h2>
                            <p className="text-sm text-gray-500">
                                Round {roundNumber}
                            </p>
                        </div>
                    </div>

                    <span
                        className={`w-fit rounded-full px-4 py-2 text-sm font-semibold ${statusColor}`}
                    >
                        {status}
                    </span>
                </div>

                <div className="mt-8 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-xl bg-gray-50 p-5">
                        <p className="text-sm text-gray-500">Current Question</p>
                        <p className="mt-2 text-3xl font-bold text-gray-900">
                            {session?.currentQuestion ?? "—"}
                        </p>
                    </div>

                    <div className="rounded-xl bg-gray-50 p-5">
                        <p className="text-sm text-gray-500">Current Team</p>
                        <p className="mt-2 flex items-center gap-2 text-lg font-bold text-gray-900">
                            <Users size={19} />
                            {session?.currentTeam ?? "—"}
                        </p>
                    </div>

                    <div className="rounded-xl bg-gray-50 p-5">
                        <p className="text-sm text-gray-500">Total Questions</p>
                        <p className="mt-2 text-3xl font-bold text-gray-900">
                            {session?.totalQuestions ?? "—"}
                        </p>
                    </div>
                </div>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="text-xl font-bold text-gray-900">
                    Session Controls
                </h2>

                <p className="mt-2 text-sm text-gray-500">
                    Use these controls to manage the active round.
                </p>

                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {ACTIONS.map((item) => {
                        const iconMap = {
                            start: Play,
                            pause: Pause,
                            resume: Play,
                            next: ArrowRight,
                            "next-team": Users,
                            reveal: Eye,
                            complete: CheckCircle2,
                            stop: Square,
                        };

                        const Icon = iconMap[item.action];

                        return (
                            <button
                                key={item.action}
                                type="button"
                                onClick={() => void performAction(item.action)}
                                disabled={!eventId || actionLoading}
                                className="rounded-xl border border-gray-200 bg-white p-4 text-left transition hover:border-indigo-400 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <div className="flex items-center justify-between">
                                    <Icon size={20} className="text-indigo-600" />

                                    {actionLoading && (
                                        <Loader2
                                            size={16}
                                            className="animate-spin text-gray-400"
                                        />
                                    )}
                                </div>

                                <h3 className="mt-4 font-semibold text-gray-900">
                                    {item.label}
                                </h3>

                                <p className="mt-1 text-xs leading-5 text-gray-500">
                                    {item.description}
                                </p>
                            </button>
                        );
                    })}
                </div>
            </section>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                <strong>Organizer safety:</strong> Test these controls using a test
                event before using them during the actual symposium. Each action
                should be authorized and validated by the backend.
            </div>
        </main>
    );
}