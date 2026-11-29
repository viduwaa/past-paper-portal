"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Loader2, MessageSquare } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PublicBoardPost, RequestKind } from "@/lib/request-types";

const MAX_LENGTH = 500;

function browserId(): string {
    const fingerprint = [
        navigator.userAgent,
        navigator.language,
        String(new Date().getTimezoneOffset()),
    ].join("|");
    let hash = 0;
    for (let i = 0; i < fingerprint.length; i++) {
        hash = (hash << 5) - hash + fingerprint.charCodeAt(i);
        hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
}

function formatDate(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function statusLabel(status: PublicBoardPost["progressStatus"]): string {
    if (status === "added") return "Added";
    if (status === "completed") return "Completed";
    return "Open";
}

export function RequestBoard() {
    const [posts, setPosts] = useState<PublicBoardPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [filter, setFilter] = useState<"all" | RequestKind>("all");
    const [kind, setKind] = useState<RequestKind>("request");
    const [message, setMessage] = useState("");
    const [email, setEmail] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState("");
    const [formNotice, setFormNotice] = useState("");
    const loadSeq = useRef(0);

    const load = useCallback(async () => {
        const seq = ++loadSeq.current;
        setLoadError("");
        try {
            const response = await fetch("/api/requests");
            const data = (await response.json()) as {
                posts?: PublicBoardPost[];
                error?: string;
            };
            if (seq !== loadSeq.current) return;
            if (!response.ok) {
                throw new Error(data.error ?? "The board could not be loaded.");
            }
            setPosts(data.posts ?? []);
        } catch (error) {
            if (seq !== loadSeq.current) return;
            setLoadError(
                error instanceof Error
                    ? error.message
                    : "The board could not be loaded.",
            );
        } finally {
            if (seq === loadSeq.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const visible = posts.filter((post) => filter === "all" || post.kind === filter);

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setFormError("");
        setFormNotice("");
        setSubmitting(true);
        try {
            const response = await fetch("/api/requests", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    kind,
                    message,
                    email,
                    browserId: browserId(),
                }),
            });
            const data = (await response.json()) as {
                published?: boolean;
                error?: string;
            };
            if (!response.ok) {
                throw new Error(data.error ?? "The post could not be saved.");
            }
            setMessage("");
            setEmail("");
            setFormNotice(
                data.published
                    ? "Posted. It is on the board."
                    : "Sent for review. It will show here after a reviewer lets it through.",
            );
            await load();
        } catch (error) {
            setFormError(
                error instanceof Error
                    ? error.message
                    : "The post could not be saved.",
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-8">
            <form
                onSubmit={submit}
                className="space-y-4 rounded-lg border bg-card p-4 shadow-sm sm:p-6"
            >
                <div className="flex flex-wrap gap-2">
                    <Button
                        type="button"
                        size="sm"
                        variant={kind === "request" ? "default" : "outline"}
                        onClick={() => setKind("request")}
                    >
                        Request
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        variant={kind === "feedback" ? "default" : "outline"}
                        onClick={() => setKind("feedback")}
                    >
                        Feedback
                    </Button>
                </div>
                <Textarea
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                    maxLength={MAX_LENGTH}
                    placeholder={
                        kind === "request"
                            ? "A feature, or a paper that is still missing..."
                            : "What is working, and what is getting in the way..."
                    }
                    className="min-h-28 resize-none"
                    disabled={submitting}
                    required
                />
                <div className="space-y-1">
                    <label
                        htmlFor="request-email"
                        className="text-sm font-medium"
                    >
                        Email, if you want a reply
                    </label>
                    <Input
                        id="request-email"
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="Optional. Only a reviewer can see this."
                        autoComplete="email"
                        disabled={submitting}
                    />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground">
                        {message.length}/{MAX_LENGTH}
                    </span>
                    <Button type="submit" disabled={submitting || !message.trim()}>
                        {submitting ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Sending...
                            </>
                        ) : (
                            "Post"
                        )}
                    </Button>
                </div>
                {formNotice && (
                    <p className="text-sm text-green-700 dark:text-green-400">
                        {formNotice}
                    </p>
                )}
                {formError && (
                    <p className="text-sm text-destructive">{formError}</p>
                )}
            </form>

            <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                    {(
                        [
                            ["all", "All"],
                            ["request", "Requests"],
                            ["feedback", "Feedback"],
                        ] as const
                    ).map(([id, label]) => (
                        <Button
                            key={id}
                            type="button"
                            size="sm"
                            variant={filter === id ? "default" : "outline"}
                            onClick={() => setFilter(id)}
                        >
                            {label}
                        </Button>
                    ))}
                </div>

                {loading && (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading the board...
                    </div>
                )}
                {loadError && (
                    <p className="text-sm text-destructive">{loadError}</p>
                )}
                {!loading && !loadError && visible.length === 0 && (
                    <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
                        Nothing here yet.
                    </div>
                )}
                <div className="space-y-3">
                    {visible.map((post) => (
                        <article
                            key={post.id}
                            className="space-y-3 rounded-lg border bg-card p-4"
                        >
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 font-medium">
                                    <MessageSquare className="h-3 w-3" />
                                    {post.kind === "request" ? "Request" : "Feedback"}
                                </span>
                                {post.kind === "request" && (
                                    <span className="rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
                                        {statusLabel(post.progressStatus)}
                                    </span>
                                )}
                                <span className="text-muted-foreground">
                                    {formatDate(post.createdAt)}
                                </span>
                            </div>
                            <p className="whitespace-pre-wrap break-words text-sm">
                                {post.message}
                            </p>
                            {post.acknowledgement && (
                                <p className="rounded-md bg-muted/60 px-3 py-2 text-sm text-muted-foreground">
                                    <span className="font-medium text-foreground">
                                        From the reviewer.{" "}
                                    </span>
                                    {post.acknowledgement}
                                </p>
                            )}
                        </article>
                    ))}
                </div>
            </div>
        </div>
    );
}
