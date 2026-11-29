import { describe, expect, it } from "vitest";

import {
    applyAdminAction,
    BoardPost,
    BoardRequestError,
    parseSubmission,
    toPublicPost,
} from "./requests";

const reviewer = { email: "reviewer@tec.rjt.ac.lk", at: "2026-11-29T12:00:00.000Z" };

function post(overrides: Partial<BoardPost> = {}): BoardPost {
    return {
        id: 1,
        kind: "request",
        message: "Please add ICT 1209",
        email: "secret@student.rjt.ac.lk",
        moderationStatus: "published",
        progressStatus: "open",
        acknowledgement: null,
        flagged: false,
        createdAt: "2026-11-29T10:00:00.000Z",
        reviewedAt: null,
        reviewedBy: null,
        ...overrides,
    };
}

describe("parseSubmission", () => {
    it("accepts a request with an optional email", () => {
        expect(
            parseSubmission({
                kind: "request",
                message: "  Add the 2024 paper  ",
                email: "Vidula@Tec.rjt.ac.lk",
            }),
        ).toEqual({
            kind: "request",
            message: "Add the 2024 paper",
            email: "vidula@tec.rjt.ac.lk",
        });
    });

    it("accepts feedback without an email", () => {
        expect(
            parseSubmission({ kind: "feedback", message: "The search is clear" }),
        ).toEqual({
            kind: "feedback",
            message: "The search is clear",
            email: null,
        });
    });

    it("rejects a broken email", () => {
        expect(() =>
            parseSubmission({
                kind: "request",
                message: "Add a paper",
                email: "not-an-email",
            }),
        ).toThrow(BoardRequestError);
    });
});

describe("toPublicPost", () => {
    it("shows a published request without the email", () => {
        const visible = toPublicPost(post());
        expect(visible).toEqual({
            id: 1,
            kind: "request",
            message: "Please add ICT 1209",
            progressStatus: "open",
            acknowledgement: null,
            createdAt: "2026-11-29T10:00:00.000Z",
        });
        expect(visible).not.toHaveProperty("email");
        expect(JSON.stringify(visible)).not.toContain("secret@student.rjt.ac.lk");
    });

    it("shows a published acknowledgement on feedback", () => {
        expect(
            toPublicPost(
                post({
                    kind: "feedback",
                    acknowledgement: "Thanks, this is noted.",
                    progressStatus: "completed",
                }),
            ),
        ).toMatchObject({
            kind: "feedback",
            progressStatus: null,
            acknowledgement: "Thanks, this is noted.",
        });
    });

    it("hides posts that are waiting or hidden", () => {
        expect(toPublicPost(post({ moderationStatus: "pending" }))).toBeNull();
        expect(toPublicPost(post({ moderationStatus: "hidden" }))).toBeNull();
    });
});

describe("applyAdminAction", () => {
    it("publishes a post that was held for language", () => {
        const next = applyAdminAction(
            post({ moderationStatus: "pending", flagged: true }),
            { action: "approve" },
            reviewer,
        );
        expect(next.moderationStatus).toBe("published");
        expect(next.reviewedBy).toBe(reviewer.email);
    });

    it("hides a published post", () => {
        expect(
            applyAdminAction(post(), { action: "hide" }, reviewer).moderationStatus,
        ).toBe("hidden");
    });

    it("sends a newly ugly edit back to review and publishes a cleaned one", () => {
        const ugly = applyAdminAction(
            post(),
            { action: "edit", message: "you are a ponnaya" },
            reviewer,
        );
        expect(ugly.moderationStatus).toBe("pending");
        expect(ugly.flagged).toBe(true);

        const cleaned = applyAdminAction(
            ugly,
            { action: "edit", message: "Please add the missing paper" },
            reviewer,
        );
        expect(cleaned.moderationStatus).toBe("published");
        expect(cleaned.flagged).toBe(false);
    });

    it("keeps a hidden post hidden when the edit is clean", () => {
        const next = applyAdminAction(
            post({ moderationStatus: "hidden" }),
            { action: "edit", message: "A calmer wording" },
            reviewer,
        );
        expect(next.moderationStatus).toBe("hidden");
        expect(next.message).toBe("A calmer wording");
    });

    it("sets added or completed only on a published request", () => {
        expect(
            applyAdminAction(
                post(),
                { action: "progress", progressStatus: "added" },
                reviewer,
            ).progressStatus,
        ).toBe("added");

        expect(() =>
            applyAdminAction(
                post({ kind: "feedback" }),
                { action: "progress", progressStatus: "completed" },
                reviewer,
            ),
        ).toThrow(/Status applies to requests/);
    });

    it("stores an acknowledgement only on published feedback", () => {
        const next = applyAdminAction(
            post({ kind: "feedback" }),
            { action: "acknowledge", acknowledgement: "  We read this. " },
            reviewer,
        );
        expect(next.acknowledgement).toBe("We read this.");

        expect(() =>
            applyAdminAction(
                post({ kind: "request" }),
                { action: "acknowledge", acknowledgement: "Thanks" },
                reviewer,
            ),
        ).toThrow(/Acknowledgement applies to feedback/);
    });
});
