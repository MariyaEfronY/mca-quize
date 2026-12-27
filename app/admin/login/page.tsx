"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import {
    LockKeyhole,
    Mail,
    ArrowRight,
    ShieldCheck,
    LoaderCircle,
    Eye,
    EyeOff,
} from "lucide-react";

import { loginAdmin } from "@/lib/api-client";

export default function AdminLoginPage() {
    const router = useRouter();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();

        setError("");
        setLoading(true);

        try {
            const response = await loginAdmin(email.trim(), password);

            if (!response.success) {
                throw new Error(response.message || "Login failed.");
            }

            router.replace("/admin/dashboard");
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to login. Please try again.",
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <main className="flex min-h-screen bg-[#f7f9fc]">

            {/* Left branding section */}
            <section className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-[#101c2e] p-14 text-white lg:flex">

                <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-emerald-400/10 blur-3xl" />

                <div className="relative z-10 flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-400 text-xl font-black text-[#101c2e]">
                        B
                    </div>

                    <div>
                        <h1 className="text-xl font-bold tracking-wide">
                            BOOTFETE
                        </h1>
                        <p className="text-xs tracking-[0.25em] text-emerald-300">
                            2K27
                        </p>
                    </div>
                </div>

                <div className="relative z-10 max-w-lg">
                    <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-sm text-emerald-300">
                        <ShieldCheck size={16} />
                        Organizer Management Portal
                    </div>

                    <h2 className="text-5xl font-bold leading-tight">
                        Manage the
                        <span className="block text-emerald-400">
                            competition.
                        </span>
                        Own the experience.
                    </h2>

                    <p className="mt-6 max-w-md text-base leading-7 text-slate-400">
                        A centralized platform to manage symposium events,
                        participants, questions, live rounds and competition
                        results.
                    </p>
                </div>

                <div className="relative z-10 flex items-center justify-between text-sm text-slate-500">
                    <span>BOOTFETE 2K27</span>
                    <span>Organizer Access Only</span>
                </div>
            </section>

            {/* Login form */}
            <section className="flex flex-1 items-center justify-center px-6 py-12">

                <div className="w-full max-w-md">

                    <div className="mb-10 lg:hidden">
                        <h1 className="text-2xl font-black text-[#101c2e]">
                            BOOTFETE <span className="text-emerald-600">2K27</span>
                        </h1>
                    </div>

                    <div className="mb-8">
                        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-600">
                            Welcome back
                        </p>

                        <h2 className="text-3xl font-bold text-slate-900">
                            Organizer Login
                        </h2>

                        <p className="mt-2 text-sm text-slate-500">
                            Enter your credentials to access the management portal.
                        </p>
                    </div>

                    <form onSubmit={handleLogin} className="space-y-6">

                        <div>
                            <label className="mb-2 block text-sm font-semibold text-slate-700">
                                Email address
                            </label>

                            <div className="relative">
                                <Mail
                                    size={19}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <input
                                    type="email"
                                    required
                                    autoComplete="username"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="organizer@example.com"
                                    className="w-full rounded-xl border border-slate-200 bg-white py-3.5 pl-12 pr-4 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="mb-2 block text-sm font-semibold text-slate-700">
                                Password
                            </label>

                            <div className="relative">
                                <LockKeyhole
                                    size={19}
                                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                                />

                                <input
                                    type={showPassword ? "text" : "password"}
                                    required
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter your password"
                                    className="w-full rounded-xl border border-slate-200 bg-white py-3.5 pl-12 pr-12 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"
                                />

                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                                    aria-label={showPassword ? "Hide password" : "Show password"}
                                >
                                    {showPassword ? (
                                        <EyeOff size={19} />
                                    ) : (
                                        <Eye size={19} />
                                    )}
                                </button>
                            </div>
                        </div>

                        {error && (
                            <div
                                role="alert"
                                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600"
                            >
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="flex w-full items-center justify-center gap-3 rounded-xl bg-emerald-500 py-4 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loading ? (
                                <>
                                    <LoaderCircle size={19} className="animate-spin" />
                                    Authenticating...
                                </>
                            ) : (
                                <>
                                    Access Dashboard
                                    <ArrowRight size={19} />
                                </>
                            )}
                        </button>

                    </form>

                    <p className="mt-10 text-center text-xs text-slate-400">
                        Protected organizer access · BOOTFETE 2K27
                    </p>

                </div>
            </section>
        </main>
    );
}