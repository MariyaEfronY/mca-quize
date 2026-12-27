"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";

import {
    ArrowLeft,
    CalendarDays,
    Save,
    RefreshCw,
    Layers3,
    FileText,
} from "lucide-react";

import {
    getEvent,
    updateEvent,
    type EventData,
    type EventStatus,
} from "@/lib/api-client";

import { useAuth } from "@/components/admin/auth-provider";

const statuses: EventStatus[] = [
    "draft",
    "published",
    "ongoing",
    "completed",
];

const fieldClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 [color-scheme:light] outline-none focus:border-emerald-500 disabled:bg-slate-50";

export default function EventDetailsPage() {
    const params = useParams<{ eventId: string }>();

    const { admin } = useAuth();

    const eventId = params.eventId;

    const [event, setEvent] = useState<EventData | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [form, setForm] = useState({
        eventName: "",
        description: "",
        eventDate: "",
        totalRounds: 3,
        status: "draft" as EventStatus,
    });

    const isSuperAdmin = admin?.role === "super_admin";

    const loadEvent = useCallback(async (isCancelled?: () => boolean) => {
        if (isCancelled?.()) return;

        setLoading(true);
        setError("");

        try {
            const response = await getEvent(eventId);
            if (isCancelled?.()) return;

            const data = response.event;

            setEvent(data);

            setForm({
                eventName: data.eventName,
                description: data.description || "",
                eventDate: data.eventDate
                    ? new Date(data.eventDate).toISOString().slice(0, 10)
                    : "",
                totalRounds: data.totalRounds,
                status: data.status,
            });
        } catch (err) {
            if (isCancelled?.()) return;
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load event.",
            );
        } finally {
            if (!isCancelled?.()) {
                setLoading(false);
            }
        }
    }, [eventId]);

    useEffect(() => {
        let cancelled = false;

        const timer = window.setTimeout(() => {
            void loadEvent(() => cancelled);
        }, 0);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [loadEvent]);

    async function handleUpdate(
        e: React.FormEvent<HTMLFormElement>,
    ) {
        e.preventDefault();

        if (!isSuperAdmin) return;

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            const response = await updateEvent(eventId, {
                eventName: form.eventName.trim(),
                description: form.description.trim(),
                eventDate: form.eventDate,
                totalRounds: Number(form.totalRounds),
                status: form.status,
            });

            setEvent(response.event);
            setSuccess("Event updated successfully.");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to update event.",
            );
        } finally {
            setSaving(false);
        }
    }

    if (loading) {
        return (
            <div className="flex min-h-96 items-center justify-center">
                <div className="text-center">
                    <RefreshCw
                        size={28}
                        className="mx-auto animate-spin text-emerald-500"
                    />
                    <p className="mt-3 text-sm text-slate-500">
                        Loading event details...
                    </p>
                </div>
            </div>
        );
    }

    if (!event) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-900 [color-scheme:light]">
                <h2 className="text-xl font-bold text-slate-900">
                    Event not found
                </h2>

                {error && (
                    <p className="mt-2 text-sm text-red-500">{error}</p>
                )}

                <Link
                    href="/events"
                    className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-600"
                >
                    <ArrowLeft size={16} />
                    Back to events
                </Link>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-5xl space-y-7 text-slate-900 [color-scheme:light]">

            <Link
                href="/events"
                className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-emerald-600"
            >
                <ArrowLeft size={17} />
                Back to Events
            </Link>

            {/* Event heading */}
            <section className="rounded-2xl bg-[#101c2e] p-7 text-white sm:p-9">

                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">

                    <div>
                        <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-400">
                            EVENT DETAILS
                        </p>

                        <h1 className="mt-3 text-3xl font-bold">
                            {event.eventName}
                        </h1>

                        <p className="mt-2 text-sm text-slate-400">
                            Event Code: {event.eventCode}
                        </p>
                    </div>

                    <span className="w-fit rounded-full bg-white/10 px-4 py-2 text-sm font-semibold capitalize">
                        {event.status}
                    </span>

                </div>

            </section>

            {error && (
                <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            {success && (
                <div role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">
                    {success}
                </div>
            )}

            {/* Event information */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">

                <div className="mb-7">
                    <h2 className="text-xl font-bold text-slate-900">
                        Event Configuration
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        Manage your event information and competition settings.
                    </p>
                </div>

                <form onSubmit={handleUpdate} className="space-y-6">

                    <div>
                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                            Event Name
                        </label>

                        <input
                            required
                            minLength={3}
                            maxLength={150}
                            disabled={!isSuperAdmin}
                            value={form.eventName}
                            onChange={(e) =>
                                setForm({ ...form, eventName: e.target.value })
                            }
                            className={fieldClass}
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                            Event Code
                        </label>

                        <input
                            disabled
                            value={event.eventCode}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500"
                        />
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-semibold text-slate-700">
                            Description
                        </label>

                        <textarea
                            rows={4}
                            maxLength={1000}
                            disabled={!isSuperAdmin}
                            value={form.description}
                            onChange={(e) =>
                                setForm({ ...form, description: e.target.value })
                            }
                            className={`${fieldClass} resize-none`}
                        />
                    </div>

                    <div className="grid gap-5 sm:grid-cols-3">

                        <div>
                            <label className="mb-2 block text-sm font-semibold text-slate-700">
                                Event Date
                            </label>

                            <input
                                type="date"
                                disabled={!isSuperAdmin}
                                value={form.eventDate}
                                onChange={(e) =>
                                    setForm({ ...form, eventDate: e.target.value })
                                }
                                className={fieldClass}
                            />
                        </div>

                        <div>
                            <label className="mb-2 block text-sm font-semibold text-slate-700">
                                Total Rounds
                            </label>

                            <select
                                disabled={!isSuperAdmin}
                                value={form.totalRounds}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        totalRounds: Number(e.target.value),
                                    })
                                }
                                className={fieldClass}
                            >
                                <option value={1} className="bg-white text-slate-900">1 Round</option>
                                <option value={2} className="bg-white text-slate-900">2 Rounds</option>
                                <option value={3} className="bg-white text-slate-900">3 Rounds</option>
                            </select>
                        </div>

                        <div>
                            <label className="mb-2 block text-sm font-semibold text-slate-700">
                                Event Status
                            </label>

                            <select
                                disabled={!isSuperAdmin}
                                value={form.status}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        status: e.target.value as EventStatus,
                                    })
                                }
                                className={`${fieldClass} capitalize`}
                            >
                                {statuses.map((status) => (
                                    <option
                                        key={status}
                                        value={status}
                                        className="bg-white text-slate-900"
                                    >
                                        {status}
                                    </option>
                                ))}
                            </select>
                        </div>

                    </div>

                    {isSuperAdmin && (
                        <div className="flex justify-end border-t border-slate-100 pt-5">

                            <button
                                type="submit"
                                disabled={saving}
                                className="flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
                            >
                                <Save size={17} />
                                {saving ? "Saving..." : "Save Changes"}
                            </button>

                        </div>
                    )}

                </form>

            </section>

            {/* Event metadata */}
            <section className="grid gap-4 sm:grid-cols-3">

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <CalendarDays className="text-emerald-500" size={22} />
                    <p className="mt-4 text-xs text-slate-400">
                        Event Date
                    </p>
                    <p className="mt-1 font-semibold text-slate-800">
                        {event.eventDate
                            ? new Date(event.eventDate).toLocaleDateString()
                            : "Not scheduled"}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <Layers3 className="text-emerald-500" size={22} />
                    <p className="mt-4 text-xs text-slate-400">
                        Total Rounds
                    </p>
                    <p className="mt-1 font-semibold text-slate-800">
                        {event.totalRounds}
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                    <FileText className="text-emerald-500" size={22} />
                    <p className="mt-4 text-xs text-slate-400">
                        Created
                    </p>
                    <p className="mt-1 font-semibold text-slate-800">
                        {event.createdAt
                            ? new Date(event.createdAt).toLocaleDateString()
                            : "—"}
                    </p>
                </div>

            </section>

            {/* Next modules */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="text-lg font-bold text-slate-900">
                    Competition Management
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                    Your event management workspace will provide access to the following modules.
                </p>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {["Teams", "Questions", "Assignments", "Round Configuration", "Live Control", "Leaderboard"].map((item) => (
                        <div
                            key={item}
                            className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm font-semibold text-slate-600"
                        >
                            {item}
                            <span className="mt-1 block text-xs font-normal text-slate-400">
                                Next development phase
                            </span>
                        </div>
                    ))}
                </div>
            </section>

        </div>
    );
}