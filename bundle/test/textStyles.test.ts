// Discord 355 renamed its text styles (text-md/medium → body-md/medium): Endcord gives the old names back
import { describe, expect, mock, test } from "bun:test";

import { SRC } from "./src";

mock.module(SRC + "metro/wrappers.ts", () => ({ findByProps: () => undefined, findByPropsLazy: () => ({}) }));
mock.module(SRC + "lib/ui/color.ts", () => ({ isSemanticColor: () => false, resolveSemanticColor: () => "" }));
mock.module("react-native", () => ({ StyleSheet: { create: (s: unknown) => s } }));

const { addLegacyTextStyles, bodyStyleFor } = await import(SRC + "lib/ui/styles.ts");

const body = (fontSize: number) => ({ fontSize, fontFamily: "ggsans-Medium" });
const sheet355 = () => ({
    "body-xs/medium": body(12), "body-sm/normal": body(14), "body-sm/medium": body(14), "body-sm/semibold": body(14),
    "body-md/normal": body(16), "body-md/medium": body(16), "body-md/semibold": body(16), "body-lg/medium": body(20),
    "heading-md/semibold": body(16),
} as Record<string, any>);

describe("old text style names on Discord 355", () => {
    test("each old name is the body style it became", () => {
        const sheet = sheet355();
        addLegacyTextStyles(sheet);
        expect(sheet["text-md/medium"]).toBe(sheet["body-md/medium"]);
        expect(sheet["text-sm/semibold"]).toBe(sheet["body-sm/semibold"]);
        expect(sheet["text-sm/bold"]).toBe(sheet["body-sm/semibold"]);
        expect(sheet["text-xxs/medium"]).toBe(sheet["body-xs/medium"]);
        expect(sheet["text-xl/medium"]).toBe(sheet["body-lg/medium"]);
        // FontCard destructures this one
        const { fontFamily, fontSize } = sheet["text-md/medium"];
        expect([fontFamily, fontSize]).toEqual(["ggsans-Medium", 16]);
    });

    test("a name with no body style to become stays missing, and the added names don't show up in a listing", () => {
        const sheet = sheet355();
        addLegacyTextStyles(sheet);
        expect(sheet["text-xs/bold"]).toBeUndefined(); // no body-xs/semibold here
        expect(Object.keys(sheet).some(k => k.startsWith("text-"))).toBe(false);
        expect(bodyStyleFor(sheet, "heading-md/semibold")).toBeUndefined();
    });

    test("a Discord that still has the old names keeps its own", () => {
        const own = body(15);
        const sheet = { ...sheet355(), "text-md/medium": own };
        addLegacyTextStyles(sheet);
        expect(sheet["text-md/medium"]).toBe(own);
    });

    test("setting an old name gives it its own value and leaves the body style alone", () => {
        const sheet = sheet355();
        const bodyStyle = sheet["body-md/medium"];
        addLegacyTextStyles(sheet);
        const mine = { fontSize: 99 };
        sheet["text-md/medium"] = mine;
        expect(sheet["text-md/medium"]).toBe(mine);
        expect(sheet["body-md/medium"]).toBe(bodyStyle);
    });

    test("a missing or frozen sheet is left alone", () => {
        expect(() => addLegacyTextStyles(undefined)).not.toThrow();
        const frozen = Object.freeze(sheet355());
        expect(() => addLegacyTextStyles(frozen)).not.toThrow();
        expect(frozen["text-md/medium"]).toBeUndefined();
    });
});
