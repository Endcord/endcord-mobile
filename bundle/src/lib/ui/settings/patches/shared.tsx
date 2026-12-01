import { NavigationNative } from "@metro/common";
import { findByPropsLazy } from "@metro/wrappers";
import { ErrorBoundary } from "@ui/components";
import { RowConfig } from "@ui/settings";

const tabsNavigationRef = findByPropsLazy("getRootNavigationRef");

/**
 * Shown when Endcord's page is opened without saying what to draw: Discord 355 can open the route by itself (its
 * settings search, or the screens it restores), and then there are no params. Endcord's main page is drawn instead.
 */
function MainPage() {
    const [Page, setPage] = React.useState<React.ComponentType | null>(null);
    React.useEffect(() => {
        let live = true;
        import("@core/ui/settings/pages/General").then(m => live && setPage(() => m.default));
        return () => void (live = false);
    }, []);
    return Page ? <Page /> : null;
}

export const CustomPageRenderer = React.memo((props: any) => {
    const navigation = NavigationNative.useNavigation();
    const route = NavigationNative.useRoute();

    // Only a page opened with no params at all falls back: a component may be an object (memo, forwardRef), and the
    // Developer page's crash test opens one without render on purpose
    const params = route?.params ?? props?.route?.params;
    const { render, ...args } = params ?? {};
    const PageComponent = params ? render : MainPage;

    React.useEffect(() => void navigation?.setOptions?.({ ...args }), []);

    return <ErrorBoundary><PageComponent /></ErrorBoundary>;
});

export function wrapOnPress(
    onPress: (() => unknown) | undefined,
    navigation?: any,
    renderPromise?: RowConfig["render"],
    screenOptions?: string | Record<string, any>,
    props?: any,
) {
    return async () => {
        if (onPress) return void onPress();

        const Component = await renderPromise!!().then(m => m.default);

        if (typeof screenOptions === "string") {
            screenOptions = { title: screenOptions };
        }

        navigation ??= tabsNavigationRef.getRootNavigationRef();
        navigation.navigate("BUNNY_CUSTOM_PAGE", {
            ...screenOptions,
            render: () => <Component {...props} />
        });
    };
}

