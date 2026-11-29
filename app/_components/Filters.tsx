"use client";

import * as React from "react";
import { ChevronDown, ChevronsUpDown, Search } from "lucide-react";
import { motion } from "framer-motion";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Command,
    CommandGroup,
    CommandItem,
    CommandList,
} from "@/components/ui/command";
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";

// Department options based on study year
const departmentsByYear: Record<string, { value: string; label: string }[]> = {
    "1st Year": [
        { value: "ITT", label: "ITT" },
        { value: "BST", label: "BST" },
        { value: "ENT", label: "ENT" },
    ],
    "2nd Year": [
        { value: "ITT", label: "ITT" },
        { value: "EET", label: "EET" },
        { value: "MTT", label: "MTT" },
        { value: "BPT", label: "BPT" },
        { value: "FDT", label: "FDT" },
    ],
    "3rd Year": [
        { value: "ITT", label: "ITT" },
        { value: "EET", label: "EET" },
        { value: "MTT", label: "MTT" },
        { value: "BPT", label: "BPT" },
        { value: "FDT", label: "FDT" },
    ],
    "4th Year": [
        { value: "ITT", label: "ITT" },
        { value: "EET", label: "EET" },
        { value: "MTT", label: "MTT" },
        { value: "BPT", label: "BPT" },
        { value: "FDT", label: "FDT" },
    ],
};

// Newest first, generated rather than hardcoded so the current exam year is
// always offered. The catalogue has no 2026 paper yet, but a student should
// still be able to filter for one — and adding a paper should not also mean
// editing this list.
const FIRST_EXAM_YEAR = 2017;
const currentExamYear = new Date().getFullYear();
const pastPaperYears = Array.from(
    { length: currentExamYear - FIRST_EXAM_YEAR + 1 },
    (_, index) => String(currentExamYear - index),
);
const semesters = ["1st Semester", "2nd Semester"];

interface FiltersProps {
    onFilterChange: (filters: {
        department: string;
        studyYear: string;
        pastPaperYears: string[];
        semesters: string[];
        search: string;
    }) => void;
}

const STORAGE_KEY = "fot_paper_filters";

// Default filters
const DEFAULT_FILTERS = {
    department: "ITT",
    studyYear: "2nd Year",
    pastPaperYears: [] as string[],
    semesters: ["2nd Semester"] as string[],
    search: "",
};

export function Filters({ onFilterChange }: FiltersProps) {
    const [mounted, setMounted] = React.useState(false);
    const [department, setDepartment] = React.useState(
        DEFAULT_FILTERS.department,
    );
    const [studyYear, setStudyYear] = React.useState(DEFAULT_FILTERS.studyYear);
    const [selectedPastPaperYears, setSelectedPastPaperYears] = React.useState<
        string[]
    >(DEFAULT_FILTERS.pastPaperYears);
    const [selectedSemesters, setSelectedSemesters] = React.useState<string[]>(
        DEFAULT_FILTERS.semesters,
    );
    const [search, setSearch] = React.useState(DEFAULT_FILTERS.search);
    const [pastPaperYearOpen, setPastPaperYearOpen] = React.useState(false);
    const [semesterOpen, setSemesterOpen] = React.useState(false);
    const [advancedOpen, setAdvancedOpen] = React.useState(false);

    // Load from localStorage on mount
    React.useEffect(() => {
        setMounted(true);
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                setDepartment(parsed.department || DEFAULT_FILTERS.department);
                setStudyYear(parsed.studyYear || DEFAULT_FILTERS.studyYear);
                setSelectedPastPaperYears(
                    parsed.pastPaperYears || DEFAULT_FILTERS.pastPaperYears,
                );
                setSelectedSemesters(
                    parsed.semesters || DEFAULT_FILTERS.semesters,
                );
                setSearch(parsed.search || DEFAULT_FILTERS.search);
            } catch (error) {
                console.error("Failed to parse saved filters:", error);
            }
        }
    }, []);

    // Get available departments based on selected study year
    const availableDepartments =
        departmentsByYear[studyYear] || departmentsByYear["2nd Year"];

    // Save to localStorage and notify parent whenever filters change
    React.useEffect(() => {
        if (!mounted) return; // Don't save on initial mount

        const filters = {
            department,
            studyYear,
            pastPaperYears: selectedPastPaperYears,
            semesters: selectedSemesters,
            search,
        };

        // Save to localStorage
        localStorage.setItem(STORAGE_KEY, JSON.stringify(filters));

        // Notify parent component
        onFilterChange(filters);
    }, [
        department,
        studyYear,
        selectedPastPaperYears,
        selectedSemesters,
        search,
        onFilterChange,
        mounted,
    ]);

    // When study year changes, reset department if it's not valid for the new year
    React.useEffect(() => {
        if (!mounted) return;

        const validDepartments =
            departmentsByYear[studyYear]?.map((d) => d.value) || [];
        if (!validDepartments.includes(department)) {
            // Reset to first available department for that year
            setDepartment(validDepartments[0] || "ITT");
        }
    }, [studyYear, department, mounted]);

    const clearSearch = () => {
        // A typed search looks through the whole catalogue. Choosing an
        // advanced filter switches back to that grouped browse.
        setSearch("");
    };

    const togglePastPaperYear = (year: string) => {
        setSelectedPastPaperYears((prev) =>
            prev.includes(year)
                ? prev.filter((y) => y !== year)
                : [...prev, year],
        );
        clearSearch();
    };

    const toggleSemester = (semester: string) => {
        setSelectedSemesters((prev) =>
            prev.includes(semester)
                ? prev.filter((s) => s !== semester)
                : [...prev, semester],
        );
        clearSearch();
    };

    const handleSearchChange = (value: string) => {
        setSearch(value);
    };

    const handleDepartmentChange = (value: string) => {
        setDepartment(value);
        clearSearch();
    };

    const handleStudyYearChange = (value: string) => {
        setStudyYear(value);
        clearSearch();
    };

    const advancedSummary = [
        studyYear || "Any study year",
        selectedSemesters.length > 0
            ? selectedSemesters.join(", ")
            : "Any semester",
        selectedPastPaperYears.length > 0
            ? selectedPastPaperYears.join(", ")
            : "Any exam year",
        department || "Any department",
    ].join(" · ");

    return (
        <motion.div
            className="mb-8 flex flex-col gap-4 rounded-lg border bg-card p-4 shadow-sm sm:gap-6 sm:p-6"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
        >
            <div className="w-full">
                <label
                    htmlFor="paper-search"
                    className="mb-2 block text-sm font-semibold text-foreground"
                >
                    Search by subject name or code
                </label>
                <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        id="paper-search"
                        type="text"
                        placeholder="Database Systems, or ICT 1209"
                        value={search}
                        onChange={(e) => handleSearchChange(e.target.value)}
                        className="bg-background border-2 pl-9 hover:border-primary/50 transition-colors"
                    />
                </div>
                {search.trim() && (
                    <p className="mt-2 text-xs text-muted-foreground">
                        Searching every paper by name and code. Advanced
                        filters apply again when this box is empty.
                    </p>
                )}
            </div>

            <div>
                <button
                    type="button"
                    onClick={() => setAdvancedOpen((open) => !open)}
                    aria-expanded={advancedOpen}
                    className="flex w-full items-center justify-between gap-3 rounded-md px-1 py-1 text-left"
                >
                    <span>
                        <span className="block text-sm font-semibold">
                            Advanced filters
                        </span>
                        {!advancedOpen && (
                            <span className="mt-0.5 block text-xs text-muted-foreground">
                                {advancedSummary}
                            </span>
                        )}
                    </span>
                    <ChevronDown
                        className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${
                            advancedOpen ? "rotate-180" : ""
                        }`}
                    />
                </button>
            </div>

            {advancedOpen && (
            <>
            <div className="grid w-full grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4">
                <div className="min-w-0">
                    <label className="text-sm font-semibold mb-3 block text-foreground">
                        Study Year
                    </label>
                    <Select
                        value={studyYear}
                        onValueChange={handleStudyYearChange}
                    >
                        <SelectTrigger className="w-full bg-background border-2 hover:border-primary/50 transition-colors">
                            <SelectValue placeholder="Select study year" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem
                                value="1st Year"
                                className="cursor-pointer"
                            >
                                1st Year
                            </SelectItem>
                            <SelectItem
                                value="2nd Year"
                                className="cursor-pointer"
                            >
                                2nd Year
                            </SelectItem>
                            <SelectItem
                                value="3rd Year"
                                className="cursor-pointer"
                            >
                                3rd Year
                            </SelectItem>
                            <SelectItem
                                value="4th Year"
                                className="cursor-pointer"
                            >
                                4th Year
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <div className="min-w-0">
                    <label className="text-sm font-semibold mb-3 block text-foreground">
                        Semester
                    </label>
                    <Popover open={semesterOpen} onOpenChange={setSemesterOpen}>
                        <PopoverTrigger asChild>
                            <Button
                                variant="outline"
                                role="combobox"
                                aria-expanded={semesterOpen}
                                className="w-full min-w-0 justify-between overflow-hidden bg-background border-2 hover:border-primary/50 transition-colors"
                            >
                                <span className="truncate">
                                    {selectedSemesters.length > 0
                                        ? selectedSemesters.join(", ")
                                        : "Select semesters"}
                                </span>
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0 bg-card border-2">
                            <Command>
                                <CommandList>
                                    <CommandGroup>
                                        {semesters.map((semester) => (
                                            <CommandItem
                                                key={semester}
                                                onSelect={() =>
                                                    toggleSemester(semester)
                                                }
                                                className="flex items-center cursor-pointer hover:bg-muted p-2"
                                                onClick={() =>
                                                    toggleSemester(semester)
                                                }
                                            >
                                                <Checkbox
                                                    checked={selectedSemesters.includes(
                                                        semester,
                                                    )}
                                                    className="mr-3"
                                                />
                                                <span>{semester}</span>
                                            </CommandItem>
                                        ))}
                                    </CommandGroup>
                                </CommandList>
                            </Command>
                        </PopoverContent>
                    </Popover>
                </div>

                <div className="min-w-0">
                    <label className="text-sm font-semibold mb-3 block text-foreground">
                        Past Paper Year
                    </label>
                    <Popover
                        open={pastPaperYearOpen}
                        onOpenChange={setPastPaperYearOpen}
                    >
                        <PopoverTrigger asChild>
                            <Button
                                variant="outline"
                                role="combobox"
                                aria-expanded={pastPaperYearOpen}
                                className="w-full min-w-0 justify-between overflow-hidden bg-background border-2 hover:border-primary/50 transition-colors"
                            >
                                <span className="truncate">
                                    {selectedPastPaperYears.length > 0
                                        ? selectedPastPaperYears.join(", ")
                                        : "Select past paper years"}
                                </span>
                                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0 bg-card border-2">
                            <Command>
                                <CommandList>
                                    <CommandGroup>
                                        {pastPaperYears.map((year) => (
                                            <CommandItem
                                                key={year}
                                                onSelect={() =>
                                                    togglePastPaperYear(year)
                                                }
                                                className="flex items-center cursor-pointer hover:bg-muted p-2"
                                                onClick={() =>
                                                    togglePastPaperYear(year)
                                                }
                                            >
                                                <Checkbox
                                                    checked={selectedPastPaperYears.includes(
                                                        year,
                                                    )}
                                                    className="mr-3"
                                                />
                                                <span>{year}</span>
                                            </CommandItem>
                                        ))}
                                    </CommandGroup>
                                </CommandList>
                            </Command>
                        </PopoverContent>
                    </Popover>
                </div>

                <div className="min-w-0">
                    <label className="text-sm font-semibold mb-3 block text-foreground">
                        Department
                    </label>
                    <Select
                        value={department}
                        onValueChange={handleDepartmentChange}
                    >
                        <SelectTrigger className="w-full bg-background border-2 hover:border-primary/50 transition-colors">
                            <SelectValue placeholder="Select department" />
                        </SelectTrigger>
                        <SelectContent className="w-full">
                            {availableDepartments.map((dept) => (
                                <SelectItem
                                    key={dept.value}
                                    value={dept.value}
                                    className="cursor-pointer"
                                >
                                    {dept.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <p className="text-xs text-muted-foreground">
                These choices are saved on this browser. Results are grouped
                by subject.
            </p>
            </>
            )}
        </motion.div>
    );
}
