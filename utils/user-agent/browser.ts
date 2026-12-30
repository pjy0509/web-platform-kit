import {USER_AGENT} from "../common/get-global";
import {resolveVersion, VersionResolver} from "../common/version";
import {state} from "../state";
import {Browsers, NameVersionPair, OS} from "../types";
import {isIPadWebview} from "./os";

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

    // Internet Explorer Mobile 6: `MSIE 6.0; Windows CE; IEMobile 8.12; MSIEMobile 6.0`
    [/\bmsiemobile[\/ ]*(\d{1,2}\.\d+)/i, 'ie'],
    // Internet Explorer Mobile, whose `MSIE` can be older. A Qt browser on VxWorks says `like … IEMobile 6.12`
    [/^(?!.*vxworks).*?\biemobile[\/ ]*(\d{1,2}\.\d+)/i, 'ie'],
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

    // Meta Quest Browser, which said `SamsungBrowser/4.0` up to 2023
    [/oculusbrowser\/.+ chrome\/([\w.]+)/i, 'chrome'],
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

    // Samsung TV browsers are not Safari, whatever their `Version/` says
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

// Browser:     Safari
// Version:     v < 3
// Bug:         The UA states no `Version/`, only WebKit's build.
// Rationale:   Safari 1 is build 85, 2 is 412 and 3 is 523. From MDN's data, not run.
// Sources:     https://github.com/mdn/browser-compat-data/blob/v8.1.14/browsers/safari.json
function resolveOldSafariVersion(string: string | undefined): string {
    if (typeof string === 'undefined') return '';

    const build: number = parseInt(string, 10);

    if (build >= 412) return '2';
    if (build >= 85) return '1';
    return '';
}

export function parseBrowser(osName: OS): NameVersionPair<Browsers> {
    let name: Browsers = 'unknown';
    let version: string = '';

    for (let i: number = 0; i < BROWSER_RESOLVER_MAP.length; i++) {
        const map: [RegExp, Browsers, VersionResolver?] = BROWSER_RESOLVER_MAP[i];
        const matched: RegExpMatchArray | null = state.userAgent.match(map[0]);

        if (matched !== null) {
            name = map[1];
            version = resolveVersion(matched[1], map[2]);
            break;
        }
    }

    if (name === 'unknown' && isIPadWebview(osName)) name = 'safari';

    if (state.userAgent === USER_AGENT) {
        if (typeof state.hintedBrowserName !== 'undefined') name = state.hintedBrowserName;
        if (typeof state.hintedBrowserVersion !== 'undefined') version = state.hintedBrowserVersion;
    }

    return {
        name: name,
        version: version
    };
}
