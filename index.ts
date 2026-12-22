import packageJSON from "./package.json" with {type: 'json'};

declare const global: unknown;

interface NavigatorLike {
    userAgent?: string;
    userAgentData?: UserAgentData;
    standalone?: boolean;
    maxTouchPoints?: number;
    gpu?: WebGPULike;
}

interface WebGPUAdapterInfoLike {
    vendor?: string;
    architecture?: string;
    device?: string;
    description?: string;
    isFallbackAdapter?: boolean;
}

interface WebGPUAdapterLike {
    info?: WebGPUAdapterInfoLike;
    isFallbackAdapter?: boolean;

    requestAdapterInfo?(): Promise<WebGPUAdapterInfoLike>;
}

interface WebGPULike {
    requestAdapter?(): Promise<WebGPUAdapterLike | null>;
}

interface WebGLDebugRendererInfoLike {
    UNMASKED_VENDOR_WEBGL: number;
    UNMASKED_RENDERER_WEBGL: number;
}

interface WebGLLoseContextLike {
    loseContext(): void;
}

interface WebGLContextLike {
    VENDOR: number;
    RENDERER: number;

    getExtension(name: string): unknown;

    getParameter(name: number): unknown;
}

interface CanvasLike {
    getContext(contextId: string, options?: unknown): unknown;
}

interface DocumentLike {
    createElement?(tagName: string): unknown;
}

interface NodeProcessVersionsLike {
    node?: string;
}

interface NodeProcessLike {
    versions?: NodeProcessVersionsLike;
}

interface MediaQueryListLike {
    matches: boolean;
}

interface MessagePortLike {
    onmessage: ((event: { data: unknown }) => void) | null;
}

interface SharedWorkerLike {
    port: MessagePortLike;
    onerror: (() => void) | null;
}

interface URLLike {
    createObjectURL(blob: unknown): string;

    revokeObjectURL(url: string): void;
}

interface GlobalLike {
    navigator?: NavigatorLike;
    process?: NodeProcessLike;
    document?: DocumentLike;
    orientation?: unknown;
    OffscreenCanvas?: new (width: number, height: number) => CanvasLike;
    SharedWorker?: new (url: string) => SharedWorkerLike;
    Blob?: new (parts: string[], options: { type: string }) => unknown;
    URL?: URLLike;

    matchMedia?(query: string): MediaQueryListLike;

    setTimeout?(handler: () => void, timeout: number): unknown;
}

/**
 * User-agent & platform detector for the current environment.
 *
 * Parses OS, browser, engine, and device from the UA string, then refines the
 * result with User-Agent Client Hints (high-entropy) where available. Also exposes
 * WebView / PWA / Node detection and a version-comparison helper.
 *
 * @remarks
 * Detection is best-effort — user agents are spoofable and inconsistent across
 * vendors. On Chromium, the most accurate versions come from Client Hints, which
 * resolve asynchronously; await {@link PlatformKitInstance.ready} before reading
 * for best accuracy. State is shared: setting {@link PlatformKitInstance.userAgent}
 * changes detection globally for every reader.
 *
 * @example
 * ```ts
 * await PlatformKit.ready;
 * if (PlatformKit.os.name === 'ios' && PlatformKit.compareVersion(PlatformKit.os.version, '15.0') >= 0) {
 *   // iOS 15+
 * }
 * ```
 */
export interface PlatformKitInstance {
    /**
     * The installed package version.
     */
    readonly version: string;

    /**
     * Resolves once the asynchronous User-Agent Client Hints have merged in.
     *
     * @remarks
     * Before this settles, `os` / `browser` / `engine` / `device` return values parsed from
     * the UA string alone. On non-Chromium browsers and on pages served over plain HTTP it
     * resolves immediately, since Client Hints are unavailable there. On Android with "Desktop
     * site" on, it also waits, for up to 1 second, for the browser's original UA (see
     * {@link PlatformKitInstance.os}). Re-created whenever `userAgent` is set.
     */
    get ready(): Promise<void>;

    /**
     * Callback form of {@link PlatformKitInstance.ready}.
     *
     * @param callback - Invoked once Client Hints have merged in.
     *
     * @remarks
     * Prefer `ready` on modern engines. This exists for environments without `Promise`
     * (IE, old WebKit), where `ready` hands out a `then`-able stand-in that cannot be
     * `await`ed. There the callback runs synchronously, since there is nothing to wait for.
     */
    whenReady(callback: () => void): void;

    /**
     * Overrides the UA string to parse an arbitrary user agent.
     *
     * @param userAgent - The UA string to parse from.
     *
     * @remarks
     * This is shared singleton state — the override changes detection for every reader,
     * not just the next call. Parsing a custom UA is purely string-based (no Client
     * Hints merge). Restore the original if other code relies on the real environment.
     */
    set userAgent(userAgent: string);

    /**
     * Restores detection to the real environment's user agent.
     *
     * @remarks
     * Undoes a {@link PlatformKitInstance.userAgent} override and re-runs the Client Hints
     * merge. A no-op when no override is active.
     */
    reset(): void;

    /**
     * The UA string currently used for detection (the real environment's, or an override).
     */
    get userAgent(): string;

    /**
     * The detected operating system as a `{ name, version }` pair.
     *
     * @remarks
     * `name` is one of `'windows'`, `'macos'`, `'android'`, `'ios'`, `'linux'`, or `'unknown'`.
     * Linux-based platforms (ChromeOS, Tizen, webOS, KaiOS…) report `'linux'` with an empty
     * version, since their own version numbers are not Linux versions.
     * On the real UA, iPadOS sending a macOS UA is re-classified to `'ios'` when
     * `navigator.standalone` exists and `maxTouchPoints > 2`; its version is Safari's
     * `Version/` value, or `''` where the UA states none.
     * Android browsers send a Linux desktop UA when "Desktop site" is on, which is the default
     * on many tablets. The real UA is then re-classified to `'android'` when `window.orientation`
     * exists; the version is read from a `SharedWorker`, which still gets the browser's own UA,
     * and stays `''` where that is unavailable (Chrome 147, Samsung Internet 30 and earlier, or
     * a CSP that blocks `blob:` workers).
     * On Chromium, Client Hints give Windows as `'7'`, `'8'`, `'8.1'`, `'10'` or `'11'`.
     */
    get os(): NameVersionPair<OS>;

    /**
     * The detected browser as a `{ name, version }` pair.
     *
     * @remarks
     * `name` is one of `'chrome'`, `'safari'`, `'edge'`, `'firefox'`, `'opera'`,
     * `'ie'`, `'samsung'`, or `'unknown'`.
     */
    get browser(): NameVersionPair<Browsers>;

    /**
     * The detected rendering engine as a `{ name, version }` pair.
     *
     * @remarks
     * `name` covers `'blink'`, `'webKit'`, `'gecko'`, `'presto'`, `'trident'`,
     * `'edgeHtml'`, `'arkWeb'`, and others, or `'unknown'`.
     */
    get engine(): NameVersionPair<Engines>;

    /**
     * The device form factor: `'mobile'`, `'tablet'`, `'desktop'`, or `'unknown'`.
     *
     * @remarks
     * Prefers the Client Hints `formFactors` signal when the real UA is active. Otherwise
     * iOS is split by the `iPad` marker and Android by the presence of the `Mobile` token,
     * which tablets omit. `mobile: false` on its own is not treated as desktop, since it
     * cannot distinguish a tablet from one.
     * Chrome treats an unfolded foldable as a tablet, so foldables are recognised by their model,
     * from Client Hints or the UA, and are always `'mobile'`. Where neither states the model
     * (Firefox, or a page served over plain HTTP), an unfolded one can read as `'tablet'`.
     * With "Desktop site" on, an Android device is `'tablet'` unless its original UA says
     * otherwise.
     */
    get device(): Devices;

    /**
     * Whether the current context appears to be an embedded web view.
     *
     * @remarks
     * Detected from explicit host signals: the Android `wv` token, the legacy
     * `Version/x Chrome/y` pairing, an `Electron/` token, an iOS UA (or an iPad's macOS one)
     * carrying no `Safari` token, or any recognised {@link PlatformKitInstance.inAppBrowser}.
     */
    get webview(): boolean;

    /**
     * Which in-app browser is hosting the page, or `null` when it is not one.
     *
     * @remarks
     * These are the messenger and social apps that render pages in their own embedded
     * browser, where features such as file upload, downloads and `window.open` routinely
     * behave differently from the platform browser. On iOS
     * {@link PlatformKitInstance.browser} reports `'safari'` for them, without a version where
     * the UA states none — this property tells you which app is actually in front of the user.
     */
    get inAppBrowser(): InAppBrowsers | null;

    /**
     * Whether the code is running under Node.js.
     */
    get node(): boolean;

    /**
     * Whether the page is running as an installed PWA.
     *
     * @remarks
     * On iOS this reads `navigator.standalone`; elsewhere it checks the `display-mode` media
     * feature for `standalone`, `minimal-ui` and `window-controls-overlay`. `fullscreen` is not
     * included, since an ordinary tab matches it after `requestFullscreen()`.
     */
    get standalone(): boolean;

    /**
     * The graphics adapter, as far as the browser is willing to describe it.
     *
     * @remarks
     * Nothing GPU-related runs at import. The first read of `gpu` (or `gpuReady`) creates a
     * throw-away WebGL context, reads its renderer synchronously and releases it, then asks
     * WebGPU for its adapter in the background; read again after
     * {@link PlatformKitInstance.gpuReady} settles for the merged result. Each read returns a
     * frozen snapshot.
     *
     * Browsers deliberately coarsen this: Safari reports `'Apple GPU'`, Firefox a bucketed
     * model, and Chromium's WebGPU leaves `device` / `description` empty. Unknown fields are
     * `''`. The browser's default adapter is requested. This describes the real hardware, so a
     * {@link PlatformKitInstance.userAgent} override does not affect it.
     */
    get gpu(): GPU;

    /**
     * Resolves once the WebGPU adapter lookup behind {@link PlatformKitInstance.gpu} has
     * settled, failed, or timed out (after 2 seconds). Starts the lookup if `gpu` has not been
     * read yet. Never rejects.
     */
    get gpuReady(): Promise<void>;

    /**
     * Compares two dotted version strings numerically.
     *
     * @param lhs - The left-hand version (e.g. `'17.4'`).
     * @param rhs - The right-hand version (e.g. `'15.0'`).
     * @returns `1` if `lhs > rhs`, `-1` if `lhs < rhs`, `0` if equal.
     *
     * @remarks
     * Compares segment by segment as integers, treating missing segments as `0`
     * (so `'15'` equals `'15.0'`). A segment that is not a number is also `0`, so an unknown
     * version (`''`) is lower than any known one, and so are Windows names such as `'XP'` or
     * `'Vista'`. Compare within a single OS's numeric versions.
     */
    compareVersion(lhs: string, rhs: string): -1 | 0 | 1;
}

type UserAgentDataBrand = | ModernUserAgentDataBrand | string | null | undefined;
export type OS = 'unknown' | 'windows' | 'macos' | 'android' | 'ios' | 'linux';
export type Browsers = 'unknown' | 'chrome' | 'safari' | 'edge' | 'firefox' | 'opera' | 'ie' | 'samsung';
export type Engines = 'unknown' | 'edgeHtml' | 'arkWeb' | 'blink' | 'presto' | 'webKit' | 'trident' | 'netFront' | 'khtml' | 'tasman' | 'gecko';
export type Devices = 'unknown' | 'mobile' | 'tablet' | 'desktop';
export type InAppBrowsers = 'kakaotalk' | 'line' | 'instagram' | 'facebook' | 'naver' | 'daum' | 'band' | 'wechat' | 'twitter' | 'tiktok' | 'threads' | 'linkedin' | 'snapchat' | 'google';
type VersionResolver = undefined | string | ((value: string | undefined) => string);

interface ModernUserAgentDataBrand {
    brand: string;
    version: string;
}

interface UserAgentDataValues {
    brands?: UserAgentDataBrand[];
    fullVersionList?: UserAgentDataBrand[];
    platformVersion?: string | null | undefined;
    platform?: string | null | undefined;
    formFactors?: string[] | null | undefined;
    model?: string | null | undefined;
    mobile?: boolean;
}

interface OriginalUserAgent {
    userAgent?: string;
    platformVersion?: string;
    model?: string;
}

interface UserAgentData {
    getHighEntropyValues?(hints: string[]): Promise<UserAgentDataValues>;
}

interface ParsedCache {
    userAgent: string;
    os: NameVersionPair<OS>;
    browser: NameVersionPair<Browsers>;
    engine: NameVersionPair<Engines>;
}

/**
 * A snapshot of the graphics adapter. Unknown string fields are `''`.
 */
export interface GPU {
    /**
     * Lower-case vendor: `'apple'`, `'nvidia'`, `'amd'`, `'intel'`, `'qualcomm'`, `'arm'`,
     * `'imagination'`, `'microsoft'`, `'google'`, `'mesa'`, another vendor string the browser
     * supplied, or `''`.
     */
    readonly vendor: string;
    /**
     * WebGPU architecture family, e.g. `'metal-3'`, `'ampere'`, `'gen-12lp'`.
     */
    readonly architecture: string;
    /**
     * WebGPU vendor-specific device identifier, when exposed.
     */
    readonly device: string;
    /**
     * WebGPU human-readable adapter description, when exposed.
     */
    readonly description: string;
    /**
     * The unmasked WebGL renderer string, e.g. `'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)'`.
     */
    readonly renderer: string;
    /**
     * Whether rendering falls back to a software rasteriser (SwiftShader, llvmpipe, Microsoft
     * Basic Render Driver, or a WebGPU fallback adapter).
     */
    readonly software: boolean;
}

export interface NameVersionPair<T> {
    readonly name: T;
    readonly version: string;
}

function getGlobal(): GlobalLike {
    if (typeof globalThis !== 'undefined') return globalThis as GlobalLike;
    if (typeof self !== 'undefined') return self as GlobalLike;
    if (typeof window !== 'undefined') return window as GlobalLike;
    if (typeof global !== 'undefined') return global as GlobalLike;

    return {};
}

const GLOBAL: GlobalLike = getGlobal();
const NAVIGATOR: NavigatorLike | undefined = GLOBAL.navigator;
const USER_AGENT: string = typeof NAVIGATOR !== 'undefined' && NAVIGATOR !== null && typeof NAVIGATOR.userAgent === 'string' ? NAVIGATOR.userAgent : '';
const USER_AGENT_DATA: UserAgentData | undefined = typeof NAVIGATOR !== 'undefined' && NAVIGATOR !== null ? NAVIGATOR.userAgentData : undefined;

// Android browsers send a desktop Linux UA for "Desktop site", which is on by default on many tablets. `window.orientation` exists in every Android browser and in no desktop one.
const ANDROID_DESKTOP_SITE: boolean = /\bx11; .*linux/i.test(USER_AGENT) && typeof GLOBAL.orientation !== 'undefined';

const OS_RESOLVER_MAP: [RegExp, OS, VersionResolver?][] = [
    // Windows RT
    [/windows nt (6\.[23]); arm/i, 'windows', 'RT'],
    // Windows IoT/Mobile/Phone
    [/windows (?:phone|mobile|iot)(?: os)?[\/ ]?([\d.]*( se)?)/i, 'windows'],
    // Windows ME identifies itself as "Windows 98; Win 9x 4.90", so it must be checked
    // before the label pattern below claims the `98`
    [/win 9x 4\.90/i, 'windows', 'ME'],
    // Windows NT/3.1/95/98/ME/2000/XP/Vista/7/8/8.1/10/11
    [/windows[\/ ](1[01]|2000|3\.1|7|8(\.1)?|9[58]|me|server 20\d\d( r2)?|vista|xp)/i, 'windows'],
    [/windows nt ?([\d.)]*)(?!.+xbox)/i, 'windows', resolveWindowsVersion],
    [/\bwin(?=3| ?9|n)(?:nt| 9x )?([\d.;]*)/i, 'windows', resolveWindowsVersion],
    // Windows CE
    [/windows ce\/?([\d.]*)/i, 'windows'],

    // iOS
    [/[adehimnop]{4,7}\b(?:.*os (\w+) like mac|; opera)/i, 'ios', resolveUnderscoreVersion],
    [/(?:ios;fbsv|ios(?=.+ip(?:ad|hone))|ip(?:ad|hone)(?: |.+i(?:pad)?)os)[\/ ]([\w.]+)/i, 'ios', resolveUnderscoreVersion],
    [/cfnetwork\/.+darwin/i, 'ios', resolveUnderscoreVersion],

    // MacOS
    [/mac os x ?([\w. ]*)/i, 'macos', resolveUnderscoreVersion],
    [/(?:macintosh|mac_powerpc\b)(?!.+(haiku|morphos))/i, 'macos', resolveUnderscoreVersion],

    // Android-x86
    [/droid ([\w.]+)\b.+(android[- ]x86)/i, 'android'],
    // Android
    [/android\w*[-\/.; ]?([\d.]*)/i, 'android'],

    // Linux and the Linux-based platforms (ChromeOS, Tizen, webOS, KaiOS, Sailfish…). Checked after Android, whose UA also carries `Linux`. Their own version numbers are not Linux versions, so none is reported.
    [/\b(?:linux|cros|tizen|web0?s|kaios)\b/i, 'linux', ''],
];

const BROWSER_RESOLVER_MAP: [RegExp, Browsers, VersionResolver?][] = [
    // Chrome Mobile
    [/\b(?:crmo|crios)\/([\w.]+)/i, 'chrome'],

    // Microsoft Edge WebView
    [/webview.+edge\/([\w.]+)/i, 'edge'],
    // Microsoft Edge
    [/edg(?:e|ios|a)?\/([\w.]+)/i, 'edge'],

    // Opera Mini
    [/opera mini\/([-\w.]+)/i, 'opera'],
    // Opera Mobile/Tablet
    [/opera [mobileta]{3,6}\b.+version\/([-\w.]+)/i, 'opera'],
    // Opera
    [/opera(?:.+version\/|[\/ ]+)([\w.]+)/i, 'opera'],
    // Opera Mini (iOS ≥ 8.0)
    [/opios[\/ ]+([\w.]+)/i, 'opera'],
    // Opera GX
    [/\bop(?:rg)?x\/([\w.]+)/i, 'opera'],
    // Opera Webkit
    [/\bopr\/([\w.]+)/i, 'opera'],

    // Internet Explorer Mobile
    [/iemobile(?:browser|boat|jet)[\/ ]?([\d.]*)/i, 'ie'],
    // Internet Explorer
    [/(?:ms|\()ie ([\w.]+)/i, 'ie'],
    // Internet Explorer 11
    [/trident.+rv[: ]([\w.]{1,9})\b.+like gecko/i, 'ie'],

    // Firefox Focus
    [/\bfocus\/([\w.]+)/i, 'firefox'],

    // Opera Touch
    [/\bopt\/([\w.]+)/i, 'opera'],
    // Opera Coast
    [/coast\/([\w.]+)/i, 'opera'],

    // Firefox (iOS)
    [/fxios\/([\w.-]+)/i, 'firefox'],

    // Samsung Internet
    [/samsungbrowser\/([\w.]+)/i, 'samsung'],

    // Chrome Headless
    [/headlesschrome(?:\/([\w.]+)| )/i, 'chrome'],

    // Edge WebView
    [/wv\).+chrome\/([\w.]+).+edgw\//i, 'edge'],

    // Chrome WebView
    [/ wv\).+chrome\/([\w.]+)/i, 'chrome'],
    // Chrome Mobile
    [/chrome\/([\w.]+) mobile/i, 'chrome'],
    // Chrome
    [/chrome\/v?([\w.]+)/i, 'chrome'],

    // Samsung TV browsers (`TV Safari/`, `SmartTV Safari/`) are not Safari, whatever their `Version/` says
    [/tv safari\//i, 'unknown', ''],

    // Safari Mobile
    [/version\/([\w.,]+) .*mobile(?:\/\w+ | ?)safari/i, 'safari'],
    // Safari
    [/iphone .*mobile(?:\/\w+ | ?)safari/i, 'safari'],
    [/version\/([\w.,]+) .*safari/i, 'safari'],
    // Safari (< 3.0): builds below 523, Safari 3's WebKit
    [/webkit.+?(?:mobile ?safari|safari)\/([1-4]?\d{1,2}|5[01]\d|52[0-2])\b/i, 'safari', resolveOldSafariVersion],

    // Apps' WKWebView on iOS, with or without a `Safari/` token
    [/(?:iphone|ipad|ipod).+applewebkit/i, 'safari', ''],

    // Firefox Mobile
    [/(?:mobile|tablet);.*firefox\/([\w.-]+)/i, 'firefox'],
    // Firefox Reality
    [/mobile vr; rv:([\w.]+)\).+firefox/i, 'firefox'],
    // Firefox
    [/firefox\/([\w.]+)/i, 'firefox'],
];

const ENGINE_RESOLVER_MAP: [RegExp, Engines, VersionResolver?][] = [
    // EdgeHTML
    [/windows.+ edge\/([\w.]+)/i, 'edgeHtml'],
    // ArkWeb
    [/arkweb\/([\w.]+)/i, 'arkWeb'],
    // Blink
    [/webkit\/537\.36.+chrome\/(?!27)([\w.]+)/i, 'blink'],
    // Presto
    [/presto\/([\w.]+)/i, 'presto'],
    // WebKit
    [/webkit\/([\w.]+)/i, 'webKit'],
    // Trident
    [/trident\/([\w.]+)/i, 'trident'],
    // NetFront
    [/netfront\/([\w.]+)/i, 'netFront'],
    // KHTML
    [/khtml[\/ ]\(?([\w.]+)/i, 'khtml'],
    // Tasman
    [/tasman[\/ ]\(?([\w.]+)/i, 'tasman'],
    // Gecko
    [/rv:([\w.]{1,9})\b.+gecko/i, 'gecko']
];

const IN_APP_BROWSER_RESOLVER_MAP: [RegExp, InAppBrowsers][] = [
    // `kakaotalk-scrap` is KakaoTalk's link-preview crawler
    [/kakaotalk(?!-scrap)/i, 'kakaotalk'],
    [/\bline\/[\d.]/i, 'line'],
    [/instagram/i, 'instagram'],
    [/\bbarcelona[ \/][\d.]/i, 'threads'],
    [/\bfban\/|\bfbav\/|fb_iab/i, 'facebook'],
    [/naver\(inapp/i, 'naver'],
    [/daumapps/i, 'daum'],
    [/\bband\/[\d.]/i, 'band'],
    [/micromessenger/i, 'wechat'],
    [/twitter for|twitterandroid/i, 'twitter'],
    // `TikTokSpider` is a crawler, and gives an address at `tiktok.com`
    [/musical_ly|bytedancewebview|\btiktok(?!spider|\.com)/i, 'tiktok'],
    [/\blinkedinapp\b/i, 'linkedin'],
    [/snapchat\/[\d.]/i, 'snapchat'],
    [/\bgsa\/[\d.]/i, 'google'],
];

// Phones that unfold to a tablet-sized screen; unfolded, Chrome drops `Mobile` from their UA. Models from Google Play's supported device list.
const FOLDABLE_MODEL_PATTERNS: RegExp[] = [
    // Google Pixel Fold, motorola razr fold
    /\bfold\b/i,
    // Samsung Galaxy Z Fold and TriFold, with the Chinese W series
    /\bsm-(?:f9\d\d|w20[2-9]\d|w90\d\d)/i,
    // Samsung Galaxy Z Fold sold by docomo and au
    /\b(?:sc-(?:55[b-e]|56[fg]|57g)|scv44|scg(?:11|16|22|28|34|39|41))\b/i,
    // OnePlus Open, Oppo Find N
    /\b(?:cph(?:2499|2551|2671|2765)|peum00|phn110|p(?:kh|lp)1[12]0)\b/i,
    // Honor Magic V
    /\b(?:ver|fcp|mbh|pnm|fri)-/i,
    // vivo X Fold
    /\bv(?:2178a|2229a|2266a|2303a|2330|2337a|2429|2436a|2545a|2559)\b/i,
    // Xiaomi MIX Fold, Xiaomi 18 Fold
    /\b(?:m2011j18c|22061218c|2308cpxd0c|24072px77c|2608bpx34c)\b/i,
    // Tecno Phantom V Fold, nubia Fold
    /\b(?:tecno a[de]10|a502zt)\b/i,
];

const HIGH_ENTROPY_BRAND_NAME_MAP: Record<string, string> = {
    'Google Chrome': 'Chrome',
    'Microsoft Edge': 'Edge',
    'Microsoft Edge WebView2': 'Edge WebView2',
    'Android WebView': 'Chrome WebView',
    'HeadlessChrome': 'Chrome Headless',
    'OperaMobile': 'Opera Mobi',
};

let currentUserAgent: string = USER_AGENT;
let parsedCache: ParsedCache | null = null;
let parsedFromHighEntropyValuesOSName: OS | undefined = undefined;
let parsedFromHighEntropyValuesOSVersion: string | undefined = undefined;
let parsedFromHighEntropyValuesBrowserName: Browsers | undefined = undefined;
let parsedFromHighEntropyValuesBrowserVersion: string | undefined = undefined;
let parsedFromHighEntropyValuesEngineVersion: string | undefined = undefined;
let parsedFromHighEntropyValuesDevice: Devices | null = null;
let ready: Promise<void>;

function resolveWindowsVersion(string: string | undefined): string {
    if (typeof string === 'undefined') return '';

    const mapped: string | undefined = {
        '4.90': 'ME',
        '3.51': 'NT 3.51',
        '4.0': 'NT 4.0',
        '5.0': '2000',
        '5.1': 'XP',
        '5.2': 'XP',
        '6.0': 'Vista',
        '6.1': '7',
        '6.2': '8',
        '6.3': '8.1',
        '6.4': '10',
        '10.0': '10'
    }[string.replace(/[^\d.]/g, '')];

    if (typeof mapped !== 'undefined') return mapped;
    return string;
}

// Safari 1 and 2 state no `Version/`. WebKit builds per MDN browser-compat-data: Safari 1 is 85, Safari 2 is 412.
function resolveOldSafariVersion(string: string | undefined): string {
    if (typeof string === 'undefined') return '';

    const build: number = parseInt(string, 10);

    if (build >= 412) return '2';
    if (build >= 85) return '1';
    return '';
}

// Windows `platformVersion` per Microsoft Learn, "Detect Windows 11 and CPU architecture using User-Agent Client Hints": major 0 is Windows 7–8.1, 1–10 is Windows 10, 13 and above Windows 11.
// The minor of a major 0 follows the WICG UA-CH draft's legacy Windows version: 0.1 is 7, 0.2 is 8, 0.3 is 8.1. Anything else is `''`.
function resolveWindowsPlatformVersion(platformVersion: string): string {
    const parts: string[] = platformVersion.split('.');
    const major: number = parseInt(parts[0], 10);

    if (major === 0) {
        if (parts[1] === '1') return '7';
        if (parts[1] === '2') return '8';
        if (parts[1] === '3') return '8.1';
        return '';
    }

    if (major >= 13) return '11';
    if (major >= 1 && major <= 10) return '10';
    return '';
}

function resolveUnderscoreVersion(string: string | undefined): string {
    if (typeof string === 'undefined') return '';
    return string.replace(/_/g, '.');
}

function resolveVersion(string: string | undefined, resolver: VersionResolver): string {
    if (typeof resolver === 'function') return resolver(string);
    if (typeof resolver === 'string') return resolver;
    if (typeof string === 'undefined') return '';
    return string;
}

function compareVersion(lhs: string, rhs: string): -1 | 0 | 1 {
    const pa: string[] = lhs.split('.');
    const pb: string[] = rhs.split('.');
    const length: number = Math.max(pa.length, pb.length);

    for (let i: number = 0; i < length; i++) {
        let a: number;
        let b: number;

        if (i < pa.length) a = parseInt(pa[i], 10) || 0;
        else a = 0;

        if (i < pb.length) b = parseInt(pb[i], 10) || 0;
        else b = 0;

        if (a > b) return 1;
        if (a < b) return -1;
    }

    return 0;
}

function parseSafariVersion(): string {
    const execs: RegExpExecArray | null = /\) Version\/([\d.]+)/.exec(currentUserAgent);

    return execs !== null ? execs[1] : '';
}

function parseOS(): NameVersionPair<OS> {
    let name: OS = 'unknown';
    let version: string = '';

    for (let i: number = 0; i < OS_RESOLVER_MAP.length; i++) {
        const map: [RegExp, OS, VersionResolver?] = OS_RESOLVER_MAP[i];
        const matched: RegExpMatchArray | null = currentUserAgent.match(map[0]);

        if (matched !== null) {
            name = map[1];
            version = resolveVersion(matched[1], map[2]);
            break;
        }
    }

    // Safari on iOS/iPadOS 26 and later freezes the UA's OS version in 18.x (18_6, 18_6_2, then 18_7: WebKit bugs 298260, 298473); its `Version/` carries the real one.
    if (name === 'ios' && parseInt(version.split('.')[0], 10) === 18) {
        const safariVersion: string = parseSafariVersion();
        // Facebook's (`FBSV/26.0`) and Instagram's (`; iOS 26_0`) UAs have no `Version/`, but state the version themselves.
        const appVersion: RegExpExecArray | null = /(?:fbsv\/|; ios )(\d+(?:[._]\d+)*)/i.exec(currentUserAgent);

        if (parseInt(safariVersion.split('.')[0], 10) >= 26) version = safariVersion;
        else if (appVersion !== null && parseInt(appVersion[1], 10) >= 26) version = resolveUnderscoreVersion(appVersion[1]);
    }

    if (currentUserAgent === USER_AGENT) {
        if (ANDROID_DESKTOP_SITE) name = 'android';
        if (typeof parsedFromHighEntropyValuesOSName !== 'undefined') name = parsedFromHighEntropyValuesOSName;
        if (typeof parsedFromHighEntropyValuesOSVersion !== 'undefined') version = parsedFromHighEntropyValuesOSVersion;

        // iPadOS sends macOS's UA with a frozen `10_15_7`; its version is Safari's `Version/` (Safari ships with the OS), or `''` where the UA has none.
        if (name === 'macos' && typeof NAVIGATOR !== 'undefined' && NAVIGATOR !== null && typeof NAVIGATOR.standalone !== 'undefined' && typeof NAVIGATOR.maxTouchPoints === 'number' && NAVIGATOR.maxTouchPoints > 2) {
            name = 'ios';
            version = parseSafariVersion();
        }
    }

    return {
        name: name,
        version: version
    };
}

/**
 * Whether this is a web view in an iPad app. It sends macOS's UA like iPadOS Safari, but
 * without the `Safari` token every browser there has.
 */
function isIPadWebview(osName: OS): boolean {
    return osName === 'ios' && /macintosh.+applewebkit(?!.*safari)/i.test(currentUserAgent);
}

/**
 * Whether a model name, or a UA stating one, is a phone that unfolds to a tablet-sized screen.
 */
function isFoldable(value: string | null | undefined): boolean {
    if (typeof value !== 'string') return false;

    for (let i: number = 0; i < FOLDABLE_MODEL_PATTERNS.length; i++) {
        if (FOLDABLE_MODEL_PATTERNS[i].test(value)) return true;
    }

    return false;
}

function parseBrowser(osName: OS): NameVersionPair<Browsers> {
    let name: Browsers = 'unknown';
    let version: string = '';

    for (let i: number = 0; i < BROWSER_RESOLVER_MAP.length; i++) {
        const map: [RegExp, Browsers, VersionResolver?] = BROWSER_RESOLVER_MAP[i];
        const matched: RegExpMatchArray | null = currentUserAgent.match(map[0]);

        if (matched !== null) {
            name = map[1];
            version = resolveVersion(matched[1], map[2]);
            break;
        }
    }

    if (name === 'unknown' && isIPadWebview(osName)) name = 'safari';

    if (currentUserAgent === USER_AGENT) {
        if (typeof parsedFromHighEntropyValuesBrowserName !== 'undefined') name = parsedFromHighEntropyValuesBrowserName;
        if (typeof parsedFromHighEntropyValuesBrowserVersion !== 'undefined') version = parsedFromHighEntropyValuesBrowserVersion;
    }

    return {
        name: name,
        version: version
    };
}

function parseEngine(): NameVersionPair<Engines> {
    let name: Engines = 'unknown';
    let version: string = '';

    for (let i: number = 0; i < ENGINE_RESOLVER_MAP.length; i++) {
        const map: [RegExp, Engines, VersionResolver?] = ENGINE_RESOLVER_MAP[i];
        const matched: RegExpMatchArray | null = currentUserAgent.match(map[0]);

        if (matched !== null) {
            name = map[1];
            version = resolveVersion(matched[1], map[2]);
            break;
        }
    }

    if (currentUserAgent === USER_AGENT) {
        if (typeof parsedFromHighEntropyValuesEngineVersion !== 'undefined') version = parsedFromHighEntropyValuesEngineVersion;
    }

    return {
        name: name,
        version: version
    };
}

function parseInAppBrowser(): InAppBrowsers | null {
    for (let i: number = 0; i < IN_APP_BROWSER_RESOLVER_MAP.length; i++) {
        if (IN_APP_BROWSER_RESOLVER_MAP[i][0].test(currentUserAgent)) return IN_APP_BROWSER_RESOLVER_MAP[i][1];
    }

    return null;
}

function parseWebview(): boolean {
    // Android WebView: the `wv` token, or the legacy `Version/x Chrome/y` pairing that only a WebView (or the old stock browser) emits.
    if (/; ?wv\)/i.test(currentUserAgent)) return true;
    if (/\bversion\/[\d.]+ chrome\//i.test(currentUserAgent)) return true;
    // Desktop shells
    if (/\belectron\//i.test(currentUserAgent)) return true;
    // iOS WKWebView: an iOS UA with no `Safari` token at all
    if (/iphone|ipad|ipod/i.test(currentUserAgent) && /applewebkit/i.test(currentUserAgent) && /safari/i.test(currentUserAgent) === false) return true;
    if (isIPadWebview(getParsedCache().os.name)) return true;

    return parseInAppBrowser() !== null;
}

/**
 * The device form factor.
 *
 * @remarks
 * Client Hints `formFactors` wins when present. Otherwise iOS is split by the `iPad`
 * marker (iPadOS sends a desktop UA, which {@link parseOS} already re-classifies via
 * `maxTouchPoints`), and Android by the presence of the `Mobile` token — tablets omit it.
 * So do unfolded foldables, which are told apart by their model.
 */
function parseDevice(): Devices {
    if (currentUserAgent === USER_AGENT && parsedFromHighEntropyValuesDevice !== null) return parsedFromHighEntropyValuesDevice;

    const osName: OS = getParsedCache().os.name;

    if (osName === 'ios') {
        if (/ipad/i.test(currentUserAgent) || /macintosh/i.test(currentUserAgent)) return 'tablet';

        return 'mobile';
    }

    if (osName === 'android') return /\bmobile\b/i.test(currentUserAgent) || isFoldable(currentUserAgent) ? 'mobile' : 'tablet';
    if (osName === 'windows' || osName === 'macos') return 'desktop';

    if (osName === 'linux') {
        // Linux-based TVs (Tizen, webOS) have no form factor in this union.
        if (/smart-?tv|\btv\b|web0?s|tizen.+tv|hbbtv/i.test(currentUserAgent)) return 'unknown';
        // Tizen / KaiOS / Sailfish phones carry the `Mobile` token.
        if (/\bmobile\b/i.test(currentUserAgent)) return 'mobile';
        if (/\btablet\b/i.test(currentUserAgent)) return 'tablet';

        return 'desktop';
    }

    return 'unknown';
}

function getParsedCache(): ParsedCache {
    if (parsedCache !== null && parsedCache.userAgent === currentUserAgent) return parsedCache;

    const os: NameVersionPair<OS> = parseOS();

    parsedCache = {
        userAgent: currentUserAgent,
        os: os,
        browser: parseBrowser(os.name),
        engine: parseEngine(),
    };

    return parsedCache;
}

function invalidateCache(): void {
    parsedCache = null;

    parsedFromHighEntropyValuesOSName = undefined;
    parsedFromHighEntropyValuesOSVersion = undefined;
    parsedFromHighEntropyValuesBrowserName = undefined;
    parsedFromHighEntropyValuesBrowserVersion = undefined;
    parsedFromHighEntropyValuesEngineVersion = undefined;
    parsedFromHighEntropyValuesDevice = null;
}

function normalizeBrand(entry: UserAgentDataBrand): ModernUserAgentDataBrand {
    if (entry === null || typeof entry === 'undefined') return {brand: '', version: ''};
    if (typeof entry === 'string') return {brand: entry, version: ''};
    return {brand: entry.brand, version: entry.version};
}

function resolvedThenable(): Promise<void> {
    if (typeof Promise === 'function') return Promise.resolve();

    const thenable: { then: Function; catch: Function; finally: Function } = {
        then: function (onFulfilled?: (value: void) => unknown): unknown {
            if (typeof onFulfilled === 'function') onFulfilled(undefined);

            return thenable;
        },
        catch: function (): unknown {
            return thenable;
        },
        finally: function (onFinally?: () => void): unknown {
            if (typeof onFinally === 'function') onFinally();

            return thenable;
        },
    };

    return thenable as unknown as Promise<void>;
}

/**
 * The Client Hints version to use, or `undefined` to keep the UA's. A web view answers with a
 * shortened version (`14` where its UA says `14.0.1`), and an empty hint states nothing.
 */
function resolveHintVersion(parsed: string, hint: string): string | undefined {
    if (typeof hint !== 'string' || hint === '' || parsed.indexOf(hint + '.') === 0) return undefined;

    return hint;
}

function parseFromHighEntropyValues(): Promise<void> {
    if (typeof USER_AGENT_DATA === 'undefined' || typeof USER_AGENT_DATA.getHighEntropyValues === 'undefined') return resolvedThenable();

    return USER_AGENT_DATA
        .getHighEntropyValues(['brands', 'fullVersionList', 'mobile', 'platform', 'platformVersion', 'formFactors', 'model'])
        .then(function (result: UserAgentDataValues): void {
            try {
                const brands: UserAgentDataBrand[] = result.fullVersionList || result.brands || [];
                const platformVersion: string | null | undefined = result.platformVersion;
                const platform: string | null | undefined = result.platform;
                const parsed: ParsedCache = getParsedCache();
                // In "Desktop site" the hints call Android `Linux` and the device a desktop. An Android laptop sends the same UA, but its hints say `Android`.
                const desktopSite: boolean = ANDROID_DESKTOP_SITE && !/android/i.test(String(platform));
                let browserName: string = parsed.browser.name;
                let prevBrandName: string | null = null;

                for (let i: number = 0; i < brands.length; i++) {
                    const brand: ModernUserAgentDataBrand = normalizeBrand(brands[i]);
                    const brandVersion: string = brand.version;
                    let brandName: string = brand.brand;

                    if (/not.a.brand/i.test(brandName)) continue;
                    // Whale, Yandex and other browsers whose UA reads as Chrome add their own brand, with their own version number.
                    if (parsed.browser.name === 'chrome' && brandName !== 'Chromium' && typeof HIGH_ENTROPY_BRAND_NAME_MAP[brandName] === 'undefined') continue;

                    // `browserName` starts as the parsed lower-case name (`'chrome'`), so the Chromium tests ignore case.
                    if (prevBrandName === null || (/chrom/i.test(prevBrandName) && brandName !== 'Chromium') || (prevBrandName === 'Edge' && /WebView2/.test(brandName))) {
                        brandName = HIGH_ENTROPY_BRAND_NAME_MAP[brandName] || brandName;
                        prevBrandName = browserName;

                        if (prevBrandName === null || /chrom/i.test(prevBrandName) || !/chrom/i.test(brandName)) {
                            browserName = brandName;

                            if (browserName === 'Chrome' || browserName === 'Chrome WebView' || browserName === 'Chrome Headless') parsedFromHighEntropyValuesBrowserName = 'chrome';
                            else if (browserName === 'Edge' || browserName === 'Edge WebView2') parsedFromHighEntropyValuesBrowserName = 'edge';
                            else if (browserName === 'Opera Mobi') parsedFromHighEntropyValuesBrowserName = 'opera';

                            parsedFromHighEntropyValuesBrowserVersion = resolveHintVersion(parsed.browser.version, brandVersion);
                        }

                        prevBrandName = brandName;
                    }

                    if (brandName === 'Chromium') parsedFromHighEntropyValuesEngineVersion = resolveHintVersion(parsed.engine.version, brandVersion);
                }

                if (typeof platformVersion === 'string' && !desktopSite) {
                    if (/linux|chrom(?:e|ium) ?os/i.test(String(result.platform))) {
                        // ChromeOS reports its own build number here, which is not a Linux version.
                        parsedFromHighEntropyValuesOSVersion = '';
                    } else if (parsed.os.name === 'windows') {
                        // Only a UA stating `Windows NT 10.0` is ambiguous (10, 11, or 7–8.1 behind a reduced UA). Before its UniversalApiContract
                        // source, Chromium sent the NT version here (6.1 on Windows 7), so a UA naming an older Windows keeps its own version.
                        const windowsVersion: string = parsed.os.version === '10' ? resolveWindowsPlatformVersion(platformVersion) : '';

                        if (windowsVersion !== '') parsedFromHighEntropyValuesOSVersion = windowsVersion;
                    } else {
                        parsedFromHighEntropyValuesOSVersion = resolveHintVersion(parsed.os.version, platformVersion);
                    }
                }

                if (typeof platform === 'string' && !desktopSite) {
                    if (/android/i.test(platform)) parsedFromHighEntropyValuesOSName = 'android';
                    else if (/ios|iphone|ipad/i.test(platform)) parsedFromHighEntropyValuesOSName = 'ios';
                    else if (/windows|win32/i.test(platform)) parsedFromHighEntropyValuesOSName = 'windows';
                    else if (/macos|macintel/i.test(platform)) parsedFromHighEntropyValuesOSName = 'macos';
                    else if (/linux|chrom(?:e|ium) ?os/i.test(platform)) parsedFromHighEntropyValuesOSName = 'linux';
                }

                const formFactors: string[] | null | undefined = result.formFactors;

                if (typeof formFactors !== 'undefined' && formFactors !== null && typeof formFactors.length === 'number' && !desktopSite) {
                    for (let i: number = 0; i < formFactors.length; i++) {
                        const formFactor: string = String(formFactors[i]).toLowerCase();

                        if (formFactor === 'tablet') parsedFromHighEntropyValuesDevice = 'tablet';
                        else if (formFactor === 'mobile') parsedFromHighEntropyValuesDevice = 'mobile';
                        // Chrome answers `Desktop` on Android tablets, whose UA then says `Android` without `Mobile`.
                        else if (formFactor === 'desktop' && !/android/i.test(USER_AGENT)) parsedFromHighEntropyValuesDevice = 'desktop';
                    }
                }

                if (parsedFromHighEntropyValuesDevice === null && result.mobile === true) parsedFromHighEntropyValuesDevice = 'mobile';
                if (isFoldable(result.model)) parsedFromHighEntropyValuesDevice = 'mobile';
            } catch (_: unknown) {
            } finally {
                parsedCache = null;
            }
        })
        .catch(function (): void {
            parsedCache = null;
        });
}

const ORIGINAL_USER_AGENT_TIMEOUT: number = 1000;
const ORIGINAL_USER_AGENT_WORKER: string = 'onconnect=function(e){var n=navigator,d=n.userAgentData;function s(h){e.ports[0].postMessage({userAgent:n.userAgent,platformVersion:h&&h.platformVersion,model:h&&h.model});close()}if(d&&d.getHighEntropyValues)d.getHighEntropyValues(["platformVersion","model"]).then(s,function(){s()});else s()}';

function mergeOriginalUserAgent(original: OriginalUserAgent | null | undefined): void {
    if (typeof original === 'undefined' || original === null || typeof original.userAgent !== 'string') return;

    const matched: RegExpExecArray | null = /android ([\d.]+)/i.exec(original.userAgent);

    if (matched === null) return;

    parsedFromHighEntropyValuesOSVersion = original.platformVersion || matched[1];

    // Firefox says `Mobile` on tablets too.
    if (isFoldable(original.model) || (/\bmobile\b/i.test(original.userAgent) && !/firefox/i.test(original.userAgent))) parsedFromHighEntropyValuesDevice = 'mobile';

    parsedCache = null;
}

/**
 * Reads the UA and Client Hints that "Desktop site" replaced.
 *
 * @remarks
 * Chromium and Firefox replace them per tab, and a shared worker belongs to no tab, so it still
 * gets the browser's own. Where there is no `SharedWorker` (Chrome 147, Samsung Internet 30 and
 * earlier) or the page's CSP blocks it, the version stays `''` and the device `'tablet'`.
 */
function lookupOriginalUserAgent(): Promise<void> {
    const SharedWorkerConstructor: (new (url: string) => SharedWorkerLike) | undefined = GLOBAL.SharedWorker;
    const BlobConstructor: (new (parts: string[], options: { type: string }) => unknown) | undefined = GLOBAL.Blob;
    const url: URLLike | undefined = GLOBAL.URL;

    if (typeof Promise !== 'function' || typeof SharedWorkerConstructor !== 'function' || typeof BlobConstructor !== 'function' || typeof url === 'undefined' || typeof url.createObjectURL !== 'function') return resolvedThenable();

    return new Promise<void>(function (resolve: () => void): void {
        try {
            const source: string = url.createObjectURL(new BlobConstructor([ORIGINAL_USER_AGENT_WORKER], {type: 'text/javascript'}));

            const settle: () => void = function (): void {
                url.revokeObjectURL(source);
                resolve();
            };

            // A late answer still updates the result.
            if (typeof GLOBAL.setTimeout === 'function') GLOBAL.setTimeout(resolve, ORIGINAL_USER_AGENT_TIMEOUT);

            const worker: SharedWorkerLike = new SharedWorkerConstructor(source);

            worker.onerror = settle;
            worker.port.onmessage = function (event: { data: unknown }): void {
                mergeOriginalUserAgent(event.data as OriginalUserAgent);
                settle();
            };
        } catch (_: unknown) {
            resolve();
        }
    });
}

function refine(): Promise<void> {
    const hints: Promise<void> = parseFromHighEntropyValues();

    if (!ANDROID_DESKTOP_SITE || typeof Promise !== 'function') return hints;

    return Promise.all([hints, lookupOriginalUserAgent()]).then(function (): void {
    });
}

const GPU_LOOKUP_TIMEOUT: number = 2000;
const SOFTWARE_RENDERER_PATTERN: RegExp = /swiftshader|llvmpipe|softpipe|software|basic render driver/i;
const BROWSER_GPU_VENDOR_PATTERN: RegExp = /^(?:webkit|mozilla|google inc\.?)$/i;
const GPU_VENDOR_RESOLVER_MAP: [RegExp, string][] = [
    [/\bapple\b/i, 'apple'],
    [/nvidia|geforce|quadro|\brtx\b/i, 'nvidia'],
    [/\bamd\b|\bati\b|radeon/i, 'amd'],
    [/intel/i, 'intel'],
    [/qualcomm|adreno/i, 'qualcomm'],
    [/\barm\b|mali/i, 'arm'],
    [/imagination|powervr/i, 'imagination'],
    [/microsoft|basic render driver/i, 'microsoft'],
    [/swiftshader/i, 'google'],
    [/mesa|llvmpipe|softpipe/i, 'mesa'],
];

let gpu: GPU | null = null;
let gpuReady: Promise<void> | null = null;

function toGPUString(value: unknown): string {
    return typeof value === 'string' ? value : '';
}

/**
 * Maps a vendor or renderer string to a known vendor, or `null` when none is recognised.
 */
function matchGPUVendor(value: string): string | null {
    for (let i: number = 0; i < GPU_VENDOR_RESOLVER_MAP.length; i++) {
        if (GPU_VENDOR_RESOLVER_MAP[i][0].test(value)) return GPU_VENDOR_RESOLVER_MAP[i][1];
    }

    return null;
}

function setGPU(next: GPU): void {
    if (typeof Object.freeze === 'function') Object.freeze(next);

    gpu = next;
}

function createGPUCanvas(): CanvasLike | null {
    try {
        const document: DocumentLike | undefined = GLOBAL.document;

        if (typeof document !== 'undefined' && document !== null && typeof document.createElement === 'function') return document.createElement('canvas') as CanvasLike;
        // Workers have no document, but may have OffscreenCanvas.
        if (typeof GLOBAL.OffscreenCanvas === 'function') return new GLOBAL.OffscreenCanvas(1, 1);
    } catch (_: unknown) {
    }

    return null;
}

function readWebGL(): { vendor: string; renderer: string } {
    const canvas: CanvasLike | null = createGPUCanvas();

    if (canvas === null || typeof canvas.getContext !== 'function') return {vendor: '', renderer: ''};

    let gl: WebGLContextLike | null = null;

    try {
        gl = (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')) as WebGLContextLike | null;

        if (gl === null || typeof gl.getParameter !== 'function') return {vendor: '', renderer: ''};

        // Chromium is retiring the extension and already returns the unmasked strings from VENDOR / RENDERER, so those are the fallback.
        const info: WebGLDebugRendererInfoLike | null = gl.getExtension('WEBGL_debug_renderer_info') as WebGLDebugRendererInfoLike | null;
        let vendor: string = '';
        let renderer: string = '';

        if (info !== null && typeof info === 'object') {
            vendor = toGPUString(gl.getParameter(info.UNMASKED_VENDOR_WEBGL));
            renderer = toGPUString(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
        }

        if (vendor.length === 0) vendor = toGPUString(gl.getParameter(gl.VENDOR));
        if (renderer.length === 0) renderer = toGPUString(gl.getParameter(gl.RENDERER));

        return {vendor: vendor, renderer: renderer};
    } catch (_: unknown) {
        return {vendor: '', renderer: ''};
    } finally {
        // Browsers cap live WebGL contexts (~16); give this one back instead of waiting for GC.
        try {
            if (gl !== null) {
                const lose: WebGLLoseContextLike | null = gl.getExtension('WEBGL_lose_context') as WebGLLoseContextLike | null;

                if (lose !== null && typeof lose === 'object') lose.loseContext();
            }
        } catch (_: unknown) {
        }
    }
}

function resolveWebGLVendor(vendor: string, renderer: string): string {
    // The renderer usually names the silicon (`ANGLE (NVIDIA, …)`, `Adreno (TM) 650`) while the vendor is often the browser's (`Google Inc. (NVIDIA)`, `WebKit`), so the renderer is asked first.
    const fromRenderer: string | null = matchGPUVendor(renderer);

    if (fromRenderer !== null) return fromRenderer;

    const fromVendor: string | null = matchGPUVendor(vendor);

    if (fromVendor !== null) return fromVendor;
    if (vendor.length === 0 || BROWSER_GPU_VENDOR_PATTERN.test(vendor)) return '';

    return vendor.toLowerCase();
}

function mergeWebGPUInfo(info: WebGPUAdapterInfoLike | undefined, fallbackAdapter: boolean): void {
    if (typeof info === 'undefined' || info === null || gpu === null) return;

    const current: GPU = gpu;
    const vendor: string = toGPUString(info.vendor);
    const description: string = toGPUString(info.description);
    let resolvedVendor: string = current.vendor;

    if (vendor.length > 0) resolvedVendor = matchGPUVendor(vendor) || vendor.toLowerCase();

    setGPU({
        vendor: resolvedVendor,
        architecture: toGPUString(info.architecture) || current.architecture,
        device: toGPUString(info.device) || current.device,
        description: description || current.description,
        renderer: current.renderer,
        software: current.software || fallbackAdapter || info.isFallbackAdapter === true || SOFTWARE_RENDERER_PATTERN.test(description),
    });
}

function lookupWebGPU(): Promise<void> {
    const webGPU: WebGPULike | undefined = typeof NAVIGATOR !== 'undefined' && NAVIGATOR !== null ? NAVIGATOR.gpu : undefined;

    if (typeof Promise !== 'function' || typeof webGPU === 'undefined' || webGPU === null || typeof webGPU.requestAdapter !== 'function') return resolvedThenable();

    let lookup: Promise<void>;

    try {
        lookup = webGPU
            .requestAdapter()
            .then(function (adapter: WebGPUAdapterLike | null): Promise<void> | void {
                if (adapter === null || typeof adapter !== 'object') return;

                const fallbackAdapter: boolean = adapter.isFallbackAdapter === true;

                if (typeof adapter.info !== 'undefined' && adapter.info !== null) return mergeWebGPUInfo(adapter.info, fallbackAdapter);
                // Chromium 113–126 only had the (since removed) async form.
                if (typeof adapter.requestAdapterInfo === 'function') {
                    return adapter.requestAdapterInfo().then(function (info: WebGPUAdapterInfoLike): void {
                        mergeWebGPUInfo(info, fallbackAdapter);
                    });
                }
            })
            .then(undefined, function (): void {
            });
    } catch (_: unknown) {
        return resolvedThenable();
    }

    if (typeof GLOBAL.setTimeout !== 'function') return lookup;

    const setTimeout: (handler: () => void, timeout: number) => unknown = GLOBAL.setTimeout;

    // Some drivers stall adapter creation; never let that hold `gpuReady` hostage. A late answer still updates `gpu`.
    return Promise.race([
        lookup,
        new Promise<void>(function (resolve: () => void): void {
            setTimeout(resolve, GPU_LOOKUP_TIMEOUT);
        }),
    ]);
}

function startGPU(): Promise<void> {
    if (gpuReady !== null) return gpuReady;

    const webGL: { vendor: string; renderer: string } = readWebGL();

    setGPU({
        vendor: resolveWebGLVendor(webGL.vendor, webGL.renderer),
        architecture: '',
        device: '',
        description: '',
        renderer: webGL.renderer,
        software: SOFTWARE_RENDERER_PATTERN.test(webGL.renderer),
    });

    return gpuReady = lookupWebGPU();
}

ready = refine();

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

    set userAgent(userAgent: string) {
        if (currentUserAgent === userAgent) return;

        currentUserAgent = userAgent;
        invalidateCache();

        // Client Hints describe the real environment, so they are only merged back in when the real UA is active. Re-requesting them for a custom UA is pure waste.
        ready = userAgent === USER_AGENT ? refine() : resolvedThenable();
    },

    reset(): void {
        if (currentUserAgent === USER_AGENT) return;

        currentUserAgent = USER_AGENT;
        invalidateCache();

        ready = refine();
    },

    get userAgent(): string {
        return currentUserAgent;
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

export default PlatformKit;
