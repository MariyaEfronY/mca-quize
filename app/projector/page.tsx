"use client";

import { useCallback, useEffect, useState } from "react";
import {
    Maximize,
    Monitor,
    Radio,
    Trophy,
} from "lucide-react";

import { apiRequest } from "@/lib/api-client";

interface ProjectorQuestion {
    questionNumber?: number;
    questionText?: string;
    text?: string;
    imageUrl?: string;
    options?: {
        label?: string;
        text?: string;
        imageUrl?: string;
    }[];
    revealedAnswer?: string;
    correctOption?: string;
}

interface ProjectorData {
    success: boolean;
    eventName?: string;
    roundNumber?: number;
    status?: string;
    isRunning?: boolean;
    isPaused?: boolean;
    currentQuestion?: ProjectorQuestion;
    question?: ProjectorQuestion;
    currentTeam?: {
        teamName?: string;
        teamCode?: string;
    };
    answerRevealed?: boolean;
    remainingSeconds?: number;
}

export default function ProjectorPage() {
    const [roundNumber] = useState(1);
    const [projectorToken, setProjectorToken] = useState("");
    const [data, setData] = useState<ProjectorData | null>(null);
    const [error, setError] = useState("");
    const [connected, setConnected] = useState(false);

    const loadProjectorData = useCallback(async () => {
        if (!projectorToken) return;

        try {
            const response = await apiRequest<ProjectorData>(
                `/api/projector/live/${roundNumber}?token=${encodeURIComponent(
                    projectorToken
                )}`
            );

            setData(response);
            setConnected(true);
            setError("");
        } catch (err) {
            setConnected(false);
            setError(
                err instanceof Error
                    ? err.message
                    : "Unable to connect to projector session."
            );
        }
    }, [projectorToken, roundNumber]);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            const token = new URLSearchParams(window.location.search).get("token");

            if (token) {
                setProjectorToken(token);
            } else {
                setError("Projector access token is missing.");
            }
        }, 0);

        return () => window.clearTimeout(timer);
    }, []);

    useEffect(() => {
        if (!projectorToken) return;

        const initialTimer = window.setTimeout(() => {
            void loadProjectorData();
        }, 0);

        const interval = window.setInterval(() => {
            void loadProjectorData();
        }, 2000);

        return () => {
            window.clearTimeout(initialTimer);
            window.clearInterval(interval);
        };
    }, [projectorToken, roundNumber, loadProjectorData]);

    async function enterFullscreen() {
        try {
            await document.documentElement.requestFullscreen();
        } catch {
            setError("Unable to enter fullscreen mode.");
        }
    }

    const question = data?.currentQuestion || data?.question;

    const status = data?.isPaused
        ? "PAUSED"
        : data?.isRunning
            ? "LIVE"
            : data?.status?.toUpperCase() || "WAITING";

    return (
        <main className="min-h-screen overflow-hidden bg-[#090d1b] text-white">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-8 py-5">
                <div>
                    <p className="text-sm font-semibold tracking-[0.35em] text-indigo-400">
                        BOOTFETE 2K27
                    </p>

                    <h1 className="mt-1 text-2xl font-bold">
                        {data?.eventName || "LIVE QUIZ PRESENTATION"}
                    </h1>
                </div>

                <div className="flex items-center gap-5">
                    <div className="flex items-center gap-2 text-sm">
                        <span
                            className={`h-3 w-3 rounded-full ${connected ? "bg-green-400" : "bg-red-400"
                                }`}
                        />

                        {connected ? "Connected" : "Disconnected"}
                    </div>

                    <button
                        onClick={enterFullscreen}
                        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 font-semibold hover:bg-indigo-500"
                    >
                        <Maximize size={18} />
                        Full Screen
                    </button>
                </div>
            </header>

            <section className="mx-auto flex max-w-7xl flex-col gap-8 px-8 py-12">
                <div className="flex flex-wrap items-center justify-between gap-5">
                    <div>
                        <p className="text-sm font-semibold tracking-widest text-indigo-400">
                            CURRENT ROUND
                        </p>

                        <h2 className="mt-2 text-5xl font-black">
                            ROUND {roundNumber}
                        </h2>
                    </div>

                    <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-6 py-4">
                        <Radio
                            className={
                                status === "LIVE"
                                    ? "text-green-400"
                                    : "text-yellow-400"
                            }
                        />

                        <div>
                            <p className="text-xs text-gray-400">SESSION STATUS</p>
                            <p className="mt-1 text-xl font-bold">{status}</p>
                        </div>
                    </div>
                </div>

                <div className="rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-indigo-950 to-[#10172e] p-8 shadow-2xl md:p-12">
                    {question ? (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <span className="rounded-full bg-indigo-500/20 px-5 py-2 text-sm font-bold text-indigo-300">
                                    QUESTION {question.questionNumber ?? "—"}
                                </span>

                                {data?.remainingSeconds !== undefined && (
                                    <span className="text-2xl font-black text-yellow-400">
                                        {data.remainingSeconds}s
                                    </span>
                                )}
                            </div>

                            <h2 className="mt-10 text-center text-3xl font-bold leading-relaxed md:text-5xl">
                                {question.questionText || question.text || "Question"}
                            </h2>

                            {question.imageUrl && (
                                <div className="mt-8 flex justify-center">
                                    <img
                                        src={question.imageUrl}
                                        alt="Current quiz question"
                                        className="max-h-[420px] max-w-full rounded-2xl object-contain"
                                    />
                                </div>
                            )}

                            {question.options && (
                                <div className="mt-10 grid gap-5 md:grid-cols-2">
                                    {question.options.map((option, index) => (
                                        <div
                                            key={option.label || index}
                                            className="rounded-2xl border border-white/10 bg-white/5 p-6 text-xl font-semibold"
                                        >
                                            <span className="mr-4 text-indigo-400">
                                                {option.label || String.fromCharCode(65 + index)}.
                                            </span>

                                            {option.text || ""}
                                            {option.imageUrl && (
                                                <img
                                                    src={option.imageUrl}
                                                    alt={`Option ${index + 1}`}
                                                    className="mt-3 max-h-40 rounded-lg object-contain"
                                                />
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {data?.answerRevealed && (
                                <div className="mt-10 rounded-2xl border border-green-400/30 bg-green-400/10 p-6 text-center">
                                    <p className="text-sm font-bold tracking-widest text-green-400">
                                        CORRECT ANSWER
                                    </p>

                                    <p className="mt-3 text-3xl font-black text-green-300">
                                        {question.revealedAnswer || "Answer revealed"}
                                    </p>
                                </div>
                            )}
                        </>
                    ) : (
                        <div className="py-20 text-center">
                            <Monitor
                                size={60}
                                className="mx-auto text-indigo-400"
                            />

                            <h2 className="mt-6 text-3xl font-bold">
                                Waiting for Quiz
                            </h2>

                            <p className="mt-3 text-gray-400">
                                The organizer will start the live session shortly.
                            </p>
                        </div>
                    )}
                </div>

                <div className="grid gap-5 md:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
                        <p className="text-sm font-semibold tracking-widest text-gray-400">
                            CURRENT PARTICIPATING TEAM
                        </p>

                        <h3 className="mt-4 text-3xl font-black">
                            {data?.currentTeam?.teamName || "Awaiting Team"}
                        </h3>

                        <p className="mt-2 text-indigo-400">
                            {data?.currentTeam?.teamCode || ""}
                        </p>
                    </div>

                    <div className="flex items-center gap-5 rounded-2xl border border-white/10 bg-white/5 p-6">
                        <Trophy size={42} className="text-yellow-400" />

                        <div>
                            <p className="text-sm text-gray-400">
                                BOOTFETE 2K27
                            </p>

                            <h3 className="mt-2 text-xl font-bold">
                                Think. Answer. Win.
                            </h3>
                        </div>
                    </div>
                </div>

                {error && (
                    <div className="rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-center text-sm text-red-300">
                        {error}
                    </div>
                )}
            </section>

            <footer className="border-t border-white/10 px-8 py-5 text-center text-sm text-gray-500">
                BOOTFETE 2K27 · LIVE QUIZ PRESENTATION
            </footer>
        </main>
    );
}