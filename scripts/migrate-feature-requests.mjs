// Adds the public request-board columns on the database the site reads.
// Run: node --env-file=.env scripts/migrate-feature-requests.mjs
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const here = dirname(fileURLToPath(import.meta.url));
const migration = await readFile(
    join(here, "migrate-feature-requests.sql"),
    "utf8",
);

function supabaseBase() {
    const raw = process.env.SUPABASE_URL;
    if (!raw) return null;
    return raw.replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
}

async function applyViaSupabase() {
    const base = supabaseBase();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!base || !key) return false;

    const response = await fetch(`${base}/pg/query`, {
        method: "POST",
        headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: migration }),
    });

    if (response.status === 404) return false;
    if (!response.ok) {
        const detail = (await response.text()).slice(0, 400);
        throw new Error(
            `Supabase SQL endpoint answered ${response.status}: ${detail}`,
        );
    }
    console.log("Applied feature_requests columns through Supabase.");
    return true;
}

async function applyViaPostgres() {
    if (!process.env.POSTGRES_URL) {
        throw new Error(
            "Could not reach Supabase /pg/query, and POSTGRES_URL is not set.",
        );
    }
    const sql = postgres(process.env.POSTGRES_URL, { max: 1 });
    try {
        await sql.unsafe(migration);
        console.log("Applied feature_requests columns through POSTGRES_URL.");
    } finally {
        await sql.end();
    }
}

try {
    const applied = await applyViaSupabase();
    if (!applied) await applyViaPostgres();
} catch (error) {
    console.error("Migration FAILED:");
    console.error(error.message);
    process.exitCode = 1;
}
