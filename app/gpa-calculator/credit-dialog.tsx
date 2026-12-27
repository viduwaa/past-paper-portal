import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { useState } from "react";
import programs from "@/lib/subjectList";
import { creditGuide, type Batch, type calculate } from "@/lib/gpa";
import { ChevronRight, BookOpen, ExternalLink } from "lucide-react";

type Results = ReturnType<typeof calculate>;

export function CreditMeter({ label, earned, target }: { label: string; earned: number; target: number }) {
    return (
        <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium">{label}</span>
                <span className="tabular-nums font-semibold">
                    {earned} <span className="text-muted-foreground">/ {target}</span>
                </span>
            </div>
            <div
                role="progressbar"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={target}
                aria-valuenow={Math.min(earned, target)}
                aria-valuetext={earned + " earned, target " + target}
                className="h-2 rounded-full overflow-hidden bg-primary/10"
            >
                <div
                    className={earned >= target ? "h-full bg-emerald-600" : "h-full rounded-full bg-primary"}
                    style={{ width: Math.min(100, (100 * earned) / target) + "%" }}
                />
            </div>
        </div>
    );
}

export function CreditDialog({
    program,
    batch,
    results,
    mobile = false,
    header = false,
}: {
    program: string;
    batch: Batch;
    results: Results;
    mobile?: boolean;
    header?: boolean;
}) {
    const { total, compulsory, optional, target } = results;
    return (
        <Dialog>
            <DialogTrigger asChild>
                {header ? (
                    <button className="flex min-h-9 items-center gap-2 text-sm font-medium hover:underline underline-offset-4">
                        <BookOpen className="size-4" aria-hidden />
                        Credit breakdown
                        <span className="hidden sm:inline font-normal text-muted-foreground">
                            · 20{batch.slice(-2)} handbook
                        </span>
                    </button>
                ) : (
                    <button className="flex min-h-11 w-full items-center justify-center gap-1 text-sm font-medium rounded-md hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                        {mobile ? (
                            <span className="text-xs tabular-nums">{total} / 120 credits</span>
                        ) : (
                            "View credit breakdown"
                        )}
                        <ChevronRight className="size-4" aria-hidden />
                    </button>
                )}
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-2xl [&>button]:size-11 [&>button]:grid [&>button]:place-items-center [&>button]:top-1 [&>button]:right-1">
                <DialogHeader className="border-b text-left pl-4 pr-12 py-4 sm:pl-6">
                    <DialogTitle>Credit breakdown</DialogTitle>
                    <DialogDescription>
                        {program} · Batch {batch} · 20{batch.slice(-2)} handbook
                    </DialogDescription>
                </DialogHeader>
                <div className="min-w-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-6 text-sm">
                    <section className="rounded-xl bg-muted/60 p-4 space-y-3">
                        <h3 className="font-semibold">{program} progress</h3>
                        <div className="grid sm:grid-cols-2 gap-4 sm:gap-6">
                            <CreditMeter label="Total credits earned" earned={total} target={120} />
                            <CreditMeter label="Compulsory credits" earned={compulsory} target={target} />
                        </div>
                        <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-muted-foreground">
                            <span>
                                Optional credits earned{" "}
                                <strong className="text-foreground">{optional}</strong>
                            </span>
                            <span>{target - compulsory} compulsory credits remaining</span>
                        </div>
                    </section>
                    <DepartmentGuide program={program} batch={batch} />
                </div>
            </DialogContent>
        </Dialog>
    );
}

function DepartmentGuide({ program, batch }: { program: string; batch: Batch }) {
    const [dept, setDept] = useState(program);
    const [expanded, setExpanded] = useState(false);
    const { years, total, gap } = creditGuide(dept, batch);
    const old = batch === "21/22";
    return (
        <section className="space-y-4">
            <div>
                <h3 className="text-base font-semibold">Credits by year</h3>
                <p className="text-muted-foreground">Browse departments without changing your calculator.</p>
            </div>
            <div
                role="group"
                aria-label="Browse departments"
                className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,2.5rem),1fr))] gap-1 rounded-lg bg-muted p-1"
            >
                {Object.keys(programs).map((code) => (
                    <button
                        key={code}
                        aria-pressed={code === dept}
                        onClick={() => setDept(code)}
                        className="min-h-10 rounded-md font-medium text-xs sm:text-sm hover:bg-background/70 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                    >
                        {code}
                    </button>
                ))}
            </div>
            <div aria-live="polite" className="space-y-1">
                <h4 className="font-semibold">{programs[dept].name}</h4>
                <p>
                    {gap ? (
                        <>
                            After all <strong>{total.compulsory} compulsory credits</strong>, you need at
                            least <strong>{gap} more credits</strong> to reach 120.
                        </>
                    ) : (
                        <>
                            All <strong>{total.compulsory} compulsory credits</strong> are required, even
                            after reaching the 120-credit minimum.
                        </>
                    )}
                </p>
            </div>
            <div>
                <div className="overflow-x-auto">
                    <table className="w-full whitespace-nowrap [&_th:not(:first-child)]:pl-2 text-right text-xs sm:text-sm tabular-nums [&_th]:font-medium [&_th]:py-2 [&_th:first-child]:text-left">
                        <caption className="sr-only">
                            {dept} credits for {batch}. GPA and non-GPA columns split the compulsory credits.
                        </caption>
                        <thead className="border-b text-muted-foreground">
                            <tr>
                                <th scope="col">Year</th>
                                <th scope="col">Required</th>
                                <th scope="col">GPA</th>
                                <th scope="col">Non-GPA</th>
                                <th scope="col">Optional</th>
                            </tr>
                        </thead>
                        {years.map((row) => (
                            <tbody key={row.year} className="border-b">
                                <tr>
                                    <th scope="row">Year {row.year}</th>
                                    <CreditCells row={row} />
                                </tr>
                                {expanded &&
                                    row.semesters.map((sem, i) => (
                                        <tr key={i} className="text-muted-foreground bg-muted/40">
                                            <th scope="row">Sem {i + 1}</th>
                                            <CreditCells row={sem} />
                                        </tr>
                                    ))}
                            </tbody>
                        ))}
                        <tfoot className="font-semibold">
                            <tr>
                                <th scope="row">Total</th>
                                <CreditCells row={total} />
                            </tr>
                        </tfoot>
                    </table>
                </div>
                <button
                    className="min-h-10 font-medium underline underline-offset-4"
                    aria-expanded={expanded}
                    onClick={() => setExpanded(!expanded)}
                >
                    {expanded ? "Hide semesters" : "Show semesters"}
                </button>
            </div>
            <div className="space-y-3 border-t pt-4 text-muted-foreground leading-relaxed [&_strong]:text-foreground">
                <h4 className="font-semibold text-foreground">How to read the credits</h4>
                <p>
                    <strong>Required</strong> means compulsory. For {dept}, {total.gpa} credits count toward
                    GPA and {total.nonGpa} count only toward the degree. Communication Skills I–III account
                    for six non-GPA credits.
                </p>
                <p>
                    <strong>Industrial training</strong> carries six compulsory credits.{" "}
                    {old
                        ? "For 21/22, a pass earns degree credits without affecting GPA."
                        : "For this batch, training counts toward GPA. A pass earns credits, but the calculator needs a letter grade to finish the GPA."}
                </p>
                <p>
                    <strong>Optional</strong> shows all elective credits listed in the handbook. You only earn
                    credits for courses you pass. Elective grades affect GPA, and electives cannot replace
                    compulsory courses.
                </p>
                {(dept === "EET" || dept === "MTT") && (
                    <p>
                        <strong>Engineering requirements</strong> include at least {old ? 18 : 33} credits in
                        mathematics, basic sciences and computing, 72 in engineering and {old ? 18 : 15} in
                        complementary studies. These credits count within the degree total.
                    </p>
                )}
                {dept === "MTT" && <p>Take at least one of MTT 4303, MTT 4305 or MTT 4307.</p>}
                <p>
                    Check the 20{batch.slice(-2)} handbook for all degree requirements. Reaching 120 credits
                    alone does not confirm eligibility.
                </p>
                <a
                    href="https://fot.rjt.ac.lk/student-handbooks/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center gap-2 font-medium text-foreground underline underline-offset-4 hover:text-primary"
                >
                    View FOT student handbooks
                    <ExternalLink className="size-4 shrink-0" aria-hidden />
                    <span className="sr-only">(opens in a new tab)</span>
                </a>
            </div>
        </section>
    );
}

function CreditCells({ row }: { row: ReturnType<typeof creditGuide>["total"] }) {
    return (
        <>
            <td className="font-semibold">{row.compulsory}</td>
            <td>{row.gpa}</td>
            <td>{row.nonGpa}</td>
            <td>{row.optional}</td>
        </>
    );
}
