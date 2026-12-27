import { useEffect, useMemo, useState } from "react";
import programs from "@/lib/subjectList";
import { type Batch, type Grades, batches, calculate, curriculum } from "@/lib/gpa";

export interface Profile {
    id: string;
    name: string;
    program: string;
    batch?: Batch;
    timestamp: number;
    grades: Grades;
    gpa: number | null;
    credits: number;
    incomplete?: boolean;
}

const draftKey = (program: string, batch: Batch) => `gpa-draft-${program}-${batch}`;
const profilesKey = "gpa-saved-calculations";
const validProgram = (value: string) => Object.hasOwn(programs, value);
function readGrades(key: string): Grades {
    const value = JSON.parse(localStorage.getItem(key) ?? "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

export function useCalculator() {
    const [program, setProgram] = useState("ICT");
    const [batch, setBatch] = useState<Batch>();
    const [drafts, setDrafts] = useState<Record<string, Grades>>({});
    const [profiles, setProfiles] = useState<Profile[]>([]);
    const [legacy, setLegacy] = useState<Record<string, Grades>>({});
    const [error, setError] = useState("");
    const [ready, setReady] = useState(false);

    useEffect(() => {
        try {
            const selected = localStorage.getItem("gpa-selected-program") ?? "";
            if (validProgram(selected)) setProgram(selected);
            setBatch(batches.find((b) => b === localStorage.getItem("gpa-batch")));
            const saved = JSON.parse(localStorage.getItem(profilesKey) ?? "[]");
            if (!Array.isArray(saved)) throw new Error();
            setProfiles(saved);
            const previous: Record<string, Grades> = {};
            const current: Record<string, Grades> = {};
            for (const dept of Object.keys(programs)) {
                previous[dept] = readGrades("gpa-subject-grades-" + dept);
                for (const b of batches) {
                    const key = draftKey(dept, b);
                    current[key] = readGrades(key);
                }
            }
            setDrafts(current);
            setLegacy(previous);
        } catch {
            setError("Could not read browser storage. Changes will stay in this tab only.");
        }
        setReady(true);
    }, []);

    function persist(key: string, value: string) {
        if (error) return;
        try {
            localStorage.setItem(key, value);
        } catch {
            setError("Could not save in this browser. Changes will stay in this tab only.");
        }
    }

    function select(dept: string, next?: Batch) {
        setProgram(dept);
        setBatch(next);
        persist("gpa-selected-program", dept);
        if (next) persist("gpa-batch", next);
    }

    const rows = useMemo(() => curriculum(program, batch ?? "21/22"), [program, batch]);
    function draft(dept: string, b: Batch) {
        return drafts[draftKey(dept, b)] ?? {};
    }
    const grades = batch ? draft(program, batch) : {};
    const results = calculate(rows, grades, batch ?? "21/22");

    function replace(next: Grades, dept = program, b = batch) {
        if (!b) return;
        const key = draftKey(dept, b);
        setDrafts((prev) => ({ ...prev, [key]: next }));
        persist(key, JSON.stringify(next));
    }

    function updateGrade(id: string, grade: string) {
        const next = { ...grades };
        if (grade === "None") delete next[id];
        else next[id] = grade;
        replace(next);
    }

    function reset(semester?: string) {
        const next = { ...grades };
        if (semester) for (const row of rows[semester]) delete next[row.id];
        replace(semester ? next : {});
    }

    function storeProfiles(next: Profile[]) {
        setProfiles(next);
        persist(profilesKey, JSON.stringify(next));
    }

    function save(name: string) {
        if (!batch || !name.trim()) return;
        storeProfiles([
            {
                id: crypto.randomUUID(),
                name: name.trim(),
                program,
                batch,
                grades,
                timestamp: Date.now(),
                gpa: results.gpa,
                credits: results.total,
                incomplete: results.incomplete,
            },
            ...profiles,
        ]);
    }

    function restore(dept: string, b: Batch, next: Grades) {
        select(dept, b);
        replace(next, dept, b);
    }

    return {
        program,
        batch,
        ready,
        select,
        rows,
        grades,
        results,
        updateGrade,
        reset,
        save,
        restore,
        draft,
        profiles,
        remove: (id: string) => storeProfiles(profiles.filter((p) => p.id !== id)),
        legacy: legacy[program] ?? {},
        error,
    };
}
