// Who is credited on Endcord's built-in plugin cards: ewlle on all, rootpoi on 155, kraethis on 10
import { describe, expect, test } from "bun:test";

import { SRC } from "./src";

const { authorsOf } = await import(SRC + "plugins/authors.ts");
const { manifest } = await import(SRC + "plugins/manifest.ts");

describe("built-in plugin authors", () => {
    const names = (id: string) => authorsOf(id).map((a: any) => a.name);
    const count = (name: string) => manifest.filter((p: any) => names(p.id).includes(name)).length;

    test("ewlle is the first author of every plugin", () => {
        for (const p of manifest) expect(names(p.id)[0]).toBe("ewlle");
    });

    test("rootpoi has 155 and kraethis 10, all of them real plugins", () => {
        expect(count("rootpoi")).toBe(155);
        expect(count("kraethis")).toBe(10);
    });

    test("nobody is listed twice, and authors have no user ID to fetch", () => {
        for (const p of manifest) {
            const list = names(p.id);
            expect(new Set(list).size).toBe(list.length);
            for (const a of authorsOf(p.id)) expect(a.id).toBeUndefined();
        }
    });
});
