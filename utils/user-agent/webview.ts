import {state} from "../state";
import {parseInAppBrowser} from "./in-app-browser";
import {isIPadWebview} from "./os";
import {getParsedCache} from "./parse";

const WEBVIEW_LIKE_BROWSER_PATTERN: RegExp = /\b(?:ucbrowser|ucmobile|ucweb|mqqbrowser|miuibrowser|heytapbrowser|quark|ucquarkapp)\//i;
// Cores that other apps embed: UC Browser's, QQ Browser's, AgentWeb. UC Browser on iOS sends `AliApp(TUnionSDK`.
const EMBEDDED_CORE_PATTERN: RegExp = /\b(?:tbs|ucbs|windvane|agentweb)\/|\bucbrowser\/[\d.]+ uws\/|\baliapp\((?!tunionsdk)|\balipay/i;

function isWebviewLikeBrowser(): boolean {
    // Browser:     UC Browser, QQ Browser, MIUI Browser, HeyTap Browser, Quark
    // Version:     Most versions
    // Bug:         They send a web view's UA: `Version/4.0 Chrome/…` on Android, no `Safari` on iOS (UC Browser, Quark).
    // Rationale:   Told by name, unless the UA names an embedded core. UC 15.4.1 and QQ 20.9.2 run, the rest published UAs.
    // Sources:     https://github.com/faisalman/ua-parser-js/tree/2.0.11/test/data/ua/browser
    //              https://github.com/matomo-org/device-detector/blob/master/Tests/Parser/Client/fixtures/browser.yml
    return WEBVIEW_LIKE_BROWSER_PATTERN.test(state.userAgent) && !EMBEDDED_CORE_PATTERN.test(state.userAgent);
}

export function parseWebview(): boolean {
    // Android: the `wv` token, or the older `Version/x Chrome/y`, which the old stock browser sends too.
    if (/; ?wv\)/i.test(state.userAgent)) return true;
    if (/\bversion\/[\d.]+ chrome\//i.test(state.userAgent) && !isWebviewLikeBrowser()) return true;
    if (/\belectron\//i.test(state.userAgent)) return true;
    // iOS: no `Safari` token.
    if (/iphone|ipad|ipod/i.test(state.userAgent) && /applewebkit/i.test(state.userAgent) && /safari/i.test(state.userAgent) === false && !isWebviewLikeBrowser()) return true;
    if (isIPadWebview(getParsedCache().os.name)) return true;

    return parseInAppBrowser() !== null;
}
