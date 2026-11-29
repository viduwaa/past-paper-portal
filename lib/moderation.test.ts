import { describe, expect, it } from "vitest";

import { findsBlockedLanguage } from "./moderation";

describe("findsBlockedLanguage", () => {
    it("lets an ordinary paper request through", () => {
        expect(
            findsBlockedLanguage(
                "Please add the ICT 1209 paper for Database Systems",
            ),
        ).toBe(false);
    });

    it("holds a Singlish insult", () => {
        expect(findsBlockedLanguage("this site is ponnaya")).toBe(true);
    });

    it("holds a Sinhala insult", () => {
        expect(findsBlockedLanguage("අනේ පොන්නයා මේක හදන්න")).toBe(true);
    });

    it("holds letters that are spaced out to hide a Singlish insult", () => {
        expect(findsBlockedLanguage("what a h u t t o")).toBe(true);
    });

    it("does not treat a longer English word as an insult", () => {
        expect(findsBlockedLanguage("ballistic trajectory in physics")).toBe(
            false,
        );
    });
});
