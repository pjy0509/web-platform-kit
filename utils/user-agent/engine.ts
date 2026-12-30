import {USER_AGENT} from "../common/get-global";
import {resolveVersion, VersionResolver} from "../common/version";
import {state} from "../state";
import {Engines, NameVersionPair} from "../types";

const ENGINE_RESOLVER_MAP: [RegExp, Engines, VersionResolver?][] = [
    // EdgeHTML
    [/windows.+ edge\/([\w.]+)/i, 'edgeHtml'],
    // Trident in Internet Explorer Mobile 11, whose UA names `AppleWebKit/537` too, some `Chrome/32`
    [/^(?=.*iemobile).*?trident\/([\w.]+)(?![\w.]).+webkit\//i, 'trident'],
    // ArkWeb
    [/arkweb\/([\w.]+)/i, 'arkWeb'],
    // Blink
    // Browser:     Chrome
    // Version:     27
    // Bug:         Its UA says `AppleWebKit/537.36` like Blink's, but it runs on WebKit.
    // Rationale:   Blink came with 28. From MDN's data, not run.
    // Sources:     https://github.com/mdn/browser-compat-data/blob/v8.1.14/browsers/chrome.json
    [/webkit\/537\.36.+chrome\/(?!27)([\w.]+)/i, 'blink'],
    // Presto
    [/presto\/([\w.]+)/i, 'presto'],
    // WebKit
    [/webkit\/([\w.]+)/i, 'webKit'],
    // Trident
    [/trident\/([\w.]+)/i, 'trident'],
    // NetFront
    [/netfront\/([\w.]+)/i, 'netFront'],
    // KHTML
    [/khtml[\/ ]\(?([\w.]+)/i, 'khtml'],
    // Tasman
    [/tasman[\/ ]\(?([\w.]+)/i, 'tasman'],
    // Gecko
    [/rv:([\w.]{1,9})\b.+gecko/i, 'gecko']
];

export function parseEngine(): NameVersionPair<Engines> {
    let name: Engines = 'unknown';
    let version: string = '';

    for (let i: number = 0; i < ENGINE_RESOLVER_MAP.length; i++) {
        const map: [RegExp, Engines, VersionResolver?] = ENGINE_RESOLVER_MAP[i];
        const matched: RegExpMatchArray | null = state.userAgent.match(map[0]);

        if (matched !== null) {
            name = map[1];
            version = resolveVersion(matched[1], map[2]);
            break;
        }
    }

    if (state.userAgent === USER_AGENT) {
        if (typeof state.hintedEngineVersion !== 'undefined') version = state.hintedEngineVersion;
    }

    return {
        name: name,
        version: version
    };
}
