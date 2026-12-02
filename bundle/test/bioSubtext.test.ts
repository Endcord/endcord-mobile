// Subtext (-# lines) in bios, which Discord before 355 shows as typed
import { describe, expect, mock, test } from "bun:test";

import { SRC } from "./src";

mock.module(SRC + "lib/ui/color.ts", () => ({
    semanticColorOf: (name: string) => name,
    resolveSemanticColor: () => "#949ba4",
}));
mock.module("react-native", () => ({ Text: "Text" }));
mock.module(SRC + "lib/api/patcher.ts", () => ({
    instead: (name: string, object: any, callback: Function) => {
        const original = object[name];
        object[name] = function (this: any, ...args: any[]) {
            return callback.call(this, args, original);
        };
        return () => void (object[name] = original);
    },
}));

const { splitSubtext, shownText, patchBioParser } = await import(SRC + "core/bioSubtext.tsx");
const React = await import("react");

/** A bio parser like Discord 344's: no subtext rule, so the -# stays */
const plainParser = (text: string) => [text];
/** Like Discord 355's: -# lines become subtext elements */
const subtextParser = (text: string) => text.split("\n").map((line, i) => {
    const m = /^-# +(\S.*)$/.exec(line);
    return m ? React.createElement("Subtext", { key: i }, m[1]) : line;
});

describe("splitting a bio", () => {
    test("a bio with no -# line isn't split", () => {
        expect(splitSubtext("hello\nworld")).toBeNull();
        expect(splitSubtext("-#nospace")).toBeNull();
        expect(splitSubtext("-#    ")).toBeNull();
        expect(splitSubtext(" -# indented")).toBeNull();
    });

    test("-# lines are taken out of the runs around them, without the -#", () => {
        expect(splitSubtext("-# ˚ I'll   you\n-# forever")).toEqual([
            { subtext: true, text: "˚ I'll   you" },
            { subtext: true, text: "forever" },
        ]);
        expect(splitSubtext("top\nmore\n-#  small\n\nbottom")).toEqual([
            { subtext: false, text: "top\nmore" },
            { subtext: true, text: "small" },
            { subtext: false, text: "\nbottom" },
        ]);
    });

    test("joined with line breaks, the pieces are the bio's text again", () => {
        const bio = "a\n-# b\nc\n-# d";
        const pieces = splitSubtext(bio)!;
        expect(pieces.map((p: any) => p.text).join("\n")).toBe("a\nb\nc\nd");
    });
});

describe("the bio parser patch", () => {
    test("a parser without subtext gets the -# lines drawn as small, muted text", () => {
        const module = { parseBioReact: plainParser };
        const unpatch = patchBioParser(module, "parseBioReact")!;
        const out = module.parseBioReact("hi\n-# small one") as any[];
        expect(shownText(out)).toBe("hi\nsmall one");
        const sub = out.find(n => React.isValidElement(n) && (n as any).type === "Text") as any;
        expect(sub.props.style).toEqual({ fontSize: 12, color: "#949ba4" });
        expect(shownText(sub)).toBe("small one");
        unpatch();
        expect(module.parseBioReact).toBe(plainParser);
    });

    test("a parser that draws subtext itself is left as it is", () => {
        const module = { parseBioReact: subtextParser };
        patchBioParser(module, "parseBioReact");
        const bio = "hi\n-# small one";
        expect(module.parseBioReact(bio)).toEqual(subtextParser(bio));
    });

    test("the options after the bio reach every parse", () => {
        const seen: unknown[] = [];
        const module = { parseBioReactWithCachedAST: (text: string, key: unknown) => (seen.push(key), [text]) };
        patchBioParser(module, "parseBioReactWithCachedAST");
        module.parseBioReactWithCachedAST("-# a\nb", "user-1");
        expect(seen.length).toBeGreaterThan(1);
        expect(seen.every(key => key === "user-1")).toBe(true);
    });

    test("bios without subtext, and a missing parser, are untouched", () => {
        const module: any = { parseBioReact: plainParser };
        patchBioParser(module, "parseBioReact");
        expect(module.parseBioReact("plain bio")).toEqual(["plain bio"]);
        expect(patchBioParser({}, "parseBioReact")).toBeUndefined();
    });
});
