"use client";

import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Fragment } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, HeartHandshake } from "lucide-react";
import { STATS_ENABLED } from "@/lib/flags";

interface Paper {
    id: number;
    file_name: string;
    course_name: string | null;
    course_code: string | null;
    department_code: string | null;
    academic_year: string;
    semester: string;
    exam_year: string;
    view_url: string;
    source?: "official" | "contributed";
    contributor_name?: string | null;
}

interface PaperTableProps {
    papers: Paper[];
    onPaperClick?: (paperId: string) => void;
    isLoading?: boolean;
    /** Browse results are grouped under each subject. Search stays a flat list. */
    grouped?: boolean;
}

function subjectHeading(paper: Paper): string {
    const code = paper.course_code?.trim();
    const name = paper.course_name?.trim();
    if (code && name) return `${code} · ${name}`;
    return code || name || "Other";
}

export function PaperTable({ papers, onPaperClick, isLoading, grouped = false }: PaperTableProps) {
    const handleViewClick = (paper: Paper) => {
        onPaperClick?.(paper.id.toString());
        // Fire-and-forget usage telemetry — must never block or fail the paper open.
        // Skipped entirely while usage tracking is paused.
        if (STATS_ENABLED) {
            fetch("/api/papers/open", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ department: paper.department_code }),
                keepalive: true,
            }).catch(() => {});
        }
        window.open(paper.view_url, "_blank");
    };

    return (
        <motion.div
            className="rounded-md border shadow-lg bg-card"
            key={papers.length}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
        >
            {/* Desktop Table View - Hidden on mobile */}
            <div className="hidden md:block">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="font-semibold">
                                Subject Code
                            </TableHead>
                            <TableHead className="font-semibold">
                                Title
                            </TableHead>
                            <TableHead className="font-semibold">
                                Department
                            </TableHead>
                            <TableHead className="font-semibold">
                                Study Year
                            </TableHead>
                            <TableHead className="font-semibold">
                                Semester
                            </TableHead>
                            <TableHead className="font-semibold">
                                Past Paper Year
                            </TableHead>
                            <TableHead className="text-right font-semibold">
                                Action
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {/* AnimatePresence without mode="wait" to prevent odd visual behavior */}
                        <AnimatePresence>
                            {isLoading ? (
                                <motion.tr
                                    key="loading"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.2 }}
                                >
                                    <TableCell
                                        colSpan={7}
                                        className="text-center py-10 text-muted-foreground"
                                    >
                                        <div className="inline-flex items-center gap-2">
                                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                            <span className="text-sm font-medium">
                                                Searching papers...
                                            </span>
                                        </div>
                                    </TableCell>
                                </motion.tr>
                            ) : papers.length === 0 ? (
                                <motion.tr
                                    key="no-results"
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    transition={{ duration: 0.2 }}
                                >
                                    <TableCell
                                        colSpan={7}
                                        className="text-center py-8 text-muted-foreground"
                                    >
                                        No papers found matching the filters.
                                    </TableCell>
                                </motion.tr>
                            ) : (
                                papers.map((paper, index) => (
                                    <Fragment key={paper.id}>
                                    {grouped &&
                                        (index === 0 ||
                                            (papers[index - 1].course_code ?? "").trim() !==
                                                (paper.course_code ?? "").trim()) && (
                                            <TableRow className="bg-muted/60 hover:bg-muted/60">
                                                <TableCell
                                                    colSpan={7}
                                                    className="py-2 text-sm font-semibold"
                                                >
                                                    {subjectHeading(paper)}
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    <motion.tr
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        exit={{ opacity: 0, x: 20 }}
                                        transition={{
                                            duration: 0.3,
                                            delay: index * 0.05,
                                            ease: "easeOut",
                                        }}
                                        className="hover:bg-muted/30 transition-colors"
                                    >
                                        <TableCell className="font-mono text-sm">
                                            {paper.course_code ?? "—"}
                                        </TableCell>
                                        <TableCell className="font-medium">
                                            <div className="flex flex-col gap-1">
                                                <span className="break-words">{paper.file_name}</span>
                                                {paper.source ===
                                                    "contributed" && (
                                                    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                                                        <HeartHandshake className="h-2.5 w-2.5" />
                                                        {paper.contributor_name
                                                            ? `Contributed by ${paper.contributor_name}`
                                                            : "Contributed"}
                                                    </span>
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            {paper.department_code ?? "—"}
                                        </TableCell>
                                        <TableCell>
                                            {paper.academic_year}
                                        </TableCell>
                                        <TableCell>{paper.semester}</TableCell>
                                        <TableCell>{paper.exam_year}</TableCell>
                                        <TableCell className="text-right">
                                            <Button
                                                variant="default"
                                                size="sm"
                                                onClick={() =>
                                                    handleViewClick(paper)
                                                }
                                                className="bg-primary hover:bg-primary/90"
                                            >
                                                View
                                            </Button>
                                        </TableCell>
                                    </motion.tr>
                                    </Fragment>
                                ))
                            )}
                        </AnimatePresence>
                    </TableBody>
                </Table>
            </div>

            {/* Mobile Card View - Hidden on desktop */}
            <div className="md:hidden">
                <AnimatePresence>
                    {isLoading ? (
                        <motion.div
                            key="loading-mobile"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="text-center py-8 text-muted-foreground"
                        >
                            <div className="inline-flex items-center gap-2">
                                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                <span className="text-sm font-medium">
                                    Searching papers...
                                </span>
                            </div>
                        </motion.div>
                    ) : papers.length === 0 ? (
                        <motion.div
                            key="no-results-mobile"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            transition={{ duration: 0.2 }}
                            className="text-center py-8 text-muted-foreground"
                        >
                            No papers found matching the filters.
                        </motion.div>
                    ) : (
                        <div className="divide-y divide-border">
                            {papers.map((paper, index) => (
                                <Fragment key={paper.id}>
                                {grouped &&
                                    (index === 0 ||
                                        (papers[index - 1].course_code ?? "").trim() !==
                                            (paper.course_code ?? "").trim()) && (
                                        <div className="bg-muted/60 px-4 py-2 text-sm font-semibold">
                                            {subjectHeading(paper)}
                                        </div>
                                    )}
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -20 }}
                                    transition={{
                                        duration: 0.3,
                                        delay: index * 0.05,
                                        ease: "easeOut",
                                    }}
                                    className="p-4 hover:bg-muted/30 transition-colors"
                                >
                                    <div className="space-y-3">
                                        {/* Title and View Button */}
                                        <div className="flex flex-col space-y-2">
                                            <h3 className="break-words font-semibold text-base leading-tight sm:text-lg">
                                                {paper.file_name}
                                            </h3>
                                            {paper.source ===
                                                "contributed" && (
                                                <span className="inline-flex w-fit items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                                                    <HeartHandshake className="h-2.5 w-2.5" />
                                                    {paper.contributor_name
                                                        ? `Contributed by ${paper.contributor_name}`
                                                        : "Contributed"}
                                                </span>
                                            )}
                                            <Button
                                                variant="default"
                                                size="sm"
                                                onClick={() =>
                                                    handleViewClick(paper)
                                                }
                                                className="bg-primary hover:bg-primary/90 self-start"
                                                aria-label={`View ${paper.file_name} paper`}
                                            >
                                                View Paper
                                            </Button>
                                        </div>

                                        {/* Paper Details */}
                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                            <div>
                                                <span className="font-medium text-muted-foreground">
                                                    Subject Code:
                                                </span>
                                                <div className="font-mono mt-1">
                                                    {paper.course_code ?? "—"}
                                                </div>
                                            </div>
                                            <div>
                                                <span className="font-medium text-muted-foreground">
                                                    Department:
                                                </span>
                                                <div className="mt-1">
                                                    {paper.department_code ?? "—"}
                                                </div>
                                            </div>
                                            <div>
                                                <span className="font-medium text-muted-foreground">
                                                    Study Year:
                                                </span>
                                                <div className="mt-1">
                                                    {paper.academic_year}
                                                </div>
                                            </div>
                                            <div>
                                                <span className="font-medium text-muted-foreground">
                                                    Semester:
                                                </span>
                                                <div className="mt-1">
                                                    {paper.semester}
                                                </div>
                                            </div>
                                            <div className="col-span-2">
                                                <span className="font-medium text-muted-foreground">
                                                    Past Paper Year:
                                                </span>
                                                <div className="mt-1">
                                                    {paper.exam_year}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                                </Fragment>
                            ))}
                        </div>
                    )}
                </AnimatePresence>
            </div>
        </motion.div>
    );
}
