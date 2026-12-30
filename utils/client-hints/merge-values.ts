import {ANDROID_DESKTOP_SITE, USER_AGENT, USER_AGENT_DATA} from "../common/get-global";
import {resolvedThenable} from "../common/resolved-thenable";
import {isRecord} from "../common/type-guards";
import {compareVersion} from "../common/version";
import {ParsedCache, state} from "../state";
import {HighEntropyBrand, HighEntropyValues, NameVersionPair, OS} from "../types";
import {parseEngine} from "../user-agent/engine";
import {isFoldable} from "../user-agent/foldable";
import {parseOS} from "../user-agent/os";
import {getParsedCache} from "../user-agent/parse";
import {readHint, shapeHighEntropyValues} from "./shape-values";

// Not `XBOXToolbar`, an add-on of Internet Explorer.
const XBOX_PATTERN: RegExp = /\bxbox(?![a-z])/i;

export const HIGH_ENTROPY_HINTS: string[] = ['brands', 'fullVersionList', 'mobile', 'platform', 'platformVersion', 'formFactors', 'model'];

const HIGH_ENTROPY_BRAND_NAME_MAP: Record<string, string> = {
    'Google Chrome': 'Chrome',
    'Microsoft Edge': 'Edge',
    'Microsoft Edge WebView2': 'Edge WebView2',
    'Android WebView': 'Chrome WebView',
    'HeadlessChrome': 'Chrome Headless',
    'OperaMobile': 'Opera Mobi',
};

// Browser:     Chromium browsers (Windows)
// Version:     Windows 7 and later
// Bug:         `platformVersion` is not the Windows version: `0.3` is 8.1, 1 to 10 are 10, 13 and above are 11.
// Rationale:   0.x by the WICG draft, the rest by Microsoft. Run on Windows 10 and 11, not on 7 to 8.1.
// Sources:     https://learn.microsoft.com/en-us/microsoft-edge/web-platform/how-to-detect-win11
//              https://wicg.github.io/ua-client-hints/#get-the-legacy-windows-version-number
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

/**
 * The Client Hints version, or `undefined` to keep the UA's: a web view's hint can be shorter (`14`
 * for `14.0.1`).
 */
function resolveHintVersion(parsed: string, hint: string): string | undefined {
    if (hint === '' || parsed.indexOf(hint + '.') === 0) return undefined;

    return hint;
}

export function parseFromHighEntropyValues(): Promise<void> {
    if (typeof USER_AGENT_DATA === 'undefined' || typeof USER_AGENT_DATA.getHighEntropyValues === 'undefined') return resolvedThenable();

    return USER_AGENT_DATA
        .getHighEntropyValues(HIGH_ENTROPY_HINTS.slice())
        .then(function (result: unknown): void {
            try {
                if (!isRecord(result)) return;

                const values: HighEntropyValues = shapeHighEntropyValues(result);
                // A Chrome started with `--user-agent` sends an empty full list: its brands do not fit that UA.
                const brands: readonly HighEntropyBrand[] = isRecord(readHint(result, 'fullVersionList')) ? values.fullVersionList : values.brands;
                const platformVersion: string = values.platformVersion;
                const platform: string = values.platform;
                const parsed: ParsedCache = getParsedCache();
                // The UA's version: reading the one of `parsed` would measure the fonts.
                const os: NameVersionPair<OS> = parseOS();
                // In "Desktop site" the hints say `Linux`. An Android laptop has the same UA, but its hints say `Android`.
                const desktopSite: boolean = ANDROID_DESKTOP_SITE && !/android/i.test(platform);

                // Browser:     Edge (Xbox)
                // Version:     All versions whose UA names Xbox
                // Bug:         The hints call the platform `Windows`, though a console is not a Windows PC.
                // Rationale:   Xbox has no name here, so it stays `unknown`. From published UAs, not run.
                // Sources:     https://github.com/nielsbasjes/yauaa/blob/main/analyzer/src/main/resources/UserAgents/GameConsoles.yaml
                //              https://github.com/faisalman/ua-parser-js/pull/696
                const platformUntold: boolean = desktopSite || XBOX_PATTERN.test(USER_AGENT);

                state.highEntropyValues = values;

                let browserName: string = parsed.browser.name;
                let prevBrandName: string | null = null;

                for (let i: number = 0; i < brands.length; i++) {
                    const brandVersion: string = brands[i].version;
                    let brandName: string = brands[i].brand;

                    if (/not.a.brand/i.test(brandName)) continue;
                    // Whale, Yandex and others add a brand with a version number of their own.
                    if (parsed.browser.name === 'chrome' && brandName !== 'Chromium' && typeof HIGH_ENTROPY_BRAND_NAME_MAP[brandName] === 'undefined') continue;

                    // `browserName` starts in lower case (`'chrome'`).
                    if (prevBrandName === null || (/chrom/i.test(prevBrandName) && brandName !== 'Chromium') || (prevBrandName === 'Edge' && /WebView2/.test(brandName))) {
                        brandName = HIGH_ENTROPY_BRAND_NAME_MAP[brandName] || brandName;
                        prevBrandName = browserName;

                        if (prevBrandName === null || /chrom/i.test(prevBrandName) || !/chrom/i.test(brandName)) {
                            browserName = brandName;

                            if (browserName === 'Chrome' || browserName === 'Chrome WebView' || browserName === 'Chrome Headless') state.hintedBrowserName = 'chrome';
                            else if (browserName === 'Edge' || browserName === 'Edge WebView2') state.hintedBrowserName = 'edge';
                            else if (browserName === 'Opera Mobi') state.hintedBrowserName = 'opera';

                            state.hintedBrowserVersion = resolveHintVersion(parsed.browser.version, brandVersion);
                        }

                        prevBrandName = brandName;
                    }

                    if (brandName === 'Chromium') state.hintedEngineVersion = resolveHintVersion(parsed.engine.version, brandVersion);
                }

                if (!platformUntold) {
                    if (/linux|chrom(?:e|ium) ?os/i.test(platform)) {
                        // ChromeOS sends its own build number.
                        state.hintedOSVersion = '';
                    } else if (os.name === 'windows') {
                        // Only `Windows NT 10.0` is ambiguous. A UA that names an older Windows keeps its version:
                        // old Chromium sent the NT version here (6.1 on Windows 7).
                        const windowsVersion: string = os.version === '10' ? resolveWindowsPlatformVersion(platformVersion) : '';

                        if (windowsVersion !== '') state.hintedOSVersion = windowsVersion;

                        // Browser:     Chromium browsers (Windows)
                        // Version:     90 ≤ v ≤ 94
                        // Bug:         `platformVersion` is 10 on Windows 11 too.
                        // Rationale:   So the fonts decide there. Run on 94 and 95.
                        // Sources:     https://github.com/chromium/chromium/blob/95.0.4638.54/components/embedder_support/user_agent_utils.cc#L245-L246
                        if (os.version === '10' && platformVersion !== '' && compareVersion(parseEngine().version, '95') >= 0) state.hintedOSVersionAmbiguous = windowsVersion === '';
                    } else if (platformVersion !== '') {
                        state.hintedOSVersion = resolveHintVersion(os.version, platformVersion);

                        // Browser:     Chromium browsers (macOS)
                        // Version:     90 ≤ v ≤ 92
                        // Bug:         `platformVersion` is 10.15.7 on every later macOS too.
                        // Rationale:   So the fonts decide there. Run on 92 and 93. 10.16 names no macOS in any version.
                        // Sources:     https://github.com/chromium/chromium/blob/93.0.4577.82/components/embedder_support/user_agent_utils.cc#L148-L154
                        if (os.name !== 'macos' || compareVersion(parseEngine().version, '93') >= 0) state.hintedOSVersionAmbiguous = /^10\.16(?:\.|$)/.test(platformVersion);
                    }
                }

                if (!platformUntold) {
                    if (/android/i.test(platform)) state.hintedOSName = 'android';
                    else if (/ios|iphone|ipad/i.test(platform)) state.hintedOSName = 'ios';
                    else if (/windows|win32/i.test(platform)) state.hintedOSName = 'windows';
                    else if (/macos|macintel/i.test(platform)) state.hintedOSName = 'macos';
                    else if (/linux|chrom(?:e|ium) ?os/i.test(platform)) state.hintedOSName = 'linux';
                }

                if (!platformUntold) {
                    for (let i: number = 0; i < values.formFactors.length; i++) {
                        const formFactor: string = values.formFactors[i].toLowerCase();

                        if (formFactor === 'tablet') state.hintedDevice = 'tablet';
                        else if (formFactor === 'mobile') state.hintedDevice = 'mobile';
                        // Chrome says `Desktop` on Android tablets.
                        else if (formFactor === 'desktop' && !/android/i.test(USER_AGENT)) state.hintedDevice = 'desktop';
                    }
                }

                if (state.hintedDevice === null && values.mobile) state.hintedDevice = 'mobile';
                if (isFoldable(values.model)) state.hintedDevice = 'mobile';
            } catch (_: unknown) {
            } finally {
                state.parsedCache = null;
            }
        })
        .catch(function (): void {
            state.parsedCache = null;
        });
}
