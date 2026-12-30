/**
 * User-agent & platform detector for the current environment.
 *
 * @remarks
 * Detection is best-effort: a UA can be spoofed. On Chromium the most accurate versions come from
 * Client Hints: await {@link PlatformKitInstance.ready} first.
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
     * Resolves once the User-Agent Client Hints have merged in, at once where there are none.
     *
     * @remarks
     * Until then the values come from the UA string, and the version of macOS and of Windows 8.1, 10 or 11
     * from the system's fonts. On Android with "Desktop site" on it can take up to 1 second. Re-created
     * whenever `userAgent` is set.
     */
    get ready(): Promise<void>;

    /**
     * Callback form of {@link PlatformKitInstance.ready}.
     *
     * @remarks
     * For environments without `Promise` (IE, old WebKit), where `ready` cannot be `await`ed. There the
     * callback runs synchronously.
     */
    whenReady(callback: () => void): void;

    /**
     * Overrides the UA string to parse an arbitrary user agent.
     *
     * @remarks
     * Changes detection for every reader until {@link PlatformKitInstance.reset} is called. Only the string is
     * parsed: no Client Hints, no fonts.
     */
    set userAgent(userAgent: string);

    /**
     * Undoes a {@link PlatformKitInstance.userAgent} override and merges the Client Hints again.
     */
    reset(): void;

    /**
     * The UA string used for detection: the real one, or an override.
     */
    get userAgent(): string;

    /**
     * The User-Agent Client Hints the browser sent, as a frozen snapshot, or `null` where there are none.
     *
     * @remarks
     * `null` until {@link PlatformKitInstance.ready} settles too, and while `userAgent` is overridden. For the
     * Windows version use {@link PlatformKitInstance.os}, not `platformVersion`. With "Desktop site" on these are
     * Android's own values where `SharedWorker` is available, else a desktop's.
     */
    get highEntropyValues(): HighEntropyValues | null;

    /**
     * The operating system: `'windows'`, `'macos'`, `'android'`, `'ios'`, `'linux'` or `'unknown'`.
     *
     * @remarks
     * `version` is `''` where it is not known, and on Linux-based platforms (ChromeOS, Tizen, webOS).
     * Where the UA and Client Hints leave the version of macOS or Windows open, its first read measures
     * the system's fonts, which can take nearly a second. They give the major version alone (`'15'`,
     * `'26'`); what they do not tell stays the UA's (`'10.15.7'`, `'10'`).
     */
    get os(): OSInfo;

    /**
     * The browser: `'chrome'`, `'safari'`, `'edge'`, `'firefox'`, `'opera'`, `'ie'`, `'samsung'` or
     * `'unknown'`.
     */
    get browser(): NameVersionPair<Browsers>;

    /**
     * The rendering engine, e.g. `'blink'`, `'webKit'`, `'gecko'`, or `'unknown'`.
     */
    get engine(): NameVersionPair<Engines>;

    /**
     * The device form factor: `'mobile'`, `'tablet'`, `'desktop'`, or `'unknown'`.
     *
     * @remarks
     * Known foldables are `'mobile'`, folded or not. Without their model (Firefox, plain HTTP) an
     * unfolded one can read as `'tablet'`. With "Desktop site" on, an Android device is `'tablet'` unless
     * its original UA says otherwise.
     */
    get device(): Devices;

    /**
     * Whether the page runs in an embedded web view, an in-app browser or Electron.
     *
     * @remarks
     * UC Browser, QQ Browser, MIUI Browser, HeyTap Browser and Quark can send a web view's UA. They are
     * `false`, unless it has the `wv` token.
     */
    get webview(): boolean;

    /**
     * The in-app browser the page runs in, e.g. `'kakaotalk'`, or `null`.
     *
     * @remarks
     * On iOS {@link PlatformKitInstance.browser} is `'safari'` there, without a version where the UA states none.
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
     * `minimal-ui` and `window-controls-overlay` count too. `fullscreen` does not: a tab matches it after
     * `requestFullscreen()`.
     */
    get standalone(): boolean;

    /**
     * The graphics adapter, as far as the browser describes it, whatever `userAgent` is set to.
     *
     * @remarks
     * Nothing runs at import. The first read asks WebGL at once and WebGPU in the background: read again
     * after {@link PlatformKitInstance.gpuReady} settles. Each read returns a frozen snapshot. Browsers keep it
     * coarse: Safari says `'Apple GPU'`, Firefox a bucketed model.
     */
    get gpu(): GPU;

    /**
     * Resolves once the lookup behind {@link PlatformKitInstance.gpu} has ended, after 2 seconds at most. Starts it
     * if `gpu` has not been read yet. Never rejects.
     */
    get gpuReady(): Promise<void>;

    /**
     * Compares two dotted version strings as numbers, segment by segment.
     *
     * @returns `1` if `lhs > rhs`, `-1` if `lhs < rhs`, `0` if equal.
     *
     * @remarks
     * What is missing or not a number counts as `0`: `'15'` equals `'15.0'`, `''` and `'XP'` are the
     * lowest. Compare within one OS's numbers: Windows `'98'` and `'2000'` are above `'11'`.
     */
    compareVersion(lhs: string, rhs: string): -1 | 0 | 1;
}

export type OS = 'unknown' | 'windows' | 'macos' | 'android' | 'ios' | 'linux';
export type Browsers = 'unknown' | 'chrome' | 'safari' | 'edge' | 'firefox' | 'opera' | 'ie' | 'samsung';
export type Engines = 'unknown' | 'edgeHtml' | 'arkWeb' | 'blink' | 'presto' | 'webKit' | 'trident' | 'netFront' | 'khtml' | 'tasman' | 'gecko';
export type Devices = 'unknown' | 'mobile' | 'tablet' | 'desktop';
export type InAppBrowsers = 'kakaotalk' | 'line' | 'instagram' | 'facebook' | 'naver' | 'daum' | 'band' | 'wechat' | 'twitter' | 'tiktok' | 'threads' | 'linkedin' | 'snapchat' | 'google' | 'whatsapp' | 'bing' | 'alipay' | 'zalo' | 'klarna' | 'kakaostory';

/**
 * A brand of the browser with its version, e.g. `{ brand: 'Chromium', version: '159.0.8154.59' }`.
 */
export interface HighEntropyBrand {
    readonly brand: string;
    readonly version: string;
}

/**
 * A snapshot of the User-Agent Client Hints. What the browser did not send is `''`, `[]` or `false`.
 */
export interface HighEntropyValues {
    /**
     * The brands with their major version.
     */
    readonly brands: readonly HighEntropyBrand[];
    /**
     * The brands with their full version.
     */
    readonly fullVersionList: readonly HighEntropyBrand[];
    /**
     * Whether the device is a phone, by the browser. `false` on tablets.
     */
    readonly mobile: boolean;
    /**
     * The operating system, e.g. `'Windows'`, `'macOS'`, `'Android'`.
     */
    readonly platform: string;
    /**
     * The version of the operating system, e.g. `'16.0.0'`. On Windows a number of its own. In
     * Chrome 90-92 `'10.15.7'` stands for every macOS from 11 on too.
     */
    readonly platformVersion: string;
    /**
     * The form factors, e.g. `['Desktop']`.
     */
    readonly formFactors: readonly string[];
    /**
     * The device model, e.g. `'SM-S938N'`. `''` on desktops.
     */
    readonly model: string;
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

export interface OSInfo extends NameVersionPair<OS> {
    /**
     * `true` where the browser sends this `version` on several versions of the system, and neither the
     * fonts nor the Client Hints tell which: macOS `'10.15.7'`, Windows `'8'`, `'10'` and `'11'`,
     * Android `'10'`, iOS `'18.7'`.
     *
     * @remarks
     * `false` does not promise that `version` is right. Its first read can measure the fonts, as that
     * of `version` does.
     */
    readonly versionAmbiguous: boolean;
}
