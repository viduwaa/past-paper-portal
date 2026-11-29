"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
    BoardPost,
    ModerationStatus,
    ProgressStatus,
} from "@/lib/request-types";

const TABS: { id: ModerationStatus; label: string }[] = [
    { id: "pending", label: "Pending" },
    { id: "published", label: "Published" },
    { id: "hidden", label: "Hidden" },
];

function formatAge(iso: string): string {
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return "";
    const minutes = Math.max(0, Math.round((Date.now() - then) / 60000));
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 48) return `${hours}h ago`;
    return `${Math.round(hours / 24)}d ago`;
}

export function RequestQueue() {
    const [status, setStatus] = useState<ModerationStatus>("pending");
    const [posts, setPosts] = useState<BoardPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<number | null>(null);
    const loadSeq = useRef(0);

    const load = useCallback(async () => {
        const seq = ++loadSeq.current;
        setLoading(true);
        setError(null);
        try {
            const response = await fetch(`/api/admin/requests?status=${status}`);
            const data = (await response.json()) as {
                posts?: BoardPost[];
                error?: string;
            };
            if (seq !== loadSeq.current) return;
            if (!response.ok) {
                throw new Error(data.error ?? "The list could not be loaded.");
            }
            setPosts(data.posts ?? []);
        } catch (fetchError) {
            if (seq !== loadSeq.current) return;
            setPosts([]);
            setError(
                fetchError instanceof Error
                    ? fetchError.message
                    : "The list could not be loaded.",
            );
        } finally {
            if (seq === loadSeq.current) setLoading(false);
        }
    }, [status]);

    useEffect(() => {
        void load();
    }, [load]);

    const act = async (id: number, body: Record<string, unknown>) => {
        setBusyId(id);
        setNotice(null);
        setError(null);
        try {
            const response = await fetch(`/api/admin/requests/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
            });
            const data = (await response.json()) as { error?: string };
            if (!response.ok) {
                throw new Error(data.error ?? "The post could not be updated.");
            }
            setNotice("Saved.");
            await load();
        } catch (fetchError) {
            setError(
                fetchError instanceof Error
                    ? fetchError.message
                    : "The post could not be updated.",
            );
        } finally {
            setBusyId(null);
        }
    };

    const remove = async (id: number) => {
        if (!window.confirm("Remove this post for good?")) return;
        setBusyId(id);
        setNotice(null);
        setError(null);
        try {
            const response = await fetch(`/api/admin/requests/${id}`, {
                method: "DELETE",
            });
            const data = (await response.json()) as { error?: string };
            if (!response.ok) {
                throw new Error(data.error ?? "The post could not be removed.");
            }
            setNotice("Removed.");
            await load();
        } catch (fetchError) {
            setError(
                fetchError instanceof Error
                    ? fetchError.message
                    : "The post could not be removed.",
            );
        } finally {
            setBusyId(null);
        }
    };

    return (
        <section className="mt-10 space-y-4">
            <div>
                <h2 className="text-lg font-semibold">Request board</h2>
                <p className="text-sm text-muted-foreground">
                    Posts held for language wait here. Published requests can
                    be marked added or completed, and feedback can carry a
                    short acknowledgement.
                </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                    {TABS.map((tab) => (
                        <Button
                            key={tab.id}
                            type="button"
                            size="sm"
                            variant={status === tab.id ? "default" : "outline"}
                            onClick={() => setStatus(tab.id)}
                        >
                            {tab.label}
                        </Button>
                    ))}
                </div>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void load()}
                    disabled={loading}
                >
                    <RefreshCw
                        className={`mr-2 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                    />
                    Refresh
                </Button>
            </div>

            {error && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    {error}
                </div>
            )}
            {notice && (
                <div className="rounded-md border border-primary/40 bg-primary/10 px-4 py-3 text-sm">
                    {notice}
                </div>
            )}
            {!loading && posts.length === 0 && !error && (
                <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
                    Nothing in {status}.
                </div>
            )}

            <div className="space-y-3">
                {posts.map((post) => (
                    <PostCard
                        key={`${post.id}-${post.reviewedAt ?? ""}-${post.message}`}
                        post={post}
                        busy={busyId === post.id}
                        onAct={(body) => act(post.id, body)}
                        onRemove={() => remove(post.id)}
                    />
                ))}
            </div>
        </section>
    );
}

function PostCard({
    post,
    busy,
    onAct,
    onRemove,
}: {
    post: BoardPost;
    busy: boolean;
    onAct: (body: Record<string, unknown>) => void;
    onRemove: () => void;
}) {
    const [draft, setDraft] = useState(post.message);
    const [note, setNote] = useState(post.acknowledgement ?? "");

    return (
        <article className="space-y-3 rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">
                    {post.kind === "request" ? "Request" : "Feedback"}
                </span>
                <span>{formatAge(post.createdAt)}</span>
                {post.flagged && (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-medium text-amber-800 dark:text-amber-300">
                        Held for language
                    </span>
                )}
                {post.email && <span>Contact: {post.email}</span>}
            </div>
            <Textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                className="min-h-20 resize-none"
                maxLength={500}
                disabled={busy}
            />
            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy || draft.trim() === post.message}
                    onClick={() => onAct({ action: "edit", message: draft })}
                >
                    Save text
                </Button>
                {post.moderationStatus !== "published" && (
                    <Button
                        type="button"
                        size="sm"
                        disabled={busy}
                        onClick={() => onAct({ action: "approve" })}
                    >
                        Publish
                    </Button>
                )}
                {post.moderationStatus !== "hidden" && (
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => onAct({ action: "hide" })}
                    >
                        Hide
                    </Button>
                )}
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={onRemove}
                >
                    Remove
                </Button>
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            </div>
            {post.kind === "request" && post.moderationStatus === "published" && (
                <div className="flex flex-wrap gap-2">
                    {(["open", "added", "completed"] as ProgressStatus[]).map(
                        (value) => (
                            <Button
                                key={value}
                                type="button"
                                size="sm"
                                variant={
                                    post.progressStatus === value
                                        ? "default"
                                        : "outline"
                                }
                                disabled={busy}
                                onClick={() =>
                                    onAct({
                                        action: "progress",
                                        progressStatus: value,
                                    })
                                }
                            >
                                {value === "open"
                                    ? "Open"
                                    : value === "added"
                                      ? "Added"
                                      : "Completed"}
                            </Button>
                        ),
                    )}
                </div>
            )}
            {post.kind === "feedback" && post.moderationStatus === "published" && (
                <div className="space-y-2">
                    <Textarea
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="Acknowledgement shown on the board"
                        className="min-h-16 resize-none"
                        maxLength={300}
                        disabled={busy}
                    />
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                            onAct({ action: "acknowledge", acknowledgement: note })
                        }
                    >
                        Save acknowledgement
                    </Button>
                </div>
            )}
        </article>
    );
}
