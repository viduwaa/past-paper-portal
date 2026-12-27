import { useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogTitle,
    DialogDescription,
    DialogHeader,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { batches, importLegacy, type Batch, type Grades } from "@/lib/gpa";
import type { useCalculator } from "./use-calculator";

export function RestoreDialog({
    calculator,
    program,
    name,
    grades,
    batch,
    legacyDraft = false,
}: {
    calculator: ReturnType<typeof useCalculator>;
    program: string;
    name: string;
    grades: Grades;
    batch?: Batch;
    legacyDraft?: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [target, setTarget] = useState<Batch>(batch ?? "21/22");
    const imported = batch ? { grades, review: [] } : importLegacy(program, target, grades);
    const overwrite = Object.keys(calculator.draft(program, target)).length > 0;
    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button
                    variant={legacyDraft ? "link" : "outline"}
                    size="sm"
                    className={legacyDraft ? "min-h-9 px-0 text-muted-foreground" : "min-h-9"}
                >
                    {legacyDraft ? "Review previous grades" : batch ? "Load" : "Import"}
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{batch ? "Load saved grades" : "Confirm your batch"}</DialogTitle>
                    <DialogDescription className="break-words">
                        {program} · {name}
                    </DialogDescription>
                </DialogHeader>
                {!batch && (
                    <>
                        <p className="text-sm">
                            These grades used the 2022 rules. Choose your batch to import a copy. The original
                            stays saved.
                        </p>
                        <fieldset className="flex gap-2">
                            <legend className="sr-only">Import into batch</legend>
                            {batches.map((b) => (
                                <label
                                    key={b}
                                    className="flex flex-1 items-center justify-center gap-1 rounded-md border min-h-11 cursor-pointer text-sm has-[:checked]:border-primary"
                                >
                                    <input
                                        type="radio"
                                        name="import-batch"
                                        checked={b === target}
                                        onChange={() => setTarget(b)}
                                    />
                                    {b}
                                </label>
                            ))}
                        </fieldset>
                    </>
                )}
                {imported.review.length > 0 && (
                    <div className="rounded-md bg-muted p-3 text-sm">
                        <strong>Re-enter these grades manually</strong>
                        <p>
                            The course code or grade is ambiguous for this batch. These entries will be
                            skipped.
                        </p>
                        <ul>
                            {imported.review.map((code) => (
                                <li key={code}>
                                    {code} · {grades[code]}
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
                <p className="text-sm">
                    {Object.keys(imported.grades).length} grades ready for {program} · {target}.
                </p>
                {overwrite && (
                    <p className="text-sm font-medium text-destructive">
                        This will replace the current draft for {program} · {target}. Save it first if you
                        want to keep it.
                    </p>
                )}
                <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                    <Button
                        disabled={!Object.keys(imported.grades).length}
                        onClick={() => {
                            calculator.restore(program, target, imported.grades);
                            setOpen(false);
                        }}
                    >
                        {overwrite ? "Replace draft" : batch ? "Load grades" : "Import copy"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
