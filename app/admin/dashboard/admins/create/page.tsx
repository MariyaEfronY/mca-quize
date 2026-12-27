"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
    UserPlus,
    ShieldCheck,
    Shield,
    Loader2,
    AlertCircle,
    CheckCircle2,
    Eye,
    EyeOff,
    ArrowLeft,
    Mail,
    User,
    Lock,
    Calendar,
    X,
} from "lucide-react";

import {
    apiRequest,
    getEvents,
    type EventData,
} from "@/lib/api-client";

type AdminRole = "super_admin" | "event_admin";

const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 [color-scheme:light] placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

const roleOptions: {
    value: AdminRole;
    title: string;
    description: string;
    badge: string;
}[] = [
        {
            value: "event_admin",
            title: "Event Administrator",
            description:
                "Manage teams, rounds, and questions only for the assigned event.",
            badge: "Scoped Access",
        },
        {
            value: "super_admin",
            title: "Super Administrator",
            description:
                "Full access to all events, administrator accounts, and settings.",
            badge: "Full Access",
        },
    ];

export default function CreateAdminPage() {
    const router = useRouter();

    const [events, setEvents] = useState<EventData[]>([]);
    const [loadingEvents, setLoadingEvents] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [form, setForm] = useState({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
        role: "event_admin" as AdminRole,
        eventId: "",
    });

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const redirectTimerRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (redirectTimerRef.current) {
                window.clearTimeout(redirectTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        async function loadEvents() {
            try {
                const response = await getEvents();
                setEvents(response.events || []);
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

    function updateField(field: keyof typeof form, value: string) {
        setForm((previous) => {
            if (field === "role") {
                const nextRole = value as AdminRole;
                return {
                    ...previous,
                    role: nextRole,
                    eventId: nextRole === "super_admin" ? "" : previous.eventId,
                };
            }

            return {
                ...previous,
                [field]: value,
            };
        });
    }

    const passwordTooShort =
        form.password.length > 0 && form.password.length < 8;
    const passwordsMismatch =
        form.confirmPassword.length > 0 &&
        form.password !== form.confirmPassword;
    const passwordsMatch =
        form.confirmPassword.length >= 8 &&
        form.password === form.confirmPassword;

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setError("");
        setSuccess("");

        if (form.name.trim().length < 2) {
            setError("Enter a valid administrator name.");
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
            setError("Enter a valid email address.");
            return;
        }

        if (form.password.length < 8) {
            setError("Password must contain at least 8 characters.");
            return;
        }

        if (form.password !== form.confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        if (form.role === "event_admin" && !form.eventId) {
            setError("Select an event for this administrator.");
            return;
        }

        try {
            setSubmitting(true);

            await apiRequest("/api/admins", {
                method: "POST",
                body: JSON.stringify({
                    name: form.name.trim(),
                    email: form.email.trim().toLowerCase(),
                    password: form.password,
                    role: form.role,
                    eventId:
                        form.role === "event_admin"
                            ? form.eventId
                            : undefined,
                }),
            });

            setSuccess("Administrator account created successfully.");

            setForm({
                name: "",
                email: "",
                password: "",
                confirmPassword: "",
                role: "event_admin",
                eventId: "",
            });

            redirectTimerRef.current = window.setTimeout(() => {
                router.push("/admin/dashboard");
                router.refresh();
            }, 1500);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to create administrator."
            );
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <main className="mx-auto max-w-4xl space-y-6 px-4 py-6 text-slate-900 [color-scheme:light] sm:px-6 lg:px-8">
            <header className="space-y-3">
                <button
                    type="button"
                    onClick={() => router.back()}
                    className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-indigo-600"
                >
                    <ArrowLeft size={16} />
                    Back
                </button>

                <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                        Administration
                    </p>
                    <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                        Create Administrator
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-500">
                        Register a new administrator account for BOOTFETE 2K27.
                    </p>
                </div>
            </header>

            {error && (
                <div
                    role="alert"
                    className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    <div className="flex items-start gap-2.5">
                        <AlertCircle size={18} className="mt-0.5 shrink-0" />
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
                    className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800"
                >
                    <CheckCircle2
                        size={18}
                        className="mt-0.5 shrink-0 text-emerald-600"
                    />
                    <span>{success} Redirecting to dashboard...</span>
                </div>
            )}

            <form
                onSubmit={handleSubmit}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-sm [color-scheme:light]"
            >
                {/* Section 1: Account Details */}
                <section className="space-y-5 p-5 sm:p-6">
                    <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-200/70">
                            <UserPlus size={20} />
                        </div>
                        <div>
                            <h2 className="text-base font-semibold text-slate-900">
                                Account Details
                            </h2>
                            <p className="text-xs text-slate-500 sm:text-sm">
                                Enter the new administrator&apos;s identity and
                                sign-in credentials.
                            </p>
                        </div>
                    </div>

                    <div className="grid gap-5 md:grid-cols-2">
                        <label className="block space-y-1.5">
                            <span className="text-sm font-medium text-slate-700">
                                Full Name{" "}
                                <span className="text-red-500">*</span>
                            </span>
                            <div className="relative">
                                <User
                                    size={17}
                                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                />
                                <input
                                    required
                                    minLength={2}
                                    value={form.name}
                                    onChange={(e) =>
                                        updateField("name", e.target.value)
                                    }
                                    placeholder="Administrator name"
                                    className={inputClass}
                                />
                            </div>
                        </label>

                        <label className="block space-y-1.5">
                            <span className="text-sm font-medium text-slate-700">
                                Email Address{" "}
                                <span className="text-red-500">*</span>
                            </span>
                            <div className="relative">
                                <Mail
                                    size={17}
                                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                />
                                <input
                                    required
                                    type="email"
                                    value={form.email}
                                    onChange={(e) =>
                                        updateField("email", e.target.value)
                                    }
                                    placeholder="admin@example.com"
                                    className={inputClass}
                                />
                            </div>
                        </label>

                        <label className="block space-y-1.5">
                            <span className="text-sm font-medium text-slate-700">
                                Password{" "}
                                <span className="text-red-500">*</span>
                            </span>
                            <div className="relative">
                                <Lock
                                    size={17}
                                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                />
                                <input
                                    required
                                    minLength={8}
                                    type={showPassword ? "text" : "password"}
                                    value={form.password}
                                    onChange={(e) =>
                                        updateField("password", e.target.value)
                                    }
                                    placeholder="Minimum 8 characters"
                                    className={`${inputClass} pr-11`}
                                />
                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowPassword((prev) => !prev)
                                    }
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                                    aria-label={
                                        showPassword
                                            ? "Hide password"
                                            : "Show password"
                                    }
                                >
                                    {showPassword ? (
                                        <EyeOff size={17} />
                                    ) : (
                                        <Eye size={17} />
                                    )}
                                </button>
                            </div>
                            {passwordTooShort && (
                                <p className="text-xs text-amber-600">
                                    At least {8 - form.password.length} more
                                    character(s) required.
                                </p>
                            )}
                        </label>

                        <label className="block space-y-1.5">
                            <span className="text-sm font-medium text-slate-700">
                                Confirm Password{" "}
                                <span className="text-red-500">*</span>
                            </span>
                            <div className="relative">
                                <Lock
                                    size={17}
                                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                />
                                <input
                                    required
                                    type={
                                        showConfirmPassword
                                            ? "text"
                                            : "password"
                                    }
                                    value={form.confirmPassword}
                                    onChange={(e) =>
                                        updateField(
                                            "confirmPassword",
                                            e.target.value
                                        )
                                    }
                                    placeholder="Re-enter password"
                                    className={`${inputClass} pr-11 ${passwordsMismatch
                                            ? "border-red-300 focus:border-red-500 focus:ring-red-500/10"
                                            : passwordsMatch
                                                ? "border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500/10"
                                                : ""
                                        }`}
                                />
                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowConfirmPassword((prev) => !prev)
                                    }
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                                    aria-label={
                                        showConfirmPassword
                                            ? "Hide confirm password"
                                            : "Show confirm password"
                                    }
                                >
                                    {showConfirmPassword ? (
                                        <EyeOff size={17} />
                                    ) : (
                                        <Eye size={17} />
                                    )}
                                </button>
                            </div>
                            {passwordsMismatch && (
                                <p className="text-xs text-red-600">
                                    Passwords do not match.
                                </p>
                            )}
                            {passwordsMatch && (
                                <p className="text-xs text-emerald-600">
                                    Passwords match.
                                </p>
                            )}
                        </label>
                    </div>
                </section>

                {/* Section 2: Role & Permissions */}
                <section className="space-y-5 border-t border-slate-100 bg-slate-50/40 p-5 sm:p-6">
                    <div className="flex items-center gap-2.5">
                        <ShieldCheck className="text-indigo-600" size={20} />
                        <h2 className="text-base font-semibold text-slate-900">
                            Role &amp; Permissions
                        </h2>
                    </div>

                    <div
                        role="radiogroup"
                        aria-label="Administrator role"
                        className="grid gap-3.5 sm:grid-cols-2"
                    >
                        {roleOptions.map((option) => {
                            const selected = form.role === option.value;
                            const Icon =
                                option.value === "super_admin"
                                    ? ShieldCheck
                                    : Shield;

                            return (
                                <button
                                    key={option.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={selected}
                                    onClick={() =>
                                        updateField("role", option.value)
                                    }
                                    className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition ${selected
                                            ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20"
                                            : "border-slate-200 bg-white hover:border-slate-300"
                                        }`}
                                >
                                    <div className="flex w-full items-center justify-between gap-2">
                                        <div
                                            className={`flex h-9 w-9 items-center justify-center rounded-lg ${selected
                                                    ? "bg-indigo-600 text-white"
                                                    : "bg-slate-100 text-slate-600"
                                                }`}
                                        >
                                            <Icon size={18} />
                                        </div>

                                        <span
                                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${selected
                                                    ? "bg-indigo-100 text-indigo-700"
                                                    : "bg-slate-100 text-slate-600"
                                                }`}
                                        >
                                            {option.badge}
                                        </span>
                                    </div>

                                    <div>
                                        <p className="text-sm font-semibold text-slate-900">
                                            {option.title}
                                        </p>
                                        <p className="mt-1 text-xs leading-5 text-slate-500">
                                            {option.description}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {form.role === "event_admin" && (
                        <label className="block space-y-1.5">
                            <span className="text-sm font-medium text-slate-700">
                                Assign Event{" "}
                                <span className="text-red-500">*</span>
                            </span>

                            <div className="relative">
                                <Calendar
                                    size={17}
                                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                                />
                                <select
                                    required
                                    value={form.eventId}
                                    onChange={(e) =>
                                        updateField("eventId", e.target.value)
                                    }
                                    disabled={loadingEvents}
                                    className={inputClass}
                                >
                                    <option
                                        value=""
                                        className="bg-white text-slate-900"
                                    >
                                        {loadingEvents
                                            ? "Loading events..."
                                            : "Select an event"}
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
                            </div>
                        </label>
                    )}
                </section>

                {/* Actions */}
                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={() => router.back()}
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        disabled={submitting || loadingEvents}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting ? (
                            <Loader2 size={17} className="animate-spin" />
                        ) : (
                            <UserPlus size={17} />
                        )}

                        {submitting
                            ? "Creating Account..."
                            : "Create Administrator"}
                    </button>
                </div>
            </form>
        </main>
    );
}