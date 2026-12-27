"use client";

import { useEffect, useState } from "react";
import {
    UserCircle,
    ShieldCheck,
    Mail,
    CalendarDays,
    LogOut,
    Loader2,
    AlertCircle,
    CheckCircle2,
    LockKeyhole,
} from "lucide-react";

import {
    getCurrentAdmin,
    logoutAdmin,
    type Admin,
} from "@/lib/api-client";

export default function AdminSettingsPage() {
    const [admin, setAdmin] = useState<Admin | null>(null);
    const [loading, setLoading] = useState(true);
    const [loggingOut, setLoggingOut] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        async function loadProfile() {
            try {
                const response = await getCurrentAdmin();

                setAdmin(response.admin ?? null);
            } catch (err) {
                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load administrator profile."
                );
            } finally {
                setLoading(false);
            }
        }

        loadProfile();
    }, []);

    async function handleLogout() {
        const confirmed = window.confirm(
            "Are you sure you want to log out?"
        );

        if (!confirmed) return;

        try {
            setLoggingOut(true);
            setError("");

            await logoutAdmin();

            window.location.replace("/admin/login");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Logout failed. Please try again."
            );
            setLoggingOut(false);
        }
    }

    if (loading) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>
        );
    }

    return (
        <main className="mx-auto max-w-5xl space-y-8 p-6">
            <header>
                <p className="text-sm font-semibold text-indigo-600">
                    ACCOUNT MANAGEMENT
                </p>

                <h1 className="mt-1 text-3xl font-bold text-gray-900">
                    Admin Settings
                </h1>

                <p className="mt-2 text-sm text-gray-500">
                    Manage your administrator account and session.
                </p>
            </header>

            {error && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} />
                    {error}
                </div>
            )}

            {!admin ? (
                <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
                    <UserCircle
                        size={42}
                        className="mx-auto text-gray-400"
                    />

                    <h2 className="mt-4 font-bold text-gray-900">
                        Profile unavailable
                    </h2>

                    <p className="mt-2 text-sm text-gray-500">
                        Your administrator information could not be retrieved.
                    </p>
                </div>
            ) : (
                <>
                    <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                        <div className="bg-gradient-to-r from-indigo-700 to-indigo-500 p-8 text-white">
                            <div className="flex items-center gap-5">
                                <div className="rounded-full bg-white/20 p-4">
                                    <UserCircle size={48} />
                                </div>

                                <div>
                                    <h2 className="text-2xl font-bold">
                                        {admin.name}
                                    </h2>

                                    <p className="mt-1 text-sm text-indigo-100">
                                        {admin.email}
                                    </p>

                                    <span className="mt-3 inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase">
                                        {admin.role}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="grid gap-6 p-6 sm:grid-cols-2">
                            <div>
                                <div className="flex items-center gap-2 text-sm text-gray-500">
                                    <UserCircle size={17} />
                                    Administrator Name
                                </div>

                                <p className="mt-2 font-semibold text-gray-900">
                                    {admin.name}
                                </p>
                            </div>

                            <div>
                                <div className="flex items-center gap-2 text-sm text-gray-500">
                                    <Mail size={17} />
                                    Email Address
                                </div>

                                <p className="mt-2 font-semibold text-gray-900">
                                    {admin.email}
                                </p>
                            </div>

                            <div>
                                <div className="flex items-center gap-2 text-sm text-gray-500">
                                    <ShieldCheck size={17} />
                                    Account Role
                                </div>

                                <p className="mt-2 font-semibold text-gray-900">
                                    {admin.role}
                                </p>
                            </div>

                            <div>
                                <div className="flex items-center gap-2 text-sm text-gray-500">
                                    <CalendarDays size={17} />
                                    Assigned Event
                                </div>

                                <p className="mt-2 break-all font-semibold text-gray-900">
                                    {admin.eventId || "All Events / Not Assigned"}
                                </p>
                            </div>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-gray-200 bg-white p-6">
                        <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-green-100 p-3 text-green-700">
                                <LockKeyhole size={22} />
                            </div>

                            <div>
                                <h2 className="font-bold text-gray-900">
                                    Account Security
                                </h2>

                                <p className="text-sm text-gray-500">
                                    Authentication and session management.
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 space-y-4">
                            <div className="flex items-center justify-between rounded-xl bg-gray-50 p-4">
                                <div>
                                    <p className="font-semibold text-gray-900">
                                        Authentication
                                    </p>

                                    <p className="mt-1 text-xs text-gray-500">
                                        Your administrator session is authenticated.
                                    </p>
                                </div>

                                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                                    Active
                                </span>
                            </div>

                            <div className="flex items-center justify-between rounded-xl bg-gray-50 p-4">
                                <div>
                                    <p className="font-semibold text-gray-900">
                                        Session protection
                                    </p>

                                    <p className="mt-1 text-xs text-gray-500">
                                        Authentication is managed by the backend.
                                    </p>
                                </div>

                                <ShieldCheck className="text-green-600" size={23} />
                            </div>
                        </div>
                    </section>

                    <section className="rounded-2xl border border-red-200 bg-white p-6">
                        <h2 className="font-bold text-gray-900">
                            Session Actions
                        </h2>

                        <p className="mt-2 text-sm text-gray-500">
                            End your current administrator session securely.
                        </p>

                        <button
                            onClick={handleLogout}
                            disabled={loggingOut}
                            className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                        >
                            {loggingOut ? (
                                <Loader2 size={18} className="animate-spin" />
                            ) : (
                                <LogOut size={18} />
                            )}

                            {loggingOut ? "Logging out..." : "Logout"}
                        </button>
                    </section>
                </>
            )}
        </main>
    );
}