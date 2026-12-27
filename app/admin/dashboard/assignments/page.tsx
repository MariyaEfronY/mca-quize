"use client";

import { useCallback, useEffect, useState } from "react";
import {
    ClipboardList,
    Users,
    BookOpen,
    Lock,
    LockOpen,
    Plus,
    RefreshCw,
    X,
    Save,
    CheckCircle2,
} from "lucide-react";

import {
    getEvents,
    getTeams,
    getAssignments,
    createAssignment,
    lockAssignment,
    type EventData,
    type TeamData,
    type TeamAssignmentData,
} from "@/lib/api-client";

type RoundNumber = 1 | 2 | 3;

const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 [color-scheme:light] outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

export default function AssignmentsPage() {
    const [events, setEvents] = useState<EventData[]>([]);
    const [teams, setTeams] = useState<TeamData[]>([]);
    const [assignments, setAssignments] =
        useState<TeamAssignmentData[]>([]);

    const [eventId, setEventId] = useState("");
    const [roundNumber, setRoundNumber] =
        useState<RoundNumber>(1);

    const [selectedTeam, setSelectedTeam] = useState("");
    const [questionIds, setQuestionIds] = useState<string[]>([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [showForm, setShowForm] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    useEffect(() => {
        let cancelled = false;

        async function loadEvents() {
            try {
                const response = await getEvents();
                if (cancelled) return;

                const availableEvents = response.events ?? [];
                setEvents(availableEvents);

                if (availableEvents.length) {
                    setEventId(availableEvents[0]._id);
                } else {
                    setLoading(false);
                }
            } catch (err) {
                if (cancelled) return;
                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load events.",
                );
                setLoading(false);
            }
        }

        void loadEvents();

        return () => {
            cancelled = true;
        };
    }, []);

    const loadAssignmentData = useCallback(
        async (isCancelled?: () => boolean) => {
            if (!eventId || isCancelled?.()) return;

            try {
                setLoading(true);
                setError("");

                const [teamResponse, assignmentResponse] =
                    await Promise.all([
                        getTeams(eventId),
                        getAssignments(eventId, roundNumber),
                    ]);

                if (isCancelled?.()) return;

                setTeams(teamResponse.teams ?? []);
                setAssignments(assignmentResponse.assignments ?? []);
            } catch (err) {
                if (isCancelled?.()) return;
                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load assignments.",
                );
            } finally {
                if (!isCancelled?.()) {
                    setLoading(false);
                }
            }
        },
        [eventId, roundNumber],
    );

    useEffect(() => {
        if (!eventId) return;

        let cancelled = false;

        const timer = window.setTimeout(() => {
            void loadAssignmentData(() => cancelled);
        }, 0);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [eventId, loadAssignmentData]);

    function handleEventChange(nextEventId: string) {
        setEventId(nextEventId);
        setShowForm(false);
        setSelectedTeam("");
        setQuestionIds([]);

        if (!nextEventId) {
            setTeams([]);
            setAssignments([]);
            setLoading(false);
        }
    }

    function openAssignmentForm() {
        setSelectedTeam("");
        setQuestionIds([]);
        setShowForm(true);
        setError("");
    }

    async function handleCreateAssignment(
        e: React.FormEvent<HTMLFormElement>,
    ) {
        e.preventDefault();

        if (!eventId || !selectedTeam) {
            setError("Select an event and team.");
            return;
        }

        if (questionIds.length === 0) {
            setError("Select at least one question.");
            return;
        }

        try {
            setSaving(true);
            setError("");

            await createAssignment({
                eventId,
                teamId: selectedTeam,
                roundNumber,
                questionIds,
            });

            setSuccess("Assignment created successfully.");
            setShowForm(false);

            await loadAssignmentData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to create assignment.",
            );
        } finally {
            setSaving(false);
        }
    }

    async function handleLock(assignmentId: string) {
        if (
            !window.confirm(
                "Lock this assignment? Further changes may be prevented.",
            )
        ) {
            return;
        }

        try {
            setError("");

            await lockAssignment(assignmentId);

            setSuccess("Assignment locked successfully.");

            await loadAssignmentData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to lock assignment.",
            );
        }
    }

    const assignedTeamIds = new Set(
        assignments.map((assignment) => assignment.teamId),
    );

    const availableTeams = teams.filter(
        (team) => !assignedTeamIds.has(team._id),
    );

    return (
        <div className="space-y-7 text-slate-900 [color-scheme:light]">

            {/* Header */}
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-sm font-semibold text-indigo-600">
                        Competition Configuration
                    </p>

                    <h1 className="mt-2 text-2xl font-bold text-slate-900">
                        Team Assignments
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Assign competition questions to registered teams.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={openAssignmentForm}
                    disabled={!eventId || availableTeams.length === 0}
                    className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                    <Plus size={18} />
                    New Assignment
                </button>
            </div>

            {/* Filters */}
            <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2">

                <Field label="Competition Event">
                    <select
                        value={eventId}
                        onChange={(e) => handleEventChange(e.target.value)}
                        className={inputClass}
                    >
                        <option value="" className="bg-white text-slate-900">
                            Select event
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
                </Field>

                <Field label="Competition Round">
                    <select
                        value={roundNumber}
                        onChange={(e) =>
                            setRoundNumber(Number(e.target.value) as RoundNumber)
                        }
                        className={inputClass}
                    >
                        <option value={1} className="bg-white text-slate-900">
                            Round 1 – Visual Quiz
                        </option>
                        <option value={2} className="bg-white text-slate-900">
                            Round 2 – Rapid Fire
                        </option>
                        <option value={3} className="bg-white text-slate-900">
                            Round 3 – Final Round
                        </option>
                    </select>
                </Field>

            </section>

            {/* Notifications */}
            {error && (
                <Alert
                    message={error}
                    type="error"
                    onClose={() => setError("")}
                />
            )}

            {success && (
                <Alert
                    message={success}
                    type="success"
                    onClose={() => setSuccess("")}
                />
            )}

            {/* Statistics */}
            <div className="grid gap-4 sm:grid-cols-3">

                <StatCard
                    icon={<Users size={21} />}
                    label="Registered Teams"
                    value={String(teams.length)}
                />

                <StatCard
                    icon={<ClipboardList size={21} />}
                    label="Assigned Teams"
                    value={String(assignments.length)}
                />

                <StatCard
                    icon={<Lock size={21} />}
                    label="Locked Assignments"
                    value={String(
                        assignments.filter((a) => a.isLocked).length,
                    )}
                />

            </div>

            {/* Create assignment */}
            {showForm && (
                <section className="rounded-2xl border border-indigo-200 bg-white p-6">

                    <div className="mb-6 flex items-center justify-between">
                        <div>
                            <h2 className="text-lg font-bold text-slate-900">
                                Create Team Assignment
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Select a team and enter the question IDs to assign.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <form
                        onSubmit={handleCreateAssignment}
                        className="space-y-5"
                    >
                        <Field label="Select Team">
                            <select
                                required
                                value={selectedTeam}
                                onChange={(e) =>
                                    setSelectedTeam(e.target.value)
                                }
                                className={inputClass}
                            >
                                <option value="" className="bg-white text-slate-900">
                                    Select team
                                </option>

                                {availableTeams.map((team) => (
                                    <option
                                        key={team._id}
                                        value={team._id}
                                        className="bg-white text-slate-900"
                                    >
                                        {team.teamName} ({team.teamCode})
                                    </option>
                                ))}
                            </select>
                        </Field>

                        <Field label="Question IDs">
                            <textarea
                                rows={4}
                                value={questionIds.join("\n")}
                                onChange={(e) =>
                                    setQuestionIds(
                                        e.target.value
                                            .split(/[\n,]+/)
                                            .map((id) => id.trim())
                                            .filter(Boolean),
                                    )
                                }
                                placeholder={"Enter one MongoDB question ID per line"}
                                className={inputClass}
                            />

                            <p className="text-xs text-slate-500">
                                Enter the question IDs from the selected round&apos;s question bank.
                            </p>
                        </Field>

                        <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={saving}
                                className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
                            >
                                <Save size={17} />
                                {saving ? "Saving..." : "Create Assignment"}
                            </button>
                        </div>
                    </form>
                </section>
            )}

            {/* Assignment list */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

                <div className="flex items-center justify-between border-b border-slate-100 p-5">
                    <div>
                        <h2 className="font-bold text-slate-900">
                            Assignment Records
                        </h2>

                        <p className="mt-1 text-xs text-slate-500">
                            Round {roundNumber} assignments
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => void loadAssignmentData()}
                        disabled={!eventId}
                        className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
                    >
                        <RefreshCw size={17} />
                    </button>
                </div>

                {loading ? (
                    <div className="p-12 text-center text-sm text-slate-500">
                        Loading assignments...
                    </div>
                ) : assignments.length === 0 ? (
                    <div className="p-12 text-center">
                        <BookOpen
                            size={35}
                            className="mx-auto mb-3 text-slate-300"
                        />

                        <p className="font-semibold text-slate-700">
                            No assignments available
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                            Create an assignment for a registered team.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">

                            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-5 py-4">Team ID</th>
                                    <th className="px-5 py-4">Questions</th>
                                    <th className="px-5 py-4">Status</th>
                                    <th className="px-5 py-4">Action</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {assignments.map((assignment) => (
                                    <tr key={assignment._id}>

                                        <td className="px-5 py-4 font-medium text-slate-700">
                                            {assignment.teamId}
                                        </td>

                                        <td className="px-5 py-4 text-slate-600">
                                            {assignment.questionIds?.length ?? 0}
                                        </td>

                                        <td className="px-5 py-4">
                                            {assignment.isLocked ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                                                    <Lock size={12} />
                                                    Locked
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                                                    <LockOpen size={12} />
                                                    Unlocked
                                                </span>
                                            )}
                                        </td>

                                        <td className="px-5 py-4">
                                            {!assignment.isLocked && (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        void handleLock(assignment._id)
                                                    }
                                                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                                >
                                                    Lock Assignment
                                                </button>
                                            )}
                                        </td>

                                    </tr>
                                ))}
                            </tbody>

                        </table>
                    </div>
                )}
            </section>

            {/* Information */}
            <section className="rounded-2xl border border-indigo-100 bg-indigo-50 p-5">
                <div className="flex items-start gap-3">
                    <CheckCircle2
                        size={21}
                        className="mt-1 text-indigo-600"
                    />

                    <div>
                        <h3 className="font-semibold text-indigo-900">
                            Assignment Preparation
                        </h3>

                        <p className="mt-2 text-sm leading-6 text-indigo-800">
                            Review team assignments before locking them.
                            Validate the selected questions and ensure each
                            participating team has the required questions
                            before publishing the competition round.
                        </p>
                    </div>
                </div>
            </section>

        </div>
    );
}

// ==========================================
// REUSABLE COMPONENTS
// ==========================================

function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <label className="block space-y-2">
            <span className="text-sm font-semibold text-slate-700">
                {label}
            </span>
            {children}
        </label>
    );
}

function StatCard({
    icon,
    label,
    value,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
}) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">{label}</p>

                <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                    {icon}
                </div>
            </div>

            <p className="mt-3 text-2xl font-bold text-slate-900">
                {value}
            </p>
        </div>
    );
}

function Alert({
    message,
    type,
    onClose,
}: {
    message: string;
    type: "error" | "success";
    onClose: () => void;
}) {
    const styles =
        type === "error"
            ? "border-red-200 bg-red-50 text-red-700"
            : "border-emerald-200 bg-emerald-50 text-emerald-700";

    return (
        <div className={`flex items-center justify-between rounded-xl border p-4 text-sm ${styles}`}>
            {message}

            <button type="button" onClick={onClose}>
                <X size={17} />
            </button>
        </div>
    );
}