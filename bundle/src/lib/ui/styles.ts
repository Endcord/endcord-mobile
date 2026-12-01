import { lazyDestructure, proxyLazy } from "@lib/utils/lazy";
import { findByProps, findByPropsLazy } from "@metro/wrappers";
import { isSemanticColor, resolveSemanticColor } from "@ui/color";
import { TextStyles } from "@ui/types";
import { ImageStyle, StyleSheet, TextStyle, ViewStyle } from "react-native";

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

const Styles = findByPropsLazy("createStyles");

export const { ThemeContext } = lazyDestructure(() => findByProps("ThemeContext"), { hint: "object" });
const LEGACY_TEXT = /^text-(xxs|xs|sm|md|lg|xl|xxl)\/(normal|medium|semibold|bold|extrabold)$/;
const BODY_SIZE: Record<string, string> = { xxs: "xs", xs: "xs", sm: "sm", md: "md", lg: "lg", xl: "lg", xxl: "lg" };
const BODY_WEIGHT: Record<string, string> = { normal: "normal", medium: "medium", semibold: "semibold", bold: "semibold", extrabold: "semibold" };

/** The style Discord 355 and newer have in place of an old `text-…` one: they renamed them `body-…`, with fewer sizes and weights */
export function bodyStyleFor(sheet: Record<string, unknown>, key: string): string | undefined {
    const m = LEGACY_TEXT.exec(key);
    if (!m) return;
    const name = `body-${BODY_SIZE[m[1]]}/${BODY_WEIGHT[m[2]]}`;
    return name in sheet ? name : undefined;
}

/**
 * Gives Discord's text style sheet back the old `text-…` names it dropped in 355, as the `body-…` style each became:
 * Endcord, its plugins and community plugins all read them, and got `undefined` (the Fonts page crashed on it).
 * Only names the sheet doesn't have are added, so a Discord that still has them is left alone.
 */
const withLegacyText = new WeakSet<object>();

export function addLegacyTextStyles(sheet: Record<string, unknown> | undefined) {
    if (!sheet || typeof sheet !== "object" || withLegacyText.has(sheet)) return;
    withLegacyText.add(sheet);
    const sizes = Object.keys(BODY_SIZE), weights = Object.keys(BODY_WEIGHT);
    for (const size of sizes) for (const weight of weights) {
        const key = `text-${size}/${weight}`;
        if (key in sheet) continue;
        const body = bodyStyleFor(sheet, key);
        if (!body) continue;
        try {
            Object.defineProperty(sheet, key, {
                configurable: true,
                enumerable: false,
                get: () => sheet[body],
                // A plugin setting an old name gets its own value there, as on a Discord that has it; the body style is left alone
                set: value => void Object.defineProperty(sheet, key, { value, writable: true, configurable: true, enumerable: true }),
            });
        } catch {
            return; // a sheet that can't take them is left as it is
        }
    }
}

export const { TextStyleSheet } = lazyDestructure(() => {
    const module = findByProps("TextStyleSheet");
    addLegacyTextStyles(module?.TextStyleSheet);
    return module;
}) as unknown as {
    TextStyleSheet: Record<TextStyles, TextStyle>;
};

/**
 * Get themed styles based on the current theme
 * @returns A hook that returns the themed stylesheet
 * @example
 * const useStyles = createStyles({
 *      container: {
 *          flex: 1,
 *          backgroundColor: tokens.colors.BACKGROUND_PRIMARY,
 *      },
 * });
 *
 * function MyComponent() {
 *      const styles = useStyles();
 *      return <View style={styles.container} />;
 * }
 */
export function createStyles<T extends NamedStyles<T>>(sheet: T | ((props: any) => T)): () => T {
    return proxyLazy(() => Styles.createStyles(sheet));
}

/**
 * Get themed styles based on the current theme for class components
 * @example
 * const getStyles = createStyles({
 *      container: {
 *          flex: 1,
 *          backgroundColor: tokens.colors.BACKGROUND_PRIMARY,
 *      },
 * });
 *
 * class MyComponent extends React.Component {
 *      static contextType = ThemeContext;
 *      render() {
 *          const styles = getStyles(this.context);
 *          return <View style={styles.container} />;
 *      }
 * }
 */
export function createLegacyClassComponentStyles<T extends NamedStyles<T>>(sheet: T | ((props: any) => T)): (ctxt: typeof ThemeContext) => T {
    return proxyLazy(() => Styles.createLegacyClassComponentStyles(sheet));
}

/**
 * Reimplementation of Discord's createThemedStyleSheet, which was removed since 204201
 * Not exactly a 1:1 reimplementation, but sufficient to keep compatibility with existing plugins
 * @deprecated Use createStyles or createLegacyClassComponentStyles instead
*/
export function createThemedStyleSheet<T extends StyleSheet.NamedStyles<T>>(sheet: T) {
    for (const key in sheet) {
        // @ts-ignore
        sheet[key] = new Proxy(StyleSheet.flatten(sheet[key]), {
            get(target, prop, receiver) {
                const res = Reflect.get(target, prop, receiver);
                return isSemanticColor(res) ? resolveSemanticColor(res) : res;
            }
        });
    }

    return sheet;
}
