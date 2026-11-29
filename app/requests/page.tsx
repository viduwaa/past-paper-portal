import type { Metadata } from "next";
import { MessageSquare } from "lucide-react";

import { RequestBoard } from "@/app/_components/RequestBoard";

export const metadata: Metadata = {
    title: "Requests and feedback | FOT Portal",
    description:
        "Ask for a missing paper or a feature, or leave feedback. The board shows what is still open, what was added, and what a reviewer has answered.",
};

export default function RequestsPage() {
    return (
        <div className="mx-auto w-full max-w-3xl space-y-6">
            <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <MessageSquare className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                    <h1 className="break-words text-xl font-bold tracking-tight sm:text-2xl">
                        Requests and feedback
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Ask for a feature or a missing paper, or tell us what
                        should change. Posts stay on this board so you can see
                        what is being worked on. Rough comments, including
                        Sinhala and Singlish, are held until a reviewer lets
                        them through.
                    </p>
                </div>
            </div>
            <RequestBoard />
        </div>
    );
}
