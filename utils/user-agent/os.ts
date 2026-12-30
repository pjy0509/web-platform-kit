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

function parseSafariVersion(): string {
    const execs: RegExpExecArray | null = /\) Version\/([\d.]+)/.exec(state.userAgent);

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

    // Browser:     Safari
    // Version:     iOS 26 and later
    // Bug:         The UA keeps the version of iOS at 18.x.
    // Rationale:   `Version/` has the real one, as Safari ships with the OS. iPadOS 26.2 run in the simulator.
    // Sources:     https://bugs.webkit.org/show_bug.cgi?id=298260
    //              https://bugs.webkit.org/show_bug.cgi?id=298473
    if (name === 'ios' && parseInt(version.split('.')[0], 10) === 18) {
        const safariVersion: string = parseSafariVersion();
        // Facebook (`FBSV/26.0`) and Instagram (`; iOS 26_0`) have no `Version/`.
        const appVersion: RegExpExecArray | null = /(?:fbsv\/|; ios )(\d+(?:[._]\d+)*)/i.exec(state.userAgent);

        if (parseInt(safariVersion.split('.')[0], 10) >= 26) version = safariVersion;
        else if (appVersion !== null && parseInt(appVersion[1], 10) >= 26) version = resolveUnderscoreVersion(appVersion[1]);
    }

    if (state.userAgent === USER_AGENT) {
        if (ANDROID_DESKTOP_SITE) name = 'android';
        if (typeof state.hintedOSName !== 'undefined') name = state.hintedOSName;
        if (typeof state.hintedOSVersion !== 'undefined') version = state.hintedOSVersion;

        // iPadOS sends macOS's UA. Safari ships with the OS, so its `Version/` is the version.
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
 * Whether this is a web view in an iPad app: macOS's UA without the `Safari` token.
 */
export function isIPadWebview(osName: OS): boolean {
    return osName === 'ios' && /macintosh.+applewebkit(?!.*safari)/i.test(state.userAgent);
}
