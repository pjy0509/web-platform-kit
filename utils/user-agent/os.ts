import {ANDROID_DESKTOP_SITE, NAVIGATOR, USER_AGENT} from "../common/get-global";
import {resolveUnderscoreVersion, resolveVersion, VersionResolver} from "../common/version";
import {state} from "../state";
import {NameVersionPair, OS} from "../types";

const OS_RESOLVER_MAP: [RegExp, OS, VersionResolver?][] = [
    // Windows RT
    [/windows nt (6\.[23]); arm/i, 'windows', 'RT'],
    // Windows IoT/Mobile/Phone
    [/windows (?:phone|mobile|iot)(?: os)?[\/ ]?([\d.]*( se)?)/i, 'windows'],
    // Windows ME, before the row below: `Windows 98; Win 9x 4.90`
    [/win 9x 4\.90/i, 'windows', 'ME'],
    // Windows 3.1/95/98/ME/2000/XP/Vista/7/8/8.1/10/11
    [/windows[\/ ](1[01]|2000|3\.1|7|8(\.1)?|9[58]|me|server 20\d\d( r2)?|vista|xp)/i, 'windows'],
    // Windows NT, before the row without a number: PowerShell says `Windows NT; Windows NT 10.0`
    [/windows nt ?(\d[\d.]*)(?!.+xbox)/i, 'windows', resolveWindowsVersion],
    [/\bwinnt ?(\d[\d.]*)/i, 'windows', resolveWindowsVersion],
    [/(?:windows |\bwin)nt\b(?!.+xbox)/i, 'windows', 'NT'],
    // `Win95`, `Win98`, `Win 9x`, `Win3.1`, and `Win32`, which names no version
    [/\bwin(?=3| ?9)(?:32| ?9x)? ?([\d.]*)/i, 'windows', resolveWindowsVersion],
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

    // Linux-based platforms, after Android, whose UA says `Linux` too. Their own versions are not Linux versions
    [/\b(?:linux|cros|tizen|web0?s|kaios)\b/i, 'linux', ''],
];

function resolveWindowsVersion(string: string | undefined): string {
    if (typeof string === 'undefined') return '';

    const mapped: string | undefined = {
        '4.90': 'ME',
        '3.51': 'NT 3.51',
        '4.0': 'NT 4.0',
        '5': '2000',
        '5.0': '2000',
        '5.01': '2000',
        '5.1': 'XP',
        '5.2': 'XP',
        '6.0': 'Vista',
        '6.1': '7',
        '6.2': '8',
        '6.3': '8.1',
        '6.4': '10',
        '10.0': '10'
    }[string];

    if (typeof mapped !== 'undefined') return mapped;
    return string;
}

/**
 * The version in `Version/`. Chrome's is a constant, behind its own `CriOS/`.
 */
function parseSafariVersion(): string {
    // Browser:     Brave (iPadOS)
    // Version:     All versions that name themselves
    // Bug:         `Brave/1` stands before `Version/`, where others have nothing.
    // Rationale:   Its `Version/` is that of iPadOS. By its source and by published UAs, not run.
    // Sources:     https://github.com/brave/brave-core/blob/4945ccd239ca19c5d034650d615fc1262f47e18c/ios/brave-ios/Sources/UserAgent/UserAgentBuilder.swift#L98-L114
    const execs: RegExpExecArray | null = /\) (?:Brave\/\d+ )?Version\/([\d.]+)/.exec(state.userAgent);

    return execs !== null ? execs[1] : '';
}

export function parseOS(): NameVersionPair<OS> {
    let name: OS = 'unknown';
    let version: string = '';

    for (let i: number = 0; i < OS_RESOLVER_MAP.length; i++) {
        const map: [RegExp, OS, VersionResolver?] = OS_RESOLVER_MAP[i];
        const matched: RegExpMatchArray | null = state.userAgent.match(map[0]);

        if (matched !== null) {
            name = map[1];
            version = resolveVersion(matched[1], map[2]);
            break;
        }
    }

    if (name === 'windows' && version === '10') {
        // Browser:     Web views of Store apps (EdgeHTML)
        // Version:     Windows 11
        // Bug:         They report `Windows NT 10.0`, as on Windows 10.
        // Rationale:   EdgeHTML names the build of Windows in `Edge/`, and 22000 is the first of 11. Not run.
        // Sources:     https://learn.microsoft.com/en-us/previous-versions/windows/internet-explorer/ie-developer/compatibility/hh869301(v=vs.85)
        const build: RegExpExecArray | null = /\bedge\/\d+\.(\d+)/i.exec(state.userAgent);

        if (build !== null && parseInt(build[1], 10) >= 22000) version = '11';
    }

    // Browser:     Safari; apps built with an SDK before iOS 26
    // Version:     iOS 26 and later
    // Bug:         The UA keeps the version of iOS at 18.x, in those apps at 19.0.
    // Rationale:   `Version/` has the real one, as Safari ships with the OS. No iOS 19 came out. Run on 26.2, not in such apps.
    // Sources:     https://bugs.webkit.org/show_bug.cgi?id=298260
    //              https://developer.apple.com/forums/thread/790679
    if (name === 'ios' && /^1[89](?:\.|$)/.test(version)) {
        const safariVersion: string = parseSafariVersion();
        // Facebook (`FBSV/26.0`) and Instagram (`; iOS 26_0`, `; iPadOS 26_0`) have no `Version/`.
        const appVersion: RegExpExecArray | null = /(?:fbsv\/|; i(?:pad)?os )(\d+(?:[._]\d+)*)/i.exec(state.userAgent);

        if (parseInt(safariVersion.split('.')[0], 10) >= 26) version = safariVersion;
        else if (appVersion !== null && parseInt(appVersion[1], 10) >= 26) version = resolveUnderscoreVersion(appVersion[1]);
        else if (/(?: os |; i(?:pad)?os |fbsv\/)19(?!\d)/i.test(state.userAgent)) version = '26';
    }

    if (state.userAgent === USER_AGENT) {
        if (ANDROID_DESKTOP_SITE) name = 'android';
        if (typeof state.hintedOSName !== 'undefined') name = state.hintedOSName;
        if (typeof state.hintedOSVersion !== 'undefined') version = state.hintedOSVersion;

        // iPadOS sends macOS's UA. Safari ships with the OS, so its `Version/` is the version.
        if (name === 'macos' && typeof NAVIGATOR !== 'undefined' && NAVIGATOR !== null && typeof NAVIGATOR.standalone !== 'undefined' && typeof NAVIGATOR.maxTouchPoints === 'number' && NAVIGATOR.maxTouchPoints > 2) {
            name = 'ios';

            // Browser:     DuckDuckGo (iPadOS)
            // Version:     iPadOS < 26, older versions of the app on 26 too
            // Bug:         `Version/` is a constant, `18.3` or `16.5`.
            // Rationale:   `Ddg/` has the version of iPadOS. By its source and by published UAs, not run.
            // Sources:     https://github.com/duckduckgo/apple-browsers/blob/7b562b76d8/iOS/LocalPackages/BrowserPrivacy/Sources/BrowserPrivacy/Web/UserAgentManaging.swift#L348-L360
            const duckDuckGo: RegExpExecArray | null = /\bddg\/([\d.]+)/i.exec(state.userAgent);

            version = duckDuckGo !== null ? duckDuckGo[1] : parseSafariVersion();
            // iPadOS 26, as told to an app built with an older SDK. See above.
            if (/^19(?:\.|$)/.test(version)) version = '26';
        }
    }

    return {
        name: name,
        version: version
    };
}

/**
 * Whether this is a web view in an iPad app: macOS's UA without the `Safari` token.
 */
export function isIPadWebview(osName: OS): boolean {
    return osName === 'ios' && /macintosh.+applewebkit(?!.*safari)/i.test(state.userAgent);
}
