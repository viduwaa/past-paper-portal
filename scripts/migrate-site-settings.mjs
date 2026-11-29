// Creates site_settings on the database the site actually reads.
// Run: node --env-file=.env scripts/migrate-site-settings.mjs
//
// The app talks to Postgres through Supabase PostgREST, not through
// POSTGRES_URL. This script sends the SQL to Supabase's pg-meta
// endpoint (/pg/query), which is what a self-hosted Supabase exposes
// for the service-role key. POSTGRES_URL is only a fallback for a
// setup where that endpoint is not available.
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const here = dirname(fileURLToPath(import.meta.url));
const migration = await readFile(join(here, "migrate-site-settings.sql"), "utf8");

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
        throw new Error(`Supabase SQL endpoint answered ${response.status}: ${detail}`);
    }
    console.log("Applied site_settings through Supabase.");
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
        console.log("Applied site_settings through POSTGRES_URL.");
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
