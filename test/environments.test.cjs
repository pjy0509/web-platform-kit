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
        if (hints) scope.navigator.userAgentData = {getHighEntropyValues: (names) => { log.push('asked ' + names.length); return Promise.resolve(hints); }};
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
        report('one worker, closed and its URL revoked', log.join(', '), 'blob:0, asked 7, revoked blob:0, closed');
        kit.userAgent = DESKTOP_SITE_FIREFOX;
        await kit.ready;
        report('override', read(kit), 'linux, firefox 151.0, gecko 151.0, desktop');
        kit.reset();
        await kit.ready;
        report('reset', read(kit), 'android 16.0.0, chrome 152.0.7499.40, blink 152.0.7499.40, mobile');
    }

    // The hints themselves
    {
        const windows = {brands: brands(['Chromium', '152']), fullVersionList: CHROME, mobile: false, platform: 'Windows', platformVersion: '19.0.0', formFactors: ['Desktop'], model: ''};
        const chrome = WINDOWS + ' Chrome/152.0.0.0 Safari/537.36';
        const {kit} = load({ua: chrome, hints: windows});
        report('hints before ready', String(kit.highEntropyValues), 'null');
        await kit.ready;
        const values = kit.highEntropyValues;
        report('hints as sent', JSON.stringify(values), JSON.stringify(windows));
        report('hints are one frozen snapshot', [values === kit.highEntropyValues, ...[values, values.brands, values.brands[0], values.fullVersionList, values.formFactors].map(Object.isFrozen)].join(), 'true,true,true,true,true,true');
        report('the browser\'s own answer is not frozen', [windows, windows.brands, windows.brands[0], windows.formFactors].map(Object.isFrozen).join(), 'false,false,false,false');
        kit.userAgent = MAC_WEBKIT;
        report('hints under an override', String(kit.highEntropyValues), 'null');
        await kit.ready;
        report('hints under an override, ready', String(kit.highEntropyValues), 'null');
        kit.reset();
        report('hints after reset, before ready', String(kit.highEntropyValues), 'null');
        await kit.ready;
        report('hints after reset', kit.highEntropyValues.platformVersion, '19.0.0');
        kit.userAgent = MAC_WEBKIT;
        kit.userAgent = chrome;
        await kit.ready;
        report('hints after setting the real UA', kit.highEntropyValues.platformVersion, '19.0.0');

        const late = load({ua: chrome, hints: windows}).kit;
        late.userAgent = MAC_WEBKIT;
        await new Promise((resolve) => setTimeout(resolve, 5));
        report('an answer that comes under an override', String(late.highEntropyValues), 'null');

        // What Chrome 94 sends: no `formFactors`, no `fullVersionList`.
        const old = load({ua: chrome, hints: {brands: brands(['Chromium', '94']), mobile: false, platform: 'Windows', platformVersion: '10.0.0', model: ''}}).kit;
        await old.ready;
        report('hints that are missing', JSON.stringify([old.highEntropyValues.fullVersionList, old.highEntropyValues.formFactors, old.highEntropyValues.platformVersion]), '[[],[],"10.0.0"]');

        // An extension that rewrites the hints may answer with any type: every value is brought to the standard's.
        for (const [name, answer, shaped] of [
            ['a single value for a list', {formFactors: 'Desktop', brands: {brand: 'Chromium', version: '152'}}, {formFactors: ['Desktop'], brands: [{brand: 'Chromium', version: '152'}]}],
            ['names for brands', {brands: ['Chromium', '', null]}, {brands: [{brand: 'Chromium', version: ''}]}],
            ['numbers for versions', {platformVersion: 19, brands: [{brand: 'Chromium', version: 152}]}, {platformVersion: '19', brands: [{brand: 'Chromium', version: '152'}]}],
            ['entries of no use', {formFactors: ['Desktop', null, 1, {}, ''], brands: [null, 1, {}, {brand: null, version: '1'}, {brand: 'Chromium', version: null}]}, {formFactors: ['Desktop'], brands: [{brand: 'Chromium', version: ''}]}],
            ['no lists', {formFactors: 1, brands: true, fullVersionList: CHROME}, {formFactors: [], brands: []}],
            ['null', {formFactors: null, brands: null, model: null, mobile: null}, {formFactors: [], brands: [], model: '', mobile: false}],
            ['objects for strings', {model: {}, brands: []}, {model: '', brands: []}],
            ['the header\'s form of a boolean', {mobile: '?0'}, {mobile: false}],
        ]) {
            const odd = load({ua: chrome, hints: Object.assign({}, windows, answer)}).kit;
            await odd.ready;
            report('hints of another type: ' + name, JSON.stringify(odd.highEntropyValues), JSON.stringify(Object.assign({}, windows, shaped)));
            report('values with ' + name, read(odd), 'windows 11, chrome 152.0.7499.40, blink 152.0.7499.40, desktop');
        }

        const phone = load({ua: ANDROID_PHONE, hints: {fullVersionList: {brand: 'Chromium', version: '152.0.7499.40'}, mobile: '?1', platform: 'Android', platformVersion: 16, formFactors: 'Mobile', model: 1}}).kit;
        await phone.ready;
        report('a phone\'s hints of other types', JSON.stringify(phone.highEntropyValues), JSON.stringify({brands: [], fullVersionList: [{brand: 'Chromium', version: '152.0.7499.40'}], mobile: true, platform: 'Android', platformVersion: '16', formFactors: ['Mobile'], model: ''}));
        report('a phone\'s values', read(phone), 'android 16, chrome 152.0.7499.40, blink 152.0.7499.40, mobile');

        const throwing = load({ua: chrome, hints: Object.defineProperty(Object.assign({}, windows), 'model', {get() { throw new Error('model'); }})}).kit;
        await throwing.ready;
        report('a value that throws when read', JSON.stringify(throwing.highEntropyValues) + ' ' + read(throwing), JSON.stringify(windows) + ' windows 11, chrome 152.0.7499.40, blink 152.0.7499.40, desktop');

        const entry = load({ua: chrome, hints: Object.assign({}, windows, {brands: [{get brand() { throw new Error('brand'); }}].concat(windows.brands)})}).kit;
        await entry.ready;
        report('a brand that throws when read', JSON.stringify(entry.highEntropyValues) + ' ' + read(entry), JSON.stringify(windows) + ' windows 11, chrome 152.0.7499.40, blink 152.0.7499.40, desktop');

        // Chrome started with `--user-agent`: its own brands, an empty full list, and the version of the UA given.
        const replacedUA = load({ua: WINDOWS + ' Chrome/120.0.0.0 Safari/537.36', hints: {brands: brands(['Chromium', '159']), fullVersionList: [], mobile: false, platform: 'Windows', platformVersion: '', formFactors: [], model: ''}}).kit;
        await replacedUA.ready;
        report('an empty full list', read(replacedUA), 'windows 10, chrome 120.0.0.0, blink 120.0.0.0, desktop');

        for (const answer of [null, undefined, 1, 'Windows']) {
            const none = load({ua: chrome, navigator: {userAgentData: {getHighEntropyValues: () => Promise.resolve(answer)}}}).kit;
            await none.ready;
            report('an answer that is ' + answer, String(none.highEntropyValues) + ' ' + read(none), 'null windows 10, chrome 152.0.0.0, blink 152.0.0.0, desktop');
        }

        for (const [name, environment] of [
            ['Safari', {ua: MAC_WEBKIT + ' Version/26.2 Safari/605.1.15'}],
            ['a refused request', {ua: chrome, navigator: {userAgentData: {getHighEntropyValues: () => Promise.reject(new Error('NotAllowedError'))}}}],
            ['userAgentData without the method', {ua: chrome, navigator: {userAgentData: {}}}],
            ['no Promise', {ua: chrome, globals: {Promise: undefined}}],
            ['desktop site, plain HTTP', {ua: DESKTOP_SITE, globals: android, original: {ua: ANDROID_PHONE}}],
        ]) {
            const none = load(environment).kit;
            await new Promise((resolve) => none.whenReady(resolve));
            report('no hints: ' + name, String(none.highEntropyValues), 'null');
        }

        // "Desktop site": the browser's own hints, whichever answer comes first.
        const own = {brands: brands(['Chromium', '152']), fullVersionList: CHROME, mobile: true, platform: 'Android', platformVersion: '16.0.0', formFactors: ['Mobile'], model: 'Pixel 10'};
        const site = {ua: DESKTOP_SITE, globals: android, original: {ua: ANDROID_PHONE, hints: own}};
        for (const [name, wait] of [['page first', 0], ['worker first', 30]]) {
            const phone = load(Object.assign({navigator: {userAgentData: {getHighEntropyValues: () => new Promise((resolve) => setTimeout(resolve, wait, DESKTOP_SITE_HINTS))}}}, site)).kit;
            await new Promise((resolve) => setTimeout(resolve, 2));
            report('desktop site hints before ready, ' + name, String(phone.highEntropyValues), 'null');
            if (wait) {
                await new Promise((resolve) => setTimeout(resolve, 12));
                report('desktop site hints between the two answers', phone.os.version + ' ' + phone.highEntropyValues, '16.0.0 null');
            }
            await phone.ready;
            report('desktop site hints, ' + name, JSON.stringify(phone.highEntropyValues), JSON.stringify(own));
            report('desktop site values, ' + name, read(phone), 'android 16.0.0, chrome 152.0.7499.40, blink 152.0.7499.40, mobile');
        }
        // An Android laptop: the page's hints are the real ones, so `ready` does not wait for a worker that never answers. With a value missing it does.
        for (const [name, hints, waits] of [
            ['all told', own, false],
            ['no model', Object.assign({}, own, {model: ''}), true],
            ['no version', Object.assign({}, own, {platformVersion: ''}), true],
        ]) {
            const laptop = load({ua: DESKTOP_SITE, globals: {orientation: 0, SharedWorker: function () { this.port = {}; }}, hints}).kit;
            await new Promise((resolve) => setTimeout(resolve, 5));
            report('an Android laptop before the worker, ' + name, JSON.stringify(laptop.highEntropyValues), waits ? 'null' : JSON.stringify(hints));
            await laptop.ready;
            report('an Android laptop, ' + name, JSON.stringify(laptop.highEntropyValues), JSON.stringify(hints));
        }

        // Overridden and set back while the first answers are still on their way: the values wait for the second, and for nothing else.
        for (const [name, environment, delays] of [
            ['Windows, the first answer first', {ua: chrome}, [10, 25]],
            ['Windows, the first answer never', {ua: chrome}, [null, 10]],
            ['desktop site, the first answer first', site, [10, 25]],
            ['desktop site, the first answer never', site, [null, 10]],
        ]) {
            const answer = environment === site ? DESKTOP_SITE_HINTS : windows;
            let asked = 0;
            const getHighEntropyValues = () => new Promise((resolve) => { const delay = delays[asked++]; if (delay !== null) setTimeout(resolve, delay, answer); });
            const twice = load(Object.assign({navigator: {userAgentData: {getHighEntropyValues}}}, environment)).kit;
            twice.userAgent = MAC_WEBKIT;
            twice.reset();
            await new Promise((resolve) => setTimeout(resolve, delays[0] === null ? 5 : 17));
            report('reset before the answers: ' + name, String(twice.highEntropyValues), 'null');
            await twice.ready;
            report('reset before the answers, ready: ' + name, JSON.stringify(twice.highEntropyValues), JSON.stringify(environment === site ? own : windows));
        }

        // A page may put a function of its own in place of the browser's.
        const greedy = load({ua: chrome, navigator: {userAgentData: {getHighEntropyValues: (names) => { const answer = {}; while (names.length) { const name = names.shift(); answer[name] = windows[name]; } return Promise.resolve(answer); }}}}).kit;
        await greedy.ready;
        greedy.userAgent = MAC_WEBKIT;
        greedy.reset();
        await greedy.ready;
        report('a function that empties the list it gets', JSON.stringify(greedy.highEntropyValues), JSON.stringify(windows));

        for (const [name, globals] of [['no SharedWorker', android], ['silent SharedWorker', {orientation: 0, SharedWorker: function () { this.port = {}; }}]]) {
            const replaced = load({ua: DESKTOP_SITE, globals, hints: DESKTOP_SITE_HINTS}).kit;
            await replaced.ready;
            report('desktop site hints, ' + name, [replaced.highEntropyValues.platform, replaced.highEntropyValues.platformVersion, replaced.highEntropyValues.model].join('|'), 'Linux||');
        }
    }

    // Installed apps: every display mode of an app window, but not `fullscreen`, which a tab matches too.
    for (const [mode, expected] of [['standalone', true], ['minimal-ui', true], ['window-controls-overlay', true], ['browser', false], ['fullscreen', false]]) {
        const matchMedia = (query) => ({matches: query.split(',').some((part) => part.trim() === '(display-mode: ' + mode + ')')});
        report('standalone in ' + mode, String(load({ua: WINDOWS + ' Chrome/152.0.0.0 Safari/537.36', globals: {matchMedia}}).kit.standalone), String(expected));
    }
    report('standalone on iOS', String(load({ua: MAC_WEBKIT + ' Version/26.2 Safari/605.1.15', navigator: {standalone: true, maxTouchPoints: 5}}).kit.standalone), 'true');
})();
