// What the real environment reads as: Client Hints, iPads, Android's "Desktop site", foldables and
// installed apps, against the built UMD inside a vm with mocked globals. Run: npm test (build first).
const fs = require('fs');
const vm = require('vm');

const BUNDLE = fs.readFileSync(process.argv[2] || 'dist/platform-kit.umd.js', 'utf8');

const BLINK = 'AppleWebKit/537.36 (KHTML, like Gecko)';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ' + BLINK;
const MAC_WEBKIT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const ANDROID_PHONE = 'Mozilla/5.0 (Linux; Android 10; K) ' + BLINK + ' Chrome/152.0.0.0 Mobile Safari/537.36';
const ANDROID_TABLET = 'Mozilla/5.0 (Linux; Android 10; K) ' + BLINK + ' Chrome/152.0.0.0 Safari/537.36';
const DESKTOP_SITE = 'Mozilla/5.0 (X11; Linux x86_64) ' + BLINK + ' Chrome/152.0.0.0 Safari/537.36';
const DESKTOP_SITE_FIREFOX = 'Mozilla/5.0 (X11; Linux x86_64; rv:151.0) Gecko/20100101 Firefox/151.0';

function brands(...names) {
    return names.map(([brand, version]) => ({brand, version})).concat({brand: 'Not)A;Brand', version: '99.0.0.0'});
}

const CHROME = brands(['Google Chrome', '152.0.7499.40'], ['Chromium', '152.0.7499.40']);
const DESKTOP_SITE_HINTS = {fullVersionList: CHROME, mobile: false, platform: 'Linux', platformVersion: '', formFactors: ['Desktop'], model: ''};

// A shared worker that runs the kit's own source with the browser's original UA and hints.
function sharedWorker(sources, userAgent, hints, log) {
    return function SharedWorker(url) {
        log.push(url);
        this.port = {onmessage: null};
        const scope = {navigator: {userAgent}, close() { log.push('closed'); }};
        if (hints) scope.navigator.userAgentData = {getHighEntropyValues: () => Promise.resolve(hints)};
        vm.createContext(scope);
        vm.runInContext(sources[url], scope);
        setTimeout(() => scope.onconnect({ports: [{postMessage: (data) => this.port.onmessage({data})}]}), 5);
    };
}

function load({ua, hints, navigator = {}, globals = {}, original}) {
    const sources = {};
    const log = [];
    const ctx = {
        setTimeout, clearTimeout, Promise,
        navigator: Object.assign({userAgent: ua}, navigator),
        Blob: function (parts) { this.text = parts.join(''); },
        URL: {
            createObjectURL(blob) { const url = 'blob:' + Object.keys(sources).length; sources[url] = blob.text; return url; },
            revokeObjectURL(url) { log.push('revoked ' + url); },
        },
    };
    if (hints) ctx.navigator.userAgentData = {getHighEntropyValues: () => Promise.resolve(hints)};
    if (original) ctx.SharedWorker = sharedWorker(sources, original.ua, original.hints, log);
    ctx.window = ctx.self = ctx.globalThis = ctx;
    Object.assign(ctx, globals);
    vm.createContext(ctx);
    vm.runInContext(BUNDLE, ctx);
    return {kit: ctx.PlatformKit.default, log};
}

function read(kit) {
    const pair = (value) => value.version === '' ? value.name : value.name + ' ' + value.version;
    return [pair(kit.os), pair(kit.browser), pair(kit.engine), kit.device].join(', ') + (kit.webview ? ', webview' : '');
}

function report(name, actual, expected) {
    const ok = actual === expected;
    console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : '| ' + actual + ' | expected ' + expected);
    if (!ok) process.exitCode = 1;
}

const android = {orientation: 0};
const CASES = [
    // Client Hints
    ['Chrome on Windows 11', {ua: WINDOWS + ' Chrome/152.0.0.0 Safari/537.36', hints: {fullVersionList: CHROME, mobile: false, platform: 'Windows', platformVersion: '15.0.0', formFactors: ['Desktop'], model: ''}},
        'windows 11, chrome 152.0.7499.40, blink 152.0.7499.40, desktop'],
    ['Whale keeps the Chromium version', {ua: WINDOWS + ' Chrome/140.0.0.0 Whale/4.34.340.19 Safari/537.36', hints: {fullVersionList: brands(['Chromium', '140.0.7339.207'], ['Whale', '4.34.340.19']), mobile: false, platform: 'Windows', platformVersion: '15.0.0', formFactors: ['Desktop']}},
        'windows 11, chrome 140.0.7339.207, blink 140.0.7339.207, desktop'],
    ['Yandex keeps the Chromium version', {ua: WINDOWS + ' Chrome/140.0.0.0 YaBrowser/25.10.0.0 Safari/537.36', hints: {fullVersionList: brands(['Chromium', '140.0.7339.207'], ['YaBrowser', '25.10.1.1173'], ['Yowser', '2.5']), mobile: false, platform: 'Windows', platformVersion: '15.0.0', formFactors: ['Desktop']}},
        'windows 11, chrome 140.0.7339.207, blink 140.0.7339.207, desktop'],
    ['Samsung Internet', {ua: 'Mozilla/5.0 (Linux; Android 10; K) ' + BLINK + ' SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36', hints: {fullVersionList: brands(['Chromium', '136.0.7103.127'], ['Samsung Internet', '29.0.0.59']), mobile: true, platform: 'Android', platformVersion: '16.0.0', formFactors: ['Mobile'], model: 'SM-S938N'}},
        'android 16.0.0, samsung 29.0.0.59, blink 136.0.7103.127, mobile'],
    ['WebView hints do not shorten the UA versions', {ua: 'Mozilla/5.0 (Linux; Android 14; SM-S918N; wv) ' + BLINK + ' Version/4.0 Chrome/143.0.7499.34 Mobile Safari/537.36', hints: {brands: brands(['Android WebView', '143'], ['Chromium', '143']), mobile: true, platform: 'Android', platformVersion: '', formFactors: []}},
        'android 14, chrome 143.0.7499.34, blink 143.0.7499.34, mobile, webview'],
    ['Android tablet, whose form factor is Desktop', {ua: ANDROID_TABLET, globals: android, hints: {fullVersionList: CHROME, mobile: false, platform: 'Android', platformVersion: '13.0.0', formFactors: ['Desktop'], model: 'SM-X716B'}},
        'android 13.0.0, chrome 152.0.7499.40, blink 152.0.7499.40, tablet'],
    ['unfolded Galaxy Z Fold', {ua: ANDROID_TABLET, globals: android, hints: {fullVersionList: CHROME, mobile: false, platform: 'Android', platformVersion: '16.0.0', formFactors: ['Desktop'], model: 'SM-F966B'}},
        'android 16.0.0, chrome 152.0.7499.40, blink 152.0.7499.40, mobile'],

    // iPads
    ['iPad Safari', {ua: MAC_WEBKIT + ' Version/26.2 Safari/605.1.15', navigator: {standalone: false, maxTouchPoints: 5}}, 'ios 26.2, safari 26.2, webKit 605.1.15, tablet'],
    ['iPad app WKWebView', {ua: MAC_WEBKIT, navigator: {standalone: false, maxTouchPoints: 5}}, 'ios, safari, webKit 605.1.15, tablet, webview'],
    ['macOS app WKWebView', {ua: MAC_WEBKIT, navigator: {maxTouchPoints: 0}}, 'macos 10.15.7, unknown, webKit 605.1.15, desktop'],

    // "Desktop site" on Android
    ['desktop Linux', {ua: DESKTOP_SITE, hints: Object.assign({}, DESKTOP_SITE_HINTS, {platformVersion: '6.8.0'})}, 'linux, chrome 152.0.7499.40, blink 152.0.7499.40, desktop'],
    ['desktop site on a tablet', {ua: DESKTOP_SITE, globals: android, hints: DESKTOP_SITE_HINTS, original: {ua: ANDROID_TABLET, hints: {platformVersion: '13.0.0', model: 'SM-X716B'}}},
        'android 13.0.0, chrome 152.0.7499.40, blink 152.0.7499.40, tablet'],
    ['desktop site on a phone', {ua: DESKTOP_SITE, globals: android, hints: DESKTOP_SITE_HINTS, original: {ua: ANDROID_PHONE, hints: {platformVersion: '16.0.0', model: 'Pixel 10'}}},
        'android 16.0.0, chrome 152.0.7499.40, blink 152.0.7499.40, mobile'],
    ['desktop site on an unfolded foldable', {ua: DESKTOP_SITE, globals: android, hints: DESKTOP_SITE_HINTS, original: {ua: ANDROID_TABLET, hints: {platformVersion: '16.0.0', model: 'SM-F966B'}}},
        'android 16.0.0, chrome 152.0.7499.40, blink 152.0.7499.40, mobile'],
    ['desktop site, plain HTTP', {ua: DESKTOP_SITE, globals: android, original: {ua: ANDROID_PHONE}}, 'android 10, chrome 152.0.0.0, blink 152.0.0.0, mobile'],
    ['desktop site, Firefox tablet', {ua: DESKTOP_SITE_FIREFOX, globals: android, original: {ua: 'Mozilla/5.0 (Android 15; Mobile; rv:151.0) Gecko/151.0 Firefox/151.0'}}, 'android 15, firefox 151.0, gecko 151.0, tablet'],
    ['desktop site, no SharedWorker', {ua: DESKTOP_SITE, globals: android, hints: DESKTOP_SITE_HINTS}, 'android, chrome 152.0.7499.40, blink 152.0.7499.40, tablet'],
    ['desktop site, SharedWorker throws', {ua: DESKTOP_SITE, globals: {orientation: 0, SharedWorker: function () { throw new Error('blocked'); }}}, 'android, chrome 152.0.0.0, blink 152.0.0.0, tablet'],
    ['desktop site, SharedWorker reports an error', {ua: DESKTOP_SITE, globals: {orientation: 0, SharedWorker: function () { this.port = {}; setTimeout(() => this.onerror(), 5); }}}, 'android, chrome 152.0.0.0, blink 152.0.0.0, tablet'],
    ['desktop site, SharedWorker never answers', {ua: DESKTOP_SITE, globals: {orientation: 0, SharedWorker: function () { this.port = {}; }}}, 'android, chrome 152.0.0.0, blink 152.0.0.0, tablet'],
    ['Android laptop', {ua: DESKTOP_SITE, globals: android, hints: {fullVersionList: CHROME, mobile: false, platform: 'Android', platformVersion: '17.0.0', formFactors: ['Desktop'], model: ''}, original: {ua: DESKTOP_SITE, hints: {platformVersion: '17.0.0', model: ''}}},
        'android 17.0.0, chrome 152.0.7499.40, blink 152.0.7499.40, desktop'],
];

(async () => {
    for (const [name, environment, expected] of CASES) {
        const {kit} = load(environment);
        await kit.ready;
        report(name, read(kit), expected);
    }

    // An override parses the string alone, and `reset` reads the environment again.
    {
        const {kit, log} = load({ua: DESKTOP_SITE, globals: android, hints: DESKTOP_SITE_HINTS, original: {ua: ANDROID_PHONE, hints: {platformVersion: '16.0.0', model: 'Pixel 10'}}});
        report('desktop site before ready', read(kit), 'android, chrome 152.0.0.0, blink 152.0.0.0, tablet');
        await kit.ready;
        report('one worker, closed and its URL revoked', log.join(', '), 'blob:0, revoked blob:0, closed');
        kit.userAgent = DESKTOP_SITE_FIREFOX;
        await kit.ready;
        report('override', read(kit), 'linux, firefox 151.0, gecko 151.0, desktop');
        kit.reset();
        await kit.ready;
        report('reset', read(kit), 'android 16.0.0, chrome 152.0.7499.40, blink 152.0.7499.40, mobile');
    }

    // Installed apps: every display mode of an app window, but not `fullscreen`, which a tab matches too.
    for (const [mode, expected] of [['standalone', true], ['minimal-ui', true], ['window-controls-overlay', true], ['browser', false], ['fullscreen', false]]) {
        const matchMedia = (query) => ({matches: query.split(',').some((part) => part.trim() === '(display-mode: ' + mode + ')')});
        report('standalone in ' + mode, String(load({ua: WINDOWS + ' Chrome/152.0.0.0 Safari/537.36', globals: {matchMedia}}).kit.standalone), String(expected));
    }
    report('standalone on iOS', String(load({ua: MAC_WEBKIT + ' Version/26.2 Safari/605.1.15', navigator: {standalone: true, maxTouchPoints: 5}}).kit.standalone), 'true');
})();
