import programs, { type Subject } from "./subjectList";

export const batches = ["21/22", "22/23", "23/24"] as const;
export type Batch = (typeof batches)[number];
export type Grades = Record<string, string>;
export type Course = Subject & { id: string; passOnly: boolean };
type Curriculum = Record<string, Course[]>;

export function curriculum(program: string, batch: Batch): Curriculum {
    return Object.fromEntries(
        Object.entries(programs[program].semesters).map(([semester, rows]) => [
            semester,
            rows.map((s) => ({
                ...s,
                id: semester + ":" + s.code,
                passOnly: s.type === "Non GPA" || (s.type === "Training" && batch === "21/22"),
            })),
        ]),
    );
}

export function scale(batch: Batch): Record<string, number> {
    return {
        "A+": 4,
        A: 4,
        "A-": 3.7,
        "B+": 3.3,
        B: 3,
        "B-": 2.7,
        "C+": 2.3,
        C: 2,
        "C-": 1.7,
        ...(batch === "21/22" ? { "D+": 1.3, D: 1 } : { D: 1.3 }),
        E: 0,
    };
}

export function gradeOptions(course: Course, batch: Batch) {
    if (!course.credits) return [];
    if (course.passOnly) return ["Pass", "Fail"];
    const letters = Object.keys(scale(batch));
    return course.type === "Training" ? [...letters, "Pass", "Fail"] : letters;
}

export function calculate(rows: Curriculum, grades: Grades, batch: Batch) {
    let incomplete = false;
    const values = scale(batch);
    const semesters: Record<string, number | null> = {};
    let target = 0,
        compulsory = 0,
        optional = 0,
        attempted = 0,
        points = 0;
    for (const [semester, courses] of Object.entries(rows)) {
        let credits = 0,
            weighted = 0;
        for (const course of courses) {
            const grade = grades[course.id];
            if (course.type !== "O") target += course.credits;
            if (!grade || !gradeOptions(course, batch).includes(grade)) continue;
            const value = course.passOnly ? undefined : values[grade];
            if (!course.passOnly && value === undefined) incomplete = true;
            if (typeof value === "number") {
                credits += course.credits;
                weighted += course.credits * value;
            }
            if (grade === "Pass" || (value !== undefined && value > 0)) {
                if (course.type === "O") optional += course.credits;
                else compulsory += course.credits;
            }
        }
        semesters[semester] = credits ? weighted / credits : null;
        attempted += credits;
        points += weighted;
    }
    return {
        semesters,
        incomplete,
        target,
        compulsory,
        optional,
        total: compulsory + optional,
        attempted,
        gpa: attempted ? points / attempted : null,
    };
}

export function importLegacy(program: string, batch: Batch, old: Grades) {
    const courses = Object.values(curriculum(program, batch)).flat();
    const grades: Grades = {};
    const review: string[] = [];
    for (const [code, grade] of Object.entries(old)) {
        if (!grade || grade === "None") continue;
        const matches = courses.filter((s) => s.code === code);
        // The old EET catalogue used the same code for CAD and Measurements.
        if (
            (program === "EET" && code === "EET 2204") ||
            matches.length !== 1 ||
            !gradeOptions(matches[0], batch).includes(grade)
        ) {
            review.push(code);
        } else grades[matches[0].id] = grade;
    }
    return { grades, review };
}
export function creditGuide(program: string, batch: Batch) {
    const rows = curriculum(program, batch);
    function summarize(courses: Course[]) {
        let compulsory = 0,
            optional = 0,
            nonGpa = 0;
        for (const course of courses) {
            if (course.type === "O") optional += course.credits;
            else {
                compulsory += course.credits;
                if (course.passOnly) nonGpa += course.credits;
            }
        }
        return { compulsory, optional, nonGpa, gpa: compulsory - nonGpa };
    }
    const years = [1, 2, 3, 4].map((year) => {
        const semesters = [rows[`Y${year}S1`], rows[`Y${year}S2`]];
        return { year, semesters: semesters.map(summarize), ...summarize(semesters.flat()) };
    });
    const total = summarize(Object.values(rows).flat());
    return { years, total, gap: Math.max(0, 120 - total.compulsory) };
}
