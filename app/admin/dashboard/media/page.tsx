"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
    AlertCircle,
    CheckCircle2,
    Copy,
    FileImage,
    ImagePlus,
    Loader2,
    UploadCloud,
    X,
} from "lucide-react";

import {
    apiRequest,
    getEvents,
    type EventData,
} from "@/lib/api-client";

interface UploadUrlResponse {
    success: boolean;
    uploadUrl: string;
    s3Key: string;
    mediaId?: string;
}

interface ConfirmResponse {
    success: boolean;
    media?: {
        s3Key?: string;
        url?: string;
        mediaId?: string;
        [key: string]: unknown;
    };
    message?: string;
}

interface UploadedMedia {
    id: string;
    fileName: string;
    mediaType: "question" | "option";
    s3Key: string;
    previewUrl: string;
    uploadedAt: string;
}

export default function MediaManagementPage() {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [events, setEvents] = useState<EventData[]>([]);
    const [eventId, setEventId] = useState("");

    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    const [mediaType, setMediaType] = useState<
        "question" | "option"
    >("question");

    const [uploadedMedia, setUploadedMedia] = useState<UploadedMedia[]>([]);

    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const previewUrl = useMemo(() => {
        if (!selectedFile) return "";
        return URL.createObjectURL(selectedFile);
    }, [selectedFile]);

    useEffect(() => {
        if (!previewUrl) return;
        return () => URL.revokeObjectURL(previewUrl);
    }, [previewUrl]);

    useEffect(() => {
        let cancelled = false;

        async function loadEvents() {
            try {
                const response = await getEvents();
                if (cancelled) return;

                setEvents(response.events || []);

                if (response.events?.length) {
                    setEventId(response.events[0]._id);
                }
            } catch (err) {
                if (cancelled) return;
                setError(
                    err instanceof Error
                        ? err.message
                        : "Unable to load events."
                );
            }
        }

        void loadEvents();

        return () => {
            cancelled = true;
        };
    }, []);

    function selectFile(file?: File) {
        setError("");
        setMessage("");

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            setError("Please select a valid image file.");
            return;
        }

        const maximumSize = 5 * 1024 * 1024;

        if (file.size > maximumSize) {
            setError("Image size must be 5 MB or less.");
            return;
        }

        setSelectedFile(file);
    }

    async function uploadMedia() {
        if (!eventId) {
            setError("Please select an event.");
            return;
        }

        if (!selectedFile) {
            setError("Please select an image.");
            return;
        }

        try {
            setUploading(true);
            setProgress(10);
            setError("");
            setMessage("");

            // Step 1: Request an S3 presigned upload URL.
            const uploadInfo = await apiRequest<UploadUrlResponse>(
                "/api/media/upload-url",
                {
                    method: "POST",
                    body: JSON.stringify({
                        eventId,
                        fileName: selectedFile.name,
                        contentType: selectedFile.type,
                        fileSize: selectedFile.size,
                        mediaType,
                    }),
                }
            );

            if (!uploadInfo.uploadUrl || !uploadInfo.s3Key) {
                throw new Error("Invalid upload URL response from server.");
            }

            setProgress(30);

            // Step 2: Upload the image directly to S3.
            const uploadResponse = await fetch(uploadInfo.uploadUrl, {
                method: "PUT",
                headers: {
                    "Content-Type": selectedFile.type,
                },
                body: selectedFile,
            });

            if (!uploadResponse.ok) {
                throw new Error(
                    `S3 upload failed with status ${uploadResponse.status}.`
                );
            }

            setProgress(80);

            // Step 3: Confirm the uploaded media with the backend.
            const confirmation = await apiRequest<ConfirmResponse>(
                "/api/media/confirm",
                {
                    method: "POST",
                    body: JSON.stringify({
                        eventId,
                        s3Key: uploadInfo.s3Key,
                        fileName: selectedFile.name,
                        contentType: selectedFile.type,
                        fileSize: selectedFile.size,
                        mediaType,
                    }),
                }
            );

            setProgress(100);

            setUploadedMedia((previous) => [
                {
                    id: uploadInfo.mediaId || uploadInfo.s3Key,
                    fileName: selectedFile.name,
                    mediaType,
                    s3Key: uploadInfo.s3Key,
                    previewUrl,
                    uploadedAt: new Date().toISOString(),
                },
                ...previous,
            ]);

            setMessage(
                confirmation.message || "Image uploaded and confirmed successfully."
            );

            setSelectedFile(null);

            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Image upload failed."
            );
        } finally {
            setUploading(false);
            window.setTimeout(() => setProgress(0), 1200);
        }
    }

    async function copyMediaKey(key: string) {
        try {
            await navigator.clipboard.writeText(key);
            setMessage("Media key copied successfully.");
        } catch {
            setError("Unable to copy media key.");
        }
    }

    function removeSelectedFile() {
        setSelectedFile(null);

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    }

    return (
        <main className="mx-auto max-w-7xl space-y-8 p-6 text-slate-900 [color-scheme:light]">
            <header>
                <p className="text-sm font-semibold text-indigo-600">
                    ASSET MANAGEMENT
                </p>

                <h1 className="mt-1 text-3xl font-bold text-gray-900">
                    Media Management
                </h1>

                <p className="mt-2 text-sm text-gray-500">
                    Upload and manage images used in quiz questions and options.
                </p>
            </header>

            {error && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="shrink-0" />
                    {error}
                </div>
            )}

            {message && (
                <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                    <CheckCircle2 size={18} className="shrink-0" />
                    {message}
                </div>
            )}

            <section className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-gray-200 bg-white p-5">
                    <ImagePlus className="text-indigo-600" size={25} />
                    <p className="mt-4 text-sm text-gray-500">Uploaded This Session</p>
                    <p className="mt-2 text-3xl font-bold text-gray-900">
                        {uploadedMedia.length}
                    </p>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white p-5">
                    <FileImage className="text-green-600" size={25} />
                    <p className="mt-4 text-sm text-gray-500">Question Images</p>
                    <p className="mt-2 text-3xl font-bold text-gray-900">
                        {uploadedMedia.filter(
                            (media) => media.mediaType === "question"
                        ).length}
                    </p>
                </div>

                <div className="rounded-2xl border border-gray-200 bg-white p-5">
                    <UploadCloud className="text-purple-600" size={25} />
                    <p className="mt-4 text-sm text-gray-500">Storage</p>
                    <p className="mt-2 text-lg font-bold text-gray-900">
                        Amazon S3
                    </p>
                </div>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="text-xl font-bold text-gray-900">
                    Upload New Image
                </h2>

                <div className="mt-6 grid gap-5 md:grid-cols-2">
                    <div>
                        <label className="mb-2 block text-sm font-semibold text-gray-700">
                            Event
                        </label>

                        <select
                            value={eventId}
                            onChange={(event) => setEventId(event.target.value)}
                            className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900"
                        >
                            <option value="" className="bg-white text-gray-900">
                                Select event
                            </option>

                            {events.map((event) => (
                                <option
                                    key={event._id}
                                    value={event._id}
                                    className="bg-white text-gray-900"
                                >
                                    {event.eventName}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="mb-2 block text-sm font-semibold text-gray-700">
                            Image Category
                        </label>

                        <select
                            value={mediaType}
                            onChange={(event) =>
                                setMediaType(
                                    event.target.value as "question" | "option"
                                )
                            }
                            className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900"
                        >
                            <option value="question" className="bg-white text-gray-900">
                                Question Image
                            </option>
                            <option value="option" className="bg-white text-gray-900">
                                Option Image
                            </option>
                        </select>
                    </div>
                </div>

                <div className="mt-6">
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(event) =>
                            selectFile(event.target.files?.[0])
                        }
                        className="hidden"
                    />

                    {!selectedFile ? (
                        <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="flex min-h-64 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-300 bg-gray-50 p-8 text-center transition hover:border-indigo-400 hover:bg-indigo-50"
                        >
                            <UploadCloud size={42} className="text-indigo-600" />

                            <h3 className="mt-4 font-bold text-gray-900">
                                Select an image to upload
                            </h3>

                            <p className="mt-2 text-sm text-gray-500">
                                PNG, JPG, WEBP · Maximum 5 MB
                            </p>
                        </button>
                    ) : (
                        <div className="rounded-2xl border border-gray-200 p-5">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="font-semibold text-gray-900">
                                        Selected Image
                                    </h3>

                                    <p className="mt-1 text-xs text-gray-500">
                                        {selectedFile.name} ·{" "}
                                        {(selectedFile.size / 1024).toFixed(1)} KB
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    onClick={removeSelectedFile}
                                    disabled={uploading}
                                    className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600"
                                >
                                    <X size={20} />
                                </button>
                            </div>

                            {previewUrl && (
                                <img
                                    src={previewUrl}
                                    alt="Selected image preview"
                                    className="mt-5 max-h-80 w-full rounded-xl bg-gray-50 object-contain"
                                />
                            )}
                        </div>
                    )}
                </div>

                {uploading && (
                    <div className="mt-5">
                        <div className="mb-2 flex justify-between text-sm">
                            <span className="font-semibold text-gray-700">
                                Uploading image...
                            </span>

                            <span className="text-gray-500">{progress}%</span>
                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                            <div
                                className="h-full rounded-full bg-indigo-600 transition-all"
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => void uploadMedia()}
                    disabled={!selectedFile || !eventId || uploading}
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                    {uploading ? (
                        <Loader2 size={18} className="animate-spin" />
                    ) : (
                        <UploadCloud size={18} />
                    )}

                    {uploading ? "Uploading..." : "Upload Image"}
                </button>
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="text-xl font-bold text-gray-900">
                    Recently Uploaded
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                    Images uploaded during this browser session.
                </p>

                {uploadedMedia.length === 0 ? (
                    <div className="py-12 text-center">
                        <FileImage
                            size={38}
                            className="mx-auto text-gray-400"
                        />

                        <p className="mt-3 text-sm text-gray-500">
                            No images uploaded in this session.
                        </p>
                    </div>
                ) : (
                    <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {uploadedMedia.map((media) => (
                            <article
                                key={media.id}
                                className="overflow-hidden rounded-xl border border-gray-200"
                            >
                                <img
                                    src={media.previewUrl}
                                    alt={media.fileName}
                                    className="h-48 w-full bg-gray-50 object-contain"
                                />

                                <div className="p-4">
                                    <h3 className="truncate font-semibold text-gray-900">
                                        {media.fileName}
                                    </h3>

                                    <p className="mt-2 break-all text-xs text-gray-500">
                                        {media.s3Key}
                                    </p>

                                    <button
                                        type="button"
                                        onClick={() => void copyMediaKey(media.s3Key)}
                                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                                    >
                                        <Copy size={15} />
                                        Copy S3 Key
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </main>
    );
}