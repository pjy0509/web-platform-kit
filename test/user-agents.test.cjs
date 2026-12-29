// What each UA string reads as, against the built UMD inside a vm. Run: npm test (build first).
const fs = require('fs');
const vm = require('vm');

const BUNDLE = fs.readFileSync(process.argv[2] || 'dist/platform-kit.umd.js', 'utf8');
const ctx = {};

ctx.globalThis = ctx.self = ctx;
vm.createContext(ctx);
vm.runInContext(BUNDLE, ctx);

const kit = ctx.PlatformKit.default;

const BLINK = 'AppleWebKit/537.36 (KHTML, like Gecko)';
const WEBKIT = 'AppleWebKit/605.1.15 (KHTML, like Gecko)';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' + BLINK;
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) ' + BLINK;
const WEBVIEW = 'Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A.231005.007; wv) ' + BLINK + ' Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ' + WEBKIT;

// name, UA, os, browser, engine, device, then `webview` and the in-app browser where there is one
const CASES = [
    ['Chrome, Windows', WINDOWS + ' Chrome/143.0.0.0 Safari/537.36', 'windows 10', 'chrome 143.0.0.0', 'blink 143.0.0.0', 'desktop'],
    ['Chrome, macOS', MAC + BLINK + ' Chrome/143.0.0.0 Safari/537.36', 'macos 10.15.7', 'chrome 143.0.0.0', 'blink 143.0.0.0', 'desktop'],
    ['Chrome, ChromeOS', 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) ' + BLINK + ' Chrome/143.0.0.0 Safari/537.36', 'linux', 'chrome 143.0.0.0', 'blink 143.0.0.0', 'desktop'],
    ['Chrome, Android phone', ANDROID + ' Chrome/143.0.0.0 Mobile Safari/537.36', 'android 10', 'chrome 143.0.0.0', 'blink 143.0.0.0', 'mobile'],
    ['Chrome, Android tablet', ANDROID + ' Chrome/143.0.0.0 Safari/537.36', 'android 10', 'chrome 143.0.0.0', 'blink 143.0.0.0', 'tablet'],
    ['Chrome, iPhone', IPHONE + ' CriOS/143.0.7499.38 Mobile/15E148 Safari/604.1', 'ios 18.7', 'chrome 143.0.7499.38', 'webKit 605.1.15', 'mobile'],
    ['Edge, Windows', WINDOWS + ' Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0', 'windows 10', 'edge 143.0.0.0', 'blink 143.0.0.0', 'desktop'],
    ['Edge Legacy', WINDOWS + ' Chrome/64.0.3282.140 Safari/537.36 Edge/18.17763', 'windows 10', 'edge 18.17763', 'edgeHtml 18.17763', 'desktop'],
    ['Opera, Windows', WINDOWS + ' Chrome/141.0.0.0 Safari/537.36 OPR/125.0.0.0', 'windows 10', 'opera 125.0.0.0', 'blink 141.0.0.0', 'desktop'],
    ['Samsung Internet', ANDROID + ' SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36', 'android 10', 'samsung 29.0', 'blink 136.0.0.0', 'mobile'],
    ['Whale', WINDOWS + ' Chrome/140.0.0.0 Whale/4.34.340.19 Safari/537.36', 'windows 10', 'chrome 140.0.0.0', 'blink 140.0.0.0', 'desktop'],
    ['Firefox, Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0', 'windows 10', 'firefox 146.0', 'gecko 146.0', 'desktop'],
    ['Firefox, Linux', 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0', 'linux', 'firefox 146.0', 'gecko 146.0', 'desktop'],
    ['Firefox, Android', 'Mozilla/5.0 (Android 16; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0', 'android 16', 'firefox 146.0', 'gecko 146.0', 'mobile'],
    ['Safari 26, iPhone', IPHONE + ' Version/26.2 Mobile/15E148 Safari/604.1', 'ios 26.2', 'safari 26.2', 'webKit 605.1.15', 'mobile'],
    ['Safari 26, macOS', MAC + WEBKIT + ' Version/26.2 Safari/605.1.15', 'macos 10.15.7', 'safari 26.2', 'webKit 605.1.15', 'desktop'],
    ['Safari 17, iPad', 'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) ' + WEBKIT + ' Version/17.4 Mobile/15E148 Safari/604.1', 'ios 17.4', 'safari 17.4', 'webKit 605.1.15', 'tablet'],
    ['IE 9', 'Mozilla/5.0 (compatible; MSIE 9.0; Windows NT 6.1; Trident/5.0)', 'windows 7', 'ie 9.0', 'trident 5.0', 'desktop'],
    ['IE 11', 'Mozilla/5.0 (Windows NT 6.1; WOW64; Trident/7.0; rv:11.0) like Gecko', 'windows 7', 'ie 11.0', 'trident 7.0', 'desktop'],
    ['webOS TV', 'Mozilla/5.0 (Web0S; Linux/SmartTV) ' + BLINK + ' Chrome/120.0.6099.270 Safari/537.36 WebAppManager', 'linux', 'chrome 120.0.6099.270', 'blink 120.0.6099.270', 'unknown'],
    ['Tizen TV', 'Mozilla/5.0 (SMART-TV; LINUX; Tizen 8.0) ' + BLINK + ' 108.0.5359.1/8.0 TV Safari/537.36', 'linux', 'unknown', 'webKit 537.36', 'unknown'],
    ['Electron', MAC + BLINK + ' MyApp/1.0.0 Chrome/142.0.7444.59 Electron/39.0.0 Safari/537.36', 'macos 10.15.7', 'chrome 142.0.7444.59', 'blink 142.0.7444.59', 'desktop', true],
    ['nothing', '', 'unknown', 'unknown', 'unknown', 'unknown'],

    // Foldables: a UA stating the model reads as a phone with or without `Mobile`.
    ['Galaxy Z Fold, no Mobile', 'Mozilla/5.0 (Linux; Android 16; SM-F966N) ' + BLINK + ' Chrome/131.0.6778.135 Safari/537.36', 'android 16', 'chrome 131.0.6778.135', 'blink 131.0.6778.135', 'mobile'],
    ['Pixel Fold, no Mobile', 'Mozilla/5.0 (Linux; Android 16; Pixel 10 Pro Fold) ' + BLINK + ' Chrome/131.0.6778.135 Safari/537.36', 'android 16', 'chrome 131.0.6778.135', 'blink 131.0.6778.135', 'mobile'],
    ['Galaxy Tab', 'Mozilla/5.0 (Linux; Android 16; SM-X716N) ' + BLINK + ' Chrome/131.0.6778.135 Safari/537.36', 'android 16', 'chrome 131.0.6778.135', 'blink 131.0.6778.135', 'tablet'],

    ['Android WebView', WEBVIEW, 'android 14', 'chrome 131.0.6778.135', 'blink 131.0.6778.135', 'mobile', true],
    ['iPhone WKWebView', IPHONE + ' Mobile/15E148', 'ios 18.7', 'safari', 'webKit 605.1.15', 'mobile', true],
    ['KakaoTalk, Android', WEBVIEW + ';KAKAOTALK 2411060', 'android 14', 'chrome 131.0.6778.135', 'blink 131.0.6778.135', 'mobile', true, 'kakaotalk'],
    ['KakaoTalk, iPhone', IPHONE + ' Mobile/15E148 KAKAOTALK/25.1.0 (INAPP)', 'ios 18.7', 'safari', 'webKit 605.1.15', 'mobile', true, 'kakaotalk'],
    ['LINE, iPhone', IPHONE + ' Mobile/15E148 Safari Line/14.4.0', 'ios 18.7', 'safari', 'webKit 605.1.15', 'mobile', true, 'line'],
    ['Instagram, iPhone', IPHONE + ' Mobile/23F84 Instagram 444.0.0.31.65 (iPhone18,3; iOS 26_5_2; es_ES; es; scale=3.00; 1206x2622; 0) Safari/604.1', 'ios 26.5.2', 'safari', 'webKit 605.1.15', 'mobile', true, 'instagram'],
    ['Facebook, iPhone', IPHONE + ' Mobile/23F84 Safari/604.1 [FBAN/FBIOS;FBAV/575.0.0.30.70;FBDV/iPhone18,3;FBMD/iPhone;FBSN/iOS;FBSV/26.5.2;FBSS/3;]', 'ios 26.5.2', 'safari', 'webKit 605.1.15', 'mobile', true, 'facebook'],
    ['Threads, iPhone', IPHONE + ' Mobile/23F84 Barcelona 400.0.0.26.77 (iPhone18,3; iOS 26_5_2; es_ES; es; scale=3.00; 1206x2622; 0) Safari/604.1', 'ios 26.5.2', 'safari', 'webKit 605.1.15', 'mobile', true, 'threads'],
    ['Threads, Android', WEBVIEW + ' Barcelona 361.0.0.46.88 Android (34/14; 450dpi; 1080x2125; samsung; SM-S918N; dm3q; qcom; ko_KR; 674675155)', 'android 14', 'chrome 131.0.6778.135', 'blink 131.0.6778.135', 'mobile', true, 'threads'],
    ['NAVER, Android', WEBVIEW + ' NAVER(inapp; search; 2000; 12.9.4)', 'android 14', 'chrome 131.0.6778.135', 'blink 131.0.6778.135', 'mobile', true, 'naver'],
    ['Daum, iPhone', IPHONE + ' Version/18.7 Mobile/15E148 Safari/605.1.15 DaumApps/7.9.9 DaumDevice/mobile', 'ios 18.7', 'safari 18.7', 'webKit 605.1.15', 'mobile', true, 'daum'],
    ['BAND, Android', WEBVIEW + ' BAND/18.2.0.2 (Android OS 14;SM-S918N)', 'android 14', 'chrome 131.0.6778.135', 'blink 131.0.6778.135', 'mobile', true, 'band'],
    ['WeChat, iPhone', IPHONE + ' Mobile/15E148 MicroMessenger/8.0.47(0x18002f2c) NetType/WIFI Language/zh_CN', 'ios 18.7', 'safari', 'webKit 605.1.15', 'mobile', true, 'wechat'],
    ['X, iPhone', IPHONE + ' Mobile/15E148 Twitter for iPhone/10.34', 'ios 18.7', 'safari', 'webKit 605.1.15', 'mobile', true, 'twitter'],
    ['TikTok, iPhone', IPHONE + ' Mobile/23F84 Safari/604.1 musical_ly_46.4.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/es Region/ES BytedanceWebview/d8a21c6', 'ios 18.7', 'safari', 'webKit 605.1.15', 'mobile', true, 'tiktok'],
    ['LinkedIn, iPhone', IPHONE + ' Mobile/15E148 [LinkedInApp]/9.31.5', 'ios 18.7', 'safari', 'webKit 605.1.15', 'mobile', true, 'linkedin'],
    ['Snapchat, iPhone', IPHONE + ' Mobile/15E148 Snapchat/13.0.0.0 (like Safari/8621.1.15.10.7, panda)', 'ios 18.7', 'safari', 'webKit 605.1.15', 'mobile', true, 'snapchat'],
    ['Google, iPhone', IPHONE + ' GSA/371.0.768912343 Mobile/15E148 Safari/604.1', 'ios 18.7', 'safari', 'webKit 605.1.15', 'mobile', true, 'google'],

    // Crawlers that name an app are not that app's browser.
    ['KakaoTalk crawler', 'facebookexternalhit/1.1; kakaotalk-scrap/1.0; +https://devtalk.kakao.com/t/scrap/33984', 'unknown', 'unknown', 'unknown', 'unknown'],
    ['TikTok crawler', 'Mozilla/5.0 (Linux; Android 5.0) ' + BLINK + ' Mobile Safari/537.36 (compatible; TikTokSpider; ttspider-feedback@tiktok.com)', 'android 5.0', 'unknown', 'webKit 537.36', 'mobile'],
    ['Snapchat crawler', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_10_1) ' + BLINK + ' Chrome/39.0.2171.95 Safari/537.36 (compatible; Snap URL Preview Service; bot; snapchat; https://developers.snap.com/robots)', 'macos 10.10.1', 'chrome 39.0.2171.95', 'blink 39.0.2171.95', 'desktop'],
];

const VERSIONS = [
    ['17.4', '15.0', 1], ['15', '15.0', 0], ['9.3', '10.0', -1], ['143.0.7499.40', '143.0.7499.5', 1],
    // An unknown version is lower than any known one.
    ['', '13.0', -1], ['13.0', '', 1], ['', '', 0], ['XP', '10', -1],
];

function pair(value) {
    return value.version === '' ? value.name : value.name + ' ' + value.version;
}

function report(name, actual, expected) {
    const ok = actual === expected;
    console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : '| ' + actual + ' | expected ' + expected);
    if (!ok) process.exitCode = 1;
}

for (const [name, ua, os, browser, engine, device, webview = false, app = null] of CASES) {
    kit.userAgent = ua;
    report(name, [pair(kit.os), pair(kit.browser), pair(kit.engine), kit.device, kit.webview, kit.inAppBrowser].join(', '), [os, browser, engine, device, webview, app].join(', '));
}

for (const [lhs, rhs, expected] of VERSIONS) report(`compareVersion('${lhs}', '${rhs}')`, String(kit.compareVersion(lhs, rhs)), String(expected));

// Safari 5.1 refuses the whole bundle when a setter's parameter has the setter's own name in strict mode.
report('no setter named like its parameter', (BUNDLE.match(/\bset\s+([\w$]+)\s*\(\s*\1\s*\)/g) || []).join(', '), '');
