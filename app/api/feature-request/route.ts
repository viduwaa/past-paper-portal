import { NextRequest, NextResponse } from "next/server";
import { createPost, listPublicPosts } from "@/lib/request-store";
import { BoardRequestError } from "@/lib/requests";

export const runtime = "edge";

// Older clients posted here. Keep the path, but never return the browser
// id, user agent, or email that the first version of this route exposed.

function browserIdFrom(request: NextRequest, supplied: unknown): string {
    if (typeof supplied === "string" && supplied.trim()) {
        return supplied.trim().slice(0, 80);
    }
    return "legacy";
}

export async function GET() {
    try {
        const posts = await listPublicPosts();
        return NextResponse.json({ posts });
    } catch (error) {
        console.error("List requests failed:", error);
        return NextResponse.json(
            { error: "The board could not be loaded." },
            { status: 500 },
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = (await request.json()) as {
            request?: unknown;
            browserId?: unknown;
        };
        const result = await createPost({
            body: {
                kind: "request",
                message: body.request,
                email: "",
            },
            browserId: browserIdFrom(request, body.browserId),
            userAgent: request.headers.get("user-agent"),
        });
        return NextResponse.json(result, { status: 201 });
    } catch (error) {
        if (error instanceof BoardRequestError) {
            return NextResponse.json(
                { error: error.message },
                { status: error.status },
            );
        }
        console.error("Create request failed:", error);
        return NextResponse.json(
            { error: "The post could not be saved." },
            { status: 500 },
        );
    }
}
