/**
 * Subtext (-# lines) in bios. Discord 355 draws it, but older versions, like the 344 in Endcord's iOS app, leave the
 * subtext rule out of their bio parser and show the -# as typed. There, a bio's -# lines are parsed on their own and
 * drawn as subtext; where Discord's parser draws subtext itself, nothing changes.
 */

import { instead } from "@lib/api/patcher";
import { resolveSemanticColor, semanticColorOf } from "@ui/color";
import { createElement, Fragment, isValidElement, ReactNode } from "react";
import { Text } from "react-native";

/** Discord's subtext: -# at the start of a line, spaces, then something to show */
const SUBTEXT_LINE = /^-# +(\S.*)$/;

export interface BioPiece {
    subtext: boolean;
    text: string;
}

/**
 * A bio split into its -# lines (without the -#) and the runs of other lines between them, in order. Joined with line
 * breaks, the pieces are the bio again. Null for a bio with no subtext.
 */
export function splitSubtext(bio: string): BioPiece[] | null {
    const lines = bio.split("\n");
    if (!lines.some(line => SUBTEXT_LINE.test(line))) return null;

    const pieces: BioPiece[] = [];
    let run: string[] = [];
    const endRun = () => {
        if (run.length) pieces.push({ subtext: false, text: run.join("\n") });
        run = [];
    };
    for (const line of lines) {
        const match = SUBTEXT_LINE.exec(line);
        if (!match) {
            run.push(line);
            continue;
        }
        endRun();
        pieces.push({ subtext: true, text: match[1] });
    }
    endRun();
    return pieces;
}

/** The text a parser's output shows, as far down as it's plain elements */
export function shownText(node: ReactNode, depth = 0): string {
    if (typeof node === "string") return node;
    if (typeof node === "number") return String(node);
    if (depth > 12) return "";
    if (Array.isArray(node)) return node.map(child => shownText(child, depth + 1)).join("");
    if (isValidElement<any>(node)) return shownText(node.props?.children, depth + 1);
    return "";
}

function subtextStyle() {
    const style: Record<string, unknown> = { fontSize: 12 };
    try {
        const color = semanticColorOf("TEXT_MUTED", "TEXT_SUBTLE", "TEXT_SECONDARY");
        if (color) style.color = resolveSemanticColor(color);
    } catch { }
    return style;
}

/**
 * Patches a bio parser that takes the bio first, as Discord's parseBioReact and parseBioReactWithCachedAST do. Whether
 * the parser draws subtext itself is checked once, on the first bio with a -# line, by parsing a test line with the
 * same options.
 */
export function patchBioParser(module: any, name: string): (() => void) | undefined {
    if (typeof module?.[name] !== "function") return;

    let drawsSubtext: boolean | undefined;
    return instead(name, module, function (this: any, args: any[], original: Function) {
        const [bio, ...options] = args;
        const pieces = typeof bio === "string" ? splitSubtext(bio) : null;
        if (!pieces) return original.apply(this, args);

        try {
            drawsSubtext ??= !shownText(original.apply(this, ["-# endcord", ...options])).includes("-#");
            if (drawsSubtext) return original.apply(this, args);

            const style = subtextStyle();
            return pieces.flatMap((piece, i) => {
                const parsed = original.apply(this, [piece.text, ...options]);
                const node = piece.subtext
                    ? createElement(Text, { key: `subtext-${i}`, style }, parsed)
                    : createElement(Fragment, { key: `text-${i}` }, parsed);
                return i ? ["\n", node] : [node];
            });
        } catch {
            return original.apply(this, args);
        }
    });
}
