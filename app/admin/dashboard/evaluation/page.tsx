"use client";

import { useCallback, useEffect, useState } from "react";
import {
    AlertCircle,
    CheckCircle2,
    ClipboardCheck,
    Loader2,
    RefreshCw,
    Save,
    Trophy,
    XCircle,
} from "lucide-react";

import {
    apiRequest,
    getEvents,
    type EventData,
} from "@/lib/api-client";

type EvaluationStatus = "correct" | "incorrect" | "skipped" | "";

interface AnswerData {
    _id: string;
    eventId: string;
    teamId: string | {
        _id: string;
        teamName?: string;
        teamCode?: string;
    };
    questionId: string;
    roundNumber: number;
    answer?: string;
    submittedAnswer?: string;
    status?: string;
    evaluationStatus?: EvaluationStatus;
    awardedMarks?: number;
    evaluated?: boolean;
    createdAt?: string;
}

interface AnswersResponse {
    success: boolean;
    answers: AnswerData[];
}

interface EvaluationForm {
    status: EvaluationStatus;
    marks: number;
}

const fieldClass =
    "w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 [color-scheme:light] outline-none focus:border-indigo-500";

export default function EvaluationPage() {
    const [events, setEvents] = useState<EventData[]>([]);
    const [eventId, setEventId] = useState("");
    const [roundNumber, setRoundNumber] = useState(1);

    const [answers, setAnswers] = useState<AnswerData[]>([]);
    const [evaluations, setEvaluations] = useState<
        Record<string, EvaluationForm>
    >({});

    const [loading, setLoading] = useState(true);
    const [savingId, setSavingId] = useState("");
    const [recalculating, setRecalculating] = useState(false);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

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

    const loadAnswers = useCallback(async (isCancelled?: () => boolean) => {
        if (!eventId || isCancelled?.()) return;

        try {
            setLoading(true);
            setError("");

            const response = await apiRequest<AnswersResponse>(
                `/api/answers?eventId=${encodeURIComponent(
                    eventId
                )}&roundNumber=${roundNumber}`
            );

            if (isCancelled?.()) return;

            const records = response.answers || [];

            setAnswers(records);

            const initial: Record<string, EvaluationForm> = {};

            records.forEach((answer) => {
                initial[answer._id] = {
                    status: answer.evaluationStatus || "",
                    marks: answer.awardedMarks ?? 0,
                };
            });

            setEvaluations(initial);
        } catch (err) {
            if (isCancelled?.()) return;
            setError(
                err instanceof Error ? err.message : "Unable to load answers."
            );
        } finally {
            if (!isCancelled?.()) {
                setLoading(false);
            }
        }
    }, [eventId, roundNumber]);

    useEffect(() => {
        if (!eventId) return;

        let cancelled = false;

        const timer = window.setTimeout(() => {
            void loadAnswers(() => cancelled);
        }, 0);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [eventId, loadAnswers]);

    function updateEvaluation(
        answerId: string,
        patch: Partial<EvaluationForm>
    ) {
        setEvaluations((previous) => ({
            ...previous,
            [answerId]: {
                status: previous[answerId]?.status ?? "",
                marks: previous[answerId]?.marks ?? 0,
                ...patch,
            },
        }));
    }

    async function saveEvaluation(answer: AnswerData) {
        const evaluation = evaluations[answer._id];

        if (!evaluation?.status) {
            setError("Select an evaluation status first.");
            return;
        }

        try {
            setSavingId(answer._id);
            setError("");
            setMessage("");

            await apiRequest(`/api/answers/${answer._id}/evaluate`, {
                method: "PATCH",
                body: JSON.stringify({
                    status: evaluation.status,
                    awardedMarks: evaluation.marks,
                }),
            });

            setMessage("Answer evaluation saved successfully.");
            await loadAnswers();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to save evaluation."
            );
        } finally {
            setSavingId("");
        }
    }

    async function recalculateScores() {
        if (
            !window.confirm(
                "Are you sure you want to recalculate scores for this event?"
            )
        ) {
            return;
        }

        try {
            setRecalculating(true);
            setError("");
            setMessage("");

            await apiRequest("/api/scores/recalculate", {
                method: "POST",
                body: JSON.stringify({
                    eventId,
                    roundNumber,
                }),
            });

            setMessage("Scores recalculated successfully.");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to recalculate scores."
            );
        } finally {
            setRecalculating(false);
        }
    }

    const evaluatedCount = answers.filter(
        (answer) => answer.evaluated
    ).length;

    const pendingCount = answers.length - evaluatedCount;

    if (loading && events.length === 0) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
        );
    }

    return (
        <main className="mx-auto max-w-7xl space-y-8 p-6 text-gray-900 [color-scheme:light]">
            <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-sm font-semibold text-indigo-600">
                        ORGANIZER MANAGEMENT
                    </p>

                    <h1 className="mt-1 text-3xl font-bold text-gray-900">
                        Answer Evaluation
                    </h1>

                    <p className="mt-2 text-sm text-gray-500">
                        Evaluate participant answers and manage round scores.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void loadAnswers()}
                    disabled={!eventId || loading}
                    className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                    <RefreshCw size={16} />
                    Refresh Answers
                </button>
            </header>

            {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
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
                        onChange={(event) => setEventId(event.target.value)}
                        className={fieldClass}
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
                        onChange={(event) =>
                            setRoundNumber(Number(event.target.value))
                        }
                        className={fieldClass}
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

            <section className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-gray-200 bg-white p-5">
                    <p className="text-sm text-gray-500">Total Answers</p>
                    <p className="mt-2 text-3xl font-bold text-gray-900">
                        {answers.length}
                    </p>
                </div>

                <div className="rounded-2xl border border-green-200 bg-green-50 p-5">
                    <p className="text-sm text-green-700">Evaluated</p>
                    <p className="mt-2 text-3xl font-bold text-green-800">
                        {evaluatedCount}
                    </p>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                    <p className="text-sm text-amber-700">Pending</p>
                    <p className="mt-2 text-3xl font-bold text-amber-800">
                        {pendingCount}
                    </p>
                </div>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <h2 className="text-xl font-bold text-gray-900">
                            Submitted Answers
                        </h2>

                        <p className="mt-1 text-sm text-gray-500">
                            Review and evaluate answers for Round {roundNumber}.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => void recalculateScores()}
                        disabled={!eventId || recalculating}
                        className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                        {recalculating ? (
                            <Loader2 size={17} className="animate-spin" />
                        ) : (
                            <Trophy size={17} />
                        )}

                        Recalculate Scores
                    </button>
                </div>

                <div className="mt-6 space-y-4">
                    {loading ? (
                        <div className="flex justify-center py-12">
                            <Loader2 className="animate-spin text-indigo-600" />
                        </div>
                    ) : answers.length === 0 ? (
                        <div className="rounded-xl bg-gray-50 py-12 text-center">
                            <ClipboardCheck
                                size={36}
                                className="mx-auto text-gray-400"
                            />

                            <p className="mt-3 font-semibold text-gray-700">
                                No submitted answers found.
                            </p>

                            <p className="mt-1 text-sm text-gray-500">
                                Answers will appear here when participants submit them.
                            </p>
                        </div>
                    ) : (
                        answers.map((answer, index) => {
                            const team =
                                typeof answer.teamId === "object"
                                    ? answer.teamId
                                    : null;

                            const evaluation = evaluations[answer._id] || {
                                status: "",
                                marks: 0,
                            };

                            return (
                                <article
                                    key={answer._id}
                                    className="rounded-xl border border-gray-200 p-5"
                                >
                                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                        <div>
                                            <p className="text-xs font-semibold text-indigo-600">
                                                ANSWER #{index + 1}
                                            </p>

                                            <h3 className="mt-1 font-bold text-gray-900">
                                                {team?.teamName ||
                                                    (typeof answer.teamId === "string"
                                                        ? answer.teamId
                                                        : "Unknown Team")}
                                            </h3>

                                            <p className="mt-1 text-xs text-gray-500">
                                                Question ID: {answer.questionId}
                                            </p>
                                        </div>

                                        <span
                                            className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${answer.evaluated
                                                ? "bg-green-100 text-green-700"
                                                : "bg-amber-100 text-amber-700"
                                                }`}
                                        >
                                            {answer.evaluated ? "Evaluated" : "Pending"}
                                        </span>
                                    </div>

                                    <div className="mt-5 rounded-xl bg-gray-50 p-4">
                                        <p className="text-xs font-semibold uppercase text-gray-500">
                                            Submitted Answer
                                        </p>

                                        <p className="mt-2 text-sm font-medium text-gray-900">
                                            {answer.submittedAnswer ||
                                                answer.answer ||
                                                "No answer text available"}
                                        </p>
                                    </div>

                                    <div className="mt-5 grid gap-4 md:grid-cols-2">
                                        <div>
                                            <label className="mb-2 block text-sm font-semibold text-gray-700">
                                                Evaluation
                                            </label>

                                            <select
                                                value={evaluation.status}
                                                onChange={(event) =>
                                                    updateEvaluation(answer._id, {
                                                        status: event.target.value as EvaluationStatus,
                                                    })
                                                }
                                                className={fieldClass}
                                            >
                                                <option value="" className="bg-white text-gray-900">
                                                    Choose result
                                                </option>
                                                <option value="correct" className="bg-white text-gray-900">
                                                    Correct
                                                </option>
                                                <option value="incorrect" className="bg-white text-gray-900">
                                                    Incorrect
                                                </option>
                                                <option value="skipped" className="bg-white text-gray-900">
                                                    Skipped
                                                </option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="mb-2 block text-sm font-semibold text-gray-700">
                                                Awarded Marks
                                            </label>

                                            <input
                                                type="number"
                                                min={0}
                                                step="0.5"
                                                value={evaluation.marks}
                                                onChange={(event) =>
                                                    updateEvaluation(answer._id, {
                                                        marks: Number(event.target.value),
                                                    })
                                                }
                                                className={fieldClass}
                                            />
                                        </div>
                                    </div>

                                    <div className="mt-5 flex flex-wrap justify-end gap-3">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateEvaluation(answer._id, {
                                                    status: "incorrect",
                                                    marks: 0,
                                                })
                                            }
                                            className="flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
                                        >
                                            <XCircle size={16} />
                                            Mark Wrong
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                updateEvaluation(answer._id, {
                                                    status: "correct",
                                                })
                                            }
                                            className="flex items-center gap-2 rounded-lg border border-green-200 bg-white px-3 py-2 text-sm font-semibold text-green-700 hover:bg-green-50"
                                        >
                                            <CheckCircle2 size={16} />
                                            Mark Correct
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => void saveEvaluation(answer)}
                                            disabled={savingId === answer._id}
                                            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                                        >
                                            {savingId === answer._id ? (
                                                <Loader2 size={16} className="animate-spin" />
                                            ) : (
                                                <Save size={16} />
                                            )}
                                            Save Evaluation
                                        </button>
                                    </div>
                                </article>
                            );
                        })
                    )}
                </div>
            </section>
        </main>
    );
}