"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    Users,
    Plus,
    Search,
    RefreshCw,
    Eye,
    UserRound,
    CalendarDays,
} from "lucide-react";

import {
    getEvents,
    getTeams,
    type EventData,
    type TeamData,
} from "@/lib/api-client";

export default function TeamsPage() {
    const [teams, setTeams] = useState<TeamData[]>([]);
    const [events, setEvents] = useState<EventData[]>([]);
    const [selectedEvent, setSelectedEvent] = useState("");
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    async function loadData(eventId?: string) {
        try {
            setLoading(true);
            setError("");

            const [eventResponse, teamResponse] = await Promise.all([
                getEvents(),
                getTeams(eventId),
            ]);

            setEvents(eventResponse.events ?? []);
            setTeams(teamResponse.teams ?? []);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load teams."
            );
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        const timer = window.setTimeout(() => {
            void loadData();
        }, 0);

        return () => window.clearTimeout(timer);
    }, []);

    function handleEventChange(eventId: string) {
        setSelectedEvent(eventId);
        loadData(eventId || undefined);
    }

    const filteredTeams = useMemo(() => {
        const keyword = search.toLowerCase().trim();

        return teams.filter((team) =>
            team.teamName.toLowerCase().includes(keyword) ||
            team.teamCode.toLowerCase().includes(keyword)
        );
    }, [teams, search]);

    return (
        <div className="space-y-7">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-sm font-medium text-indigo-600">
                        Competition Management
                    </p>

                    <h1 className="mt-1 text-2xl font-bold text-slate-900">
                        Team Management
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Manage registered teams and their participants.
                    </p>
                </div>

                <div className="flex gap-2">
                    <button
                        onClick={() => loadData(selectedEvent || undefined)}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </button>

                    <Link
                        href="/admin/dashboard/teams/create"
                        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                    >
                        <Plus size={17} />
                        Register Team
                    </Link>
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
                <StatCard
                    label="Total Teams"
                    value={teams.length}
                    icon={<Users size={21} />}
                />

                <StatCard
                    label="Total Participants"
                    value={teams.reduce(
                        (total, team) => total + (team.members?.length ?? 0),
                        0
                    )}
                    icon={<UserRound size={21} />}
                />

                <StatCard
                    label="Events"
                    value={events.length}
                    icon={<CalendarDays size={21} />}
                />
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="grid gap-3 md:grid-cols-2">
                    <div className="relative">
                        <Search
                            size={18}
                            className="absolute left-3 top-3 text-slate-400"
                        />

                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search team name or code..."
                            className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
                        />
                    </div>

                    <select
                        value={selectedEvent}
                        onChange={(e) => handleEventChange(e.target.value)}
                        className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                    >
                        <option value="">All Events</option>

                        {events.map((event) => (
                            <option key={event._id} value={event._id}>
                                {event.eventName}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {error}
                </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-5 py-4">
                    <h2 className="font-semibold text-slate-900">
                        Registered Teams
                    </h2>
                </div>

                {loading ? (
                    <div className="p-12 text-center text-sm text-slate-500">
                        Loading teams...
                    </div>
                ) : filteredTeams.length === 0 ? (
                    <div className="p-12 text-center">
                        <Users className="mx-auto mb-3 text-slate-300" size={35} />

                        <p className="font-semibold text-slate-700">
                            No teams found
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                            Register a team to get started.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                <tr>
                                    <th className="px-5 py-4">Team</th>
                                    <th className="px-5 py-4">Team Code</th>
                                    <th className="px-5 py-4">Members</th>
                                    <th className="px-5 py-4">Order</th>
                                    <th className="px-5 py-4">Status</th>
                                    <th className="px-5 py-4">Action</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {filteredTeams.map((team) => (
                                    <tr key={team._id} className="hover:bg-slate-50">
                                        <td className="px-5 py-4 font-semibold text-slate-800">
                                            {team.teamName}
                                        </td>

                                        <td className="px-5 py-4 text-slate-500">
                                            {team.teamCode}
                                        </td>

                                        <td className="px-5 py-4 text-slate-600">
                                            {team.members?.length ?? 0} members
                                        </td>

                                        <td className="px-5 py-4 text-slate-600">
                                            {team.teamOrder}
                                        </td>

                                        <td className="px-5 py-4">
                                            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                                                {team.status ?? "Registered"}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4">
                                            <Link
                                                href={`/admin/dashboard/teams/${team._id}`}
                                                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                                            >
                                                <Eye size={14} />
                                                View
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

function StatCard({
    label,
    value,
    icon,
}: {
    label: string;
    value: number;
    icon: React.ReactNode;
}) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
                <p className="text-sm text-slate-500">{label}</p>
                <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                    {icon}
                </div>
            </div>

            <p className="mt-3 text-3xl font-bold text-slate-900">
                {value}
            </p>
        </div>
    );
}