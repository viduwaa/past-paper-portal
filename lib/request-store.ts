import { getSupabase } from "@/lib/supabase";
import {
    AdminAction,
    applyAdminAction,
    BoardPost,
    BoardRequestError,
    moderationForMessage,
    ModerationStatus,
    parseSubmission,
    ProgressStatus,
    PublicBoardPost,
    RequestKind,
    toPublicPost,
} from "@/lib/requests";

const HOUR_MS = 60 * 60 * 1000;

interface RequestRow {
    id: number;
    request_text: string;
    kind: string;
    email: string | null;
    moderation_status: string;
    progress_status: string;
    acknowledgement: string | null;
    flagged: boolean;
    timestamp: string;
    reviewed_at: string | null;
    reviewed_by: string | null;
}

function asKind(value: string): RequestKind {
    return value === "feedback" ? "feedback" : "request";
}

function asModeration(value: string): ModerationStatus {
    if (value === "published" || value === "hidden" || value === "pending") {
        return value;
    }
    return "pending";
}

function asProgress(value: string): ProgressStatus {
    if (value === "added" || value === "completed" || value === "open") {
        return value;
    }
    return "open";
}

export function rowToPost(row: RequestRow): BoardPost {
    return {
        id: row.id,
        kind: asKind(row.kind),
        message: row.request_text,
        email: row.email,
        moderationStatus: asModeration(row.moderation_status),
        progressStatus: asProgress(row.progress_status),
        acknowledgement: row.acknowledgement,
        flagged: row.flagged === true,
        createdAt: row.timestamp,
        reviewedAt: row.reviewed_at,
        reviewedBy: row.reviewed_by,
    };
}

const PUBLIC_COLUMNS =
    "id, request_text, kind, email, moderation_status, progress_status, acknowledgement, flagged, timestamp, reviewed_at, reviewed_by";

export async function listPublicPosts(): Promise<PublicBoardPost[]> {
    const { data, error } = await getSupabase()
        .from("feature_requests")
        .select(
            "id, request_text, kind, moderation_status, progress_status, acknowledgement, flagged, timestamp, reviewed_at, reviewed_by",
        )
        .eq("moderation_status", "published")
        .order("timestamp", { ascending: false })
        .limit(200);
    if (error) throw error;
    return ((data ?? []) as RequestRow[])
        .map((row) => toPublicPost(rowToPost(row)))
        .filter((post): post is PublicBoardPost => post !== null);
}

export async function listAdminPosts(
    status: ModerationStatus,
): Promise<BoardPost[]> {
    const { data, error } = await getSupabase()
        .from("feature_requests")
        .select(PUBLIC_COLUMNS)
        .eq("moderation_status", status)
        .order("timestamp", { ascending: false })
        .limit(200);
    if (error) throw error;
    return ((data ?? []) as RequestRow[]).map(rowToPost);
}

export async function createPost(input: {
    body: unknown;
    browserId: string;
    userAgent: string | null;
}): Promise<{ published: boolean }> {
    const submission = parseSubmission(input.body);
    const since = new Date(Date.now() - HOUR_MS).toISOString();
    const { data: recent, error: recentError } = await getSupabase()
        .from("feature_requests")
        .select("id")
        .eq("browser_id", input.browserId)
        .gte("timestamp", since)
        .limit(1);
    if (recentError) throw recentError;
    if (recent && recent.length > 0) {
        throw new BoardRequestError(
            429,
            "Please wait an hour before sending another one.",
        );
    }

    const moderation = moderationForMessage(submission.message);
    const { error } = await getSupabase().from("feature_requests").insert({
        request_text: submission.message,
        browser_id: input.browserId,
        user_agent: input.userAgent,
        kind: submission.kind,
        email: submission.email,
        moderation_status: moderation.moderationStatus,
        progress_status: "open",
        flagged: moderation.flagged,
    });
    if (error) throw error;
    return { published: moderation.moderationStatus === "published" };
}

async function loadPost(id: number): Promise<BoardPost> {
    const { data, error } = await getSupabase()
        .from("feature_requests")
        .select(PUBLIC_COLUMNS)
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!data) throw new BoardRequestError(404, "That post was not found.");
    return rowToPost(data as RequestRow);
}

export async function updatePost(
    id: number,
    action: AdminAction,
    reviewerEmail: string,
): Promise<BoardPost> {
    const current = await loadPost(id);
    const next = applyAdminAction(current, action, {
        email: reviewerEmail,
        at: new Date().toISOString(),
    });
    const { error } = await getSupabase()
        .from("feature_requests")
        .update({
            request_text: next.message,
            moderation_status: next.moderationStatus,
            progress_status: next.progressStatus,
            acknowledgement: next.acknowledgement,
            flagged: next.flagged,
            reviewed_at: next.reviewedAt,
            reviewed_by: next.reviewedBy,
        })
        .eq("id", id);
    if (error) throw error;
    return next;
}

export async function deletePost(id: number): Promise<void> {
    const { error } = await getSupabase()
        .from("feature_requests")
        .delete()
        .eq("id", id);
    if (error) throw error;
}
