"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RotateCcw, TrendingUp, Award, BookOpen, Github, Save, Trash2, FileText } from "lucide-react";
import { WebsiteFeedback } from "../_components/WebsiteFeedback";
import programs from "@/lib/subjectList";

import { batches, gradeOptions, scale } from "@/lib/gpa";
import { useCalculator } from "./use-calculator";
import { CreditDialog, CreditMeter } from "./credit-dialog";
import { RestoreDialog } from "./restore-dialog";

const getGPAColor = (gpa: number) => {
    if (gpa >= 3.7) return "text-green-600 dark:text-green-400";
    if (gpa >= 3.3) return "text-blue-600 dark:text-blue-400";
    if (gpa >= 3.0) return "text-cyan-600 dark:text-cyan-400";
    if (gpa >= 2.0) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
};

const getGPALabel = (gpa: number) => {
    if (gpa >= 3.7) return "First Class";
    if (gpa >= 3.3) return "Second Class (Upper)";
    if (gpa >= 3.0) return "Second Class (Lower)";
    if (gpa >= 2.0) return "General";
    return "Not Eligible";
};

export default function GPACalculator() {
    const calculator = useCalculator();
    const [navHeight, setNavHeight] = useState(0);
    useEffect(() => {
        // The announcement can wrap or be dismissed while the bar is sticky.
        const nav = document.querySelector("nav");
        if (!nav) return;
        const observer = new ResizeObserver(() => setNavHeight(nav.offsetHeight));
        observer.observe(nav);
        return () => observer.disconnect();
    }, []);
    const { program, batch, grades, rows, results, profiles, reset, ready } = calculator;
    const { gpa, total, incomplete } = results;
    const [saveName, setSaveName] = useState("");
    const hasGrades = Object.keys(grades).length > 0;
    const values = batch && scale(batch);
    const creditProps = { program, results };
    const displayGpa = gpa === null ? "—" : gpa.toFixed(2);

    return (
        <div className="space-y-4 lg:space-y-6 relative">
            <header className="mx-auto w-full max-w-3xl space-y-5">
                <h2 className="text-balance text-center text-2xl font-bold tracking-tight sm:text-3xl">
                    GPA Calculator for RUSL FOT
                </h2>
                <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-x-6">
                    <fieldset disabled={!ready} className="min-w-0">
                        <legend className="mb-1.5 text-sm font-medium">Batch</legend>
                        <div className="grid grid-cols-3 rounded-lg bg-muted p-1">
                            {batches.map((b) => (
                                <label key={b} className="relative cursor-pointer">
                                    <input
                                        className="peer sr-only"
                                        type="radio"
                                        name="batch"
                                        checked={batch === b}
                                        onChange={() => calculator.select(program, b)}
                                        value={b}
                                    />
                                    <span className="flex min-h-9 items-center justify-center rounded-md text-sm font-medium tabular-nums text-muted-foreground hover:text-foreground peer-checked:bg-primary peer-checked:text-primary-foreground peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-ring">
                                        {b}
                                    </span>
                                </label>
                            ))}
                        </div>
                    </fieldset>
                    <div className="min-w-0">
                        <label htmlFor="department" className="mb-1.5 block text-sm font-medium">
                            Department
                        </label>
                        <Select
                            disabled={!ready}
                            value={program}
                            onValueChange={(dept) => calculator.select(dept, batch)}
                        >
                            <SelectTrigger
                                id="department"
                                className="w-full whitespace-normal text-left data-[size=default]:h-auto min-h-11"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {Object.entries(programs).map(([code, dept]) => (
                                    <SelectItem key={code} value={code}>
                                        {dept.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm md:col-span-2">
                        {batch ? (
                            <CreditDialog {...creditProps} batch={batch} header />
                        ) : (
                            <p className="text-muted-foreground">
                                Choose your batch to start entering grades.
                            </p>
                        )}
                        {Object.keys(calculator.legacy).length > 0 && (
                            <RestoreDialog
                                calculator={calculator}
                                program={program}
                                name="Previous draft"
                                grades={calculator.legacy}
                                legacyDraft
                            />
                        )}
                    </div>
                </div>
                {calculator.error && (
                    <p role="alert" className="text-sm text-destructive">
                        {calculator.error}
                    </p>
                )}
            </header>

            {/* Mobile Sticky GPA Bar */}
            <AnimatePresence>
                {batch && (
                    <motion.div
                        initial={{ opacity: 0, y: -50 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -50 }}
                        style={{ top: navHeight }}
                        className="sticky z-40 -mx-3 flex items-center justify-between border-b bg-background/95 px-3 py-2 shadow-md backdrop-blur-md sm:-mx-4 sm:px-4 sm:py-3 lg:hidden"
                    >
                        <div className="flex items-center gap-1.5 text-sm font-semibold tabular-nums flex-wrap">
                            <TrendingUp className="size-4" /> GPA {displayGpa}{" "}
                            {incomplete && <span className="text-xs">incomplete</span>}
                        </div>
                        <div className="flex items-center gap-1">
                            <CreditDialog {...creditProps} batch={batch} mobile />
                            <div className="h-6 w-[1px] bg-border" />
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => reset()}
                                className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 flex items-center gap-1"
                                title="Reset All"
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Reset</span>
                            </Button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <div className="grid lg:grid-cols-3 gap-4 sm:gap-6">
                {/* Main Calculator Section */}
                <div className={batch ? "lg:col-span-2 space-y-3 sm:space-y-4" : "hidden"}>
                    {/* All Semesters */}
                    {batch &&
                        Object.entries(rows).map(([semester, subjects], index) => {
                            const semesterGPA = results.semesters[semester];
                            return (
                                <motion.div
                                    key={program + batch + semester}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.1 + index * 0.05 }}
                                    className="bg-card border rounded-lg sm:rounded-xl p-3 sm:p-4 md:p-6 shadow-lg"
                                >
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-3 sm:mb-4 md:mb-6 gap-2 sm:gap-3">
                                        <h2 className="text-base sm:text-xl md:text-2xl font-semibold flex items-center space-x-1.5 sm:space-x-2">
                                            <BookOpen className="h-4 w-4 sm:h-5 sm:w-5 md:h-6 md:w-6 text-primary" />
                                            <span>{semester}</span>
                                        </h2>
                                        <div className="flex items-center gap-2 sm:gap-3">
                                            {semesterGPA !== null && (
                                                <div className="px-2 sm:px-3 md:px-4 py-1 sm:py-1.5 md:py-2 bg-primary/10 rounded-lg w-fit">
                                                    <span className="text-[10px] sm:text-xs md:text-sm text-muted-foreground">
                                                        Semester GPA:{" "}
                                                    </span>
                                                    <span
                                                        className={`text-sm sm:text-base md:text-lg font-bold ${getGPAColor(
                                                            semesterGPA,
                                                        )}`}
                                                    >
                                                        {semesterGPA.toFixed(2)}
                                                    </span>
                                                </div>
                                            )}
                                            {subjects.some((sub) => grades[sub.id]) && (
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => reset(semester)}
                                                    className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 h-8 px-2 text-xs flex items-center gap-1"
                                                    title="Reset Semester Grades"
                                                >
                                                    <RotateCcw className="h-3.5 w-3.5" />
                                                    <span className="hidden sm:inline">Reset</span>
                                                </Button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Subjects Table */}
                                    <div className="overflow-x-auto -mx-3 sm:-mx-4 md:mx-0">
                                        <div className="inline-block min-w-full align-middle">
                                            <table className="w-full table-auto">
                                                <thead className="bg-primary/5 sticky top-0">
                                                    <tr>
                                                        <th className="px-2 py-2 text-left text-[10px] sm:text-xs md:text-base font-semibold">
                                                            Code
                                                        </th>
                                                        <th className="px-2 py-2 text-left text-[10px] sm:text-xs md:text-base font-semibold">
                                                            Subject Name
                                                        </th>
                                                        <th className="px-2 py-2 text-center text-[10px] sm:text-xs md:text-base font-semibold">
                                                            Credits
                                                        </th>
                                                        <th className="px-2 py-2 text-center text-[10px] sm:text-xs md:text-base font-semibold">
                                                            Grade
                                                        </th>
                                                        <th className="hidden md:table-cell px-2 py-2 text-center text-xs md:text-base font-semibold">
                                                            Value
                                                        </th>
                                                        <th className="hidden md:table-cell px-2 py-2 text-center text-xs md:text-base font-semibold">
                                                            Points
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {subjects.map((subject) => {
                                                        const grade = grades[subject.id];
                                                        const value = values?.[grade];
                                                        return (
                                                            <tr
                                                                key={subject.id}
                                                                className="border-b hover:bg-muted/30 text-xs md:text-base"
                                                            >
                                                                <td className="px-2 py-2 font-mono font-medium">
                                                                    {subject.code}
                                                                </td>
                                                                <td className="px-2 py-2">
                                                                    {subject.name}
                                                                    {subject.passOnly && (
                                                                        <span className="block text-xs font-medium text-amber-700 dark:text-amber-400">
                                                                            Non-GPA
                                                                        </span>
                                                                    )}
                                                                    {subject.type === "O" && (
                                                                        <span className="block text-xs font-medium text-blue-700 dark:text-blue-400">
                                                                            Optional
                                                                        </span>
                                                                    )}
                                                                    {subject.type === "Training" &&
                                                                        !subject.passOnly && (
                                                                            <span className="block text-xs text-muted-foreground">
                                                                                Use your letter grade if
                                                                                available.
                                                                            </span>
                                                                        )}
                                                                    {subject.code === "EET 4818" && (
                                                                        <span className="block text-xs text-muted-foreground">
                                                                            Enter only the grade reported for{" "}
                                                                            {semester}.
                                                                        </span>
                                                                    )}
                                                                </td>
                                                                <td className="text-center">
                                                                    {subject.credits || "—"}
                                                                </td>
                                                                <td className="px-1 py-2 text-center">
                                                                    {subject.credits > 0 ? (
                                                                        <select
                                                                            aria-label={
                                                                                semester +
                                                                                " " +
                                                                                subject.code +
                                                                                " grade"
                                                                            }
                                                                            className="min-h-11 w-full min-w-16 max-w-24 rounded-md border bg-background px-1 sm:px-2 text-sm shadow-sm focus-visible:ring-2 focus-visible:ring-ring"
                                                                            value={grade ?? "None"}
                                                                            onChange={(event) =>
                                                                                calculator.updateGrade(
                                                                                    subject.id,
                                                                                    event.target.value,
                                                                                )
                                                                            }
                                                                        >
                                                                            <option value="None">—</option>
                                                                            {gradeOptions(subject, batch).map(
                                                                                (g) => (
                                                                                    <option key={g}>
                                                                                        {g}
                                                                                    </option>
                                                                                ),
                                                                            )}
                                                                        </select>
                                                                    ) : (
                                                                        "Y4S2"
                                                                    )}
                                                                </td>
                                                                <td className="hidden md:table-cell text-center tabular-nums">
                                                                    {value?.toFixed(1) ?? "—"}
                                                                </td>
                                                                <td className="hidden md:table-cell text-center font-semibold tabular-nums">
                                                                    {value !== undefined
                                                                        ? (value * subject.credits).toFixed(1)
                                                                        : "—"}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                </div>

                {/* Results Section */}
                <div
                    style={
                        {
                            top: navHeight + 12,
                            "--results-height": `calc(100dvh - ${navHeight + 24}px)`,
                        } as React.CSSProperties
                    }
                    className={
                        batch
                            ? "space-y-3 sm:space-y-4 lg:sticky lg:self-start lg:max-h-[var(--results-height)] lg:overflow-y-auto"
                            : "lg:col-span-3 mx-auto w-full max-w-lg space-y-4"
                    }
                >
                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="bg-gradient-to-br from-primary/5 via-primary/10 to-primary/5 border border-primary/20 rounded-lg sm:rounded-xl p-4 sm:p-6 shadow-lg"
                    >
                        <div className="flex items-center space-x-2 mb-4 sm:mb-6">
                            <Award className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                            <h2 className="text-xl sm:text-2xl font-semibold">Results</h2>
                        </div>

                        {!batch ? (
                            <p className="text-sm text-muted-foreground">
                                Choose a batch above or load a saved calculation.
                            </p>
                        ) : (
                            <div className="space-y-4">
                                <div
                                    className="text-center p-4 bg-card rounded-xl shadow-inner"
                                    aria-live="polite"
                                >
                                    <p className="text-xs text-muted-foreground uppercase tracking-wide">
                                        Overall GPA
                                    </p>
                                    <p
                                        className={
                                            "text-5xl font-bold tabular-nums my-2 " +
                                            (gpa === null ? "text-muted-foreground" : getGPAColor(gpa))
                                        }
                                    >
                                        {displayGpa}
                                    </p>
                                    {incomplete ? (
                                        <p className="text-sm font-semibold">
                                            Incomplete GPA · Enter your training letter grade to include it.
                                        </p>
                                    ) : gpa !== null ? (
                                        <p className={getGPAColor(gpa)}>{getGPALabel(gpa)}</p>
                                    ) : (
                                        <p className="text-sm text-muted-foreground">
                                            Enter a letter grade to calculate GPA.
                                        </p>
                                    )}
                                </div>
                                <div className="bg-card rounded-xl px-4 pt-4 pb-1">
                                    <CreditMeter label="Total credits" earned={total} target={120} />
                                    <CreditDialog {...creditProps} batch={batch} />
                                </div>
                                <details className="bg-card rounded-xl px-4 py-3 text-sm">
                                    <summary className="cursor-pointer font-medium">GPA scale</summary>
                                    <div className="p-3 sm:p-4 bg-card rounded-lg sm:rounded-xl space-y-2">
                                        <p className="text-xs sm:text-sm font-medium mb-2 sm:mb-3">
                                            Class estimates
                                        </p>
                                        <div className="space-y-1.5 sm:space-y-2 text-[10px] sm:text-xs">
                                            <div className="flex justify-between items-center">
                                                <span className="text-green-600 dark:text-green-400 font-medium">
                                                    3.7 - 4.0
                                                </span>
                                                <span className="text-muted-foreground">First Class</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-blue-600 dark:text-blue-400 font-medium">
                                                    3.3 - 3.69
                                                </span>
                                                <span className="text-muted-foreground">
                                                    Second Class (Upper)
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-cyan-600 dark:text-cyan-400 font-medium">
                                                    3.0 - 3.29
                                                </span>
                                                <span className="text-muted-foreground">
                                                    Second Class (Lower)
                                                </span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-yellow-600 dark:text-yellow-400 font-medium">
                                                    2.0 - 2.99
                                                </span>
                                                <span className="text-muted-foreground">General</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-red-600 dark:text-red-400 font-medium">
                                                    Below 2.0
                                                </span>
                                                <span className="text-muted-foreground">Not Eligible</span>
                                            </div>
                                        </div>
                                    </div>
                                </details>
                                {hasGrades && (
                                    <>
                                        <Button variant="outline" className="w-full" onClick={() => reset()}>
                                            <RotateCcw />
                                            Reset all grades
                                        </Button>
                                        {/* Save Profile Section */}
                                        <div className="border-t pt-4 mt-4 space-y-3">
                                            <p className="text-xs sm:text-sm font-semibold flex items-center gap-1.5 text-foreground">
                                                <Save className="h-3.5 w-3.5 text-primary" />
                                                <span>Save Calculation</span>
                                            </p>
                                            <div className="flex gap-2">
                                                <Input
                                                    aria-label="Profile name"
                                                    placeholder="e.g. My Y2S1 Target GPA"
                                                    value={saveName}
                                                    onChange={(e) => setSaveName(e.target.value)}
                                                    className="h-8 text-xs flex-1 dark:bg-muted/40 border-muted-foreground/20"
                                                />
                                                <Button
                                                    size="sm"
                                                    onClick={() => {
                                                        calculator.save(saveName);
                                                        setSaveName("");
                                                    }}
                                                    disabled={!saveName.trim()}
                                                    className="h-8 text-xs px-3"
                                                >
                                                    Save
                                                </Button>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                    </motion.div>

                    {/* Saved Profiles Section */}
                    {profiles.length > 0 && (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-card border rounded-lg sm:rounded-xl p-4 sm:p-5 shadow-lg space-y-4"
                        >
                            <h3 className="text-base font-semibold flex items-center space-x-2 border-b pb-2">
                                <FileText className="h-4 w-4 text-primary" />
                                <span>Saved GPA Profiles Locally</span>
                            </h3>
                            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                                {profiles.map((calc) => (
                                    <div
                                        key={calc.id}
                                        className="p-3 bg-muted/20 border rounded-lg hover:bg-muted/45 transition-all flex items-center justify-between gap-3 text-xs"
                                    >
                                        <div className="space-y-1 min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <span
                                                    className="font-semibold text-foreground truncate max-w-[120px] sm:max-w-full block"
                                                    title={calc.name}
                                                >
                                                    {calc.name}
                                                </span>
                                                <span className="text-[9px] px-1 py-0.5 bg-primary/10 text-primary font-medium rounded shrink-0">
                                                    {calc.program} · {calc.batch ?? "Previous rules"}
                                                </span>
                                            </div>
                                            <div className="text-muted-foreground flex gap-1.5 flex-wrap items-center">
                                                <span>
                                                    GPA:{" "}
                                                    <strong>
                                                        {calc.gpa?.toFixed(2) ?? "—"}
                                                        {calc.incomplete ? " (incomplete)" : ""}
                                                    </strong>
                                                </span>
                                                <span className="opacity-40">•</span>
                                                <span>
                                                    Credits:{" "}
                                                    <strong className="text-foreground">
                                                        {calc.credits}
                                                    </strong>
                                                </span>
                                            </div>
                                            <div className="text-[9px] text-muted-foreground/70">
                                                {new Date(calc.timestamp).toLocaleDateString(undefined, {
                                                    month: "short",
                                                    day: "numeric",
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                })}
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <RestoreDialog calculator={calculator} {...calc} />
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                aria-label={"Delete " + calc.name}
                                                onClick={() => calculator.remove(calc.id)}
                                                className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </motion.div>
                    )}
                </div>
            </div>

            {/* Tips Section */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="mt-6 sm:mt-8 bg-card border rounded-lg sm:rounded-xl p-4 sm:p-6 shadow-lg"
            >
                <h3 className="text-base sm:text-lg font-semibold mb-3 sm:mb-4 flex items-center space-x-2">
                    <Award className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                    <span>How to Use</span>
                </h3>
                <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4 text-xs sm:text-sm text-muted-foreground">
                    <div className="bg-muted/20 rounded-lg p-3 sm:p-4">
                        <p className="font-medium text-foreground mb-1 sm:mb-2">1. Choose your batch</p>
                        <p>Choose your batch and department. Each combination has its own grades.</p>
                    </div>
                    <div className="bg-muted/20 rounded-lg p-3 sm:p-4">
                        <p className="font-medium text-foreground mb-1 sm:mb-2">2. Enter Grades</p>
                        <p>Select grades for each subject. Non-GPA subjects are excluded automatically.</p>
                    </div>
                    <div className="bg-muted/20 rounded-lg p-3 sm:p-4">
                        <p className="font-medium text-foreground mb-1 sm:mb-2">3. View Results</p>
                        <p>Open the credit breakdown to see your compulsory and optional credits.</p>
                    </div>
                </div>
            </motion.div>

            <motion.div
                className="text-center mt-12 p-6 bg-muted/50 rounded-lg border"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.8 }}
            >
                <h3 className="text-lg font-semibold mb-2">Contribute to This Project</h3>
                <p className="text-muted-foreground mb-4">
                    If you like to contribute to this project by adding missing papers, Please contact or
                    create a PR in Github repo.
                </p>
                <div className="flex justify-center items-center gap-4">
                    <a
                        href="https://github.com/viduwaa/past-paper-portal"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors px-4 py-2 rounded-md hover:bg-muted"
                        aria-label="GitHub Repository"
                    >
                        <Github className="h-5 w-5" />
                        View Repository
                    </a>
                </div>
                <p className="text-sm text-muted-foreground mt-4">Created by viduwa@21/22</p>
                <WebsiteFeedback />
            </motion.div>
        </div>
    );
}
