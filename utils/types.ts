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
     * The User-Agent Client Hints the browser sent, or `null` where there are none.
     *
     * @remarks
     * Filled once {@link PlatformKitInstance.ready} settles. Stays `null` in browsers without
     * Client Hints, on pages served over plain HTTP, and while `userAgent` is overridden. Each
     * read returns a frozen snapshot and asks the browser for nothing. A value of another type than
     * the standard's is brought to it.
     *
     * `platformVersion` is not the Windows version: use {@link PlatformKitInstance.os} for that.
     * With "Desktop site" on, Android's own values are read from a `SharedWorker`; where that is
     * unavailable these are the replaced ones (`platform` `'Linux'`, an empty `model`).
     */
    get highEntropyValues(): HighEntropyValues | null;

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
     * Without Client Hints the system's fonts tell macOS from 10.15 on and Windows 10 or 11, on the
     * first read of `version`, which can take nearly a second. They give the major version alone
     * (`'15'`, `'26'`). A macOS they do not tell is `''`, such a Windows `'10'`.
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
     * which tablets omit. A UA that names Windows Phone is `'mobile'`. `mobile: false` on
     * its own is not treated as desktop, since it cannot distinguish a tablet from one.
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
     * UC Browser, QQ Browser, MIUI Browser, HeyTap Browser and Quark can send such a UA too; told
     * by name, they are not web views, unless the UA has the `wv` token.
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
