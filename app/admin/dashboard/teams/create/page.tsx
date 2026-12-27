"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft,
    Plus,
    Trash2,
    Users,
    Save,
    AlertCircle,
    Loader2,
} from "lucide-react";

import {
    createTeam,
    getEvents,
    type EventData,
    type TeamMember,
} from "@/lib/api-client";

const emptyMember: TeamMember = {
    name: "",
    registrationNumber: "",
    email: "",
    department: "",
};

const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

export default function CreateTeamPage() {
    const router = useRouter();

    const [events, setEvents] = useState<EventData[]>([]);
    const [loadingEvents, setLoadingEvents] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [form, setForm] = useState({
        eventId: "",
        teamName: "",
        teamCode: "",
        teamOrder: "1",
    });

    const [members, setMembers] = useState<TeamMember[]>([
        { ...emptyMember },
    ]);

    useEffect(() => {
        async function loadEvents() {
            try {
                const response = await getEvents();
                setEvents(response.events ?? []);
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

    function updateMember(
        index: number,
        field: keyof TeamMember,
        value: string
    ) {
        setMembers((previous) =>
            previous.map((member, i) =>
                i === index
                    ? { ...member, [field]: value }
                    : member
            )
        );
    }

    function addMember() {
        if (members.length >= 10) return;

        setMembers((previous) => [
            ...previous,
            { ...emptyMember },
        ]);
    }

    function removeMember(index: number) {
        if (members.length === 1) return;

        setMembers((previous) =>
            previous.filter((_, i) => i !== index)
        );
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setError("");

        if (!form.eventId) {
            setError("Please select an event.");
            return;
        }

        if (
            members.some(
                (member) =>
                    !member.name.trim() ||
                    !member.registrationNumber.trim()
            )
        ) {
            setError(
                "Every member must have a name and registration number."
            );
            return;
        }

        try {
            setSaving(true);

            await createTeam({
                eventId: form.eventId,
                teamName: form.teamName.trim(),
                teamCode: form.teamCode.trim().toUpperCase(),
                teamOrder: Number(form.teamOrder),
                members: members.map((member) => ({
                    name: member.name.trim(),
                    registrationNumber: member.registrationNumber.trim(),
                    ...(member.email?.trim()
                        ? { email: member.email.trim() }
                        : {}),
                    ...(member.department?.trim()
                        ? { department: member.department.trim() }
                        : {}),
                })),
            });

            router.push("/admin/dashboard/teams");
            router.refresh();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Team registration failed."
            );
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
            <div>
                <Link
                    href="/admin/dashboard/teams"
                    className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-indigo-600"
                >
                    <ArrowLeft size={16} />
                    Back to Teams
                </Link>

                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    Register New Team
                </h1>

                <p className="mt-1.5 text-sm text-slate-500">
                    Create a competition team and register its members.
                </p>
            </div>

            {error && (
                <div
                    role="alert"
                    className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <h2 className="mb-5 text-base font-semibold text-slate-900">
                        Team Information
                    </h2>

                    <div className="grid gap-5 md:grid-cols-2">
                        <Field label="Select Event" required>
                            <select
                                required
                                value={form.eventId}
                                disabled={loadingEvents}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        eventId: e.target.value,
                                    })
                                }
                                className={inputClass}
                            >
                                <option value="">
                                    {loadingEvents
                                        ? "Loading events..."
                                        : "Select an event"}
                                </option>

                                {events.map((event) => (
                                    <option key={event._id} value={event._id}>
                                        {event.eventName}
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <Field label="Team Name" required>
                            <input
                                required
                                minLength={2}
                                maxLength={100}
                                value={form.teamName}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        teamName: e.target.value,
                                    })
                                }
                                placeholder="Enter team name"
                                className={inputClass}
                            />
                        </Field>

                        <Field label="Team Code" required>
                            <input
                                required
                                minLength={2}
                                maxLength={30}
                                value={form.teamCode}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        teamCode: e.target.value.toUpperCase(),
                                    })
                                }
                                placeholder="TEAM001"
                                className={`${inputClass} uppercase`}
                            />
                        </Field>

                        <Field label="Team Order" required>
                            <input
                                type="number"
                                required
                                min={1}
                                value={form.teamOrder}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        teamOrder: e.target.value,
                                    })
                                }
                                className={inputClass}
                            />
                        </Field>
                    </div>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                    <div className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                        <div>
                            <div className="flex items-center gap-2.5">
                                <h2 className="text-base font-semibold text-slate-900">
                                    Team Members
                                </h2>
                                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                                    {members.length} / 10
                                </span>
                            </div>

                            <p className="mt-1 text-sm text-slate-500">
                                Add between 1 and 10 participants.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={addMember}
                            disabled={members.length >= 10}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <Plus size={16} />
                            Add Member
                        </button>
                    </div>

                    <div className="space-y-4">
                        {members.map((member, index) => (
                            <div
                                key={index}
                                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5"
                            >
                                <div className="mb-4 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
                                            <Users size={15} />
                                        </span>
                                        <h3 className="text-sm font-semibold text-slate-800">
                                            Member {index + 1}
                                        </h3>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => removeMember(index)}
                                        disabled={members.length === 1}
                                        aria-label={`Remove Member ${index + 1}`}
                                        className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>

                                <div className="grid gap-4 md:grid-cols-2">
                                    <Field label="Full Name" required>
                                        <input
                                            required
                                            value={member.name}
                                            onChange={(e) =>
                                                updateMember(
                                                    index,
                                                    "name",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="Participant name"
                                            className={inputClass}
                                        />
                                    </Field>

                                    <Field label="Registration Number" required>
                                        <input
                                            required
                                            value={member.registrationNumber}
                                            onChange={(e) =>
                                                updateMember(
                                                    index,
                                                    "registrationNumber",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="Registration number"
                                            className={inputClass}
                                        />
                                    </Field>

                                    <Field label="Email (Optional)">
                                        <input
                                            type="email"
                                            value={member.email ?? ""}
                                            onChange={(e) =>
                                                updateMember(
                                                    index,
                                                    "email",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="participant@example.com"
                                            className={inputClass}
                                        />
                                    </Field>

                                    <Field label="Department (Optional)">
                                        <input
                                            value={member.department ?? ""}
                                            onChange={(e) =>
                                                updateMember(
                                                    index,
                                                    "department",
                                                    e.target.value
                                                )
                                            }
                                            placeholder="Department"
                                            className={inputClass}
                                        />
                                    </Field>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                    <Link
                        href="/admin/dashboard/teams"
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                        Cancel
                    </Link>

                    <button
                        type="submit"
                        disabled={saving || loadingEvents}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {saving ? (
                            <Loader2 size={16} className="animate-spin" />
                        ) : (
                            <Save size={16} />
                        )}
                        {saving ? "Registering..." : "Register Team"}
                    </button>
                </div>
            </form>
        </div>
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