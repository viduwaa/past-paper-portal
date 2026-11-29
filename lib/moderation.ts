// Holds a post for review when the text matches a Sinhala or Singlish insult.
// The matched word stays in this file. Callers only learn whether the text
// was blocked, so a public response cannot repeat it.

const SINHALA_STEMS = [
    "පොන්න",
    "හුත්ත",
    "හුකන",
    "වේසි",
    "පකය",
    "බැල්ල",
    "නපුංසක",
];

const SINGLISH_TERMS = [
    "ponnaya",
    "ponnayo",
    "ponnayek",
    "hutto",
    "huththo",
    "huththa",
    "hutho",
    "hukapan",
    "hukanna",
    "wesige",
    "wesiya",
    "wesiye",
    "pakaya",
    "pakayo",
    "balli",
    "ballo",
    "nakiya",
    "yakko",
];

const SHORT_SUFFIXES = new Set(["", "a", "o", "s", "ge", "yo", "ek", "ta"]);

function normalize(text: string): string {
    return text
        .toLowerCase()
        .replace(/[^a-z0-9\u0D80-\u0DFF]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function latinBlocked(token: string): boolean {
    return SINGLISH_TERMS.some((term) => {
        if (token === term) return true;
        if (!token.startsWith(term)) return false;
        return SHORT_SUFFIXES.has(token.slice(term.length));
    });
}

function sinhalaBlocked(token: string): boolean {
    return SINHALA_STEMS.some((stem) => token.includes(stem));
}

// "h u t t o" and "h.u.t.t.o" become one word before the list is checked.
function spacedRuns(tokens: string[]): string[] {
    const runs: string[] = [];
    let run = "";

    const flush = () => {
        if (run.length >= 4) runs.push(run);
        run = "";
    };

    for (const token of tokens) {
        if (/^[a-z\u0D80-\u0DFF]$/.test(token)) {
            run += token;
            continue;
        }
        flush();
    }
    flush();
    return runs;
}

function runBlocked(run: string): boolean {
    return (
        SINGLISH_TERMS.some((term) => run.includes(term)) ||
        SINHALA_STEMS.some((stem) => run.includes(stem))
    );
}

export function findsBlockedLanguage(text: string): boolean {
    const tokens = normalize(text).split(" ").filter(Boolean);
    if (tokens.some((token) => latinBlocked(token) || sinhalaBlocked(token))) {
        return true;
    }
    return spacedRuns(tokens).some(runBlocked);
}
