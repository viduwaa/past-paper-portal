import { NextRequest, NextResponse } from "next/server";
import { getAdminIdentity } from "@/lib/admin-auth";
import {
    getGreeting,
    GreetingStoreError,
    saveGreeting,
} from "@/lib/greeting";

export const runtime = "edge";

function unauthorised() {
    return NextResponse.json({ error: "Not authorised." }, { status: 401 });
}

export async function GET(request: NextRequest) {
    if (!getAdminIdentity(request)) return unauthorised();
    const greeting = await getGreeting();
    return NextResponse.json(greeting);
}

export async function PUT(request: NextRequest) {
    if (!getAdminIdentity(request)) return unauthorised();

    let message = "";
    let enabled = true;
    try {
        const body = (await request.json()) as {
            message?: unknown;
            enabled?: unknown;
        };
        message = typeof body.message === "string" ? body.message : "";
        enabled = body.enabled !== false;
    } catch {
        return NextResponse.json(
            { error: "Invalid request body." },
            { status: 400 },
        );
    }

    try {
        const greeting = await saveGreeting(message, enabled);
        return NextResponse.json({
            ...greeting,
            message: greeting.enabled
                ? "Greeting updated. It shows at the top of the site."
                : "Greeting hidden. The banner will stay off until you turn it on.",
            greeting,
        });
    } catch (error) {
        if (error instanceof GreetingStoreError) {
            return NextResponse.json(
                { error: error.message },
                { status: error.missingTable ? 503 : 400 },
            );
        }
        console.error("Failed to update greeting:", error);
        return NextResponse.json(
            { error: "Could not save the greeting." },
            { status: 500 },
        );
    }
}
