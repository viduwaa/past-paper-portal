// ============================================================
// lib/greeting.ts — The dismissible banner across the top of the site
//
// Stored in site_settings so a reviewer can change the text from /admin
// without a deploy. Reads fail open to the default message when the
// table has not been created yet.
// ============================================================

import { describeError, getSupabase } from "@/lib/supabase";
import { DEFAULT_GREETING, MAX_GREETING_LENGTH } from "@/lib/greeting-shared";

export { DEFAULT_GREETING, MAX_GREETING_LENGTH };

const MESSAGE_KEY = "greeting_message";
const ENABLED_KEY = "greeting_enabled";

export interface Greeting {
    message: string;
    enabled: boolean;
    /** False when the row could not be read, so the default is standing in. */
    stored: boolean;
}

export class GreetingStoreError extends Error {
    constructor(
        message: string,
        readonly missingTable = false,
    ) {
        super(message);
    }
}

function cleanMessage(value: string): string {
    return value
        .replace(/[\u0000-\u001F\u007F]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

export async function getGreeting(): Promise<Greeting> {
    try {
        const { data, error } = await getSupabase()
            .from("site_settings")
            .select("key, value")
            .in("key", [MESSAGE_KEY, ENABLED_KEY]);
        if (error) throw error;

        const rows = (data ?? []) as { key: string; value: string }[];
        if (rows.length === 0) {
            return {
                message: DEFAULT_GREETING,
                enabled: true,
                stored: false,
            };
        }

        const values = new Map(rows.map((row) => [row.key, row.value]));
        const message = cleanMessage(values.get(MESSAGE_KEY) ?? "");
        return {
            message: message || DEFAULT_GREETING,
            enabled: values.get(ENABLED_KEY) !== "false",
            stored: true,
        };
    } catch (error) {
        console.error("Failed to read greeting:", describeError(error));
        return {
            message: DEFAULT_GREETING,
            enabled: true,
            stored: false,
        };
    }
}

export async function saveGreeting(
    message: string,
    enabled: boolean,
): Promise<Greeting> {
    const cleaned = cleanMessage(message);
    if (enabled && !cleaned) {
        throw new GreetingStoreError(
            "Write a message, or hide the banner.",
        );
    }
    if (cleaned.length > MAX_GREETING_LENGTH) {
        throw new GreetingStoreError(
            `Keep the message under ${MAX_GREETING_LENGTH} characters.`,
        );
    }

    const now = new Date().toISOString();
    const { error } = await getSupabase()
        .from("site_settings")
        .upsert(
            [
                {
                    key: MESSAGE_KEY,
                    value: cleaned || DEFAULT_GREETING,
                    updated_at: now,
                },
                {
                    key: ENABLED_KEY,
                    value: enabled ? "true" : "false",
                    updated_at: now,
                },
            ],
            { onConflict: "key" },
        );

    if (error) {
        const detail = describeError(error);
        const missing =
            /site_settings|does not exist|PGRST205|schema cache/i.test(detail);
        if (missing) {
            throw new GreetingStoreError(
                "The greeting table is not set up yet. Run scripts/migrate-site-settings.mjs against the database, then try again.",
                true,
            );
        }
        console.error("Failed to save greeting:", detail);
        throw new GreetingStoreError("Could not save the greeting.");
    }

    return {
        message: cleaned || DEFAULT_GREETING,
        enabled,
        stored: true,
    };
}
