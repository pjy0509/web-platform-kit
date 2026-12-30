import packageJSON from "./package.json" with {type: 'json'};
import {refine} from "./utils/client-hints/refine";
import {GLOBAL, NAVIGATOR, NodeProcessLike, USER_AGENT} from "./utils/common/get-global";
import {resolvedThenable} from "./utils/common/resolved-thenable";
import {compareVersion} from "./utils/common/version";
import {gpu, startGPU} from "./utils/gpu/start-gpu";
import {invalidateCache, state} from "./utils/state";
import {Browsers, Devices, Engines, GPU, HighEntropyValues, InAppBrowsers, NameVersionPair, OS, PlatformKitInstance} from "./utils/types";
import {parseDevice} from "./utils/user-agent/device";
import {parseInAppBrowser} from "./utils/user-agent/in-app-browser";
import {getParsedCache} from "./utils/user-agent/parse";
import {parseWebview} from "./utils/user-agent/webview";

let ready: Promise<void> = refine();

const PlatformKit: PlatformKitInstance = {
    version: packageJSON.version,

    get ready(): Promise<void> {
        return ready;
    },

    whenReady(callback: () => void): void {
        if (typeof callback !== 'function') return;

        ready.then(function (): void {
            callback();
        });
    },

    // Browser:     Safari (macOS, Windows), every browser and web view on iOS
    // Version:     Safari 5.1 (WebKit 534), iOS 5
    // Bug:         In strict mode a setter whose parameter has the setter's own name is a `SyntaxError`, "Cannot declare a parameter named 'userAgent' in strict mode", so the whole bundle does not load.
    // Rationale:   Its parser declares the name of a setter inside the setter's own scope; from WebKit 536 (Safari 6) on it no longer does. So the parameter has a name of its own. Run on Safari 5.1.7 (refused before, loads now) and 7.1.8 (loads both); iOS 5 is from the source only.
    // Sources:     https://github.com/WebKit/WebKit/blob/safari-534.51-branch/Source/JavaScriptCore/parser/JSParser.cpp#L1588-L1597
    //              https://github.com/WebKit/WebKit/blob/safari-536-branch/Source/JavaScriptCore/parser/Parser.cpp#L1205-L1229
    //              https://github.com/apple-oss-distributions/JavaScriptCore/blob/JavaScriptCore-903/parser/JSParser.cpp#L1301-L1312
    //              Own runs of 2026-12-25 on BrowserStack, not published
    set userAgent(value: string) {
        if (state.userAgent === value) return;

        state.userAgent = value;
        invalidateCache();

        // Client Hints describe the real environment, so they are only merged back in when the real UA is active. Re-requesting them for a custom UA is pure waste.
        ready = value === USER_AGENT ? refine() : resolvedThenable();
    },

    reset(): void {
        if (state.userAgent === USER_AGENT) return;

        state.userAgent = USER_AGENT;
        invalidateCache();

        ready = refine();
    },

    get userAgent(): string {
        return state.userAgent;
    },

    get highEntropyValues(): HighEntropyValues | null {
        if (state.userAgent !== USER_AGENT || !state.refined) return null;

        return state.originalHighEntropyValues !== null ? state.originalHighEntropyValues : state.highEntropyValues;
    },

    get os(): NameVersionPair<OS> {
        return getParsedCache().os;
    },

    get browser(): NameVersionPair<Browsers> {
        return getParsedCache().browser;
    },

    get engine(): NameVersionPair<Engines> {
        return getParsedCache().engine;
    },

    get device(): Devices {
        return parseDevice();
    },

    get webview(): boolean {
        return parseWebview();
    },

    get inAppBrowser(): InAppBrowsers | null {
        return parseInAppBrowser();
    },

    get node(): boolean {
        const nodeProcess: NodeProcessLike | undefined = GLOBAL.process;

        return typeof nodeProcess !== 'undefined' && nodeProcess !== null && typeof nodeProcess.versions !== 'undefined' && nodeProcess.versions !== null && typeof nodeProcess.versions.node !== 'undefined';
    },

    get standalone(): boolean {
        const osName: OS = getParsedCache().os.name;

        if (osName === 'ios') return typeof NAVIGATOR !== 'undefined' && NAVIGATOR !== null && NAVIGATOR.standalone === true;
        if (typeof GLOBAL.matchMedia !== 'function') return false;

        try {
            return GLOBAL.matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)').matches === true;
        } catch (_: unknown) {
            return false;
        }
    },

    get gpu(): GPU {
        startGPU();

        return gpu as GPU;
    },

    get gpuReady(): Promise<void> {
        return startGPU();
    },

    compareVersion(lhs: string, rhs: string): -1 | 0 | 1 {
        return compareVersion(lhs, rhs);
    }
}

export type {
    OS,
    Browsers,
    Engines,
    Devices,
    InAppBrowsers,
    HighEntropyBrand,
    HighEntropyValues,
    GPU,
    NameVersionPair,
    PlatformKitInstance,
} from "./utils/types";

export default PlatformKit;
