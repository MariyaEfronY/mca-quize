"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import {
    ArrowLeft,
    BookOpen,
    CheckCircle2,
    ChevronDown,
    Download,
    FileSpreadsheet,
    FileUp,
    Loader2,
    RefreshCw,
    ShieldCheck,
    Trash2,
    UploadCloud,
    XCircle,
    X,
} from "lucide-react";
import { getEvents, type EventData } from "@/lib/api-client";

type OptionKey = "A" | "B" | "C" | "D";

interface ExcelQuestion {
    questionNumber: number;
    question: string;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
    correctOption: OptionKey;
    expectedAnswer: string;
    marks: number;
}

interface ValidatedQuestion extends ExcelQuestion {
    errors: string[];
}

const REQUIRED_COLUMNS = [
    "questionNumber",
    "question",
    "optionA",
    "optionB",
    "optionC",
    "optionD",
    "correctOption",
    "expectedAnswer",
    "marks",
];

const inputClass =
    "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 shadow-sm outline-none transition hover:border-slate-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100";

const selectClass =
    "w-full appearance-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100";

const labelClass = "mb-2 block text-sm font-semibold text-slate-700";

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

function downloadTemplate() {
    const sampleData = [
        {
            questionNumber: 1,
            question: "What is the capital of India?",
            optionA: "Chennai",
            optionB: "Mumbai",
            optionC: "New Delhi",
            optionD: "Kolkata",
            correctOption: "C",
            expectedAnswer: "New Delhi",
            marks: 5,
        },
        {
            questionNumber: 2,
            question: "What is 5 multiplied by 5?",
            optionA: "10",
            optionB: "20",
            optionC: "25",
            optionD: "30",
            correctOption: "C",
            expectedAnswer: "25",
            marks: 5,
        },
    ];

    const worksheet = XLSX.utils.json_to_sheet(sampleData, {
        header: REQUIRED_COLUMNS,
    });

    worksheet["!cols"] = [
        { wch: 16 },
        { wch: 40 },
        { wch: 22 },
        { wch: 22 },
        { wch: 22 },
        { wch: 22 },
        { wch: 18 },
        { wch: 25 },
        { wch: 12 },
    ];

    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "Questions");

    const instructions = [
        ["BOOTFETE 2K27 - QUESTION IMPORT TEMPLATE"],
        [""],
        ["Instructions"],
        ["1. Enter one question per row."],
        ["2. All question and option fields must contain text only."],
        ["3. Exactly four options (A, B, C, D) are required."],
        ["4. correctOption must be A, B, C, or D."],
        ["5. Marks must be zero or greater."],
        ["6. Do not add images or image references."],
        ["7. Do not change the column headings in the Questions sheet."],
        [""],
        ["Required columns"],
        [REQUIRED_COLUMNS.join(", ")],
    ];

    const instructionSheet = XLSX.utils.aoa_to_sheet(instructions);

    instructionSheet["!cols"] = [{ wch: 90 }];

    XLSX.utils.book_append_sheet(
        workbook,
        instructionSheet,
        "Instructions"
    );

    XLSX.writeFile(workbook, "BOOTFETE_Question_Import_Template.xlsx");
}

function validateQuestion(
    question: ExcelQuestion
): string[] {
    const errors: string[] = [];

    if (
        !Number.isInteger(question.questionNumber) ||
        question.questionNumber < 1
    ) {
        errors.push("Invalid question number.");
    }

    if (!question.question.trim()) {
        errors.push("Question is required.");
    }

    if (!question.optionA.trim()) errors.push("Option A is required.");
    if (!question.optionB.trim()) errors.push("Option B is required.");
    if (!question.optionC.trim()) errors.push("Option C is required.");
    if (!question.optionD.trim()) errors.push("Option D is required.");

    if (!OPTION_KEYS.includes(question.correctOption)) {
        errors.push("Correct option must be A, B, C, or D.");
    }

    if (!question.expectedAnswer.trim()) {
        errors.push("Expected answer is required.");
    }

    if (
        !Number.isFinite(question.marks) ||
        question.marks < 0
    ) {
        errors.push("Marks must be zero or greater.");
    }

    const options = [
        question.optionA.trim(),
        question.optionB.trim(),
        question.optionC.trim(),
        question.optionD.trim(),
    ];

    if (
        options.some((option, index) =>
            options.slice(index + 1).includes(option)
        )
    ) {
        errors.push("Duplicate options detected.");
    }

    return errors;
}

function normalizeCell(value: unknown): string {
    if (value === undefined || value === null) return "";
    return String(value).trim();
}

export default function QuestionImportPage() {
    const [events, setEvents] = useState<EventData[]>([]);
    const [eventId, setEventId] = useState("");
    const [roundNumber, setRoundNumber] = useState(1);

    const [questions, setQuestions] = useState<ValidatedQuestion[]>([]);
    const [fileName, setFileName] = useState("");

    const [loadingEvents, setLoadingEvents] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [importing, setImporting] = useState(false);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        async function loadEvents() {
            try {
                const response = await getEvents();
                const availableEvents = response.events ?? [];

                setEvents(availableEvents);

                if (availableEvents.length > 0) {
                    setEventId(availableEvents[0]._id);
                }
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load events."
                );
            } finally {
                setLoadingEvents(false);
            }
        }

        loadEvents();
    }, []);

    const validQuestions = useMemo(
        () => questions.filter((question) => question.errors.length === 0),
        [questions]
    );

    const invalidQuestions = questions.length - validQuestions.length;

    const selectedEvent = events.find(
        (event) => event._id === eventId
    );

    async function handleFileUpload(
        event: React.ChangeEvent<HTMLInputElement>
    ) {
        const file = event.target.files?.[0];

        setError("");
        setSuccess("");
        setQuestions([]);
        setFileName("");

        if (!file) return;

        if (!/\.(xlsx|xls)$/i.test(file.name)) {
            setError("Please upload an Excel file (.xlsx or .xls).");
            event.target.value = "";
            return;
        }

        try {
            setProcessing(true);
            setFileName(file.name);

            const buffer = await file.arrayBuffer();

            const workbook = XLSX.read(buffer, {
                type: "array",
            });

            const worksheet = workbook.Sheets["Questions"];

            if (!worksheet) {
                throw new Error(
                    'The workbook must contain a sheet named "Questions".'
                );
            }

            const rawRows = XLSX.utils.sheet_to_json<
                Record<string, unknown>
            >(worksheet, {
                defval: "",
                raw: false,
            });

            if (rawRows.length === 0) {
                throw new Error("The Excel file contains no questions.");
            }

            if (rawRows.length > 500) {
                throw new Error("Maximum 500 questions are allowed per import.");
            }

            const actualColumns = Object.keys(rawRows[0]);

            const missingColumns = REQUIRED_COLUMNS.filter(
                (column) => !actualColumns.includes(column)
            );

            if (missingColumns.length > 0) {
                throw new Error(
                    `Missing columns: ${missingColumns.join(", ")}`
                );
            }

            const parsedQuestions: ExcelQuestion[] = rawRows.map(
                (row, index) => ({
                    questionNumber:
                        Number(normalizeCell(row.questionNumber)) || index + 1,
                    question: normalizeCell(row.question),
                    optionA: normalizeCell(row.optionA),
                    optionB: normalizeCell(row.optionB),
                    optionC: normalizeCell(row.optionC),
                    optionD: normalizeCell(row.optionD),
                    correctOption: normalizeCell(
                        row.correctOption
                    ).toUpperCase() as OptionKey,
                    expectedAnswer: normalizeCell(row.expectedAnswer),
                    marks: Number(normalizeCell(row.marks)),
                })
            );

            const questionNumbers = new Set<number>();

            const validated: ValidatedQuestion[] =
                parsedQuestions.map((question) => {
                    const errors = validateQuestion(question);

                    if (questionNumbers.has(question.questionNumber)) {
                        errors.push("Duplicate question number.");
                    }

                    questionNumbers.add(question.questionNumber);

                    return {
                        ...question,
                        errors,
                    };
                });

            setQuestions(validated);

            if (validated.every((question) => question.errors.length === 0)) {
                setSuccess(
                    `${validated.length} questions loaded and validated successfully.`
                );
            } else {
                setError(
                    `${invalidQuestions} questions require correction. Review the validation column.`
                );
            }
        } catch (err) {
            setQuestions([]);
            setFileName("");

            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to read Excel file."
            );
        } finally {
            setProcessing(false);
            event.target.value = "";
        }
    }

    async function handleImport() {
        setError("");
        setSuccess("");

        if (!eventId) {
            setError("Please select an event.");
            return;
        }

        if (questions.length === 0) {
            setError("Please upload an Excel file first.");
            return;
        }

        if (invalidQuestions > 0) {
            setError("Fix all validation errors before importing.");
            return;
        }

        try {
            setImporting(true);

            const payload = {
                eventId,
                roundNumber,
                questions: validQuestions.map((question) => ({
                    questionNumber: question.questionNumber,

                    question: {
                        type: "text",
                        text: question.question,
                        image: null,
                    },

                    options: [
                        {
                            optionKey: "A",
                            type: "text",
                            text: question.optionA,
                            image: null,
                        },
                        {
                            optionKey: "B",
                            type: "text",
                            text: question.optionB,
                            image: null,
                        },
                        {
                            optionKey: "C",
                            type: "text",
                            text: question.optionC,
                            image: null,
                        },
                        {
                            optionKey: "D",
                            type: "text",
                            text: question.optionD,
                            image: null,
                        },
                    ],

                    correctOption: question.correctOption,
                    expectedAnswer: question.expectedAnswer,
                    marks: question.marks,
                    status: "draft",
                })),
            };

            const response = await fetch("/api/questions/import", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(payload),
            });

            const data = await response.json();

            if (!response.ok) {
                console.error("Import API Error:", data);

                throw new Error(
                    data.message || `Import failed with status ${response.status}`
                );
            }

            setSuccess(
                `${data.importedCount ?? validQuestions.length} questions imported successfully into Round ${roundNumber}.`
            );

            setQuestions([]);
            setFileName("");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to import questions."
            );
        } finally {
            setImporting(false);
        }
    }

    function clearImport() {
        setQuestions([]);
        setFileName("");
        setError("");
        setSuccess("");
    }

    return (
        <div className="min-h-screen bg-slate-100 px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl">

                {/* HEADER */}

                <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-center">
                    <div>
                        <Link
                            href="/admin/dashboard/questions"
                            className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-emerald-700"
                        >
                            <ArrowLeft size={16} />
                            Back to Question Management
                        </Link>

                        <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-lg">
                                <FileSpreadsheet size={24} />
                            </div>

                            <div>
                                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                                    Excel Question Import
                                </h1>

                                <p className="mt-1 text-sm text-slate-500">
                                    Import multiple text-only questions into your selected round.
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
                        <ShieldCheck className="h-5 w-5 text-blue-700" />

                        <div>
                            <p className="text-xs font-bold text-blue-900">
                                Text-only import
                            </p>
                            <p className="text-xs text-blue-700">
                                Images are not supported in Excel.
                            </p>
                        </div>
                    </div>
                </div>

                {/* METHOD SWITCHER */}

                <div className="mb-6 grid gap-4 md:grid-cols-2">
                    <div className="rounded-2xl border-2 border-emerald-600 bg-emerald-50 p-5">
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-700 text-white">
                                <FileSpreadsheet size={24} />
                            </div>

                            <div>
                                <h3 className="font-bold text-emerald-900">
                                    Excel Import
                                </h3>
                                <p className="mt-1 text-sm text-emerald-800">
                                    Import text-only questions.
                                </p>
                            </div>
                        </div>
                    </div>

                    <Link
                        href="/admin/dashboard/question-create"
                        className="rounded-2xl border-2 border-slate-200 bg-white p-5 transition hover:border-emerald-500 hover:bg-emerald-50"
                    >
                        <div className="flex items-center gap-4">
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                                <BookOpen size={24} />
                            </div>

                            <div>
                                <h3 className="font-bold text-slate-900">
                                    Portal Creation
                                </h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    Create text and media questions.
                                </p>
                            </div>
                        </div>
                    </Link>
                </div>

                {/* NOTIFICATIONS */}

                {error && (
                    <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                        <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
                        <p className="flex-1">{error}</p>
                        <button
                            type="button"
                            onClick={() => setError("")}
                        >
                            <X size={17} />
                        </button>
                    </div>
                )}

                {success && (
                    <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                        <p className="flex-1">{success}</p>
                        <button
                            type="button"
                            onClick={() => setSuccess("")}
                        >
                            <X size={17} />
                        </button>
                    </div>
                )}

                {/* CONFIGURATION */}

                <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-5">
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                            Configuration
                        </p>

                        <h2 className="mt-1 text-lg font-bold text-slate-900">
                            Select Event and Round
                        </h2>
                    </div>

                    <div className="grid gap-5 md:grid-cols-2">
                        <div>
                            <label className={labelClass}>Select Event</label>

                            <div className="relative">
                                <select
                                    value={eventId}
                                    onChange={(event) => {
                                        setEventId(event.target.value);
                                        clearImport();
                                    }}
                                    disabled={loadingEvents}
                                    className={selectClass}
                                >
                                    <option value="">
                                        {loadingEvents
                                            ? "Loading events..."
                                            : "Choose an event"}
                                    </option>

                                    {events.map((event: EventData) => (
                                        <option key={event._id} value={event._id}>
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
                                        key={round}
                                        type="button"
                                        onClick={() => {
                                            setRoundNumber(round);
                                            clearImport();
                                        }}
                                        className={`rounded-xl border py-3 text-sm font-bold transition ${roundNumber === round
                                            ? "border-emerald-700 bg-emerald-700 text-white shadow-md"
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
                        <div className="mt-5 flex flex-wrap gap-4 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
                            <span>
                                <strong className="text-slate-800">Event:</strong>{" "}
                                {selectedEvent.eventName}
                            </span>

                            <span>
                                <strong className="text-slate-800">Round:</strong>{" "}
                                {roundNumber}
                            </span>

                            <span>
                                <strong className="text-slate-800">Method:</strong>{" "}
                                Excel Import
                            </span>
                        </div>
                    )}
                </section>

                {/* TEMPLATE DOWNLOAD */}

                <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                        <div className="flex items-start gap-4">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                                <Download size={23} />
                            </div>

                            <div>
                                <h2 className="font-bold text-slate-900">
                                    Download Excel Template
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    Use the official BootFete question template to avoid import errors.
                                </p>

                                <p className="mt-2 text-xs text-slate-500">
                                    Required fields: Question, Options A-D, Correct Option,
                                    Expected Answer and Marks.
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={downloadTemplate}
                            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
                        >
                            <Download size={17} />
                            Download Template
                        </button>
                    </div>
                </section>

                {/* UPLOAD */}

                <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-5">
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                            Upload
                        </p>

                        <h2 className="mt-1 text-lg font-bold text-slate-900">
                            Upload Question Excel File
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Select the completed Excel template to preview and validate questions.
                        </p>
                    </div>

                    <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-5 py-12 text-center transition hover:border-emerald-500 hover:bg-emerald-50">
                        {processing ? (
                            <Loader2 className="mb-4 h-10 w-10 animate-spin text-emerald-700" />
                        ) : (
                            <UploadCloud className="mb-4 h-10 w-10 text-slate-400" />
                        )}

                        <h3 className="text-base font-bold text-slate-800">
                            {processing
                                ? "Processing Excel file..."
                                : "Click to browse Excel file"}
                        </h3>

                        <p className="mt-2 text-sm text-slate-500">
                            Upload .xlsx or .xls files
                        </p>

                        <span className="mt-4 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-600 shadow-sm">
                            Maximum 500 questions per import
                        </span>

                        <input
                            type="file"
                            accept=".xlsx,.xls"
                            disabled={processing || importing}
                            onChange={handleFileUpload}
                            className="hidden"
                        />
                    </label>

                    {fileName && (
                        <div className="mt-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                            <div className="flex min-w-0 items-center gap-3">
                                <FileSpreadsheet className="h-7 w-7 shrink-0 text-emerald-700" />

                                <div className="min-w-0">
                                    <p className="truncate text-sm font-bold text-slate-800">
                                        {fileName}
                                    </p>

                                    <p className="text-xs text-emerald-700">
                                        {questions.length} questions detected
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={clearImport}
                                className="rounded-lg p-2 text-red-500 hover:bg-red-100"
                            >
                                <Trash2 size={18} />
                            </button>
                        </div>
                    )}
                </section>

                {/* VALIDATION SUMMARY */}

                {questions.length > 0 && (
                    <>
                        <section className="mb-6 grid gap-4 sm:grid-cols-3">
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                                <p className="text-xs font-semibold text-slate-500">
                                    Total Questions
                                </p>

                                <p className="mt-2 text-3xl font-bold text-slate-900">
                                    {questions.length}
                                </p>
                            </div>

                            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                                <p className="text-xs font-semibold text-emerald-700">
                                    Valid Questions
                                </p>

                                <p className="mt-2 text-3xl font-bold text-emerald-800">
                                    {validQuestions.length}
                                </p>
                            </div>

                            <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
                                <p className="text-xs font-semibold text-red-700">
                                    Invalid Questions
                                </p>

                                <p className="mt-2 text-3xl font-bold text-red-800">
                                    {invalidQuestions}
                                </p>
                            </div>
                        </section>

                        {/* PREVIEW TABLE */}

                        <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900">
                                        Question Preview
                                    </h2>

                                    <p className="mt-1 text-sm text-slate-500">
                                        Review imported questions before saving.
                                    </p>
                                </div>

                                <span className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600">
                                    {questions.length} Records
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
                                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                        <tr>
                                            <th className="px-4 py-4">No.</th>
                                            <th className="px-4 py-4">Question</th>
                                            <th className="px-4 py-4">Option A</th>
                                            <th className="px-4 py-4">Option B</th>
                                            <th className="px-4 py-4">Option C</th>
                                            <th className="px-4 py-4">Option D</th>
                                            <th className="px-4 py-4">Correct</th>
                                            <th className="px-4 py-4">Marks</th>
                                            <th className="px-4 py-4">Validation</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {questions.map((question, index) => (
                                            <tr
                                                key={`${question.questionNumber}-${index}`}
                                                className="transition hover:bg-slate-50"
                                            >
                                                <td className="px-4 py-4 font-bold text-slate-700">
                                                    {question.questionNumber}
                                                </td>

                                                <td className="max-w-xs px-4 py-4 font-medium text-slate-800">
                                                    {question.question || "—"}
                                                </td>

                                                <td className="px-4 py-4 text-slate-600">
                                                    {question.optionA || "—"}
                                                </td>

                                                <td className="px-4 py-4 text-slate-600">
                                                    {question.optionB || "—"}
                                                </td>

                                                <td className="px-4 py-4 text-slate-600">
                                                    {question.optionC || "—"}
                                                </td>

                                                <td className="px-4 py-4 text-slate-600">
                                                    {question.optionD || "—"}
                                                </td>

                                                <td className="px-4 py-4">
                                                    <span className="rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">
                                                        {question.correctOption || "—"}
                                                    </span>
                                                </td>

                                                <td className="px-4 py-4 font-semibold text-slate-700">
                                                    {question.marks}
                                                </td>

                                                <td className="px-4 py-4">
                                                    {question.errors.length === 0 ? (
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">
                                                            <CheckCircle2 size={13} />
                                                            Valid
                                                        </span>
                                                    ) : (
                                                        <span
                                                            title={question.errors.join("\n")}
                                                            className="inline-flex cursor-help items-center gap-1 rounded-full bg-red-100 px-3 py-1.5 text-xs font-bold text-red-800"
                                                        >
                                                            <XCircle size={13} />
                                                            {question.errors.length} Errors
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {invalidQuestions > 0 && (
                                <div className="border-t border-red-100 bg-red-50 p-5">
                                    <h3 className="mb-3 text-sm font-bold text-red-800">
                                        Validation Errors
                                    </h3>

                                    <div className="space-y-3">
                                        {questions
                                            .filter((question) => question.errors.length > 0)
                                            .map((question, index) => (
                                                <div
                                                    key={index}
                                                    className="rounded-xl border border-red-200 bg-white p-3"
                                                >
                                                    <p className="text-sm font-bold text-slate-800">
                                                        Question {question.questionNumber}
                                                    </p>

                                                    <ul className="mt-2 list-inside list-disc space-y-1 text-xs text-red-700">
                                                        {question.errors.map((item, errorIndex) => (
                                                            <li key={errorIndex}>{item}</li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            ))}
                                    </div>
                                </div>
                            )}
                        </section>

                        {/* IMPORT ACTION */}

                        <div className="flex flex-col-reverse justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
                            <button
                                type="button"
                                onClick={clearImport}
                                disabled={importing}
                                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                            >
                                <RefreshCw size={17} />
                                Clear Import
                            </button>

                            <button
                                type="button"
                                onClick={handleImport}
                                disabled={
                                    importing ||
                                    processing ||
                                    questions.length === 0 ||
                                    invalidQuestions > 0 ||
                                    !eventId
                                }
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-7 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-900/10 transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {importing ? (
                                    <Loader2 size={17} className="animate-spin" />
                                ) : (
                                    <FileUp size={17} />
                                )}

                                {importing
                                    ? "Importing Questions..."
                                    : `Import ${validQuestions.length} Questions`}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}