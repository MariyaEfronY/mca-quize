"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ArrowLeft,
    BookOpen,
    CheckCircle2,
    ChevronDown,
    CircleHelp,
    FileSpreadsheet,
    ImagePlus,
    Loader2,
    Save,
    Trash2,
    X,
} from "lucide-react";
import Link from "next/link";
import { getEvents, type EventData } from "@/lib/api-client";

type ContentType = "text" | "image" | "text_image";
type OptionKey = "A" | "B" | "C" | "D";

interface QuestionMedia {
    s3Key: string;
    contentType: string;
    fileName: string;
    fileSize: number;
}

interface ContentForm {
    type: ContentType;
    text: string;
    image: QuestionMedia | null;
    preview: string;
}

interface OptionForm extends ContentForm {
    optionKey: OptionKey;
}

interface QuestionSummary {
    _id?: string;
    questionNumber?: number;
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

const emptyContent = (): ContentForm => ({
    type: "text",
    text: "",
    image: null,
    preview: "",
});

const emptyOptions = (): OptionForm[] =>
    OPTION_KEYS.map((key) => ({
        optionKey: key,
        ...emptyContent(),
    }));

const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 [color-scheme:light] placeholder:text-slate-400 shadow-sm outline-none transition duration-200 hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

const selectClass =
    "w-full appearance-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 [color-scheme:light] shadow-sm outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100";

const labelClass = "mb-2 block text-sm font-semibold text-slate-700";

function ContentTypeSelector({
    value,
    onChange,
}: {
    value: ContentType;
    onChange: (value: ContentType) => void;
}) {
    const types: { value: ContentType; label: string }[] = [
        { value: "text", label: "Text" },
        { value: "image", label: "Image" },
        { value: "text_image", label: "Text + Image" },
    ];

    return (
        <div className="flex flex-wrap gap-2">
            {types.map((type) => (
                <button
                    key={type.value}
                    type="button"
                    onClick={() => onChange(type.value)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${value === type.value
                            ? "border-emerald-700 bg-emerald-700 text-white shadow-sm"
                            : "border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:bg-emerald-50"
                        }`}
                >
                    {type.label}
                </button>
            ))}
        </div>
    );
}

function ImageUploader({
    image,
    preview,
    uploading,
    onUpload,
    onRemove,
}: {
    image: QuestionMedia | null;
    preview: string;
    uploading: boolean;
    onUpload: (file: File) => void;
    onRemove: () => void;
}) {
    return (
        <div className="mt-3">
            {image && preview ? (
                <div className="relative overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                    <div className="flex items-center gap-3">
                        <img
                            src={preview}
                            alt="Uploaded question media"
                            className="h-20 w-24 rounded-lg border border-slate-200 bg-white object-contain"
                        />

                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800">
                                {image.fileName}
                            </p>
                            <p className="mt-1 text-xs text-emerald-700">
                                <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />
                                Uploaded successfully
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                                {(image.fileSize / 1024).toFixed(1)} KB
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={onRemove}
                            className="rounded-lg p-2 text-red-500 transition hover:bg-red-100"
                            title="Remove image"
                        >
                            <Trash2 size={17} />
                        </button>
                    </div>
                </div>
            ) : (
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center transition hover:border-emerald-500 hover:bg-emerald-50">
                    {uploading ? (
                        <Loader2 className="mb-2 h-7 w-7 animate-spin text-emerald-700" />
                    ) : (
                        <ImagePlus className="mb-2 h-7 w-7 text-slate-400" />
                    )}

                    <span className="text-sm font-semibold text-slate-700">
                        {uploading ? "Uploading image..." : "Click to upload image"}
                    </span>

                    <span className="mt-1 text-xs text-slate-500">
                        JPG, PNG, WEBP or GIF · Maximum 5 MB
                    </span>

                    <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        disabled={uploading}
                        className="hidden"
                        onChange={(event) => {
                            const file = event.target.files?.[0];
                            if (file) onUpload(file);
                            event.currentTarget.value = "";
                        }}
                    />
                </label>
            )}
        </div>
    );
}

function ContentEditor({
    title,
    value,
    onChange,
    onImageUpload,
    uploading,
    onRemoveImage,
    multiline = false,
}: {
    title: string;
    value: ContentForm;
    onChange: (value: ContentForm) => void;
    onImageUpload: (file: File) => void;
    uploading: boolean;
    onRemoveImage: () => void;
    multiline?: boolean;
}) {
    return (
        <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <label className={`${labelClass} mb-0`}>{title}</label>

                <ContentTypeSelector
                    value={value.type}
                    onChange={(type) => onChange({ ...value, type })}
                />
            </div>

            {(value.type === "text" || value.type === "text_image") &&
                (multiline ? (
                    <textarea
                        rows={4}
                        value={value.text}
                        onChange={(event) =>
                            onChange({ ...value, text: event.target.value })
                        }
                        placeholder={`Enter ${title.toLowerCase()}...`}
                        className={`${inputClass} min-h-28 resize-y`}
                    />
                ) : (
                    <input
                        value={value.text}
                        onChange={(event) =>
                            onChange({ ...value, text: event.target.value })
                        }
                        placeholder={`Enter ${title.toLowerCase()}...`}
                        className={inputClass}
                    />
                ))}

            {(value.type === "image" || value.type === "text_image") && (
                <ImageUploader
                    image={value.image}
                    preview={value.preview}
                    uploading={uploading}
                    onUpload={onImageUpload}
                    onRemove={onRemoveImage}
                />
            )}
        </div>
    );
}

export default function QuestionCreatePage() {
    const [events, setEvents] = useState<EventData[]>([]);
    const [eventId, setEventId] = useState("");
    const [roundNumber, setRoundNumber] = useState(1);

    const [questionNumber, setQuestionNumber] = useState(1);
    const [question, setQuestion] = useState<ContentForm>(emptyContent());
    const [options, setOptions] = useState<OptionForm[]>(emptyOptions());

    const [correctOption, setCorrectOption] = useState<OptionKey>("A");
    const [expectedAnswer, setExpectedAnswer] = useState("");
    const [marks, setMarks] = useState(5);

    const [loadingEvents, setLoadingEvents] = useState(true);
    const [saving, setSaving] = useState(false);
    const [uploadingKey, setUploadingKey] = useState("");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [existingQuestions, setExistingQuestions] = useState<QuestionSummary[]>([]);

    const selectedEvent = useMemo(
        () => events.find((event) => event._id === eventId),
        [events, eventId]
    );

    useEffect(() => {
        let cancelled = false;

        async function loadEvents() {
            try {
                const response = await getEvents();
                if (cancelled) return;

                const availableEvents = response.events ?? [];
                setEvents(availableEvents);

                if (availableEvents.length > 0) {
                    setEventId(availableEvents[0]._id);
                }
            } catch (err) {
                if (cancelled) return;
                setError(
                    err instanceof Error ? err.message : "Unable to load events."
                );
            } finally {
                if (!cancelled) {
                    setLoadingEvents(false);
                }
            }
        }

        void loadEvents();

        return () => {
            cancelled = true;
        };
    }, []);

    const loadQuestions = useCallback(async (isCancelled?: () => boolean) => {
        if (!eventId || isCancelled?.()) return;

        try {
            const params = new URLSearchParams({
                eventId,
                roundNumber: String(roundNumber),
                limit: "100",
            });

            const response = await fetch(`/api/questions?${params}`, {
                cache: "no-store",
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load questions.");
            }

            if (isCancelled?.()) return;

            const questionsList: QuestionSummary[] = data.questions ?? [];
            setExistingQuestions(questionsList);

            const nextNumber =
                questionsList.reduce(
                    (max, item) => Math.max(max, item.questionNumber ?? 0),
                    0
                ) + 1;

            setQuestionNumber(nextNumber);
        } catch (err) {
            if (isCancelled?.()) return;
            setError(
                err instanceof Error ? err.message : "Unable to load questions."
            );
        }
    }, [eventId, roundNumber]);

    useEffect(() => {
        if (!eventId) return;

        let cancelled = false;

        const timer = window.setTimeout(() => {
            void loadQuestions(() => cancelled);
        }, 0);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [eventId, loadQuestions]);

    function resetForm() {
        if (question.preview) URL.revokeObjectURL(question.preview);
        options.forEach((opt) => {
            if (opt.preview) URL.revokeObjectURL(opt.preview);
        });

        setQuestion(emptyContent());
        setOptions(emptyOptions());
        setCorrectOption("A");
        setExpectedAnswer("");
        setMarks(5);

        const nextNumber =
            existingQuestions.reduce(
                (max, item) => Math.max(max, item.questionNumber ?? 0),
                0
            ) + 1;

        setQuestionNumber(nextNumber);
    }

    async function uploadImage(file: File): Promise<QuestionMedia> {
        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp",
            "image/gif",
        ];

        if (!allowedTypes.includes(file.type)) {
            throw new Error("Only JPG, PNG, WEBP and GIF images are allowed.");
        }

        if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
            throw new Error("Image size must be between 1 byte and 5 MB.");
        }

        const uploadResponse = await fetch("/api/media/upload-url", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                eventId,
                roundNumber,
                questionNumber,
                fileName: file.name,
                contentType: file.type,
                fileSize: file.size,
            }),
        });

        const uploadData = await uploadResponse.json();

        if (!uploadResponse.ok || !uploadData.success) {
            throw new Error(
                uploadData.message || "Unable to generate image upload URL."
            );
        }

        const { uploadUrl, s3Key } = uploadData.upload;

        const s3Response = await fetch(uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": file.type },
            body: file,
        });

        if (!s3Response.ok) {
            throw new Error("S3 image upload failed.");
        }

        const confirmResponse = await fetch("/api/media/confirm", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                eventId,
                s3Key,
                contentType: file.type,
            }),
        });

        const confirmData = await confirmResponse.json();

        if (!confirmResponse.ok || !confirmData.success) {
            throw new Error(
                confirmData.message || "Unable to verify uploaded image."
            );
        }

        return confirmData.media as QuestionMedia;
    }

    async function handleImageUpload(
        file: File,
        target: "question" | "option",
        index?: number
    ) {
        const targetKey = target === "question" ? "question" : `option-${index}`;

        try {
            setUploadingKey(targetKey);
            setError("");
            setSuccess("");

            const media = await uploadImage(file);
            const preview = URL.createObjectURL(file);

            if (target === "question") {
                setQuestion((previous) => {
                    if (previous.preview) URL.revokeObjectURL(previous.preview);
                    return { ...previous, image: media, preview };
                });
            } else if (index !== undefined) {
                setOptions((previous) =>
                    previous.map((option, optionIndex) => {
                        if (optionIndex !== index) return option;
                        if (option.preview) URL.revokeObjectURL(option.preview);
                        return { ...option, image: media, preview };
                    })
                );
            }

            setSuccess("Image uploaded and verified successfully.");
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Image upload failed."
            );
        } finally {
            setUploadingKey("");
        }
    }

    function updateOption(index: number, changes: Partial<OptionForm>) {
        setOptions((previous) =>
            previous.map((option, currentIndex) =>
                currentIndex === index ? { ...option, ...changes } : option
            )
        );
    }

    function validateForm(): string | null {
        const validContent = (content: ContentForm) => {
            const hasText = Boolean(content.text.trim());
            const hasImage = Boolean(content.image?.s3Key);

            if (content.type === "text") return hasText;
            if (content.type === "image") return hasImage;
            if (content.type === "text_image") return hasText && hasImage;

            return false;
        };

        if (!eventId) return "Please select an event.";

        if (!validContent(question)) {
            return "Complete the question content and its required image.";
        }

        if (options.length !== 4) {
            return "Exactly four options are required.";
        }

        for (const option of options) {
            if (!validContent(option)) {
                return `Complete option ${option.optionKey} and its required image.`;
            }
        }

        if (!expectedAnswer.trim()) {
            return "Enter the expected answer.";
        }

        if (marks < 0) {
            return "Marks cannot be negative.";
        }

        if (uploadingKey) {
            return "Please wait until the image upload finishes.";
        }

        return null;
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setError("");
        setSuccess("");

        const validationError = validateForm();
        if (validationError) {
            setError(validationError);
            return;
        }

        const payload = {
            eventId,
            roundConfigId: undefined,
            questionNumber,
            question: {
                type: question.type,
                text: question.text.trim(),
                image: question.image,
            },
            options: options.map((option) => ({
                optionKey: option.optionKey,
                type: option.type,
                text: option.text.trim(),
                image: option.image,
            })),
            correctOption,
            expectedAnswer: expectedAnswer.trim(),
            marks,
            status: "active",
        };

        try {
            setSaving(true);

            const response = await fetch(`/api/questions/round-${roundNumber}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message ||
                    "Unable to save question. Please check the question API."
                );
            }

            setSuccess(
                `Question ${questionNumber} saved successfully in Round ${roundNumber}.`
            );

            await loadQuestions();
            resetForm();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Unable to save question."
            );
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 [color-scheme:light] sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl">
                {/* HEADER */}
                <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                        <Link
                            href="/admin/dashboard/questions"
                            className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-emerald-700"
                        >
                            <ArrowLeft size={16} />
                            Back to Question Management
                        </Link>

                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-lg shadow-emerald-900/10">
                                <BookOpen size={23} />
                            </div>

                            <div>
                                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                                    Portal Question Creation
                                </h1>
                                <p className="mt-1 text-sm text-slate-500">
                                    Create text, image, and mixed-media questions.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                        <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                        <div>
                            <p className="text-xs font-semibold text-emerald-800">
                                Media supported
                            </p>
                            <p className="text-xs text-emerald-700">
                                Images stored securely in S3
                            </p>
                        </div>
                    </div>
                </div>

                {/* MODE SWITCH */}
                <div className="mb-6 grid gap-4 md:grid-cols-2">
                    <Link
                        href="/admin/dashboard/question-import"
                        className="group rounded-2xl border-2 border-slate-200 bg-white p-5 transition hover:border-emerald-600 hover:bg-emerald-50"
                    >
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                                <FileSpreadsheet size={25} />
                            </div>

                            <div>
                                <h3 className="font-bold text-slate-900">
                                    Excel Import
                                </h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    Import multiple text-based questions using Excel.
                                </p>
                            </div>
                        </div>
                    </Link>

                    <div className="rounded-2xl border-2 border-emerald-600 bg-emerald-50 p-5">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-700 text-white">
                                <BookOpen size={25} />
                            </div>

                            <div>
                                <h3 className="font-bold text-emerald-900">
                                    Portal Creation
                                </h3>
                                <p className="mt-1 text-sm text-emerald-800">
                                    Create questions with text, images, or both.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* EVENT AND ROUND SELECTION */}
                <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-5 flex items-center gap-2">
                        <div className="h-5 w-1 rounded-full bg-emerald-600" />
                        <h2 className="font-bold text-slate-900">
                            Question Configuration
                        </h2>
                    </div>

                    <div className="grid gap-5 md:grid-cols-2">
                        <div>
                            <label className={labelClass}>Select Event</label>

                            <div className="relative">
                                <select
                                    value={eventId}
                                    onChange={(event) => setEventId(event.target.value)}
                                    disabled={loadingEvents}
                                    className={selectClass}
                                >
                                    <option value="" className="bg-white text-slate-900">
                                        {loadingEvents ? "Loading events..." : "Choose an event"}
                                    </option>

                                    {events.map((event) => (
                                        <option
                                            key={event._id}
                                            value={event._id}
                                            className="bg-white text-slate-900"
                                        >
                                            {event.eventName}
                                        </option>
                                    ))}
                                </select>

                                <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                            </div>
                        </div>

                        <div>
                            <label className={labelClass}>Select Round</label>

                            <div className="grid grid-cols-3 gap-2">
                                {[1, 2, 3].map((round) => (
                                    <button
                                        type="button"
                                        key={round}
                                        onClick={() => setRoundNumber(round)}
                                        className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${roundNumber === round
                                                ? "border-emerald-700 bg-emerald-700 text-white shadow-md shadow-emerald-900/10"
                                                : "border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:bg-emerald-50"
                                            }`}
                                    >
                                        Round {round}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {selectedEvent && (
                        <div className="mt-5 flex flex-wrap items-center gap-4 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
                            <span>
                                <span className="font-semibold text-slate-800">Event:</span>{" "}
                                {selectedEvent.eventName}
                            </span>

                            <span>
                                <span className="font-semibold text-slate-800">Round:</span>{" "}
                                {roundNumber}
                            </span>

                            <span>
                                <span className="font-semibold text-slate-800">Existing:</span>{" "}
                                {existingQuestions.length} questions
                            </span>

                            <span>
                                <span className="font-semibold text-slate-800">Next number:</span>{" "}
                                {questionNumber}
                            </span>
                        </div>
                    )}
                </div>

                {/* NOTIFICATIONS */}
                {error && (
                    <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                        <CircleHelp className="mt-0.5 h-5 w-5 shrink-0" />
                        <p className="flex-1">{error}</p>
                        <button onClick={() => setError("")} type="button">
                            <X size={17} />
                        </button>
                    </div>
                )}

                {success && (
                    <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                        <p className="flex-1">{success}</p>
                        <button onClick={() => setSuccess("")} type="button">
                            <X size={17} />
                        </button>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* QUESTION CONTENT */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                                    Section 01
                                </p>
                                <h2 className="mt-1 text-lg font-bold text-slate-900">
                                    Question Content
                                </h2>
                            </div>

                            <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                                Q{questionNumber}
                            </span>
                        </div>

                        <div className="space-y-5 p-5 sm:p-6">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <label className={labelClass}>Question Number</label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={questionNumber}
                                        onChange={(event) =>
                                            setQuestionNumber(Number(event.target.value))
                                        }
                                        className={inputClass}
                                    />
                                </div>

                                <div>
                                    <label className={labelClass}>Marks</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={marks}
                                        onChange={(event) =>
                                            setMarks(Number(event.target.value))
                                        }
                                        className={inputClass}
                                    />
                                </div>
                            </div>

                            <ContentEditor
                                title="Question"
                                value={question}
                                onChange={setQuestion}
                                onImageUpload={(file) =>
                                    void handleImageUpload(file, "question")
                                }
                                uploading={uploadingKey === "question"}
                                onRemoveImage={() =>
                                    setQuestion((previous) => {
                                        if (previous.preview) {
                                            URL.revokeObjectURL(previous.preview);
                                        }
                                        return { ...previous, image: null, preview: "" };
                                    })
                                }
                                multiline
                            />
                        </div>
                    </section>

                    {/* OPTIONS */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                                Section 02
                            </p>
                            <h2 className="mt-1 text-lg font-bold text-slate-900">
                                Answer Options
                            </h2>
                            <p className="mt-1 text-sm text-slate-500">
                                Every option can independently contain text, an image, or both.
                            </p>
                        </div>

                        <div className="grid gap-5 p-5 sm:p-6 md:grid-cols-2">
                            {options.map((option, index) => (
                                <div
                                    key={option.optionKey}
                                    className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4"
                                >
                                    <ContentEditor
                                        title={`Option ${option.optionKey}`}
                                        value={option}
                                        onChange={(updated) =>
                                            updateOption(index, updated)
                                        }
                                        onImageUpload={(file) =>
                                            void handleImageUpload(file, "option", index)
                                        }
                                        uploading={uploadingKey === `option-${index}`}
                                        onRemoveImage={() =>
                                            updateOption(index, {
                                                image: null,
                                                preview: "",
                                            })
                                        }
                                    />
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* ANSWER KEY */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                                Section 03
                            </p>
                            <h2 className="mt-1 text-lg font-bold text-slate-900">
                                Answer Key & Evaluation
                            </h2>
                        </div>

                        <div className="grid gap-5 p-5 sm:p-6 md:grid-cols-2">
                            <div>
                                <label className={labelClass}>Correct Option</label>
                                <div className="grid grid-cols-4 gap-2">
                                    {OPTION_KEYS.map((key) => (
                                        <button
                                            key={key}
                                            type="button"
                                            onClick={() => setCorrectOption(key)}
                                            className={`rounded-xl border py-3 text-sm font-bold transition ${correctOption === key
                                                    ? "border-emerald-700 bg-emerald-700 text-white"
                                                    : "border-slate-200 bg-white text-slate-700 hover:border-emerald-400"
                                                }`}
                                        >
                                            {key}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className={labelClass}>Expected Answer</label>
                                <input
                                    value={expectedAnswer}
                                    onChange={(event) =>
                                        setExpectedAnswer(event.target.value)
                                    }
                                    placeholder="e.g. Option B or full explanation"
                                    className={inputClass}
                                />
                            </div>
                        </div>
                    </section>

                    {/* SUBMIT */}
                    <div className="flex flex-wrap items-center justify-end gap-3">
                        <button
                            type="button"
                            onClick={resetForm}
                            disabled={saving || Boolean(uploadingKey)}
                            className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                        >
                            Reset Form
                        </button>

                        <button
                            type="submit"
                            disabled={saving || Boolean(uploadingKey)}
                            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 disabled:opacity-50"
                        >
                            {saving ? (
                                <Loader2 size={17} className="animate-spin" />
                            ) : (
                                <Save size={17} />
                            )}
                            {saving ? "Saving Question..." : "Save Question"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}