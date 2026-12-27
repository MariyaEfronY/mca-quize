"use client";

import { useEffect, useState } from "react";
import {
    AlertCircle,
    CheckCircle2,
    Circle,
    ClipboardCheck,
    Loader2,
    PlayCircle,
    RefreshCw,
    Settings2,
    Trophy,
} from "lucide-react";

import {
    getEvents,
    apiRequest,
    type EventData,
} from "@/lib/api-client";

type RoundStatus = "draft" | "published" | "completed";

interface RoundData {
    _id?: string;
    eventId: string;
    roundNumber: number;
    roundName?: string;
    status?: RoundStatus;
    isPublished?: boolean;
    isCompleted?: boolean;
    totalQuestions?: number;
    totalTeams?: number;
    [key: string]: unknown;
}

interface RoundListResponse {
    success: boolean;
    rounds: RoundData[];
}

const ROUND_INFO = [
    {
        number: 1,
        name: "Visual MCQ Round",
        description: "Image-based and text-based multiple-choice questions.",
    },
    {
        number: 2,
        name: "Rapid Fire Round",
        description: "Five questions per team with a team-level timer.",
    },
    {
        number: 3,
        name: "Final Round",
        description: "Final-stage questions and scoring.",
    },
];

export default function RoundManagementPage() {
    const [events, setEvents] = useState<EventData[]>([]);
    const [eventId, setEventId] = useState("");
    const [roundNumber, setRoundNumber] = useState(1);
    const [rounds, setRounds] = useState<RoundData[]>([]);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const selectedRound = rounds.find(
        (round) => round.roundNumber === roundNumber
    );

    const currentRoundInfo = ROUND_INFO.find(
        (round) => round.number === roundNumber
    );

    useEffect(() => {
        async function loadEvents() {
            try {
                setLoading(true);
                const response = await getEvents();
                setEvents(response.events || []);

                if (response.events?.length) {
                    setEventId(response.events[0]._id);
                }
            } catch (err) {
                setError(
                    err instanceof Error ? err.message : "Unable to load events."
                );
            } finally {
                setLoading(false);
            }
        }

        loadEvents();
    }, []);

    async function loadRounds() {
        if (!eventId) return;

        try {
            setLoading(true);
            setError("");

            const response = await apiRequest<RoundListResponse>(
                `/api/rounds?eventId=${encodeURIComponent(eventId)}`
            );

            setRounds(response.rounds || []);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Unable to load rounds."
            );
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        if (!eventId) return;

        const timer = window.setTimeout(() => {
            void loadRounds();
        }, 0);

        return () => window.clearTimeout(timer);
        // loadRounds reads the current eventId; eventId is the trigger.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [eventId]);

    async function executeAction(
        action: "validate" | "publish" | "complete"
    ) {
        if (!eventId) {
            setError("Please select an event.");
            return;
        }

        const actionLabels = {
            validate: "validate this round",
            publish: "publish this round",
            complete: "complete this round",
        };

        if (!window.confirm(`Are you sure you want to ${actionLabels[action]}?`)) {
            return;
        }

        try {
            setActionLoading(true);
            setError("");
            setMessage("");

            await apiRequest(
                `/api/rounds/${roundNumber}/${action}`,
                {
                    method: "POST",
                    body: JSON.stringify({ eventId }),
                }
            );

            setMessage(
                action === "validate"
                    ? "Round validation completed successfully."
                    : action === "publish"
                        ? "Round published successfully."
                        : "Round marked as completed."
            );

            await loadRounds();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : `Unable to ${action} the round.`
            );
        } finally {
            setActionLoading(false);
        }
    }

    function getStatus(round?: RoundData) {
        if (!round) return "Not configured";

        if (round.isCompleted || round.status === "completed") {
            return "Completed";
        }

        if (round.isPublished || round.status === "published") {
            return "Published";
        }

        return round.status || "Draft";
    }

    if (loading && events.length === 0) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-7xl space-y-8 p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-sm font-medium text-indigo-600">
                        EVENT MANAGEMENT
                    </p>
                    <h1 className="mt-1 text-3xl font-bold text-gray-900">
                        Round Configuration
                    </h1>
                    <p className="mt-2 text-sm text-gray-500">
                        Validate, publish and manage the lifecycle of each round.
                    </p>
                </div>

                <button
                    onClick={loadRounds}
                    disabled={!eventId || loading}
                    className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
                >
                    <RefreshCw size={16} />
                    Refresh
                </button>
            </div>

            {error && (
                <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    {error}
                </div>
            )}

            {message && (
                <div className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                    {message}
                </div>
            )}

            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Select Event
                </label>

                <select
                    value={eventId}
                    onChange={(e) => setEventId(e.target.value)}
                    className="w-full max-w-xl rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500"
                >
                    <option value="">Choose an event</option>
                    {events.map((event) => (
                        <option key={event._id} value={event._id}>
                            {event.eventName}
                        </option>
                    ))}
                </select>
            </section>

            <section className="grid gap-4 md:grid-cols-3">
                {ROUND_INFO.map((round) => {
                    const data = rounds.find(
                        (item) => item.roundNumber === round.number
                    );

                    const active = roundNumber === round.number;
                    const status = getStatus(data);

                    return (
                        <button
                            key={round.number}
                            onClick={() => setRoundNumber(round.number)}
                            className={`rounded-2xl border p-5 text-left transition ${active
                                    ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100"
                                    : "border-gray-200 bg-white hover:border-indigo-300"
                                }`}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold text-indigo-600">
                                    ROUND {round.number}
                                </span>
                                {status === "Completed" ? (
                                    <CheckCircle2 className="text-green-600" size={20} />
                                ) : status === "Published" ? (
                                    <PlayCircle className="text-indigo-600" size={20} />
                                ) : (
                                    <Circle className="text-gray-400" size={20} />
                                )}
                            </div>

                            <h2 className="mt-4 text-lg font-bold text-gray-900">
                                {round.name}
                            </h2>

                            <p className="mt-2 min-h-10 text-sm text-gray-500">
                                {round.description}
                            </p>

                            <div className="mt-5 border-t border-gray-200 pt-4">
                                <span className="text-xs text-gray-500">Current status</span>
                                <p className="mt-1 text-sm font-semibold text-gray-800">
                                    {status}
                                </p>
                            </div>
                        </button>
                    );
                })}
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <div className="flex items-center gap-2">
                            <Settings2 className="text-indigo-600" size={20} />
                            <h2 className="text-xl font-bold text-gray-900">
                                {currentRoundInfo?.name}
                            </h2>
                        </div>
                        <p className="mt-2 text-sm text-gray-500">
                            Configure and control this round&apos;s lifecycle.
                        </p>
                    </div>

                    <span className="w-fit rounded-full bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700">
                        {getStatus(selectedRound)}
                    </span>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl bg-gray-50 p-4">
                        <p className="text-sm text-gray-500">Round number</p>
                        <p className="mt-1 text-2xl font-bold text-gray-900">
                            {roundNumber}
                        </p>
                    </div>

                    <div className="rounded-xl bg-gray-50 p-4">
                        <p className="text-sm text-gray-500">Configured questions</p>
                        <p className="mt-1 text-2xl font-bold text-gray-900">
                            {selectedRound?.totalQuestions ?? "—"}
                        </p>
                    </div>

                    <div className="rounded-xl bg-gray-50 p-4">
                        <p className="text-sm text-gray-500">Participating teams</p>
                        <p className="mt-1 text-2xl font-bold text-gray-900">
                            {selectedRound?.totalTeams ?? "—"}
                        </p>
                    </div>

                    <div className="rounded-xl bg-gray-50 p-4">
                        <p className="text-sm text-gray-500">Lifecycle status</p>
                        <p className="mt-1 text-lg font-bold text-gray-900">
                            {getStatus(selectedRound)}
                        </p>
                    </div>
                </div>

                <div className="mt-8">
                    <h3 className="mb-4 font-semibold text-gray-900">
                        Round Lifecycle Actions
                    </h3>

                    <div className="grid gap-3 sm:grid-cols-3">
                        <button
                            onClick={() => executeAction("validate")}
                            disabled={!eventId || actionLoading}
                            className="flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                        >
                            <ClipboardCheck size={18} />
                            Validate Round
                        </button>

                        <button
                            onClick={() => executeAction("publish")}
                            disabled={
                                !eventId ||
                                actionLoading ||
                                selectedRound?.isPublished ||
                                selectedRound?.status === "published" ||
                                selectedRound?.status === "completed"
                            }
                            className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                            <PlayCircle size={18} />
                            Publish Round
                        </button>

                        <button
                            onClick={() => executeAction("complete")}
                            disabled={
                                !eventId ||
                                actionLoading ||
                                selectedRound?.isCompleted ||
                                selectedRound?.status === "completed"
                            }
                            className="flex items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                        >
                            <Trophy size={18} />
                            Complete Round
                        </button>
                    </div>

                    {actionLoading && (
                        <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
                            <Loader2 size={16} className="animate-spin" />
                            Processing round action...
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
}