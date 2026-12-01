import { findAssetId } from "@lib/api/assets";
import { Card, Text } from "@metro/common/components";
import { resolveSemanticColor, semanticColorOf } from "@ui/color";
import { createStyles } from "@ui/styles";
import { Image, View } from "react-native";

/** Discord's HelpMessage types: WARNING, INFO, ERROR, POSITIVE */
const KINDS = [
    { icon: "WarningIcon", colors: ["STATUS_WARNING", "TEXT_WARNING"] },
    { icon: "CircleInformationIcon-primary", colors: ["TEXT_BRAND", "STATUS_INFO"] },
    { icon: "CircleXIcon-primary", colors: ["STATUS_DANGER", "TEXT_DANGER"] },
    { icon: "CircleCheckIcon-primary", colors: ["STATUS_POSITIVE", "TEXT_POSITIVE"] },
];

const useStyles = createStyles({
    row: { flexDirection: "row", alignItems: "center", gap: 12 },
    icon: { width: 20, height: 20 },
    text: { flex: 1 },
});

/**
 * Stands in for Discord's HelpMessage, which Discord 355 removed: a card with the type's icon and the text,
 * taking the same props (messageType, children), so Endcord's pages and community plugins keep working.
 */
export default function HelpMessage({ messageType = 1, children }: { messageType?: number; children?: React.ReactNode; }) {
    const styles = useStyles();
    const kind = KINDS[messageType] ?? KINDS[1];
    const source = findAssetId(kind.icon) ?? findAssetId(kind.icon.replace("-primary", ""));
    const color = semanticColorOf(...kind.colors);

    return <Card>
        <View style={styles.row}>
            {source != null && <Image source={source} style={[styles.icon, color != null && { tintColor: resolveSemanticColor(color) }]} />}
            <View style={styles.text}>
                {typeof children === "string" || typeof children === "number"
                    ? <Text variant="text-sm/medium">{children}</Text>
                    : children}
            </View>
        </View>
    </Card>;
}
