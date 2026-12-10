// CurrencyConverter's rate lookup: which source it asks, and when it asks the second
import { afterEach, describe, expect, mock, test } from "bun:test";

import { SRC } from "./src";

mock.module(SRC + "core/i18n/index.ts", () => ({ t: (s: string) => s, tx: (s: string) => s }));
mock.module(SRC + "plugins/api.ts", () => ({ definePlugin: (definition: any) => definition }));

let asked: string[] = [];
let reply: (url: string) => any = () => undefined;
mock.module(SRC + "plugins/shared/utility.ts", () => ({
    answer: () => { },
    enc: encodeURIComponent,
    json: async (url: string) => {
        asked.push(new URL(url).hostname);
        return reply(url);
    },
    number: String,
    only: () => () => { },
}));

const { findRate } = await import(SRC + "plugins/currencyConverter/index.ts");
const down = () => { throw new Error("down"); };

describe("CurrencyConverter", () => {
    afterEach(() => { asked = []; });

    test("the second source isn't asked when the first answers", async () => {
        reply = () => ({ result: "success", rates: { EUR: 0.9 } });
        expect(await findRate("USD", "EUR")).toBe(0.9);
        expect(asked).toEqual(["open.er-api.com"]);
    });

    test("the second source is asked when the first is down", async () => {
        reply = url => url.includes("er-api") ? down() : { result: "success", rates: { EUR: 0.91 } };
        expect(await findRate("USD", "EUR")).toBe(0.91);
        expect(asked).toEqual(["open.er-api.com", "allratestoday.com"]);
    });

    test("a wrong code is asked about once", async () => {
        reply = () => ({ result: "error", "error-type": "unsupported-code" });
        expect(await findRate("XXQ", "EUR")).toBeUndefined();
        expect(asked).toEqual(["open.er-api.com"]);
    });

    test("no rate when both are down", async () => {
        reply = down;
        expect(await findRate("USD", "EUR")).toBeUndefined();
    });
});
