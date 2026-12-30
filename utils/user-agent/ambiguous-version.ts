import {compareVersion} from "../common/version";
import {state} from "../state";
import {Engines, NameVersionPair, OS} from "../types";

/**
 * Whether this is a DuckDuckGo that sends a constant `Version/` on iPadOS. Its `Ddg/` stays at 18.x on 26.
 * See `parseOS`.
 */
function isOldDuckDuckGo(userAgent: string): boolean {
    const safari: RegExpExecArray | null = /\) version\/([\d.]+)/i.exec(userAgent);
    const duckDuckGo: RegExpExecArray | null = /\bddg\/([\d.]+)/i.exec(userAgent);

    return safari !== null && duckDuckGo !== null && safari[1] !== duckDuckGo[1];
}

/**
 * Whether the `Android 10` of a UA stands for other versions too.
 */
export function isAndroidVersionAmbiguous(userAgent: string): boolean {
    // Browser:     Chromium browsers (Android), web views of apps that target Android 17
    // Version:     v ≥ 110, Samsung Internet from 24
    // Bug:         They send `Android 10; K` on every Android.
    // Rationale:   Decided by the string, as every browser took it over at a version of its own. Run on Android 9 and 14.
    // Sources:     https://www.chromium.org/updates/ua-reduction/
    //              https://github.com/chromium/chromium/blob/159.0.8154.59/android_webview/java/src/org/chromium/android_webview/CompatQuirks.java#L71-L75
    if (/\bandroid 10; k[;)]/i.test(userAgent)) return true;

    // Browser:     Firefox (Android)
    // Version:     v ≥ 122
    // Bug:         122 sends `Android 10` on every Android, 128 and later on every Android up to 10.
    // Rationale:   123 to 127 send the real one again, which is left out here. 128, 129, 135, 162 run on Android 9.
    // Sources:     https://github.com/mozilla-firefox/firefox/blob/FIREFOX_122_0_RELEASE/netwerk/protocol/http/nsHttpHandler.cpp#L828
    //              https://github.com/mozilla-firefox/firefox/blob/FIREFOX_128_0_RELEASE/netwerk/protocol/http/nsHttpHandler.cpp#L937
    const firefox: RegExpExecArray | null = /\bandroid 10;.+\bfirefox\/([\d.]+)/i.exec(userAgent);

    return firefox !== null && compareVersion(firefox[1], '122') >= 0;
}

/**
 * Whether browsers send this version of the UA on other versions of the system too.
 */
export function isVersionAmbiguous(os: NameVersionPair<OS>, engine: NameVersionPair<Engines>): boolean {
    // Browser:     Safari 14, Chromium browsers 90, Firefox 87 and later
    // Version:     macOS ≥ 11
    // Bug:         They report 10.15, 10.15.6 (Safari 14.0) or 10.15.7 on every later macOS, older browsers 10.16.
    // Rationale:   Run on macOS 10.15 to 27.
    // Sources:     https://bugs.webkit.org/show_bug.cgi?id=216593
    //              https://github.com/chromium/chromium/blob/90.0.4430.72/content/common/user_agent.cc#L146-L153
    if (os.name === 'macos') return /^10\.(?:15(?:\.7)?|16(?:\.\d+)?)$/.test(os.version) || (os.version === '10.15.6' && engine.name === 'webKit');

    // Browser:     Programs without a manifest for Windows 8.1 or later: Qt WebEngine, .NET's web view, CEF
    // Version:     Windows ≥ 8.1
    // Bug:         They report `Windows NT 6.2`, as on Windows 8.
    // Rationale:   Windows tells them 6.2. Firefox has one since 24, Trident 6 is on no later Windows. Read, not run.
    // Sources:     https://learn.microsoft.com/en-us/windows/win32/sysinfo/targeting-your-application-at-windows-8-1
    //              https://doc.qt.io/qt-6/qml-qtwebengine-webengineprofile.html
    if (os.name === 'windows' && os.version === '8') return engine.name !== 'gecko' && (engine.name !== 'trident' || compareVersion(engine.version, '7') >= 0);

    // Browser:     All browsers but Edge 12 to 18
    // Version:     Windows 11
    // Bug:         They report `Windows NT 10.0`, as on Windows 10.
    // Rationale:   EdgeHTML names the build of Windows, which `parseOS` reads.
    // Sources:     https://learn.microsoft.com/en-us/microsoft-edge/web-platform/how-to-detect-win11
    if (os.name === 'windows') return os.version === '10' && engine.name !== 'edgeHtml';

    // Browser:     Web views (iOS), Firefox 147 and later (iOS)
    // Version:     iOS ≥ 26, for Firefox all versions
    // Bug:         They report 18.7, without the `Version/` that Safari has.
    // Rationale:   18.6 was Safari's first such value. Safari, Facebook and Instagram name the real one, `18.7.1` is real.
    // Sources:     https://github.com/WebKit/WebKit/blob/safari-7623-branch/Source/WebCore/page/Quirks.cpp#L1634
    //              https://github.com/mozilla-mobile/firefox-ios/blob/firefox-v147.0/BrowserKit/Sources/Shared/UserAgent.swift#L175
    if (os.name === 'ios') return /^18\.[67]$/.test(os.version) && (!/\) (?:brave\/\d+ )?version\/|\bfbsv\/|; i(?:pad)?os \d/i.test(state.userAgent) || isOldDuckDuckGo(state.userAgent));

    return os.name === 'android' && isAndroidVersionAmbiguous(state.userAgent);
}
