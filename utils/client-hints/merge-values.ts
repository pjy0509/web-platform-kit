import {ANDROID_DESKTOP_SITE, USER_AGENT, USER_AGENT_DATA} from "../common/get-global";
import {resolvedThenable} from "../common/resolved-thenable";
import {isRecord} from "../common/type-guards";
import {ParsedCache, state} from "../state";
import {HighEntropyBrand, HighEntropyValues} from "../types";
import {isFoldable} from "../user-agent/foldable";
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

/**
 * The Client Hints version to use, or `undefined` to keep the UA's. A web view answers with a
 * shortened version (`14` where its UA says `14.0.1`), and an empty hint states nothing.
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
                // In "Desktop site" the hints call Android `Linux` and the device a desktop. An Android laptop sends the same UA, but its hints say `Android`.
                const desktopSite: boolean = ANDROID_DESKTOP_SITE && !/android/i.test(platform);

                // Browser:     Edge (Xbox)
                // Version:     All versions whose UA names Xbox
                // Bug:         The hints call the platform `Windows`, though a console is not a Windows PC.
                // Rationale:   Xbox has no name here, so it stays `unknown`. Some UAs do not name it, and read `windows`.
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
                    // Whale, Yandex and other browsers whose UA reads as Chrome add their own brand, with their own version number.
                    if (parsed.browser.name === 'chrome' && brandName !== 'Chromium' && typeof HIGH_ENTROPY_BRAND_NAME_MAP[brandName] === 'undefined') continue;

                    // `browserName` starts as the parsed lower-case name (`'chrome'`), so the Chromium tests ignore case.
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
                        // ChromeOS reports its own build number here, which is not a Linux version.
                        state.hintedOSVersion = '';
                    } else if (parsed.os.name === 'windows') {
                        // Only a UA stating `Windows NT 10.0` is ambiguous (10, 11, or 7–8.1 behind a reduced UA). Before its UniversalApiContract
                        // source, Chromium sent the NT version here (6.1 on Windows 7), so a UA naming an older Windows keeps its own version.
                        const windowsVersion: string = parsed.os.version === '10' ? resolveWindowsPlatformVersion(platformVersion) : '';

                        if (windowsVersion !== '') state.hintedOSVersion = windowsVersion;
                    } else if (platformVersion !== '') {
                        state.hintedOSVersion = resolveHintVersion(parsed.os.version, platformVersion);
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
                        // Chrome answers `Desktop` on Android tablets, whose UA then says `Android` without `Mobile`.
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
