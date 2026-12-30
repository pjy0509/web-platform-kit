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
// Bug:         `platformVersion` is not the Windows version: `0.3` is 8.1, 1 to 12 are 10, 13 and above are 11.
// Rationale:   0.x by the WICG draft, the rest by Microsoft; 13 is from its "how-to-detect-win11". Run on 8 to 11.
// Sources:     https://learn.microsoft.com/en-us/microsoft-edge/web-platform/user-agent-guidance
//              https://wicg.github.io/ua-client-hints/#get-the-legacy-windows-version-number
function resolveWindowsPlatformVersion(platformVersion: string): string {
    const major: number = parseInt(platformVersion, 10);

    // Browser:     Chromium browsers (Windows)
    // Version:     90 ≤ v ≤ 94
    // Bug:         They send the NT version instead: `6.1` on Windows 7, `6.3` on 8.1.
    // Rationale:   The 6 of later ones is a Windows 10 and comes as `6.0`. From the source, not run.
    // Sources:     https://github.com/chromium/chromium/blob/94.0.4606.81/components/embedder_support/user_agent_utils.cc#L155-L158
    const older: RegExpExecArray | null = /^[06]\.([123])(?:\.|$)/.exec(platformVersion);

    if (older !== null) return older[1] === '1' ? '7' : older[1] === '2' ? '8' : '8.1';
    if (major >= 13) return '11';
    if (major >= 1) return '10';
    return '';
}

function resolvePlatform(platform: string): OS | undefined {
    if (/android/i.test(platform)) return 'android';
    if (/ios|iphone|ipad/i.test(platform)) return 'ios';
    if (/windows|win32/i.test(platform)) return 'windows';
    if (/macos|macintel/i.test(platform)) return 'macos';
    if (/linux|chrom(?:e|ium) ?os/i.test(platform)) return 'linux';

    return undefined;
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
                    state.hintedOSName = resolvePlatform(platform);

                    const name: OS = typeof state.hintedOSName === 'undefined' ? os.name : state.hintedOSName;
                    // False where an app or an extension sets a UA of another system, whose version is not this one's.
                    const sameSystem: boolean = name === os.name;
                    const engineVersion: string = parseEngine().version;

                    if (name === 'linux') {
                        // ChromeOS sends its own build number.
                        state.hintedOSVersion = '';
                    } else if (name === 'windows') {
                        // Browser:     Playwright's Chromium with the UA of another device
                        // Version:     All versions
                        // Bug:         The hint repeats the number in the UA, `5.1` for XP.
                        // Rationale:   Chromium itself always sends three parts. From the source, not run.
                        // Sources:     https://github.com/microsoft/playwright/blob/v1.66.1/packages/playwright-core/src/server/chromium/crPage.ts#L1378-L1398
                        const repeated: boolean = sameSystem && os.version !== '10' && !/^\d+\.\d+\.\d/.test(platformVersion);
                        const windowsVersion: string = repeated ? '' : resolveWindowsPlatformVersion(platformVersion);

                        if (windowsVersion !== '' || !sameSystem) state.hintedOSVersion = windowsVersion;

                        // Browser:     Supermium
                        // Version:     124 R2 and later, on Windows 10 1803 and earlier
                        // Bug:         The hint is always 15 or 19, as on Windows 11.
                        // Rationale:   A program on 11 can name an older one in its UA too, so the fonts decide. From the source, not run.
                        // Sources:     https://github.com/win32ss/supermium/blob/82756ad44e/components/embedder_support/user_agent_utils.cc#L185-L187
                        //              https://github.com/win32ss/supermium/blob/v150-r4/client_hints.patch
                        if (windowsVersion === '11' && sameSystem && /^(?:2000|XP|Vista|RT|7|8|8\.1)$/.test(os.version)) state.contradictedOSVersion = os.version;

                        // Kept from an earlier answer, after which `os.version` is already the hint's.
                        const contradicted: boolean = typeof state.contradictedOSVersion !== 'undefined';

                        // Browser:     Chromium browsers (Windows)
                        // Version:     90 ≤ v ≤ 94; programs without a manifest for Windows 8.1 or later, v < 112
                        // Bug:         `platformVersion` is 10 on Windows 11 too, in those programs `6.2` (to 94), `0.2` or `0.0`.
                        // Rationale:   So the fonts decide there. Run on 94 and 95, and on Windows 8, not in such programs.
                        // Sources:     https://github.com/chromium/chromium/blob/95.0.4638.54/components/embedder_support/user_agent_utils.cc#L245-L246
                        //              https://github.com/chromium/chromium/blob/112.0.5615.49/components/embedder_support/user_agent_utils.cc#L67-L72
                        if (!contradicted && windowsVersion !== '' && windowsVersion !== '8' && compareVersion(engineVersion, '95') >= 0) state.hintedOSVersionAmbiguous = false;
                    } else if (platformVersion !== '') {
                        state.hintedOSVersion = sameSystem ? resolveHintVersion(os.version, platformVersion) : platformVersion;

                        // Browser:     Chromium browsers (macOS)
                        // Version:     90 ≤ v ≤ 92; apps built with an SDK before macOS 11
                        // Bug:         `platformVersion` is 10.15.7 on every later macOS too, in those apps 10.16.
                        // Rationale:   So the fonts decide there. Run on 92 and 93. 10.16 names no macOS; of Chromium only 86 and 87 turn it into 11.
                        // Sources:     https://github.com/chromium/chromium/blob/93.0.4577.82/components/embedder_support/user_agent_utils.cc#L148-L154
                        //              https://github.com/chromium/chromium/blob/86.0.4240.75/base/system/sys_info_mac.mm#L65-L76
                        if (name !== 'macos' || (compareVersion(engineVersion, '93') >= 0 && !/^10\.16(?:\.|$)/.test(platformVersion))) state.hintedOSVersionAmbiguous = false;
                    } else if (!sameSystem) {
                        state.hintedOSVersion = '';
                    }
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
