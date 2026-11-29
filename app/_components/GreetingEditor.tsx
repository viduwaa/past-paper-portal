"use client";

import { useEffect, useState } from "react";
import { Loader2, Megaphone } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { MAX_GREETING_LENGTH } from "@/lib/greeting-shared";

export function GreetingEditor() {
    const [message, setMessage] = useState("");
    const [enabled, setEnabled] = useState(true);
    const [stored, setStored] = useState(true);
    const [loading, setLoading] = useState(true);
    const [ready, setReady] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const response = await fetch("/api/admin/greeting");
                const body = (await response.json().catch(() => ({}))) as {
                    error?: string;
                    message?: string;
                    enabled?: boolean;
                    stored?: boolean;
                };
                if (cancelled) return;
                if (!response.ok) {
                    throw new Error(body.error ?? "Could not load the greeting.");
                }
                setMessage(body.message ?? "");
                setEnabled(body.enabled !== false);
                setStored(body.stored !== false);
                setReady(true);
            } catch (loadError) {
                if (!cancelled) {
                    setError(
                        loadError instanceof Error
                            ? loadError.message
                            : "Could not load the greeting.",
                    );
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    async function save() {
        setSaving(true);
        setError(null);
        setNotice(null);
        try {
            const response = await fetch("/api/admin/greeting", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message, enabled }),
            });
            const body = (await response.json().catch(() => ({}))) as {
                error?: string;
                message?: string;
                greeting?: { message: string; enabled: boolean; stored: boolean };
            };
            if (!response.ok) {
                throw new Error(body.error ?? "Could not save the greeting.");
            }
            if (body.greeting) {
                setMessage(body.greeting.message);
                setEnabled(body.greeting.enabled);
                setStored(body.greeting.stored);
                window.dispatchEvent(
                    new CustomEvent("greeting-updated", {
                        detail: {
                            message: body.greeting.message,
                            enabled: body.greeting.enabled,
                        },
                    }),
                );
            }
            setNotice(body.message ?? "Saved.");
        } catch (saveError) {
            setError(
                saveError instanceof Error
                    ? saveError.message
                    : "Could not save the greeting.",
            );
        } finally {
            setSaving(false);
        }
    }

    return (
        <section className="mb-8 rounded-lg border bg-card p-4">
            <div className="mb-3 flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Greeting message</h2>
            </div>
            <p className="mb-3 text-xs text-muted-foreground">
                Shown in the yellow bar at the top of the site. It closes on
                its own after a few seconds.
            </p>

            {loading ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading…
                </div>
            ) : !ready ? (
                error && <p className="text-sm text-destructive">{error}</p>
            ) : (
                <div className="space-y-3">
                    <Textarea
                        value={message}
                        maxLength={MAX_GREETING_LENGTH}
                        onChange={(event) => setMessage(event.target.value)}
                        rows={3}
                        disabled={saving}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-sm">
                            <Checkbox
                                checked={enabled}
                                onCheckedChange={(checked) =>
                                    setEnabled(checked === true)
                                }
                                disabled={saving}
                            />
                            Show on the site
                        </label>
                        <span className="text-xs text-muted-foreground">
                            {message.trim().length}/{MAX_GREETING_LENGTH}
                        </span>
                    </div>
                    {!stored && !error && (
                        <p className="text-xs text-muted-foreground">
                            This is the default message. Saving stores it in
                            the database.
                        </p>
                    )}
                    {error && (
                        <p className="text-sm text-destructive">{error}</p>
                    )}
                    {notice && (
                        <p className="text-sm text-foreground">{notice}</p>
                    )}
                    <Button onClick={save} disabled={saving} size="sm">
                        {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        Save greeting
                    </Button>
                </div>
            )}
        </section>
    );
}
