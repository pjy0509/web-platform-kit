import {state} from "../state";
import {parseInAppBrowser} from "./in-app-browser";
import {isIPadWebview} from "./os";
import {getParsedCache} from "./parse";

const WEBVIEW_LIKE_BROWSER_PATTERN: RegExp = /\b(?:ucbrowser|ucmobile|ucweb|mqqbrowser|miuibrowser|heytapbrowser|quark|ucquarkapp)\//i;
// Other apps' web views built on UC Browser's or QQ Browser's core (Alipay, Taobao, DingTalk, WeChat, QQ) or the AgentWeb library. UC Browser itself sends `AliApp(TUnionSDK` on iOS.
const EMBEDDED_CORE_PATTERN: RegExp = /\b(?:tbs|ucbs|windvane|agentweb)\/|\bucbrowser\/[\d.]+ uws\/|\baliapp\((?!tunionsdk)|\balipay/i;

/**
 * Whether the UA looks like a web view's but names a full browser.
 */
function isWebviewLikeBrowser(): boolean {
    // Browser:     UC Browser, QQ Browser, MIUI Browser, HeyTap Browser, Quark
    // Version:     Most versions; some newer ones have an ordinary UA (MIUI Browser 20, HeyTap Browser 45)
    // Bug:         They send a web view's UA: `Version/4.0 Chrome/…` on Android, no `Safari` on iOS (UC Browser, Quark).
    // Rationale:   So they are told by name. Not where the UA also names a core that other apps embed.
    // Sources:     https://github.com/faisalman/ua-parser-js/tree/2.0.11/test/data/ua/browser
    //              https://github.com/matomo-org/device-detector/blob/master/Tests/Parser/Client/fixtures/browser.yml
    //              Own runs of 2026-12-29: UC Browser 15.4.1, QQ Browser 20.9.2 on Android 14
    return WEBVIEW_LIKE_BROWSER_PATTERN.test(state.userAgent) && !EMBEDDED_CORE_PATTERN.test(state.userAgent);
}

export function parseWebview(): boolean {
    // Android WebView: the `wv` token, or the legacy `Version/x Chrome/y` pairing of a WebView or the old stock browser.
    if (/; ?wv\)/i.test(state.userAgent)) return true;
    if (/\bversion\/[\d.]+ chrome\//i.test(state.userAgent) && !isWebviewLikeBrowser()) return true;
    // Desktop shells
    if (/\belectron\//i.test(state.userAgent)) return true;
    // iOS WKWebView: an iOS UA with no `Safari` token at all
    if (/iphone|ipad|ipod/i.test(state.userAgent) && /applewebkit/i.test(state.userAgent) && /safari/i.test(state.userAgent) === false && !isWebviewLikeBrowser()) return true;
    if (isIPadWebview(getParsedCache().os.name)) return true;

    return parseInAppBrowser() !== null;
}
