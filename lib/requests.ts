import { findsBlockedLanguage } from "@/lib/moderation";
import type {
    AdminAction,
    BoardPost,
    ModerationStatus,
    PublicBoardPost,
    SubmissionInput,
} from "@/lib/request-types";

export type {
    AdminAction,
    BoardPost,
    ModerationStatus,
    ProgressStatus,
    PublicBoardPost,
    RequestKind,
    SubmissionInput,
} from "@/lib/request-types";

export const MAX_REQUEST_LENGTH = 500;
export const MAX_ACKNOWLEDGEMENT_LENGTH = 300;

export class BoardRequestError extends Error {
    status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseSubmission(body: unknown): SubmissionInput {
    if (!body || typeof body !== "object") {
        throw new BoardRequestError(400, "Request text is required.");
    }
    const record = body as Record<string, unknown>;
    const kind = record.kind;
    if (kind !== "request" && kind !== "feedback") {
        throw new BoardRequestError(400, "Choose a request or feedback.");
    }

    const message = typeof record.message === "string" ? record.message.trim() : "";
    if (!message) {
        throw new BoardRequestError(400, "Request text is required.");
    }
    if (message.length > MAX_REQUEST_LENGTH) {
        throw new BoardRequestError(
            400,
            `Request text is too long (max ${MAX_REQUEST_LENGTH} characters).`,
        );
    }

    const rawEmail = typeof record.email === "string" ? record.email.trim() : "";
    let email: string | null = null;
    if (rawEmail) {
        if (rawEmail.length > 200 || !EMAIL_PATTERN.test(rawEmail)) {
            throw new BoardRequestError(400, "Enter a valid email, or leave it empty.");
        }
        email = rawEmail.toLowerCase();
    }

    return { kind, message, email };
}

export function moderationForMessage(message: string): {
    moderationStatus: ModerationStatus;
    flagged: boolean;
} {
    const flagged = findsBlockedLanguage(message);
    return {
        flagged,
        moderationStatus: flagged ? "pending" : "published",
    };
}

export function toPublicPost(post: BoardPost): PublicBoardPost | null {
    if (post.moderationStatus !== "published") return null;
    return {
        id: post.id,
        kind: post.kind,
        message: post.message,
        progressStatus: post.kind === "request" ? post.progressStatus : null,
        acknowledgement:
            post.kind === "feedback" && post.acknowledgement
                ? post.acknowledgement
                : null,
        createdAt: post.createdAt,
    };
}

export function applyAdminAction(
    post: BoardPost,
    action: AdminAction,
    reviewer: { email: string; at: string },
): BoardPost {
    const reviewed = {
        reviewedAt: reviewer.at,
        reviewedBy: reviewer.email,
    };

    if (action.action === "approve") {
        return { ...post, ...reviewed, moderationStatus: "published" };
    }

    if (action.action === "hide") {
        return { ...post, ...reviewed, moderationStatus: "hidden" };
    }

    if (action.action === "edit") {
        const message = action.message.trim();
        if (!message) {
            throw new BoardRequestError(400, "Request text is required.");
        }
        if (message.length > MAX_REQUEST_LENGTH) {
            throw new BoardRequestError(
                400,
                `Request text is too long (max ${MAX_REQUEST_LENGTH} characters).`,
            );
        }
        const next = moderationForMessage(message);
        const moderationStatus: ModerationStatus = next.flagged
            ? "pending"
            : post.moderationStatus === "hidden"
              ? "hidden"
              : "published";
        return {
            ...post,
            ...reviewed,
            message,
            flagged: next.flagged,
            moderationStatus,
        };
    }

    if (action.action === "progress") {
        if (post.kind !== "request") {
            throw new BoardRequestError(400, "Status applies to requests.");
        }
        if (post.moderationStatus !== "published") {
            throw new BoardRequestError(
                400,
                "Publish the request before setting its status.",
            );
        }
        if (!["open", "added", "completed"].includes(action.progressStatus)) {
            throw new BoardRequestError(400, "Unknown status.");
        }
        return { ...post, ...reviewed, progressStatus: action.progressStatus };
    }

    const acknowledgement = action.acknowledgement.trim();
    if (post.kind !== "feedback") {
        throw new BoardRequestError(400, "Acknowledgement applies to feedback.");
    }
    if (post.moderationStatus !== "published") {
        throw new BoardRequestError(
            400,
            "Publish the feedback before writing an acknowledgement.",
        );
    }
    if (acknowledgement.length > MAX_ACKNOWLEDGEMENT_LENGTH) {
        throw new BoardRequestError(
            400,
            `Acknowledgement is too long (max ${MAX_ACKNOWLEDGEMENT_LENGTH} characters).`,
        );
    }
    return {
        ...post,
        ...reviewed,
        acknowledgement: acknowledgement || null,
    };
}
