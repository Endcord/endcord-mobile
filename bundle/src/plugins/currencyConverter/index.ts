/*
 * Endcord for Android
 * Copyright (c) 2026 rootpoi and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { t, tx } from "@core/i18n";

import { definePlugin } from "../api";
import { answer, enc, json, number, only } from "../shared/utility";

/** Both answer { rates: { EUR: 0.91, … } }. The second has only the ECB's 30 or so currencies, so it comes last */
const SOURCES = ["https://open.er-api.com/v6/latest/", "https://allratestoday.com/api/compat/exchangerate-host/latest?base="];

/** How much of the second currency one of the first buys, from the first source that knows */
export async function findRate(from: string, to: string): Promise<number | undefined> {
    for (const source of SOURCES) {
        const data = await json(source + enc(from)).catch(() => undefined);
        const rate = data?.rates?.[to];
        if (typeof rate === "number") return rate;
        // It answered, so the code is wrong and asking again won't help
        if (data) return undefined;
    }
    return undefined;
}

export default definePlugin({
    id: "endcord.currency-converter",
    name: "CurrencyConverter",
    description: tx("Convert between currencies at today's rates with /currency"),
    icon: "ShopIcon",
    tags: ["Utility"],
    start: only({
        name: "currency",
        description: tx("Convert money to another currency"),
        options: [
            { name: "amount", description: tx("How much"), type: "number", required: true },
            { name: "from", description: tx("Currency code, such as USD"), required: true },
            { name: "to", description: tx("Currency code, such as EUR"), required: true },
        ],
        run: async ({ amount, from, to }, ctx) => {
            const a = String(from).trim().toUpperCase(), b = String(to).trim().toUpperCase();
            const rate = await findRate(a, b);
            if (rate === undefined) return answer(ctx, t("Couldn't convert {from} to {to}; check the currency codes.", { from: a, to: b }));
            const result = Number(amount) * rate;
            answer(ctx, `${number(Number(amount))} ${a} = **${result.toLocaleString(undefined, { maximumFractionDigits: result < 1 ? 6 : 2 })} ${b}**\n1 ${a} = ${rate} ${b}`);
        },
    }),
});
