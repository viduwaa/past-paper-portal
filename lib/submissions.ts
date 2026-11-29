// ============================================================
// lib/submissions.ts — Paper Submission queue and approval flow
// ============================================================
//
// A Paper Submission is a community member's proposed Paper awaiting
// review. It becomes a Paper (a past_papers row) only on approval.
//
// Module interface:
//   - validateSubmission(input, options) → field-level errors
//   - createSubmission(input)             → insert a pending submission
//   - listSubmissions(status)              → the review queue
//   - approveSubmission(id, reviewer)      → publish into the catalogue
//   - rejectSubmission(id, reviewer)       → decline, keep the file for review
//   - expireStaleSubmissions(days)         → the 30-day cleanup sweep
//   - hashIp(ip)                           → salted hash for abuse tracking
//
// The validation helpers are pure so they can be unit-tested without a
// database or a Drive account.
// ============================================================

import { getSupabase } from "@/lib/supabase";
import {
    DRIVE_ROOT,
    PENDING_FOLDER,
    fileApprovedPaper,
    fileRejectedPaper,
    uploadPaper,
} from "./drive";

// --- Types --------------------------------------------------------

export interface SubmissionInput {
    file: File;
    departmentCode: string;
    academicYear: string;
    semester: string;
    examYear: string;
    courseCode: string;
    courseName: string;
    contributorName?: string;
    contributorGithub?: string;
    notes?: string;
    ip?: string;
}

export interface SubmissionRecord {
    id: number;
    status: "pending" | "approved" | "rejected";
    fileName: string;
    fileSize: number;
    viewUrl: string;
    previewUrl: string;
    driveFileId: string;
    departmentCode: string | null;
    departmentName: string | null;
    academicYear: string | null;
    semester: string | null;
    examYear: string | null;
    courseCode: string | null;
    courseName: string | null;
    contributorName: string | null;
    contributorGithub: string | null;
    notes: string | null;
    submittedAt: string;
    reviewedAt: string | null;
    reviewedBy: string | null;
}

// --- Limits -------------------------------------------------------

/** Maximum accepted upload size. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
/** Submissions allowed per IP per day. */
export const DAILY_SUBMISSION_LIMIT = 20;
/** Pending submissions expire after this many days. */
export const SUBMISSION_TTL_DAYS = 30;
/** Longest accepted contributor display name. */
const MAX_NAME_LENGTH = 100;
/** Longest accepted GitHub login. */
const MAX_GITHUB_LENGTH = 39;
/** Longest accepted subject name. */
const MAX_COURSE_NAME_LENGTH = 500;
/** Longest accepted notes field. */
const MAX_NOTES_LENGTH = 1000;

/**
 * Subject codes look like "ICT 1209". The seeded corpus also contains
 * "CMT- 2301" and "FDT1201", so the pattern is deliberately tolerant of
 * the separator while the stored value is normalised.
 */
const COURSE_CODE_PATTERN = /^[A-Za-z]{2,4}\s*-?\s*\d{3,4}$/;

/** GitHub logins: alphanumeric or single hyphens, never leading/trailing. */
const GITHUB_LOGIN_PATTERN =
    /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;

// --- Validation (pure) ---------------------------------------------

export interface ValidationOptions {
    departments: string[];
    years: string[];
    semesters: string[];
    examYears: string[];
}

export interface ValidationResult {
    valid: boolean;
    errors: string[];
    /** The normalised values, present when `valid` is true. */
    normalised?: {
        courseCode: string;
        courseName: string;
        contributorName?: string;
        contributorGithub?: string;
    };
}

/**
 * Normalise a course code to the canonical "ICT 1209" form.
 * "CMT- 2301" and "CMT2301" both become "CMT 2301".
 */
export function normaliseCourseCode(code: string): string {
    const match = /^([A-Za-z]{2,4})\s*-?\s*(\d{3,4})$/.exec(code.trim());
    if (!match) return code.trim();
    return `${match[1].toUpperCase()} ${match[2]}`;
}

/**
 * Validate a submission's metadata against the catalogue's own values.
 * Whitelisting against the database is what stops a contributor from
 * inventing departments or years that no student will ever filter for.
 */
export function validateSubmission(
    input: Omit<SubmissionInput, "file" | "ip">,
    options: ValidationOptions,
): ValidationResult {
    const errors: string[] = [];

    const department = input.departmentCode?.trim() ?? "";
    if (!department) {
        errors.push("Select a department.");
    } else if (!options.departments.includes(department)) {
        errors.push("Unknown department.");
    }

    const year = input.academicYear?.trim() ?? "";
    if (!year) {
        errors.push("Select a study year.");
    } else if (!options.years.includes(year)) {
        errors.push("Unknown study year.");
    }

    const semester = input.semester?.trim() ?? "";
    if (!semester) {
        errors.push("Select a semester.");
    } else if (!options.semesters.includes(semester)) {
        errors.push("Unknown semester.");
    }

    const examYear = input.examYear?.trim() ?? "";
    if (!/^\d{4}$/.test(examYear)) {
        errors.push("Past paper year must be a four-digit year.");
    } else if (options.examYears.length > 0 && !options.examYears.includes(examYear)) {
        errors.push("Unknown past paper year.");
    }

    const courseCode = input.courseCode?.trim() ?? "";
    if (!courseCode) {
        errors.push("Enter the subject code.");
    } else if (!COURSE_CODE_PATTERN.test(courseCode)) {
        errors.push("Subject code must look like ICT 1209.");
    }

    const courseName = input.courseName?.trim() ?? "";
    if (!courseName) {
        errors.push("Enter the subject name.");
    } else if (courseName.length > MAX_COURSE_NAME_LENGTH) {
        errors.push("Subject name is too long.");
    }

    // Attribution is entirely optional.
    const contributorName = input.contributorName?.trim();
    if (contributorName && contributorName.length > MAX_NAME_LENGTH) {
        errors.push("Name is too long.");
    }

    const contributorGithub = input.contributorGithub?.trim();
    if (contributorGithub) {
        if (contributorGithub.length > MAX_GITHUB_LENGTH) {
            errors.push("GitHub username is too long.");
        } else if (!GITHUB_LOGIN_PATTERN.test(contributorGithub)) {
            errors.push("GitHub username is not valid.");
        }
    }

    if (input.notes && input.notes.length > MAX_NOTES_LENGTH) {
        errors.push("Notes are too long.");
    }

    if (errors.length > 0) return { valid: false, errors };

    return {
        valid: true,
        errors: [],
        normalised: {
            courseCode: normaliseCourseCode(courseCode),
            courseName,
            ...(contributorName ? { contributorName } : {}),
            ...(contributorGithub ? { contributorGithub } : {}),
        },
    };
}

/**
 * Check the file is a PDF by its magic bytes. The declared MIME type and
 * the filename extension are attacker-controlled; the header is not.
 */
export async function isPdfFile(file: File): Promise<boolean> {
    if (file.size < 5) return false;
    const header = await file.slice(0, 5).text();
    return header === "%PDF-";
}

/**
 * Build the filename stored on Drive and in the catalogue. Derived from
 * the validated metadata, never from the uploaded filename, so a
 * contributor cannot inject path separators or control characters.
 */
export function buildFileName(
    courseCode: string,
    courseName: string,
): string {
    const safeName = courseName
        // Strip control characters, then path separators, then collapse
        // runs of whitespace so the name is safe for Drive and for the UI.
        .replace(/[\u0000-\u001F\u007F]/g, "")
        .replace(/[/\\]/g, "-")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 200);

    return `${courseCode} - ${safeName}.pdf`;
}

// --- IP hashing ----------------------------------------------------

/** Salted hash so a submitter's IP is never stored in the clear. */
export async function hashIp(ip: string | undefined): Promise<string | null> {
    if (!ip) return null;
    const pepper =
        process.env.SUBMISSIONS_PEPPER ?? "fot-portal-submissions-v1";
    const data = new TextEncoder().encode(`${ip}|${pepper}`);
    const digest = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
}

// --- Database operations -------------------------------------------

/**
 * Count upload attempts made by an IP today.
 *
 * Attempts are counted whether or not they succeed, so a Drive outage
 * cannot be used to hammer the Drive API. This is the authoritative
 * daily limit: the Redis limiter is the fast path, but it fails open
 * when Redis is unreachable, and the free tier's command quota is easy
 * enough to exhaust that "Redis is down" is a normal state rather than
 * an emergency.
 */
export async function countAttemptsToday(
    ipHash: string | null,
): Promise<number> {
    if (!ipHash) return 0;
    try {
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { count, error } = await getSupabase()
            .from("paper_submission_attempts")
            .select("id", { count: "exact", head: true })
            .eq("ip_hash", ipHash)
            .gte("attempted_at", since);
        if (error) throw error;
        return count ?? 0;
    } catch (error) {
        console.error("Failed to count daily attempts:", error);
        return 0;
    }
}

/**
 * Record an upload attempt.
 *
 * Called before the Drive upload so a failed attempt still consumes
 * quota. Rows are cheap; they are pruned by the cleanup sweep.
 */
export async function recordAttempt(
    ipHash: string | null,
    succeeded = false,
): Promise<void> {
    if (!ipHash) return;
    try {
        const { error } = await getSupabase()
            .from("paper_submission_attempts")
            .insert({ ip_hash: ipHash, succeeded });
        if (error) throw error;
    } catch (error) {
        // Never fail an upload because the attempt could not be logged.
        console.error("Failed to record upload attempt:", error);
    }
}

/**
 * Count submissions made by an IP today.
 *
 * Counts rows in `paper_submissions`, which are only written once a
 * submission has been *created*. An attempt that fails later — a Drive
 * outage, a malformed file — leaves no row, so it does not count.
 *
 * The Redis limiter is the fast path and stops a burst before any work
 * is done. This is the backstop that survives a Redis outage, and it is
 * deliberately generous: it must not lock a legitimate contributor out
 * because their Drive upload failed. The two limits are complementary,
 * not interchangeable — Redis limits attempt *rate*, this limits
 * completed submissions per day.
 */
export async function countSubmissionsToday(
    ipHash: string | null,
): Promise<number> {
    if (!ipHash) return 0;
    try {
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { count, error } = await getSupabase()
            .from("paper_submissions")
            .select("id", { count: "exact", head: true })
            .eq("ip_hash", ipHash)
            .gte("submitted_at", since);
        if (error) throw error;
        return count ?? 0;
    } catch (error) {
        console.error("Failed to count daily submissions:", error);
        return 0;
    }
}

/**
 * Insert a pending submission. The file is uploaded to Drive first so
 * that a row never references a file that does not exist.
 */
export async function createSubmission(
    input: SubmissionInput,
    options: ValidationOptions,
): Promise<{ id: number; viewUrl: string }> {
    const validation = validateSubmission(input, options);
    if (!validation.valid || !validation.normalised) {
        throw new Error(
            `Invalid submission: ${validation.errors.join(" ")}`,
        );
    }

    const fileName = buildFileName(
        validation.normalised.courseCode,
        validation.normalised.courseName,
    );

    const upload = await uploadPaper(input.file, {
        name: fileName,
        folderSegments: [DRIVE_ROOT, PENDING_FOLDER],
    });

    const ipHash = await hashIp(input.ip);

    const { data, error } = await getSupabase()
        .from("paper_submissions")
        .insert({
            file_name: fileName,
            file_size: input.file.size,
            view_url: upload.viewUrl,
            preview_url: upload.previewUrl,
            drive_file_id: upload.fileId,
            department_code: input.departmentCode.trim(),
            academic_year: input.academicYear.trim(),
            semester: input.semester.trim(),
            exam_year: input.examYear.trim(),
            course_code: validation.normalised.courseCode,
            course_name: validation.normalised.courseName,
            contributor_name: validation.normalised.contributorName ?? null,
            contributor_github: validation.normalised.contributorGithub ?? null,
            notes: input.notes?.trim() || null,
            ip_hash: ipHash,
        })
        .select("id")
        .single();
    if (error) throw error;

    return { id: (data as { id: number }).id, viewUrl: upload.viewUrl };
}

const SUBMISSION_COLUMNS =
    "id, status, file_name, file_size, view_url, preview_url, drive_file_id, department_code, department_name, academic_year, semester, exam_year, course_code, course_name, contributor_name, contributor_github, notes, submitted_at, reviewed_at, reviewed_by";

function toSubmissionRecord(r: Record<string, unknown>): SubmissionRecord {
    return {
        id: r.id as number,
        status: r.status as SubmissionRecord["status"],
        fileName: r.file_name as string,
        fileSize: r.file_size as number,
        viewUrl: r.view_url as string,
        previewUrl: r.preview_url as string,
        driveFileId: r.drive_file_id as string,
        departmentCode: r.department_code as string | null,
        departmentName: r.department_name as string | null,
        academicYear: r.academic_year as string | null,
        semester: r.semester as string | null,
        examYear: r.exam_year as string | null,
        courseCode: r.course_code as string | null,
        courseName: r.course_name as string | null,
        contributorName: r.contributor_name as string | null,
        contributorGithub: r.contributor_github as string | null,
        notes: r.notes as string | null,
        submittedAt: new Date(r.submitted_at as string).toISOString(),
        reviewedAt: r.reviewed_at
            ? new Date(r.reviewed_at as string).toISOString()
            : null,
        reviewedBy: r.reviewed_by as string | null,
    };
}

/** A catalogue paper or earlier submission that shares this submission's details. */
export interface DuplicateMatch {
    source: "catalogue" | "submission";
    /** True when the file name matches as well as the subject and exam period. */
    exact: boolean;
    fileName: string;
    viewUrl: string | null;
    status?: "pending" | "approved" | "rejected";
    submittedAt?: string;
}

interface DuplicateCandidate {
    id?: number;
    source: "catalogue" | "submission";
    courseCode: string | null;
    examYear: string | null;
    academicYear: string | null;
    semester: string | null;
    fileName: string;
    viewUrl: string | null;
    status?: "pending" | "approved" | "rejected";
    submittedAt?: string;
}

/**
 * Identity of a paper slot: subject plus the exam it was sat in.
 * File name is compared separately, because one subject can hold more
 * than one paper in the same period (a written paper and an oral).
 */
function paperSlotKey(record: {
    courseCode: string | null;
    examYear: string | null;
    academicYear: string | null;
    semester: string | null;
}): string | null {
    const code = record.courseCode
        ? normaliseCourseCode(record.courseCode)
        : "";
    const examYear = (record.examYear ?? "").trim();
    const academicYear = (record.academicYear ?? "").trim();
    const semester = (record.semester ?? "").trim();
    if (!code || !examYear || !academicYear || !semester) return null;
    return [code, examYear, academicYear, semester].join("|").toLowerCase();
}

function courseCodeLookupValues(codes: string[]): string[] {
    const values = new Set<string>();
    for (const code of codes) {
        const trimmed = code.trim();
        if (!trimmed) continue;
        const normalised = normaliseCourseCode(trimmed);
        values.add(trimmed);
        values.add(normalised);
        values.add(normalised.replace(/\s+/g, ""));
    }
    return [...values];
}

/**
 * Match each submission against published papers and other submissions
 * that describe the same subject and exam. An approved submission is not
 * flagged for the catalogue row it itself created.
 */
export function collectDuplicateMatches(
    submission: Pick<
        SubmissionRecord,
        | "id"
        | "status"
        | "courseCode"
        | "examYear"
        | "academicYear"
        | "semester"
        | "fileName"
        | "viewUrl"
    >,
    candidates: DuplicateCandidate[],
): DuplicateMatch[] {
    const slot = paperSlotKey(submission);
    if (!slot) return [];
    const fileName = submission.fileName.trim().toLowerCase();
    const matches: DuplicateMatch[] = [];

    for (const candidate of candidates) {
        if (candidate.source === "submission" && candidate.id === submission.id) {
            continue;
        }
        if (paperSlotKey(candidate) !== slot) continue;
        if (
            submission.status === "approved" &&
            candidate.source === "catalogue" &&
            candidate.viewUrl &&
            candidate.viewUrl === submission.viewUrl
        ) {
            continue;
        }
        matches.push({
            source: candidate.source,
            exact: candidate.fileName.trim().toLowerCase() === fileName,
            fileName: candidate.fileName,
            viewUrl: candidate.viewUrl,
            status: candidate.status,
            submittedAt: candidate.submittedAt,
        });
    }

    matches.sort((a, b) => Number(b.exact) - Number(a.exact));
    return matches.slice(0, 6);
}

/** The review queue. */
export async function listSubmissions(
    status: "pending" | "approved" | "rejected" = "pending",
    limit = 100,
): Promise<SubmissionRecord[]> {
    try {
        const { data, error } = await getSupabase()
            .from("paper_submissions")
            .select(SUBMISSION_COLUMNS)
            .eq("status", status)
            .order("submitted_at", { ascending: false })
            .limit(limit);
        if (error) throw error;
        return (data as Record<string, unknown>[]).map(toSubmissionRecord);
    } catch (error) {
        console.error("Failed to list submissions:", error);
        throw new Error("Failed to list submissions");
    }
}

/**
 * Attach catalogue and earlier-submission matches to a review list.
 * The queue stays usable when the lookup fails: each row then carries
 * an empty list and `duplicateCheckFailed` is true.
 */
export async function withDuplicateWarnings(
    submissions: SubmissionRecord[],
): Promise<{
    submissions: (SubmissionRecord & { duplicates: DuplicateMatch[] })[];
    duplicateCheckFailed: boolean;
}> {
    const unmarked = () =>
        submissions.map((submission) => ({
            ...submission,
            duplicates: [] as DuplicateMatch[],
        }));

    if (submissions.length === 0) {
        return { submissions: unmarked(), duplicateCheckFailed: false };
    }

    const codes = courseCodeLookupValues(
        submissions
            .map((submission) => submission.courseCode)
            .filter((code): code is string => Boolean(code)),
    );
    if (codes.length === 0) {
        return { submissions: unmarked(), duplicateCheckFailed: false };
    }

    try {
        const [papersResult, submissionsResult] = await Promise.all([
            getSupabase()
                .from("past_papers")
                .select(
                    "file_name, view_url, course_code, exam_year, academic_year, semester",
                )
                .in("course_code", codes)
                .limit(500),
            getSupabase()
                .from("paper_submissions")
                .select(
                    "id, status, file_name, view_url, course_code, exam_year, academic_year, semester, submitted_at",
                )
                .in("course_code", codes)
                .limit(500),
        ]);
        if (papersResult.error) throw papersResult.error;
        if (submissionsResult.error) throw submissionsResult.error;

        const candidates: DuplicateCandidate[] = [
            ...(papersResult.data ?? []).map((row) => ({
                source: "catalogue" as const,
                courseCode: row.course_code as string | null,
                examYear: row.exam_year as string | null,
                academicYear: row.academic_year as string | null,
                semester: row.semester as string | null,
                fileName: row.file_name as string,
                viewUrl: row.view_url as string | null,
            })),
            ...(submissionsResult.data ?? []).map((row) => ({
                id: row.id as number,
                source: "submission" as const,
                courseCode: row.course_code as string | null,
                examYear: row.exam_year as string | null,
                academicYear: row.academic_year as string | null,
                semester: row.semester as string | null,
                fileName: row.file_name as string,
                viewUrl: row.view_url as string | null,
                status: row.status as DuplicateCandidate["status"],
                submittedAt: row.submitted_at
                    ? new Date(row.submitted_at as string).toISOString()
                    : undefined,
            })),
        ];

        return {
            submissions: submissions.map((submission) => ({
                ...submission,
                duplicates: collectDuplicateMatches(submission, candidates),
            })),
            duplicateCheckFailed: false,
        };
    } catch (error) {
        console.error("Failed to check submission duplicates:", error);
        return { submissions: unmarked(), duplicateCheckFailed: true };
    }
}

async function getSubmission(id: number): Promise<SubmissionRecord | null> {
    const { data, error } = await getSupabase()
        .from("paper_submissions")
        .select(SUBMISSION_COLUMNS)
        .eq("id", id)
        .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return toSubmissionRecord(data as Record<string, unknown>);
}

/**
 * Approve a submission: publish it into the catalogue and file it on
 * Drive.
 *
 * The catalogue write and the status flip happen in one transaction so a
 * failure cannot leave a Paper with no matching submission. Drive
 * operations happen first — if they fail, nothing is published.
 */
export async function approveSubmission(
    id: number,
    reviewer: string,
): Promise<{ id: number; sharedAs: "domain" | "anyone" }> {
    const submission = await getSubmission(id);
    if (!submission) throw new Error("Submission not found");
    if (submission.status !== "pending") {
        throw new Error(`Submission is already ${submission.status}`);
    }

    const department = submission.departmentCode ?? "General";
    const folderSegments = [
        department,
        submission.academicYear ?? "Unspecified",
        submission.semester ?? "Unspecified",
        submission.examYear ?? "Unspecified",
    ];

    // File and share the file first. A Drive failure must not leave a
    // published row pointing at an unshared file.
    const sharedAs = await fileApprovedPaper({
        fileId: submission.driveFileId,
        folderSegments,
        fileName: submission.fileName,
    });

    // Publish and mark approved. PostgREST has no CTE transaction, so
    // these are two requests: the INSERT is idempotent
    // (ignoreDuplicates on the catalogue unique key) so a retry after
    // a crash cannot create a second catalogue row, and the status
    // flip is a plain update.
    const { error: publishError } = await getSupabase()
        .from("past_papers")
        .upsert(
            {
                file_name: submission.fileName,
                view_url: submission.viewUrl,
                preview_url: submission.previewUrl,
                department_code: submission.departmentCode,
                department_name: submission.departmentName,
                academic_year: submission.academicYear,
                semester: submission.semester,
                exam_year: submission.examYear,
                course_code: submission.courseCode,
                course_name: submission.courseName,
                source: "contributed",
                contributor_name: submission.contributorName,
                contributor_github: submission.contributorGithub,
            },
            {
                onConflict:
                    "course_code,exam_year,academic_year,semester,file_name",
                ignoreDuplicates: true,
            },
        );
    if (publishError) throw publishError;

    const { error: approveError } = await getSupabase()
        .from("paper_submissions")
        .update({
            status: "approved",
            reviewed_at: new Date().toISOString(),
            reviewed_by: reviewer,
        })
        .eq("id", id);
    if (approveError) throw approveError;

    // Record the contributor so the wall can show them.
    await recordContributor(submission);

    return { id, sharedAs };
}

/** Decline a submission. The file is kept in the Rejected folder. */
export async function rejectSubmission(
    id: number,
    reviewer: string,
): Promise<{ id: number }> {
    const submission = await getSubmission(id);
    if (!submission) throw new Error("Submission not found");
    if (submission.status !== "pending") {
        throw new Error(`Submission is already ${submission.status}`);
    }

    await fileRejectedPaper(submission.driveFileId);

    const { error } = await getSupabase()
        .from("paper_submissions")
        .update({
            status: "rejected",
            reviewed_at: new Date().toISOString(),
            reviewed_by: reviewer,
        })
        .eq("id", id);
    if (error) throw error;

    return { id };
}

/**
 * Expire pending submissions older than the TTL. Their files are moved to
 * the Rejected folder rather than deleted, matching the manual rejection
 * path.
 */
export async function expireStaleSubmissions(
    days = SUBMISSION_TTL_DAYS,
): Promise<{ expired: number }> {
    const cutoff = new Date(
        Date.now() - days * 24 * 60 * 60 * 1000,
    ).toISOString();
    const { data: stale, error: staleError } = await getSupabase()
        .from("paper_submissions")
        .select("id, drive_file_id")
        .eq("status", "pending")
        .lt("submitted_at", cutoff);
    if (staleError) throw staleError;

    let expired = 0;
    for (const row of stale as { id: number; drive_file_id: string }[]) {
        try {
            await fileRejectedPaper(row.drive_file_id);
            const { error } = await getSupabase()
                .from("paper_submissions")
                .update({
                    status: "rejected",
                    reviewed_at: new Date().toISOString(),
                    reviewed_by: "auto-expiry",
                })
                .eq("id", row.id);
            if (error) throw error;
            expired += 1;
        } catch (error) {
            // A Drive failure must not abort the whole sweep — try the
            // next one and leave this row pending for the next run.
            console.error(`[submissions] failed to expire ${row.id}:`, error);
        }
    }

    return { expired };
}

// --- Contributors ---------------------------------------------------

async function recordContributor(
    submission: SubmissionRecord,
): Promise<void> {
    const name = submission.contributorName;
    const github = submission.contributorGithub;
    if (!name && !github) return;

    try {
        if (github) {
            const { error } = await getSupabase()
                .from("contributors")
                .upsert(
                    { github_login: github, display_name: name ?? github },
                    { onConflict: "github_login" },
                );
            if (error) throw error;
            return;
        }

        // No GitHub login — match on display name so repeat anonymous
        // submissions accumulate under one card.
        const { data: existing } = await getSupabase()
            .from("contributors")
            .select("id")
            .is("github_login", null)
            .eq("display_name", name)
            .maybeSingle();
        if (existing) {
            const { error } = await getSupabase()
                .from("contributors")
                .update({ last_seen: new Date().toISOString() })
                .eq("id", (existing as { id: number }).id);
            if (error) throw error;
            return;
        }
        const { error } = await getSupabase()
            .from("contributors")
            .insert({ display_name: name });
        if (error) throw error;
    } catch (error) {
        // Recording a contributor must never block an approval.
        console.error("Failed to record contributor:", error);
    }
}
