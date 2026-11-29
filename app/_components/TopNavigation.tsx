"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Calculator, Github, FileText, X, Sparkles, BookOpen, HeartHandshake, Users } from "lucide-react";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { LiveBadge } from "./LiveBadge";
import { STATS_ENABLED } from "@/lib/flags";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

export function TopNavigation() {
    const [greeting, setGreeting] = useState<string | null>(null);
    const [showContributeHint, setShowContributeHint] = useState(false);
    const pathname = usePathname();

    useEffect(() => {
        let cancelled = false;
        (async () => {
            try {
                const response = await fetch("/api/greeting");
                if (!response.ok) return;
                const body = (await response.json()) as {
                    message?: string;
                    enabled?: boolean;
                };
                if (cancelled || body.enabled === false) return;
                const message = body.message?.trim();
                if (message) setGreeting(message);
            } catch {
                // A missing banner is quieter than a broken header.
            }
        })();
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        if (!greeting) return;
        const timer = setTimeout(() => setGreeting(null), 10000);
        return () => clearTimeout(timer);
    }, [greeting]);

    useEffect(() => {
        function onUpdate(event: Event) {
            const detail = (
                event as CustomEvent<{ message?: string; enabled?: boolean }>
            ).detail;
            const message = detail?.message?.trim();
            if (!detail?.enabled || !message) {
                setGreeting(null);
                return;
            }
            setGreeting(message);
        }
        window.addEventListener("greeting-updated", onUpdate);
        return () => window.removeEventListener("greeting-updated", onUpdate);
    }, []);

    // A one-off nudge on the papers page: points at the Contributors button
    // and clears itself after five seconds. Starts false and is enabled in
    // an effect so the server and client render the same markup.
    useEffect(() => {
        if (pathname !== "/" || window.matchMedia("(max-width: 639px)").matches) {
            setShowContributeHint(false);
            return;
        }

        setShowContributeHint(true);
        const timer = setTimeout(() => setShowContributeHint(false), 5000);

        return () => clearTimeout(timer);
    }, [pathname]);

    const isActive = (path: string) => {
        return pathname === path;
    };

    return (
        <nav className="sticky top-0 z-50 bg-background/80 backdrop-blur-md border-b">
            {/* Alert Banner */}
            <AnimatePresence>
                {greeting && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="bg-gradient-to-r from-yellow-200 via-yellow-300 to-yellow-400 text-black overflow-hidden"
                    >
                        <div className="container mx-auto px-3 py-2 sm:px-4">
                            <div className="flex items-start justify-between gap-2">
                                <div className="flex min-w-0 flex-1 items-start gap-2">
                                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 animate-pulse text-yellow-200" />
                                    <span className="min-w-0 text-sm font-medium break-words">
                                        {greeting}
                                    </span>
                                </div>
                                <button
                                    onClick={() => setGreeting(null)}
                                    className="shrink-0 rounded p-1 hover:bg-yellow-200/20 transition-colors"
                                    aria-label="Close alert"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="container mx-auto px-3 sm:px-4 py-2 sm:py-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:justify-between">
                    {/* Logo/Title */}
                    <div className="flex min-w-0 items-center space-x-1.5 sm:space-x-2">
                        <FileText className="h-5 w-5 shrink-0 sm:h-6 sm:w-6 text-primary" />
                        <span className="truncate font-semibold text-base sm:text-lg hidden sm:block">
                            FOT Portal
                        </span>
                        <span className="truncate font-semibold text-sm sm:hidden">
                            FOT
                        </span>
                    </div>

                    {/* Tab Navigation. On a phone it takes the full second row
                        so the labels are not squeezed off the screen. */}
                    <div className="col-span-2 flex w-full min-w-0 items-center gap-0.5 rounded-lg bg-muted/30 p-0.5 sm:col-auto sm:w-auto sm:gap-1 sm:p-1">
                        <Link
                            href="/"
                            className={`relative flex min-w-0 flex-1 items-center justify-center gap-1 rounded-md px-1.5 py-2 text-xs font-medium transition-all duration-200 sm:flex-none sm:justify-start sm:gap-2 sm:px-4 sm:text-sm ${
                                isActive("/")
                                    ? "bg-background shadow-sm text-primary"
                                    : "hover:bg-background/50 text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            <FileText className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                            <span className="truncate">Papers</span>
                            {isActive("/") && (
                                <motion.div
                                    layoutId="activeTab"
                                    className="absolute inset-0 bg-background rounded-md shadow-sm -z-10"
                                    transition={{
                                        type: "spring",
                                        duration: 0.5,
                                    }}
                                />
                            )}
                        </Link>
                        <Link
                            href="/gpa-calculator"
                            className={`relative flex min-w-0 flex-1 items-center justify-center gap-1 rounded-md px-1.5 py-2 text-xs font-medium transition-all duration-200 sm:flex-none sm:justify-start sm:gap-2 sm:px-4 sm:text-sm ${
                                isActive("/gpa-calculator")
                                    ? "bg-background shadow-sm text-primary"
                                    : "hover:bg-background/50 text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            <Calculator className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                            <span className="truncate sm:hidden">GPA</span>
                            <span className="hidden truncate sm:inline">GPA Calc</span>
                            {isActive("/gpa-calculator") && (
                                <motion.div
                                    layoutId="activeTab"
                                    className="absolute inset-0 bg-background rounded-md shadow-sm -z-10"
                                    transition={{
                                        type: "spring",
                                        duration: 0.5,
                                    }}
                                />
                            )}
                        </Link>
                        <Link
                            href="/notes"
                            className={`relative flex min-w-0 flex-1 items-center justify-center gap-1 rounded-md px-1.5 py-2 text-xs font-medium transition-all duration-200 sm:flex-none sm:justify-start sm:gap-2 sm:px-4 sm:text-sm ${
                                isActive("/notes")
                                    ? "bg-background shadow-sm text-primary"
                                    : "hover:bg-background/50 text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            <BookOpen className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                            <span className="truncate">Notes</span>
                            {isActive("/notes") && (
                                <motion.div
                                    layoutId="activeTab"
                                    className="absolute inset-0 bg-background rounded-md shadow-sm -z-10"
                                    transition={{
                                        type: "spring",
                                        duration: 0.5,
                                    }}
                                />
                            )}
                        </Link>
                        <div className="relative min-w-0 flex-1 sm:flex-none">
                            <Link
                                href="/contribute"
                                className={`relative flex w-full min-w-0 items-center justify-center gap-1 rounded-md px-1.5 py-2 text-xs font-medium transition-all duration-200 sm:w-auto sm:justify-start sm:gap-2 sm:px-4 sm:text-sm ${
                                    isActive("/contribute")
                                        ? "bg-background shadow-sm text-primary"
                                        : "hover:bg-background/50 text-muted-foreground hover:text-foreground"
                                }`}
                            >
                                <HeartHandshake className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                                <span className="hidden truncate sm:inline">Contribute</span>
                                <span className="truncate sm:hidden">Upload</span>
                                {isActive("/contribute") && (
                                    <motion.div
                                        layoutId="activeTab"
                                        className="absolute inset-0 bg-background rounded-md shadow-sm -z-10"
                                        transition={{
                                            type: "spring",
                                            duration: 0.5,
                                        }}
                                    />
                                )}
                            </Link>

                            {/* Transient hint, papers page only: sits under the
                                Contribute tab and clears itself after 5s. */}
                            <AnimatePresence>
                                {showContributeHint && (
                                    <motion.div
                                        role="status"
                                        initial={{ opacity: 0, y: -6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -6 }}
                                        transition={{ duration: 0.2 }}
                                        className="pointer-events-none absolute right-0 top-full z-50 mt-2 w-max max-w-[min(210px,70vw)] rounded-lg border bg-popover/95 px-3 py-2 text-xs font-medium leading-relaxed text-popover-foreground shadow-lg backdrop-blur-md"
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="absolute -top-1 right-6 h-2 w-2 rotate-45 rounded-[2px] border-l border-t border-border bg-popover"
                                        />
                                        Now you can contribute past papers!
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>

                    {/* Right Side Actions. On a phone they sit beside the logo. */}
                    <div className="col-start-2 row-start-1 flex shrink-0 items-center gap-1 sm:col-auto sm:row-auto sm:gap-2">
                        <Link
                            href="/contributors"
                            aria-label="Contributors"
                            className={`flex items-center gap-1.5 rounded-md px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-medium transition-colors ${
                                isActive("/contributors")
                                    ? "bg-muted text-primary"
                                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                            }`}
                        >
                            <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                            <span className="hidden md:inline">
                                Contributors
                            </span>
                        </Link>

                        {STATS_ENABLED && <LiveBadge />}
                        {/* <Link
                            href="https://github.com/viduwaa"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 sm:p-2 rounded-md hover:bg-muted transition-all duration-200 hover:scale-105"
                            aria-label="GitHub Profile"
                        >
                            <Github className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        </Link> */}

                        <ThemeSwitcher />
                    </div>
                </div>
            </div>
        </nav>
    );
}
