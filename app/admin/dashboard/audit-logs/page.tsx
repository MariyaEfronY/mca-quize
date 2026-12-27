"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Activity,
    AlertCircle,
    Download,
    FileSearch,
    Loader2,
    RefreshCw,
    Search,
    ShieldCheck,
} from "lucide-react";

import {
    apiRequest,
} from "@/lib/api-client";

interface AuditLog {
    _id: string;
    action: string;
    description?: string;
    entityType?: string;
    entityId?: string;
    adminId?: {
        _id?: string;
        name?: string;
        email?: string;
    };
    adminName?: string;
    adminEmail?: string;
    createdAt?: string;
    metadata?: Record<string, unknown>;
}

interface AuditLogsResponse {
    success: boolean;
    logs?: AuditLog[];
    auditLogs?: AuditLog[];
    count?: number;
    total?: number;
}

const ACTION_TYPES = [
    "all",
    "login",
    "logout",
    "create",
    "update",
    "delete",
    "publish",
    "complete",
    "evaluate",
];

function getAdminName(log: AuditLog) {
    if (typeof log.adminId === "object" && log.adminId !== null) {
        return log.adminId.name || log.adminId.email || "Unknown Admin";
    }

    return log.adminName || log.adminEmail || "Unknown Admin";
}

export default function AuditLogsPage() {
    const [logs, setLogs] = useState<AuditLog[]>([]);

    const [search, setSearch] = useState("");
    const [actionFilter, setActionFilter] = useState("all");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const loadLogs = useCallback(async (isCancelled?: () => boolean) => {
        if (isCancelled?.()) return;

        try {
            setLoading(true);
            setError("");

            const response = await apiRequest<AuditLogsResponse>(
                "/api/admin/audit-logs"
            );

            if (isCancelled?.()) return;

            setLogs(response.logs || response.auditLogs || []);
        } catch (err) {
            if (isCancelled?.()) return;
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to load audit logs."
            );
        } finally {
            if (!isCancelled?.()) {
                setLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        let cancelled = false;

        const timer = window.setTimeout(() => {
            void loadLogs(() => cancelled);
        }, 0);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [loadLogs]);

    const filteredLogs = useMemo(() => {
        let result = [...logs];

        if (actionFilter !== "all") {
            result = result.filter((log) =>
                log.action.toLowerCase().includes(actionFilter.toLowerCase())
            );
        }

        if (search.trim()) {
            const keyword = search.toLowerCase();

            result = result.filter((log) => {
                const admin = getAdminName(log);

                return [
                    log.action,
                    log.description,
                    log.entityType,
                    log.entityId,
                    admin,
                ]
                    .join(" ")
                    .toLowerCase()
                    .includes(keyword);
            });
        }

        if (startDate) {
            const start = new Date(`${startDate}T00:00:00`).getTime();

            result = result.filter(
                (log) =>
                    log.createdAt &&
                    new Date(log.createdAt).getTime() >= start
            );
        }

        if (endDate) {
            const end = new Date(`${endDate}T23:59:59.999`).getTime();

            result = result.filter(
                (log) =>
                    log.createdAt &&
                    new Date(log.createdAt).getTime() <= end
            );
        }

        return result;
    }, [logs, search, actionFilter, startDate, endDate]);

    function getActionColor(action: string) {
        const value = action.toLowerCase();

        if (value.includes("delete")) {
            return "bg-red-100 text-red-700";
        }

        if (value.includes("create")) {
            return "bg-green-100 text-green-700";
        }

        if (value.includes("update")) {
            return "bg-blue-100 text-blue-700";
        }

        if (value.includes("login")) {
            return "bg-purple-100 text-purple-700";
        }

        if (value.includes("publish") || value.includes("complete")) {
            return "bg-indigo-100 text-indigo-700";
        }

        return "bg-gray-100 text-gray-700";
    }

    function exportCSV() {
        if (!filteredLogs.length) return;

        const headers = [
            "Date",
            "Admin",
            "Action",
            "Description",
            "Entity Type",
            "Entity ID",
        ];

        const rows = filteredLogs.map((log) => [
            log.createdAt
                ? new Date(log.createdAt).toISOString()
                : "",
            getAdminName(log),
            log.action,
            log.description || "",
            log.entityType || "",
            log.entityId || "",
        ]);

        const escapeCell = (value: string) =>
            `"${value.replace(/"/g, '""')}"`;

        const csv = [
            headers.map(escapeCell).join(","),
            ...rows.map((row) => row.map(escapeCell).join(",")),
        ].join("\n");

        const blob = new Blob([csv], {
            type: "text/csv;charset=utf-8;",
        });

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "bootfete-admin-audit-logs.csv";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    }

    return (
        <main className="mx-auto max-w-7xl space-y-8 p-6 text-gray-900 [color-scheme:light]">
            <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <p className="text-sm font-semibold text-indigo-600">
                        SECURITY &amp; MONITORING
                    </p>

                    <h1 className="mt-1 text-3xl font-bold text-gray-900">
                        Admin Audit Logs
                    </h1>

                    <p className="mt-2 text-sm text-gray-500">
                        Monitor administrative activity and important portal changes.
                    </p>
                </div>

                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={() => void loadLogs()}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        <RefreshCw size={16} />
                        Refresh
                    </button>

                    <button
                        type="button"
                        onClick={exportCSV}
                        disabled={!filteredLogs.length}
                        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                        <Download size={16} />
                        Export CSV
                    </button>
                </div>
            </header>

            {error && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} />
                    {error}
                </div>
            )}

            <section className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-gray-200 bg-white p-5">
                    <Activity className="text-indigo-600" size={24} />
                    <p className="mt-4 text-sm text-gray-500">Total Activities Loaded</p>
                    <p className="mt-2 text-3xl font-bold text-gray-900">
                        {logs.length}
                    </p>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white p-5">
                    <ShieldCheck className="text-green-600" size={24} />
                    <p className="mt-4 text-sm text-gray-500">Filtered Activities</p>
                    <p className="mt-2 text-3xl font-bold text-gray-900">
                        {filteredLogs.length}
                    </p>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white p-5">
                    <FileSearch className="text-purple-600" size={24} />
                    <p className="mt-4 text-sm text-gray-500">Activity Types</p>
                    <p className="mt-2 text-3xl font-bold text-gray-900">
                        {new Set(logs.map((log) => log.action)).size}
                    </p>
                </div>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-5">
                <h2 className="font-bold text-gray-900">Filter Activity</h2>

                <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <div className="relative">
                        <Search
                            size={17}
                            className="absolute left-3 top-3.5 text-gray-400"
                        />

                        <input
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search activity..."
                            className="w-full rounded-xl border border-gray-300 bg-white py-3 pl-10 pr-3 text-sm text-gray-900 outline-none focus:border-indigo-500"
                        />
                    </div>

                    <select
                        value={actionFilter}
                        onChange={(event) => setActionFilter(event.target.value)}
                        className="rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm text-gray-900"
                    >
                        {ACTION_TYPES.map((action) => (
                            <option key={action} value={action} className="bg-white text-gray-900">
                                {action === "all"
                                    ? "All Actions"
                                    : action.toUpperCase()}
                            </option>
                        ))}
                    </select>

                    <input
                        type="date"
                        value={startDate}
                        onChange={(event) => setStartDate(event.target.value)}
                        className="rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm text-gray-900"
                    />

                    <input
                        type="date"
                        value={endDate}
                        onChange={(event) => setEndDate(event.target.value)}
                        className="rounded-xl border border-gray-300 bg-white px-3 py-3 text-sm text-gray-900"
                    />
                </div>

                <button
                    type="button"
                    onClick={() => {
                        setSearch("");
                        setActionFilter("all");
                        setStartDate("");
                        setEndDate("");
                    }}
                    className="mt-4 text-sm font-semibold text-indigo-600 hover:underline"
                >
                    Clear filters
                </button>
            </section>

            <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                <div className="border-b border-gray-200 p-5">
                    <h2 className="text-xl font-bold text-gray-900">
                        Activity History
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Administrative actions recorded by the backend.
                    </p>
                </div>

                {loading ? (
                    <div className="flex justify-center py-16">
                        <Loader2 className="animate-spin text-indigo-600" />
                    </div>
                ) : filteredLogs.length === 0 ? (
                    <div className="py-16 text-center text-sm text-gray-500">
                        No activity records found.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[850px] text-left text-sm">
                            <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                                <tr>
                                    <th className="px-5 py-4">Date &amp; Time</th>
                                    <th className="px-5 py-4">Administrator</th>
                                    <th className="px-5 py-4">Action</th>
                                    <th className="px-5 py-4">Description</th>
                                    <th className="px-5 py-4">Entity</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-gray-100">
                                {filteredLogs.map((log) => (
                                    <tr key={log._id} className="hover:bg-gray-50">
                                        <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                                            {log.createdAt
                                                ? new Date(log.createdAt).toLocaleString()
                                                : "—"}
                                        </td>

                                        <td className="px-5 py-4 font-medium text-gray-900">
                                            {getAdminName(log)}
                                        </td>

                                        <td className="px-5 py-4">
                                            <span
                                                className={`rounded-full px-3 py-1 text-xs font-semibold ${getActionColor(
                                                    log.action
                                                )}`}
                                            >
                                                {log.action}
                                            </span>
                                        </td>

                                        <td className="max-w-sm px-5 py-4 text-gray-600">
                                            {log.description || "—"}
                                        </td>

                                        <td className="px-5 py-4 text-gray-500">
                                            {log.entityType || "—"}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </main>
    );
}