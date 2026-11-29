import { NextRequest, NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/admin-auth";
import { listAdminPosts } from "@/lib/request-store";
import { ModerationStatus } from "@/lib/requests";

export const runtime = "edge";

function unauthorised() {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
}

function isStatus(value: string | null): value is ModerationStatus {
    return value === "pending" || value === "published" || value === "hidden";
}

export async function GET(request: NextRequest) {
    if (!getAdminIdentity(request)) return unauthorised();
    const status = request.nextUrl.searchParams.get("status");
    if (!isStatus(status)) {
        return NextResponse.json(
            { error: "Choose pending, published, or hidden." },
            { status: 400 },
        );
    }
    try {
        const posts = await listAdminPosts(status);
        return NextResponse.json({ posts });
    } catch (error) {
        console.error("Admin request list failed:", error);
        return NextResponse.json(
            { error: "The list could not be loaded." },
            { status: 500 },
        );
    }
}
