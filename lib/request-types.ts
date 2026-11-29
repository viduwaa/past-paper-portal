export type RequestKind = "request" | "feedback";
export type ModerationStatus = "pending" | "published" | "hidden";
export type ProgressStatus = "open" | "added" | "completed";

export interface BoardPost {
    id: number;
    kind: RequestKind;
    message: string;
    email: string | null;
    moderationStatus: ModerationStatus;
    progressStatus: ProgressStatus;
    acknowledgement: string | null;
    flagged: boolean;
    createdAt: string;
    reviewedAt: string | null;
    reviewedBy: string | null;
}

export interface PublicBoardPost {
    id: number;
    kind: RequestKind;
    message: string;
    progressStatus: ProgressStatus | null;
    acknowledgement: string | null;
    createdAt: string;
}

export interface SubmissionInput {
    kind: RequestKind;
    message: string;
    email: string | null;
}

export type AdminAction =
    | { action: "approve" }
    | { action: "hide" }
    | { action: "edit"; message: string }
    | { action: "progress"; progressStatus: ProgressStatus }
    | { action: "acknowledge"; acknowledgement: string };
