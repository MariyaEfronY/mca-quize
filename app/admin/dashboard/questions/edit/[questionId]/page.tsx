"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft,
    Save,
    Loader2,
    Image as ImageIcon,
    AlertCircle,
    CheckCircle2,
    X,
} from "lucide-react";

type ContentType = "text" | "image" | "text_image";

type Media = {
    s3Key: string;
    contentType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
    fileName: string;
    fileSize: number;
};

type Content = {
    type: ContentType;
    text: string;
    image: Media | null;
};

type Option = Content & {
    optionKey: "A" | "B" | "C" | "D";
};

type Question = {
    _id: string;
    questionNumber: number;
    question: Content;
    options: Option[];
    correctOption: "A" | "B" | "C" | "D";
    expectedAnswer: string;
    marks: number;
    status: "draft" | "active" | "archived";
};

const optionKeys = ["A", "B", "C", "D"] as const;

const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:bg-slate-100";

const statusBadgeStyles: Record<Question["status"], string> = {
    draft: "bg-amber-50 text-amber-700 ring-1 ring-amber-200/80",
    active: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80",
    archived: "bg-slate-100 text-slate-600 ring-1 ring-slate-200/80",
};

function normalizeContent(content?: Partial<Content>): Content {
    return {
        type: content?.type ?? "text",
        text: content?.text ?? "",
        image: content?.image ?? null,
    };
}

function applyContentType(content: Content, type: ContentType): Content {
    return {
        ...content,
        type,
        text: type === "image" ? "" : content.text,
        image: type === "text" ? null : content.image,
    };
}

export default function EditQuestionPage() {
    const params = useParams<{ questionId: string }>();
    const router = useRouter();
    const searchParams = useSearchParams();

    const questionId = params.questionId;
    const eventId = searchParams.get("eventId") ?? "";
    const roundNumber = Number(searchParams.get("roundNumber"));

    const [question, setQuestion] = useState<Question | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (redirectTimerRef.current) {
                clearTimeout(redirectTimerRef.current);
            }
        };
    }, []);

    const loadQuestion = useCallback(async () => {
        if (!eventId || ![1, 2, 3].includes(roundNumber)) {
            setError("Invalid event or round information.");
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError("");

            const query = new URLSearchParams({
                eventId,
                roundNumber: String(roundNumber),
            });

            const response = await fetch(
                `/api/questions/${questionId}?${query}`,
                {
                    credentials: "include",
                    cache: "no-store",
                }
            );

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to load question."
                );
            }

            const data = result.question;

            setQuestion({
                ...data,
                question: normalizeContent(data.question),
                options: optionKeys.map((key) => {
                    const existing = data.options?.find(
                        (option: Option) => option.optionKey === key
                    );

                    return {
                        optionKey: key,
                        ...normalizeContent(existing),
                    };
                }),
            });
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load question."
            );
        } finally {
            setLoading(false);
        }
    }, [eventId, questionId, roundNumber]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            void loadQuestion();
        }, 0);

        return () => window.clearTimeout(timer);
    }, [loadQuestion]);

    const updateQuestionContent = (
        field: keyof Content,
        value: string | Media | null
    ) => {
        setQuestion((previous) => {
            if (!previous) return previous;

            return {
                ...previous,
                question: {
                    ...previous.question,
                    [field]: value,
                },
            };
        });
    };

    const updateOptionText = (key: Option["optionKey"], text: string) => {
        setQuestion((previous) => {
            if (!previous) return previous;

            return {
                ...previous,
                options: previous.options.map((option) =>
                    option.optionKey === key ? { ...option, text } : option
                ),
            };
        });
    };

    const updateOptionType = (
        key: Option["optionKey"],
        type: ContentType
    ) => {
        setQuestion((previous) => {
            if (!previous) return previous;

            return {
                ...previous,
                options: previous.options.map((option) =>
                    option.optionKey === key
                        ? { ...option, ...applyContentType(option, type) }
                        : option
                ),
            };
        });
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!question) return;

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            const response = await fetch(`/api/questions/${questionId}`, {
                method: "PATCH",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    eventId,
                    roundNumber,
                    questionNumber: question.questionNumber,
                    question: question.question,
                    options: question.options,
                    correctOption: question.correctOption,
                    expectedAnswer: question.expectedAnswer,
                    marks: question.marks,
                    status: question.status,
                }),
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error(
                    result.message || "Unable to save question."
                );
            }

            setSuccess("Question updated successfully.");

            redirectTimerRef.current = setTimeout(() => {
                router.push(
                    `/admin/dashboard/questions/round-${roundNumber}?eventId=${eventId}`
                );
                router.refresh();
            }, 900);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to save question."
            );
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 p-12 text-sm text-slate-500">
                <Loader2 className="animate-spin text-indigo-600" size={32} />
                Loading question...
            </div>
        );
    }

    if (!question) {
        return (
            <div className="mx-auto max-w-2xl px-4 py-8">
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
                >
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    <div>
                        <p className="font-semibold">
                            {error || "Question not found."}
                        </p>
                        {eventId && [1, 2, 3].includes(roundNumber) && (
                            <Link
                                href={`/admin/dashboard/questions/round-${roundNumber}?eventId=${eventId}`}
                                className="mt-3 inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:text-indigo-700"
                            >
                                <ArrowLeft size={15} />
                                Back to Round {roundNumber}
                            </Link>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <form
            onSubmit={handleSave}
            className="mx-auto max-w-5xl space-y-6 px-4 py-6 pb-24 sm:px-6 lg:px-8 sm:pb-8"
        >
            {/* HEADER */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <Link
                        href={`/admin/dashboard/questions/round-${roundNumber}?eventId=${eventId}`}
                        className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-indigo-600"
                    >
                        <ArrowLeft size={16} />
                        Back to Round {roundNumber}
                    </Link>

                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                            Edit Question
                        </h1>
                        <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold tabular-nums text-indigo-700 ring-1 ring-indigo-200/70">
                            Q{question.questionNumber}
                        </span>
                        <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${statusBadgeStyles[question.status]}`}
                        >
                            {question.status}
                        </span>
                    </div>

                    <p className="mt-1.5 text-sm text-slate-500">
                        Update question content, answer options, and scoring
                        configuration.
                    </p>
                </div>
            </div>

            {/* ALERTS */}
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

            {success && (
                <div
                    role="status"
                    className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800"
                >
                    <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
                    <span>{success}</span>
                </div>
            )}

            {/* QUESTION DETAILS */}
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="border-b border-slate-100 pb-4">
                    <h2 className="text-base font-semibold text-slate-900">
                        Question Details
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        Configure numbering, media format, and prompt text.
                    </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Question Number" required>
                        <input
                            type="number"
                            min={1}
                            value={question.questionNumber}
                            onChange={(e) =>
                                setQuestion({
                                    ...question,
                                    questionNumber: Number(e.target.value),
                                })
                            }
                            className={inputClass}
                            required
                        />
                    </Field>

                    <Field label="Question Type">
                        <select
                            value={question.question.type}
                            onChange={(e) =>
                                setQuestion({
                                    ...question,
                                    question: applyContentType(
                                        question.question,
                                        e.target.value as ContentType
                                    ),
                                })
                            }
                            className={inputClass}
                        >
                            <option value="text">Text</option>
                            <option value="image">Image</option>
                            <option value="text_image">Text + Image</option>
                        </select>
                    </Field>
                </div>

                {question.question.type !== "image" && (
                    <Field label="Question Text" required>
                        <textarea
                            rows={4}
                            value={question.question.text}
                            onChange={(e) =>
                                updateQuestionContent("text", e.target.value)
                            }
                            placeholder="Enter the question prompt..."
                            className={`${inputClass} resize-y`}
                            required
                        />
                    </Field>
                )}

                {question.question.image && (
                    <MediaInfo media={question.question.image} />
                )}

                {question.question.type !== "text" && (
                    <p className="text-xs text-slate-500">
                        Existing image retained. Image replacement uses the S3
                        upload workflow.
                    </p>
                )}
            </section>

            {/* OPTIONS */}
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="border-b border-slate-100 pb-4">
                    <h2 className="text-base font-semibold text-slate-900">
                        Answer Options
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        Edit choices A through D and choose each option&apos;s
                        content format.
                    </p>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                    {question.options.map((option) => {
                        const isCorrect =
                            option.optionKey === question.correctOption;

                        return (
                            <div
                                key={option.optionKey}
                                className={`rounded-xl border p-4 transition ${isCorrect
                                        ? "border-emerald-300 bg-emerald-50/40"
                                        : "border-slate-200 bg-slate-50/50"
                                    }`}
                            >
                                <div className="mb-3.5 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <span
                                            className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold ${isCorrect
                                                    ? "bg-emerald-600 text-white"
                                                    : "bg-indigo-100 text-indigo-700"
                                                }`}
                                        >
                                            {option.optionKey}
                                        </span>
                                        {isCorrect && (
                                            <span className="text-xs font-semibold text-emerald-700">
                                                Correct
                                            </span>
                                        )}
                                    </div>

                                    <select
                                        aria-label={`Option ${option.optionKey} content type`}
                                        value={option.type}
                                        onChange={(e) =>
                                            updateOptionType(
                                                option.optionKey,
                                                e.target.value as ContentType
                                            )
                                        }
                                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/10"
                                    >
                                        <option value="text">Text</option>
                                        <option value="image">Image</option>
                                        <option value="text_image">
                                            Text + Image
                                        </option>
                                    </select>
                                </div>

                                {option.type !== "image" && (
                                    <textarea
                                        rows={3}
                                        value={option.text}
                                        onChange={(e) =>
                                            updateOptionText(
                                                option.optionKey,
                                                e.target.value
                                            )
                                        }
                                        placeholder={`Option ${option.optionKey}`}
                                        className={`${inputClass} resize-y`}
                                        required
                                    />
                                )}

                                {option.image && (
                                    <MediaInfo media={option.image} />
                                )}
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* ANSWER CONFIGURATION */}
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="border-b border-slate-100 pb-4">
                    <h2 className="text-base font-semibold text-slate-900">
                        Answer Configuration
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                        Set the grading key, point value, and publication
                        status.
                    </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <Field label="Correct Option">
                        <select
                            value={question.correctOption}
                            onChange={(e) =>
                                setQuestion({
                                    ...question,
                                    correctOption: e.target
                                        .value as Question["correctOption"],
                                })
                            }
                            className={inputClass}
                        >
                            {optionKeys.map((key) => (
                                <option key={key} value={key}>
                                    Option {key}
                                </option>
                            ))}
                        </select>
                    </Field>

                    <Field label="Marks" required>
                        <input
                            type="number"
                            min={0}
                            step={0.5}
                            value={question.marks}
                            onChange={(e) =>
                                setQuestion({
                                    ...question,
                                    marks: Number(e.target.value),
                                })
                            }
                            className={inputClass}
                            required
                        />
                    </Field>

                    <Field label="Question Status">
                        <select
                            value={question.status}
                            onChange={(e) =>
                                setQuestion({
                                    ...question,
                                    status: e.target
                                        .value as Question["status"],
                                })
                            }
                            className={inputClass}
                        >
                            <option value="draft">Draft</option>
                            <option value="active">Active</option>
                            <option value="archived">Archived</option>
                        </select>
                    </Field>
                </div>

                <Field label="Expected Answer" required>
                    <textarea
                        rows={3}
                        maxLength={1000}
                        value={question.expectedAnswer}
                        onChange={(e) =>
                            setQuestion({
                                ...question,
                                expectedAnswer: e.target.value,
                            })
                        }
                        placeholder="Provide the reference explanation or expected answer..."
                        className={`${inputClass} resize-y`}
                        required
                    />
                </Field>
            </section>

            {/* ACTIONS */}
            <div className="fixed inset-x-0 bottom-0 z-20 flex flex-col-reverse gap-2.5 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
                <button
                    type="button"
                    disabled={saving}
                    onClick={() => router.back()}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {saving ? (
                        <Loader2 size={16} className="animate-spin" />
                    ) : (
                        <Save size={16} />
                    )}
                    {saving ? "Saving..." : "Save Changes"}
                </button>
            </div>
        </form>
    );
}

function Field({
    label,
    required,
    children,
}: {
    label: string;
    required?: boolean;
    children: React.ReactNode;
}) {
    return (
        <label className="block space-y-1.5">
            <span className="text-sm font-medium text-slate-700">
                {label}
                {required && <span className="ml-0.5 text-red-500">*</span>}
            </span>
            {children}
        </label>
    );
}

function MediaInfo({ media }: { media: Media }) {
    return (
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <ImageIcon size={18} />
            </div>
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-800">
                    {media.fileName}
                </p>
                <p className="text-xs text-slate-500">
                    {(media.fileSize / 1024).toFixed(1)} KB
                </p>
            </div>
        </div>
    );
}