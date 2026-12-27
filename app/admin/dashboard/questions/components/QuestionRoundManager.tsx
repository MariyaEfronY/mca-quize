"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import {
    ArrowLeft,
    Search,
    RefreshCw,
    Pencil,
    Archive,
    CheckCircle2,
    Clock,
    Image as ImageIcon,
    FileText,
    Loader2,
    AlertCircle,
    ChevronLeft,
    ChevronRight,
    X,
} from "lucide-react";

type ContentType = "text" | "image" | "text_image";

type Media = {
    s3Key: string;
    contentType: string;
    fileName: string;
    fileSize: number;
};

type QuestionContent = {
    type: ContentType;
    text?: string;
    image?: Media | null;
};

type QuestionOption = QuestionContent & {
    optionKey: "A" | "B" | "C" | "D";
};

type Question = {
    _id: string;
    eventId: string;
    roundConfigId: string;
    questionNumber: number;
    question: QuestionContent;
    options: QuestionOption[];
    correctOption: "A" | "B" | "C" | "D";
    expectedAnswer: string;
    marks: number;
    status: "draft" | "active" | "archived";
};

type Props = {
    roundNumber: 1 | 2 | 3;
    title: string;
    subtitle: string;
};

const statusStyles: Record<Question["status"], string> = {
    draft: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80",
    active: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
    archived: "bg-slate-100 text-slate-600 ring-1 ring-slate-200/80",
};

const controlClass =
    "rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 [color-scheme:light] placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:bg-slate-100";

function ContentDisplay({ content }: { content: QuestionContent }) {
    return (
        <div className="space-y-2.5">
            {(content.type === "text" || content.type === "text_image") &&
                content.text && (
                    <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">
                        {content.text}
                    </p>
                )}

            {(content.type === "image" || content.type === "text_image") &&
                content.image && (
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                            <ImageIcon size={18} />
                        </div>

                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-slate-800">
                                {content.image.fileName}
                            </p>
                            <p className="text-xs text-slate-500">
                                {(content.image.fileSize / 1024).toFixed(1)} KB
                            </p>
                        </div>
                    </div>
                )}
        </div>
    );
}

export default function QuestionRoundManager({
    roundNumber,
    title,
    subtitle,
}: Props) {
    const searchParams = useSearchParams();
    const eventId = searchParams.get("eventId");

    const [questions, setQuestions] = useState<Question[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("all");

    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);

    const [archiving, setArchiving] = useState<string | null>(null);

    const limit = 10;

    const fetchQuestions = useCallback(async (isCancelled?: () => boolean) => {
        if (isCancelled?.()) return;

        if (!eventId) {
            setError(
                "No event selected. Return to Question Management and select an event."
            );
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const params = new URLSearchParams({
                eventId,
                roundNumber: String(roundNumber),
                page: String(page),
                limit: String(limit),
            });

            if (status !== "all") {
                params.set("status", status);
            }

            const response = await fetch(`/api/questions?${params.toString()}`, {
                credentials: "include",
                cache: "no-store",
            });

            const result = await response.json();

            if (isCancelled?.()) return;

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to retrieve questions."
                );
            }

            setQuestions(result.questions || []);
            setTotal(result.pagination?.total || 0);
            setTotalPages(result.pagination?.totalPages || 1);
        } catch (err) {
            if (isCancelled?.()) return;
            setError(
                err instanceof Error ? err.message : "Something went wrong."
            );
        } finally {
            if (!isCancelled?.()) {
                setLoading(false);
            }
        }
    }, [eventId, roundNumber, page, status]);

    useEffect(() => {
        let cancelled = false;

        const timer = window.setTimeout(() => {
            void fetchQuestions(() => cancelled);
        }, 0);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [fetchQuestions]);

    const handleArchive = async (question: Question) => {
        const confirmed = window.confirm(
            `Archive Question ${question.questionNumber}?`
        );

        if (!confirmed || !eventId) return;

        try {
            setArchiving(question._id);
            setError("");

            const params = new URLSearchParams({
                eventId,
                roundNumber: String(roundNumber),
            });

            const response = await fetch(
                `/api/questions/${question._id}?${params.toString()}`,
                {
                    method: "DELETE",
                    credentials: "include",
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to archive question."
                );
            }

            await fetchQuestions();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to archive question."
            );
        } finally {
            setArchiving(null);
        }
    };

    const filteredQuestions = questions.filter((question) => {
        const query = search.toLowerCase().trim();

        if (!query) return true;

        return (
            question.questionNumber.toString().includes(query) ||
            question.question.text?.toLowerCase().includes(query) ||
            question.expectedAnswer.toLowerCase().includes(query)
        );
    });

    if (!eventId) {
        return (
            <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-slate-900 shadow-sm [color-scheme:light]">
                <div className="flex items-start gap-3">
                    <AlertCircle
                        size={20}
                        className="mt-0.5 shrink-0 text-amber-600"
                    />
                    <div>
                        <p className="font-semibold text-amber-900">
                            No event selected
                        </p>
                        <p className="mt-1 text-sm text-amber-700">
                            Select an event before managing its questions.
                        </p>
                        <Link
                            href="/admin/dashboard/questions"
                            className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 transition hover:text-indigo-700"
                        >
                            <ArrowLeft size={16} />
                            Back to Question Management
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 text-slate-900 [color-scheme:light] sm:px-6 lg:px-8">
            {/* HEADER */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <Link
                        href="/admin/dashboard/questions"
                        className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-indigo-600"
                    >
                        <ArrowLeft size={16} />
                        Question Management
                    </Link>

                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                        {title}
                    </h1>

                    <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
                </div>

                <button
                    type="button"
                    onClick={() => void fetchQuestions()}
                    disabled={loading}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    <RefreshCw
                        size={16}
                        className={loading ? "animate-spin" : ""}
                    />
                    Refresh
                </button>
            </div>

            {/* STATISTICS */}
            <div className="grid gap-4 sm:grid-cols-3">
                <SummaryCard
                    title="Total Questions"
                    value={total}
                    icon={<FileText size={20} />}
                />
                <SummaryCard
                    title="Current Page"
                    value={`${page} / ${totalPages}`}
                    icon={<Clock size={20} />}
                />
                <SummaryCard
                    title="Round Number"
                    value={`0${roundNumber}`}
                    icon={<CheckCircle2 size={20} />}
                />
            </div>

            {/* FILTERS */}
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
                <div className="relative flex-1">
                    <Search
                        size={18}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by question number, text, or answer..."
                        className={`${controlClass} w-full pl-10`}
                    />
                </div>

                <select
                    value={status}
                    aria-label="Filter questions by status"
                    onChange={(e) => {
                        setStatus(e.target.value);
                        setPage(1);
                    }}
                    className={`${controlClass} font-medium text-slate-700`}
                >
                    <option value="all" className="bg-white text-slate-900">
                        All Status
                    </option>
                    <option value="draft" className="bg-white text-slate-900">
                        Draft
                    </option>
                    <option value="active" className="bg-white text-slate-900">
                        Active
                    </option>
                    <option value="archived" className="bg-white text-slate-900">
                        Archived
                    </option>
                </select>
            </div>

            {/* ERROR */}
            {error && (
                <div
                    role="alert"
                    className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    <div className="flex items-center gap-2.5">
                        <AlertCircle size={18} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => setError("")}
                        aria-label="Dismiss error"
                        className="rounded-lg p-1 text-red-600 transition hover:bg-red-100"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* QUESTIONS */}
            <div className="space-y-5">
                {loading ? (
                    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-16 text-sm text-slate-500 shadow-sm">
                        <Loader2
                            className="animate-spin text-indigo-600"
                            size={28}
                        />
                        Loading questions...
                    </div>
                ) : filteredQuestions.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
                        <FileText
                            size={36}
                            className="mx-auto text-slate-300"
                        />
                        <h3 className="mt-4 font-semibold text-slate-800">
                            No questions found
                        </h3>
                        <p className="mt-1.5 text-sm text-slate-500">
                            There are no questions matching your search or
                            filter.
                        </p>
                    </div>
                ) : (
                    filteredQuestions.map((question) => (
                        <article
                            key={question._id}
                            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-slate-300"
                        >
                            {/* QUESTION HEADER */}
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <span className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold tabular-nums text-white">
                                        Q{question.questionNumber}
                                    </span>

                                    <span
                                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${statusStyles[question.status]}`}
                                    >
                                        {question.status}
                                    </span>

                                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                                        {question.marks}{" "}
                                        {question.marks === 1
                                            ? "mark"
                                            : "marks"}
                                    </span>
                                </div>

                                <div className="flex items-center gap-2">
                                    <Link
                                        href={`/admin/dashboard/questions/edit/${question._id}?eventId=${eventId}&roundNumber=${roundNumber}`}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                                    >
                                        <Pencil size={13} />
                                        Edit
                                    </Link>

                                    {question.status !== "archived" && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                void handleArchive(question)
                                            }
                                            disabled={
                                                archiving === question._id
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:border-red-200 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {archiving === question._id ? (
                                                <Loader2
                                                    size={13}
                                                    className="animate-spin"
                                                />
                                            ) : (
                                                <Archive size={13} />
                                            )}
                                            Archive
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* QUESTION CONTENT */}
                            <div className="space-y-6 p-5">
                                <div>
                                    <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                                        Question
                                    </p>
                                    <ContentDisplay
                                        content={question.question}
                                    />
                                </div>

                                {/* OPTIONS */}
                                <div>
                                    <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                                        Answer Options
                                    </p>

                                    <div className="grid gap-3 sm:grid-cols-2">
                                        {question.options
                                            .slice()
                                            .sort((a, b) =>
                                                a.optionKey.localeCompare(
                                                    b.optionKey
                                                )
                                            )
                                            .map((option) => {
                                                const isCorrect =
                                                    option.optionKey ===
                                                    question.correctOption;

                                                return (
                                                    <div
                                                        key={option.optionKey}
                                                        className={`rounded-xl border p-4 transition ${isCorrect
                                                            ? "border-emerald-300 bg-emerald-50/70"
                                                            : "border-slate-200 bg-slate-50/40"
                                                            }`}
                                                    >
                                                        <div className="mb-2.5 flex items-center justify-between gap-2">
                                                            <span
                                                                className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${isCorrect
                                                                    ? "bg-emerald-600 text-white"
                                                                    : "bg-white text-slate-700 ring-1 ring-slate-200"
                                                                    }`}
                                                            >
                                                                {
                                                                    option.optionKey
                                                                }
                                                            </span>

                                                            {isCorrect && (
                                                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                                                    <CheckCircle2
                                                                        size={
                                                                            14
                                                                        }
                                                                    />
                                                                    Correct
                                                                </span>
                                                            )}
                                                        </div>

                                                        <ContentDisplay
                                                            content={option}
                                                        />
                                                    </div>
                                                );
                                            })}
                                    </div>
                                </div>

                                {/* ANSWER SUMMARY */}
                                <div className="grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-[160px_1fr]">
                                    <div className="rounded-xl border border-emerald-200/80 bg-emerald-50 p-4">
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                                            Correct Option
                                        </p>
                                        <p className="mt-1.5 text-2xl font-bold text-emerald-800">
                                            {question.correctOption}
                                        </p>
                                    </div>

                                    <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 p-4">
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-700">
                                            Expected Answer
                                        </p>
                                        <p className="mt-1.5 whitespace-pre-wrap text-sm font-medium leading-6 text-blue-950">
                                            {question.expectedAnswer ||
                                                "Not provided"}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </article>
                    ))
                )}
            </div>

            {/* PAGINATION */}
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm sm:flex-row sm:items-center">
                <p className="text-sm text-slate-500">
                    Page{" "}
                    <span className="font-semibold text-slate-800">{page}</span>{" "}
                    of{" "}
                    <span className="font-semibold text-slate-800">
                        {totalPages}
                    </span>{" "}
                    ·{" "}
                    <span className="font-semibold text-slate-800">
                        {total}
                    </span>{" "}
                    questions
                </p>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        disabled={page <= 1 || loading}
                        onClick={() => setPage((p) => p - 1)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <ChevronLeft size={16} />
                        Previous
                    </button>

                    <button
                        type="button"
                        disabled={page >= totalPages || loading}
                        onClick={() => setPage((p) => p + 1)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        Next
                        <ChevronRight size={16} />
                    </button>
                </div>
            </div>
        </div>
    );
}

function SummaryCard({
    title,
    value,
    icon,
}: {
    title: string;
    value: string | number;
    icon: React.ReactNode;
}) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">{title}</p>
                <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                    {icon}
                </div>
            </div>

            <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
                {value}
            </p>
        </div>
    );
}