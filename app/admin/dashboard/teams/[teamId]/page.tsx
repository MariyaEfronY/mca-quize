"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
    ArrowLeft,
    Users,
    CalendarDays,
    Hash,
    UserRound,
} from "lucide-react";

import {
    getTeam,
    type TeamData,
} from "@/lib/api-client";

export default function TeamDetailsPage() {
    const params = useParams<{ teamId: string }>();

    const [team, setTeam] = useState<TeamData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        async function loadTeam() {
            try {
                setLoading(true);

                const response = await getTeam(params.teamId);
                setTeam(response.team);
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load team."
                );
            } finally {
                setLoading(false);
            }
        }

        loadTeam();
    }, [params.teamId]);

    if (loading) {
        return (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                Loading team details...
            </div>
        );
    }

    if (error || !team) {
        return (
            <div className="space-y-4">
                <Link
                    href="/admin/dashboard/teams"
                    className="inline-flex items-center gap-2 text-sm text-indigo-600"
                >
                    <ArrowLeft size={16} />
                    Back to Teams
                </Link>

                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error || "Team not found."}
                </div>
            </div>
        );
    }

    const eventName =
        typeof team.eventId === "object"
            ? team.eventId.eventName
            : "Event information unavailable";

    return (
        <div className="space-y-7">
            <Link
                href="/admin/dashboard/teams"
                className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-indigo-600"
            >
                <ArrowLeft size={16} />
                Back to Teams
            </Link>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                    <div>
                        <p className="text-sm font-medium text-indigo-600">
                            Team Information
                        </p>

                        <h1 className="mt-2 text-2xl font-bold text-slate-900">
                            {team.teamName}
                        </h1>

                        <p className="mt-2 text-sm text-slate-500">
                            Team code: {team.teamCode}
                        </p>
                    </div>

                    <span className="w-fit rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700">
                        {team.status ?? "Registered"}
                    </span>
                </div>

                <div className="mt-7 grid gap-4 sm:grid-cols-3">
                    <InfoCard
                        icon={<Hash size={19} />}
                        label="Team Order"
                        value={String(team.teamOrder)}
                    />

                    <InfoCard
                        icon={<Users size={19} />}
                        label="Participants"
                        value={String(team.members?.length ?? 0)}
                    />

                    <InfoCard
                        icon={<CalendarDays size={19} />}
                        label="Event"
                        value={eventName}
                    />
                </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 p-5">
                    <h2 className="font-semibold text-slate-900">
                        Registered Participants
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        Participant information associated with this team.
                    </p>
                </div>

                <div className="divide-y divide-slate-100">
                    {team.members?.map((member, index) => (
                        <div
                            key={`${member.registrationNumber}-${index}`}
                            className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center"
                        >
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                                <UserRound size={20} />
                            </div>

                            <div className="min-w-0 flex-1">
                                <h3 className="font-semibold text-slate-800">
                                    {member.name}
                                </h3>

                                <p className="mt-1 text-xs text-slate-500">
                                    Registration: {member.registrationNumber}
                                </p>
                            </div>

                            <div className="text-sm text-slate-500">
                                {member.department || "Department not specified"}
                            </div>

                            <div className="text-sm text-slate-500">
                                {member.email || "No email provided"}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function InfoCard({
    icon,
    label,
    value,
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
}) {
    return (
        <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
            <div className="mb-3 text-indigo-600">{icon}</div>

            <p className="text-xs text-slate-500">{label}</p>

            <p className="mt-1 break-words text-sm font-semibold text-slate-800">
                {value}
            </p>
        </div>
    );
}