import { Strings, t } from "@core/i18n";
import { hasStack, isComponentStack } from "@core/ui/reporter/utils/isStack";
import { getDebugInfo, toggleSafeMode } from "@lib/api/debug";
import { BundleUpdaterManager } from "@lib/api/native/modules";
import { settings } from "@lib/api/settings";
import { Codeblock, ErrorBoundary } from "@lib/ui/components";
import { createStyles } from "@lib/ui/styles";
import { Button, Card, SafeAreaProvider, SafeAreaView, Text } from "@metro/common/components";
import { semanticColorOf } from "@ui/color";
import { ScrollView, View } from "react-native";

import ErrorComponentStackCard from "./ErrorComponentStackCard";
import ErrorStackCard from "./ErrorStackCard";

const useStyles = createStyles({
    container: {
        flex: 1,
        backgroundColor: semanticColorOf("BACKGROUND_BASE_LOWER", "BG_BASE_SECONDARY", "BACKGROUND_SECONDARY", "BACKGROUND_PRIMARY"),
        paddingHorizontal: 16,
        height: "100%",
        gap: 12
    }
});

export default function ErrorBoundaryScreen(props: {
    error: Error;
    rerender: () => void;
}) {
    const styles = useStyles();
    const debugInfo = getDebugInfo();

    return <ErrorBoundary>
        <SafeAreaProvider>
            <SafeAreaView style={styles.container}>
                <View style={{ gap: 4 }}>
                    {/* Discord 355's display font is wide enough that one word can be wider than a phone: without
                        shrinking, Android broke "SOMETHING" in two (SOMETHI / NG) over three lines */}
                    <Text variant="display-lg" numberOfLines={2} adjustsFontSizeToFit={true} minimumFontScale={0.4}>{Strings.UH_OH}</Text>
                    <Text variant="text-md/normal">{t("Part of the screen crashed while drawing. A plugin, Endcord or Discord itself can cause this.")}</Text>
                    <Text variant="text-sm/normal" color="text-muted">{debugInfo.os.name}; {debugInfo.discord.build} ({debugInfo.discord.version}); {debugInfo.bunny.version}</Text>
                </View>
                <ScrollView fadingEdgeLength={64} contentContainerStyle={{ gap: 12 }}>
                    <Codeblock selectable={true}>{props.error.message}</Codeblock>
                    {hasStack(props.error) && <ErrorStackCard error={props.error} />}
                    {isComponentStack(props.error) ? <ErrorComponentStackCard componentStack={props.error.componentStack} /> : null}
                </ScrollView>
                <Card style={{ gap: 6 }}>
                    <Button text={Strings.RELOAD_DISCORD} onPress={() => BundleUpdaterManager.reload()} />
                    {!settings.safeMode?.enabled && <Button text={Strings.RELOAD_IN_SAFE_MODE} onPress={() => toggleSafeMode()} />}
                    <Button variant="destructive" text={Strings.RETRY_RENDER} onPress={() => props.rerender()} />
                </Card>
            </SafeAreaView>
        </SafeAreaProvider>
    </ErrorBoundary>;
}
