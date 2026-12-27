import { expect, test } from "vitest";
import { calculate, creditGuide, curriculum, batches, importLegacy } from "./gpa";
import programs from "./subjectList";

const compulsory = {
    ICT: [16, 16, 16, 17, 12, 14, 11, 14],
    BPT: [21, 17, 15, 12, 19, 10, 19, 8],
    FDT: [21, 17, 13, 17, 16, 9, 10, 12],
    EET: [18, 21, 17, 13, 14, 7, 10, 6],
    MTT: [18, 21, 18, 15, 16, 7, 7, 11],
};

test("course rows reproduce every compulsory semester subtotal in the three handbooks", () => {
    for (const [dept, totals] of Object.entries(compulsory)) {
        expect(
            Object.values(programs[dept].semesters).map((rows) =>
                rows.reduce((n, s) => n + (s.type === "O" ? 0 : s.credits), 0),
            ),
            dept,
        ).toEqual(totals);
    }
});

test("each batch uses the handbook's compulsory GPA credits and retains all degree credits", () => {
    const targets: Record<string, number[]> = {
        ICT: [116, 104, 110],
        BPT: [121, 109, 115],
        FDT: [115, 103, 109],
        EET: [106, 94, 100],
        MTT: [113, 101, 107],
    };
    for (const batch of batches) {
        let count = 0;
        for (const [dept, [total, old, current]] of Object.entries(targets)) {
            const rows = curriculum(dept, batch);
            const subjects = Object.values(rows).flat();
            count += subjects.length;
            const grades = Object.fromEntries(
                subjects.filter((s) => s.type !== "O").map((s) => [s.id, s.passOnly ? "Pass" : "A"]),
            );
            expect(calculate(rows, grades, batch)).toMatchObject({
                total,
                compulsory: total,
                target: total,
                optional: 0,
                attempted: batch === "21/22" ? old : current,
                gpa: 4,
            });
        }
        expect(count).toBe(334);
    }
});

test("a later training pass earns credits but needs a letter grade for a complete GPA", () => {
    const rows = curriculum("ICT", "22/23");
    const grades = { "Y4S2:ICT 4609": "Pass", "Y1S1:ICT 1111": "D", "Y1S2:ENT 1302": "E" };
    expect(calculate(rows, grades, "22/23")).toMatchObject({
        incomplete: true,
        total: 7,
        attempted: 4,
        gpa: 0.325,
        semesters: { Y1S2: 0 },
    });
    expect(calculate(rows, { ...grades, "Y4S2:ICT 4609": "A" }, "22/23")).toMatchObject({
        incomplete: false,
        gpa: expect.closeTo(2.53),
    });
    expect(calculate(curriculum("ICT", "21/22"), grades, "21/22")).toMatchObject({
        incomplete: false,
        gpa: 0.25,
    });
});

test("legacy imports only transfer unambiguous compatible grades", () => {
    const original = {
        "EET 2204": "A",
        "EET 4818": "B",
        "CML 2205": "C",
        "EET 3607": "Pass",
        "EET 2203": "D+",
    };
    expect(importLegacy("EET", "23/24", original)).toEqual({
        grades: { "Y2S2:CML 2205": "C", "Y3S2:EET 3607": "Pass" },
        review: ["EET 2204", "EET 4818", "EET 2203"],
    });
    expect(original["EET 2204"]).toBe("A");
});

test("thirty graded credits at B plus a six-credit placement use the selected handbook", () => {
    const grades = {
        "Y1S1:ICT 1111": "B",
        "Y1S1:ICT 1202": "B",
        "Y1S1:ICT 1305": "B",
        "Y1S1:CMT 1301": "B",
        "Y1S1:CMT 1303": "B",
        "Y1S1:CML 1201": "B",
        "Y1S2:ICT 1207": "B",
        "Y1S2:ICT 1108": "B",
        "Y1S2:ICT 1209": "B",
        "Y1S2:ICT 1210": "B",
        "Y1S2:CMT 1307": "B",
        "Y1S2:CML 1203": "B",
        "Y1S2:CML 1204": "B",
        "Y2S1:ICT 2202": "B",
    };

    expect(
        calculate(curriculum("ICT", "21/22"), { ...grades, "Y4S2:ICT 4609": "Pass" }, "21/22"),
    ).toMatchObject({ gpa: 3, attempted: 30, total: 36 });
    expect(calculate(curriculum("ICT", "23/24"), { ...grades, "Y4S2:ICT 4609": "A" }, "23/24")).toMatchObject(
        { gpa: expect.closeTo(3.16667), attempted: 36, total: 36 },
    );
});

test("each EET project part carries four credits and CAD is distinct from measurements", () => {
    const rows = curriculum("EET", "21/22");
    const grades = { "Y4S1:EET 4818": "A", "Y4S2:EET 4818": "B", "Y2S1:EET 2207": "A", "Y2S2:EET 2204": "E" };
    expect(calculate(rows, grades, "21/22")).toMatchObject({
        total: 10,
        compulsory: 8,
        optional: 2,
        attempted: 12,
        gpa: 3,
        semesters: { Y4S1: 4, Y4S2: 3, Y2S1: 4, Y2S2: 0 },
    });
});

test("the guide splits compulsory credits by year and keeps offered electives separate", () => {
    const offered: Record<string, number> = { ICT: 36, BPT: 19, FDT: 23, EET: 73, MTT: 51 };
    for (const batch of batches) {
        for (const [dept, semesters] of Object.entries(compulsory)) {
            const { years, total, gap } = creditGuide(dept, batch);
            expect(years.flatMap((y) => y.semesters.map((s) => s.compulsory))).toEqual(semesters);
            expect(total.optional).toBe(offered[dept]);
            expect(total.nonGpa).toBe(batch === "21/22" ? 12 : 6);
            expect(gap).toBe(Math.max(0, 120 - semesters.reduce((a, b) => a + b)));
            for (const year of years) {
                expect(year.gpa + year.nonGpa).toBe(year.compulsory);
                expect(year.compulsory).toBe(year.semesters[0].compulsory + year.semesters[1].compulsory);
            }
        }
    }
});
