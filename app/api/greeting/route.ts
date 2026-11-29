import { NextResponse } from "next/server";
import { getGreeting } from "@/lib/greeting";

export const runtime = "edge";

/** The banner text shown at the top of the site. Public and tiny. */
export async function GET() {
    const greeting = await getGreeting();
    return NextResponse.json({
        message: greeting.message,
        enabled: greeting.enabled,
    });
}
