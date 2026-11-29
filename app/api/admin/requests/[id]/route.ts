import { NextRequest, NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/admin-auth";
import { deletePost, updatePost } from "@/lib/request-store";
import { AdminAction, BoardRequestError } from "@/lib/requests";

export const runtime = "edge";

function unauthorised() {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
}

function readId(id: string): number | null {
    const value = Number(id);
    if (!Number.isInteger(value) || value <= 0) return null;
    return value;
}

function readAction(body: unknown): AdminAction | null {
    if (!body || typeof body !== "object") return null;
    const record = body as Record<string, unknown>;
    if (record.action === "approve" || record.action === "hide") {
        return { action: record.action };
    }
    if (record.action === "edit" && typeof record.message === "string") {
        return { action: "edit", message: record.message };
    }
    if (
        record.action === "progress" &&
        (record.progressStatus === "open" ||
            record.progressStatus === "added" ||
            record.progressStatus === "completed")
    ) {
        return { action: "progress", progressStatus: record.progressStatus };
    }
    if (
        record.action === "acknowledge" &&
        typeof record.acknowledgement === "string"
    ) {
        return { action: "acknowledge", acknowledgement: record.acknowledgement };
    }
    return null;
}

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    const identity = getAdminIdentity(request);
    if (!identity) return unauthorised();

    const { id } = await params;
    const postId = readId(id);
    if (!postId) {
        return NextResponse.json({ error: "Invalid post id." }, { status: 400 });
    }

    let action: AdminAction | null;
    try {
        action = readAction(await request.json());
    } catch {
        action = null;
    }
    if (!action) {
        return NextResponse.json({ error: "Unknown action." }, { status: 400 });
    }

    try {
        const post = await updatePost(postId, action, identity.email);
        return NextResponse.json({ post });
    } catch (error) {
        if (error instanceof BoardRequestError) {
            return NextResponse.json(
                { error: error.message },
                { status: error.status },
            );
        }
        console.error("Update request failed:", error);
        return NextResponse.json(
            { error: "The post could not be updated." },
            { status: 500 },
        );
    }
}

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> },
) {
    const identity = getAdminIdentity(request);
    if (!identity) return unauthorised();

    const { id } = await params;
    const postId = readId(id);
    if (!postId) {
        return NextResponse.json({ error: "Invalid post id." }, { status: 400 });
    }

    try {
        await deletePost(postId);
        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error("Delete request failed:", error);
        return NextResponse.json(
            { error: "The post could not be removed." },
            { status: 500 },
        );
    }
}
