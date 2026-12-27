"use client";

import { useCallback, useEffect, useState } from "react";
import {
    AlertCircle,
    Download,
    Loader2,
    RefreshCw,
    Trophy,
} from "lucide-react";

import {
    apiRequest,
    getEvents,
    type EventData,
} from "@/lib/api-client";

interface LeaderboardEntry {
    rank: number;
    teamId: string | {
        _id: string;
        teamName?: string;
        teamCode?: string;
    };
    teamName?: string;
    teamCode?: string;
    round1Score?: number;
    round2Score?: number;
    round3Score?: number;
    totalScore?: number;
    score?: number;
}

interface LeaderboardResponse {
    success: boolean;
    leaderboard: LeaderboardEntry[];
    entries?: LeaderboardEntry[];
}

type LeaderboardMode = "overall" | "round";

const selectClass =
    "w-full max-w-xl rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 [color-scheme:light] outline-none focus:border-indigo-500";

export default function LeaderboardPage() {
    const [events, setEvents] = useState<EventData[]>([]);
    const [eventId, setEventId] = useState("");
    const [roundNumber, setRoundNumber] = useState(1);

    const [mode, setMode] = useState<LeaderboardMode>("overall");
    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function initialize() {
            try {
                const response = await getEvents();
                if (cancelled) return;

                const availableEvents = response.events || [];
                setEvents(availableEvents);

                if (availableEvents.length) {
                    setEventId(availableEvents[0]._id);
                } else {
                    setLoading(false);
                }
            } catch (err) {
                if (cancelled) return;
                setError(
                    err instanceof Error ? err.message : "Unable to load events."
                );
                setLoading(false);
            }
        }

        void initialize();

        return () => {
            cancelled = true;
        };
    }, []);

    const loadLeaderboard = useCallback(async (isCancelled?: () => boolean) => {
        if (!eventId || isCancelled?.()) return;

        try {
            setLoading(true);
            setError("");

            const query = new URLSearchParams({
                eventId,
                ...(mode === "round"
                    ? { roundNumber: String(roundNumber) }
                    : {}),
            });

            const response = await apiRequest<LeaderboardResponse>(
                `/api/leaderboard?${query.toString()}`
            );

            if (isCancelled?.()) return;

            setEntries(response.leaderboard || response.entries || []);
        } catch (err) {
            if (isCancelled?.()) return;
            setEntries([]);
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load leaderboard."
            );
        } finally {
            if (!isCancelled?.()) {
                setLoading(false);
            }
        }
    }, [eventId, mode, roundNumber]);

    useEffect(() => {
        if (!eventId) return;

        let cancelled = false;

        const timer = window.setTimeout(() => {
            void loadLeaderboard(() => cancelled);
        }, 0);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [loadLeaderboard, eventId]);

    function getTeamName(entry: LeaderboardEntry) {
        if (entry.teamName) return entry.teamName;

        if (typeof entry.teamId === "object" && entry.teamId !== null) {
            return entry.teamId.teamName || "Unknown Team";
        }

        return entry.teamId || "Unknown Team";
    }

    function getTeamCode(entry: LeaderboardEntry) {
        if (entry.teamCode) return entry.teamCode;

        if (typeof entry.teamId === "object" && entry.teamId !== null) {
            return entry.teamId.teamCode || "—";
        }

        return "—";
    }

    function getScore(entry: LeaderboardEntry) {
        if (mode === "overall") {
            return entry.totalScore ?? entry.score ?? 0;
        }

        const field = `round${roundNumber}Score` as
            | "round1Score"
            | "round2Score"
            | "round3Score";

        return entry[field] ?? entry.score ?? 0;
    }

    function exportCSV() {
        if (!entries.length) return;

        const headers = [
            "Rank",
            "Team Name",
            "Team Code",
            "Round 1 Score",
            "Round 2 Score",
            "Round 3 Score",
            "Total Score",
        ];

        const rows = entries.map((entry, index) => [
            entry.rank ?? index + 1,
            getTeamName(entry),
            getTeamCode(entry),
            entry.round1Score ?? "",
            entry.round2Score ?? "",
            entry.round3Score ?? "",
            entry.totalScore ?? entry.score ?? "",
        ]);

        const escapeCell = (value: string | number) =>
            `"${String(value).replace(/"/g, '""')}"`;

        const csv = [
            headers.map(escapeCell).join(","),
            ...rows.map((row) => row.map(escapeCell).join(",")),
        ].join("\n");

        const blob = new Blob([csv], {
            type: "text/csv;charset=utf-8;",
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `bootfete-leaderboard-${mode}-round-${roundNumber}.csv`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    }

    const topThree = [...entries]
        .sort((a, b) => getScore(b) - getScore(a))
        .slice(0, 3);

    if (loading && events.length === 0) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
        );
    }

    return (
        <main className="mx-auto max-w-7xl space-y-8 p-4 text-gray-900 [color-scheme:light] sm:p-6">
            <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-sm font-semibold text-indigo-600">
                        RESULTS MANAGEMENT
                    </p>

                    <h1 className="mt-1 text-3xl font-bold text-gray-900">
                        Leaderboard
                    </h1>

                    <p className="mt-2 text-sm text-gray-500">
                        Monitor team rankings and competition scores.
                    </p>
                </div>

                <div className="flex flex-wrap gap-3">
                    <button
                        type="button"
                        onClick={() => void loadLeaderboard()}
                        disabled={!eventId || loading}
                        className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </button>

                    <button
                        type="button"
                        onClick={exportCSV}
                        disabled={!entries.length}
                        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                        <Download size={16} />
                        Export CSV
                    </button>
                </div>
            </header>

            {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="shrink-0" />
                    {error}
                </div>
            )}

            <section className="rounded-2xl border border-gray-200 bg-white p-5">
                <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Select Event
                </label>

                <select
                    value={eventId}
                    onChange={(event) => setEventId(event.target.value)}
                    className={selectClass}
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

                <div className="mt-5 flex flex-wrap gap-3">
                    <button
                        type="button"
                        onClick={() => setMode("overall")}
                        className={`rounded-xl px-5 py-3 text-sm font-semibold ${mode === "overall"
                                ? "bg-indigo-600 text-white"
                                : "bg-gray-100 text-gray-700"
                            }`}
                    >
                        Overall Rankings
                    </button>

                    <button
                        type="button"
                        onClick={() => setMode("round")}
                        className={`rounded-xl px-5 py-3 text-sm font-semibold ${mode === "round"
                                ? "bg-indigo-600 text-white"
                                : "bg-gray-100 text-gray-700"
                            }`}
                    >
                        Round-wise Rankings
                    </button>
                </div>

                {mode === "round" && (
                    <select
                        value={roundNumber}
                        onChange={(event) =>
                            setRoundNumber(Number(event.target.value))
                        }
                        className={`${selectClass} mt-4`}
                    >
                        <option value={1} className="bg-white text-gray-900">Round 1</option>
                        <option value={2} className="bg-white text-gray-900">Round 2</option>
                        <option value={3} className="bg-white text-gray-900">Round 3</option>
                    </select>
                )}
            </section>

            {!loading && entries.length > 0 && (
                <section className="grid gap-4 md:grid-cols-3">
                    {topThree.map((entry, index) => {
                        const medals = ["🥇", "🥈", "🥉"];

                        return (
                            <div
                                key={String(entry.rank ?? index)}
                                className="rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm"
                            >
                                <div className="text-4xl">{medals[index]}</div>

                                <h2 className="mt-3 text-lg font-bold text-gray-900">
                                    {getTeamName(entry)}
                                </h2>

                                <p className="mt-1 text-sm text-gray-500">
                                    {getTeamCode(entry)}
                                </p>

                                <p className="mt-4 text-3xl font-bold text-indigo-600">
                                    {getScore(entry)}
                                </p>

                                <p className="mt-1 text-xs text-gray-500">
                                    Points
                                </p>
                            </div>
                        );
                    })}
                </section>
            )}

            <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-gray-200 p-5">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">
                            {mode === "overall"
                                ? "Overall Team Rankings"
                                : `Round ${roundNumber} Rankings`}
                        </h2>

                        <p className="mt-1 text-sm text-gray-500">
                            {entries.length} teams
                        </p>
                    </div>

                    <Trophy className="text-indigo-600" size={24} />
                </div>

                {loading ? (
                    <div className="flex justify-center py-16">
                        <Loader2 className="animate-spin text-indigo-600" />
                    </div>
                ) : entries.length === 0 ? (
                    <div className="py-16 text-center text-sm text-gray-500">
                        No leaderboard data available.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[700px] text-left text-sm">
                            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                                <tr>
                                    <th className="px-5 py-4">Rank</th>
                                    <th className="px-5 py-4">Team</th>
                                    <th className="px-5 py-4">Team Code</th>

                                    {mode === "overall" && (
                                        <>
                                            <th className="px-5 py-4">Round 1</th>
                                            <th className="px-5 py-4">Round 2</th>
                                            <th className="px-5 py-4">Round 3</th>
                                        </>
                                    )}

                                    <th className="px-5 py-4">Score</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-gray-100">
                                {entries.map((entry, index) => (
                                    <tr
                                        key={
                                            typeof entry.teamId === "object" && entry.teamId !== null
                                                ? entry.teamId._id
                                                : `${entry.teamId}-${index}`
                                        }
                                        className="hover:bg-gray-50"
                                    >
                                        <td className="px-5 py-4 font-bold text-gray-900">
                                            #{entry.rank ?? index + 1}
                                        </td>

                                        <td className="px-5 py-4 font-semibold text-gray-900">
                                            {getTeamName(entry)}
                                        </td>

                                        <td className="px-5 py-4 text-gray-500">
                                            {getTeamCode(entry)}
                                        </td>

                                        {mode === "overall" && (
                                            <>
                                                <td className="px-5 py-4">
                                                    {entry.round1Score ?? "—"}
                                                </td>

                                                <td className="px-5 py-4">
                                                    {entry.round2Score ?? "—"}
                                                </td>

                                                <td className="px-5 py-4">
                                                    {entry.round3Score ?? "—"}
                                                </td>
                                            </>
                                        )}

                                        <td className="px-5 py-4 font-bold text-indigo-600">
                                            {getScore(entry)} pts
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </main>
    );
}