// What the real environment reads as, against the built UMD inside a vm with mocked globals. Run: npm test (build first).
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

// A shared worker with the browser's original UA and hints.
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

// The version, with a `?` behind one that is ambiguous.
function told(os) {
    return os.version + (os.versionAmbiguous ? '?' : '');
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
    ['Edge on an Xbox whose UA names it', {ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) ' + BLINK + ' Chrome/129.0.0.0 Safari/537.36 Edg/129.0.0.0', hints: {fullVersionList: brands(['Microsoft Edge', '129.0.2792.52'], ['Chromium', '129.0.6668.59']), mobile: false, platform: 'Windows', platformVersion: '10.0.0', formFactors: ['Desktop'], model: 'Xbox'}},
        'unknown, edge 129.0.2792.52, blink 129.0.6668.59, unknown'],
    ['Edge on an Xbox whose UA does not', {ua: WINDOWS + ' Chrome/97.0.4692.71 Safari/537.36 Edg/97.0.1072.66', hints: {fullVersionList: brands(['Microsoft Edge', '97.0.1072.66'], ['Chromium', '97.0.4692.71']), mobile: false, platform: 'Windows', platformVersion: '14.0.0', model: 'Xbox'}},
        'windows 11, edge 97.0.1072.66, blink 97.0.4692.71, desktop'],
    ['Meta Quest Browser 24 keeps the Chromium version', {ua: 'Mozilla/5.0 (X11; Linux x86_64; Quest 2) ' + BLINK + ' OculusBrowser/24.3.0.4.63.416895357 SamsungBrowser/4.0 Chrome/106.0.5249.168 VR Safari/537.36', hints: {brands: brands(['Chromium', '106'], ['Oculus Browser', '24']), mobile: false, platform: 'Linux', platformVersion: ''}},
        'linux, chrome 106.0.5249.168, blink 106.0.5249.168, desktop'],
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

    // An override, and back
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

        // An extension may answer with any type.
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

        // macOS: Chrome 90 to 92 send underscores, and `10_15_7` for every macOS from 11 on.
        for (const [version, macOS, sent, shaped, os] of [
            ['90.0.4430.212', '10_15_7', '10_15_7', '10.15.7', '10.15.7'],
            ['92.0.4515.159', '10_15_7', '10_15_7', '10.15.7', '10.15.7'],
            ['92.0.4515.159', '10_14_6', '10_14_6', '10.14.6', '10.14.6'],
            ['92.0.4515.159', '10_15_6', '10_15_6', '10.15.6', '10.15.6'],
            ['93.0.4577.82', '10_15_7', '10.15.7', '10.15.7', '10.15.7'],
            ['93.0.4577.82', '10_15_7', '11.5.2', '11.5.2', '11.5.2'],
        ]) {
            const mac = load({ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X ' + macOS + ') ' + BLINK + ' Chrome/' + version + ' Safari/537.36', hints: {brands: brands(['Google Chrome', version.split('.')[0]], ['Chromium', version.split('.')[0]]), mobile: false, platform: 'macOS', platformVersion: sent, model: ''}}).kit;
            await mac.ready;
            report('macOS hint ' + sent + ' of Chrome ' + version, mac.highEntropyValues.platformVersion + '|' + mac.os.version, shaped + '|' + os);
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

        // Chrome started with `--user-agent`: its own brands, an empty full list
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

        // "Desktop site": whichever answer comes first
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
        // An Android laptop does not wait for the worker, unless a value is missing.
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

        // Overridden and set back while the first answers are still on their way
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

    // The version by the system's fonts. Widths as measured.
    {
        const NAMES = {'Khmer Sangam MN': '\u17BE', 'Kefa': '\u1200', 'Tamil Sangam MN': '\uD804\uDC05', 'Euphemia UCAS': '\u15E8', 'Kokonor': '\u0F8D', 'Apple Symbols': '\uD801\uDC00'};
        const mac = (khmer, kefa, tamil, euphemia, kokonor, symbols, anusvara) => (font, text) => text === '\u0B82' ? anusvara : [khmer, kefa, tamil, euphemia, kokonor, symbols][Object.keys(NAMES).findIndex((name) => font.indexOf(name) >= 0 && NAMES[name] === text)];
        const MACS = {
            '27': mac(71.05, 45.14, 46.23, 57.73, 34.32, 44.78, 45.15),
            '26': mac(64.86, 45.14, 46.23, 57.73, 34.31, 44.79, 45.14),
            '26 in a private window of Firefox': mac(64.85, 31.77, 46.23, 57.73, 34.32, 44.78, 45.15),
            '15': mac(64.86, 49.99, 46.23, 57.73, 34.31, 44.79, 45.14),
            '15 in Firefox': mac(64.85, 50, 46.23, 57.73, 34.32, 44.78, 45.15),
            '14': mac(64.86, 49.99, 42.7, 57.73, 34.31, 44.79, 45.14),
            '13': mac(64.86, 49.99, 42.7, 59.17, 34.31, 44.79, 45.14),
            '12': mac(64.86, 49.99, 42.7, 59.17, 0, 44.79, 45.14),
            '11': mac(64.86, 49.99, 42.7, 59.17, 54, 40.99, 45.14),
            '10.15': mac(64.86, 49.99, 42.7, 59.17, 54, 40.99, 40.47),
        };
        const windows = (none, regular, semibold, bold, historic) => (font) => font.indexOf('Segoe UI Historic') >= 0 ? historic || none : font.indexOf('Sitka') < 0 ? none : /^600/.test(font) ? semibold : /^700/.test(font) ? bold : regular;
        const variable = (width) => (font, text) => font.indexOf('Segoe UI Variable Text') < 0 ? width(font, text) : 1000;
        const WINDOWS_7 = () => 879.7;
        const WINDOWS_8_1 = windows(879.7, 1119.2, 1162.8, 1162.8);
        const WINDOWS_10 = windows(879.8, 1057.3, 1162.7, 1162.7, 1046.3);
        const WINDOWS_11 = windows(879.8, 1052.1, 1145.5, 1162.8, 1046.3);
        const SAFARI = MAC_WEBKIT + ' Version/17.4 Safari/605.1.15';
        const FIREFOX_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:162.0) Gecko/20100101 Firefox/162.0';
        const FIREFOX_86 = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.16; rv:86.0) Gecko/20100101 Firefox/86.0';
        const FIREFOX = (version) => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:' + version + ') Gecko/20100101 Firefox/' + version;
        const CHROME_MAC = (version) => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ' + BLINK + ' Chrome/' + version + ' Safari/537.36';
        const CHROME_WINDOWS = (version) => WINDOWS + ' Chrome/' + version + ' Safari/537.36';
        // What Windows tells a program without a manifest on every later Windows.
        const WINDOWS_8 = (rest) => 'Mozilla/5.0 (Windows NT 6.2; Win64; x64) ' + BLINK + ' ' + rest + ' Safari/537.36';
        const QT_5 = WINDOWS_8('QtWebEngine/5.15.8 Chrome/87.0.4280.144');
        const QT_6 = WINDOWS_8('QtWebEngine/6.7.3 Chrome/118.0.5993.220');
        const WEB_BROWSER = 'Mozilla/5.0 (Windows NT 6.2; WOW64; Trident/7.0; rv:11.0) like Gecko';
        const chromium = (platform, platformVersion, version) => ({brands: brands(['Google Chrome', version], ['Chromium', version]), mobile: false, platform, platformVersion, formFactors: [], model: ''});

        // `count.canvases` says whether anything was measured.
        const measured = (width, environment) => {
            const count = {canvases: 0};
            const context = {font: '', measureText(text) { return {width: width(this.font, text)}; }};
            const createElement = () => { count.canvases++; return {getContext: (type) => type === '2d' ? context : null}; };
            return Object.assign(load(Object.assign({}, environment, {globals: Object.assign({document: {createElement}}, environment.globals)})), {count});
        };

        for (const [name, width] of Object.entries(MACS)) {
            const version = name.split(' ')[0];
            for (const [browser, ua, stated] of [['Safari', SAFARI, '10.15.7'], ['Firefox', FIREFOX_MAC, '10.15'], ['Chrome on http', CHROME_MAC('128.0.0.0'), '10.15.7']]) {
                const {kit, count} = measured(width, {ua});
                const first = told(kit.os);
                await kit.ready;
                report('macOS ' + name + ', ' + browser, [first, told(kit.os), count.canvases].join(), (version === '10.15' ? [stated, stated, 1] : [version, version, 1]).join());
            }
        }

        for (const [name, ua, width, expected] of [
            ['Windows 11, Firefox', FIREFOX('162.0'), WINDOWS_11, '11,1'],
            ['Windows 10, Firefox', FIREFOX('162.0'), WINDOWS_10, '10,1'],
            ['Windows 11, Firefox 62', FIREFOX('62.0'), WINDOWS_11, '11,1'],
            ['Windows 11, Firefox 61', FIREFOX('61.0'), variable(windows(879.8, 1057, 1162, 1162, 1046.3)), '11,1'],
            ['Windows 10, Firefox 61', FIREFOX('61.0'), WINDOWS_10, '10,1'],
            ['Windows 10, Firefox 61, without Sitka Text', FIREFOX('61.0'), () => 879.8, '10?,1'],
            ['Windows 10 with Segoe UI Variable installed, Firefox 62', FIREFOX('62.0'), variable(WINDOWS_10), '10,1'],
            ['Windows 11, IE', 'Mozilla/5.0 (Windows NT 10.0; WOW64; Trident/7.0; rv:11.0) like Gecko', WINDOWS_11, '11,1'],
            ['Windows 10, IE', 'Mozilla/5.0 (Windows NT 10.0; WOW64; Trident/7.0; rv:11.0) like Gecko', WINDOWS_10, '10,1'],
            ['Windows 11, Chrome on http', CHROME_WINDOWS('159.0.0.0'), WINDOWS_11, '11,1'],
            ['Windows 11, Chrome 49', CHROME_WINDOWS('49.0.2623.75'), WINDOWS_11, '11,1'],
            ['Edge 18', CHROME_WINDOWS('64.0.3282.140') + ' Edge/18.17763', WINDOWS_10, '10,0'],
            ['EdgeHTML in a Store app, Windows 11', CHROME_WINDOWS('70.0.3538.102') + ' Edge/18.22000', WINDOWS_11, '11,0'],
            ['EdgeHTML in a Store app, Server 2022', CHROME_WINDOWS('70.0.3538.102') + ' Edge/18.20348', WINDOWS_10, '10,0'],
            ['EdgeHTML on an Xbox', CHROME_WINDOWS('70.0.3538.102').replace('x64)', 'x64; Xbox; Xbox One)') + ' Edge/18.22621', WINDOWS_11, ',0'],
            ['Windows 8, Chrome 109', WINDOWS_8('Chrome/109.0.0.0'), () => 879.7, '8,1'],
            ['Windows 8, IE 10', 'Mozilla/5.0 (compatible; MSIE 10.0; Windows NT 6.2; Win64; x64; Trident/6.0)', () => 960, '8,0'],
            ['Windows 8, Firefox', 'Mozilla/5.0 (Windows NT 6.2; Win64; x64; rv:109.0) Gecko/20100101 Firefox/115.0', () => 879.7, '8,0'],
            ['Windows 8, Qt 5', QT_5, () => 879.7, '8,1'],
            ['Windows Server 2012, IE 11', WEB_BROWSER, () => 960, '8,1'],
            ['Windows 8.1, Qt 5', QT_5, WINDOWS_8_1, '8.1,1'],
            ['Windows 10, Qt 5', QT_5, WINDOWS_10, '10,1'],
            ['Windows 11, Qt 5', QT_5, WINDOWS_11, '11,1'],
            ['Windows 10, Qt 6', QT_6, WINDOWS_10, '10,1'],
            ['Windows 11, Qt 6', QT_6, WINDOWS_11, '11,1'],
            ['Windows 8.1, .NET', WEB_BROWSER, windows(960, 1118, 1161, 1161), '8.1,1'],
            ['Windows 10, .NET', WEB_BROWSER, windows(960, 1118, 1161, 1161, 1046), '10,1'],
            ['Windows 11, .NET', WEB_BROWSER, WINDOWS_11, '11,1'],
            ['Windows 10, Qt 6.5', WINDOWS_8('QtWebEngine/6.5.3 Chrome/108.0.5359.220'), WINDOWS_10, '10,1'],
            ['Windows 10, Qt 6.6', WINDOWS_8('QtWebEngine/6.6.1 Chrome/112.0.5615.213'), WINDOWS_10, '10,1'],
            ['Windows 8.1, CEF 109', WINDOWS_8('Chrome/109.0.5414.120'), WINDOWS_8_1, '8.1,1'],
            ['Windows 10, CEF 109', WINDOWS_8('Chrome/109.0.5414.120'), WINDOWS_10, '10,1'],
            ['Windows 10, CEF 110', WINDOWS_8('Chrome/110.0.5481.178'), WINDOWS_10, '10,1'],
            ['Windows 8.1, Qt WebKit', 'Mozilla/5.0 (Windows NT 6.2; Win64; x64) AppleWebKit/538.1 (KHTML, like Gecko) Google Earth Pro/7.3.3.7721 (64-bit) Safari/538.1', WINDOWS_8_1, '8.1,1'],
            ['Windows 11, CEF without a manifest', WINDOWS_8('Chrome/87.0.4280.141'), WINDOWS_11, '11,1'],
            ['a UA of Windows 8 with a noise on every width', QT_5, () => 900 + Math.random(), '8?,1'],
            ['Windows without Sitka Text', FIREFOX('162.0'), () => 879.8, '10?,1'],
            ['Windows with a noise on every width', FIREFOX('162.0'), () => 900 + Math.random(), '10?,1'],
            ['Windows with widths that are no number', FIREFOX('162.0'), () => NaN, '10?,1'],
            // Chromium 107 to 109 can say Windows 10 on 8.1. Of the others whose UA says 10, none is taken for 8.1.
            ['Windows 8.1, Chrome 107', CHROME_WINDOWS('107.0.0.0'), WINDOWS_8_1, '8.1,1'],
            ['Chrome 106 without Segoe UI Historic', CHROME_WINDOWS('106.0.0.0'), WINDOWS_8_1, '10,1'],
            ['Windows 8.1, Chrome 109', CHROME_WINDOWS('109.0.0.0'), WINDOWS_8_1, '8.1,1'],
            ['Windows 10, Chrome 109', CHROME_WINDOWS('109.0.0.0'), WINDOWS_10, '10,1'],
            ['Chrome 110 without Segoe UI Historic', CHROME_WINDOWS('110.0.0.0'), WINDOWS_8_1, '10,1'],
            ['Firefox without Segoe UI Historic', FIREFOX('108.0'), WINDOWS_8_1, '10,1'],
            ['Windows 8.1', 'Mozilla/5.0 (Windows NT 6.3; Win64; x64; rv:109.0) Gecko/20100101 Firefox/115.0', WINDOWS_10, '8.1,0'],
            ['macOS that hides every font', FIREFOX_MAC, () => 31.77, '10.15?,1'],
            ['macOS with a noise on every width', SAFARI, () => 45 + Math.random(), '10.15.7?,1'],
            ['macOS 10.15.6, as Safari 13 states it', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.2 Safari/605.1.15', MACS['10.15'], '10.15.6,1'],
            ['macOS 11, Safari 14.0', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/14.0.3 Safari/605.1.15', MACS['11'], '11,1'],
            ['macOS 10.15.6, Chrome 85', CHROME_MAC('85.0.4183.83').replace('10_15_7', '10_15_6'), MACS['11'], '10.15.6,0'],
            ['macOS 10.15.5', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15', MACS['11'], '10.15.5,0'],
            ['macOS 11, Firefox 86', FIREFOX_86, MACS['11'], '11,1'],
            ['macOS 11, Chrome 80', CHROME_MAC('80.0.3987.132').replace('10_15_7', '10_16_0'), MACS['11'], '11,1'],
            ['macOS 11, Chrome 89', CHROME_MAC('89.0.4389.90').replace('10_15_7', '11_6_2'), MACS['12'], '11.6.2,0'],
            ['a 10.16 the fonts do not tell', FIREFOX_86, () => 31.77, '10.16?,1'],
            // Only macOS 11 and later call themselves 10.16.
            ['a 10.16 with the fonts of 10.15, Firefox 86', FIREFOX_86, MACS['10.15'], '11,1'],
            ['a 10.16 with the fonts of 10.15, Chrome 85', CHROME_MAC('85.0.4183.121').replace('10_15_7', '10_16_0'), MACS['10.15'], '11,1'],
            ['a 10.16 with the fonts of 12', FIREFOX_86, MACS['12'], '12,1'],
            // Chrome 129 and later do not start on 10.15.
            ['Chrome 129 with the fonts of 10.15', CHROME_MAC('129.0.0.0'), MACS['10.15'], '11,1'],
            ['Chrome 159, fonts that do not tell', CHROME_MAC('159.0.0.0'), () => 31.77, '10.15.7?,1'],
            ['macOS 10.14', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.14; rv:115.0) Gecko/20100101 Firefox/115.0', MACS['10.15'], '10.14,0'],
            ['Linux', 'Mozilla/5.0 (X11; Linux x86_64; rv:162.0) Gecko/20100101 Firefox/162.0', () => 1, ',0'],
        ]) {
            const {kit, count} = measured(width, {ua});
            report('fonts: ' + name, [told(kit.os), count.canvases].join(), expected);
        }

        // Fonts until the Client Hints are in, then a version in those.
        for (const [name, ua, hints, width, expected] of [
            ['Chrome 93, macOS 10.15', CHROME_MAC('93.0.4577.82'), chromium('macOS', '10.15.7', '93'), MACS['26'], '26,10.15.7,1,0'],
            ['Chrome 159, macOS 26', CHROME_MAC('159.0.0.0'), chromium('macOS', '26.3.0', '159'), MACS['15'], '15,26.3.0,1,0'],
            ['Chrome 92, macOS 12', CHROME_MAC('92.0.4515.159'), chromium('macOS', '10_15_7', '92'), MACS['12'], '12,12,1,1'],
            ['Chrome 92, macOS 10.15', CHROME_MAC('92.0.4515.159'), chromium('macOS', '10_15_7', '92'), MACS['10.15'], '10.15.7,10.15.7,1,1'],
            ['Chrome 95, Windows 10', CHROME_WINDOWS('95.0.4638.54'), chromium('Windows', '10.0.0', '95'), WINDOWS_11, '11,10,1,0'],
            ['Chrome 95, Windows 11', CHROME_WINDOWS('95.0.4638.54'), chromium('Windows', '14.0.0', '95'), WINDOWS_10, '10,11,1,0'],
            ['Chrome 94, Windows 11', CHROME_WINDOWS('94.0.4606.81'), chromium('Windows', '10.0.0', '94'), WINDOWS_11, '11,11,1,1'],
            ['Chrome 94, Windows 10', CHROME_WINDOWS('94.0.4606.81'), chromium('Windows', '10.0.0', '94'), WINDOWS_10, '10,10,1,1'],
            ['Chrome 109, Windows 7', CHROME_WINDOWS('109.0.0.0'), chromium('Windows', '0.1.0', '109'), WINDOWS_7, '10?,7,1,0'],
            ['Chrome 109, Windows 8.1', CHROME_WINDOWS('109.0.0.0'), chromium('Windows', '0.3.0', '109'), WINDOWS_8_1, '8.1,8.1,1,0'],
            ['no version in the hints', CHROME_MAC('159.0.0.0'), chromium('macOS', '', '159'), MACS['26'], '26,26,1,1'],
            ['hints that tell, fonts that do not', CHROME_MAC('159.0.0.0'), chromium('macOS', '26.3.0', '159'), () => 31.77, '10.15.7?,26.3.0,1,0'],
            ['neither tells', CHROME_MAC('159.0.0.0'), chromium('macOS', '', '159'), () => 31.77, '10.15.7?,10.15.7?,1,1'],
            ['Chrome 92, fonts that do not tell', CHROME_MAC('92.0.4515.159'), chromium('macOS', '10_15_7', '92'), () => 31.77, '10.15.7?,10.15.7?,1,1'],
            ['Chrome 94, fonts that do not tell', CHROME_WINDOWS('94.0.4606.81'), chromium('Windows', '10.0.0', '94'), () => 879.8, '10?,10?,1,1'],
            ['Chrome 95, Windows 10, fonts that do not tell', CHROME_WINDOWS('95.0.4638.54'), chromium('Windows', '10.0.0', '95'), () => 879.8, '10?,10,1,0'],
            ['Chrome 129, macOS 11.6.1', CHROME_MAC('129.0.0.0'), chromium('macOS', '11.6.1', '129'), MACS['10.15'], '11,11.6.1,1,0'],
            ['a hint of 10.16, macOS 12', CHROME_MAC('109.0.0.0'), chromium('macOS', '10.16.0', '109'), MACS['12'], '12,12,1,1'],
            ['a hint of 10.16 with the fonts of 10.15', CHROME_MAC('109.0.0.0'), chromium('macOS', '10.16.0', '109'), MACS['10.15'], '10.15.7,11,1,1'],
            ['a hint of 10.16, fonts that do not tell', CHROME_MAC('109.0.0.0'), chromium('macOS', '10.16.0', '109'), () => 31.77, '10.15.7?,10.16.0?,1,1'],
            ['an app\'s own UA with the hints of Chromium 140', WINDOWS.split(' AppleWebKit')[0] + ' MyApp/1.0', chromium('Windows', '10.0.0', '140'), () => 879.8, '10?,10,1,0'],
            ['an older UA of macOS with the hints of Chromium 140', CHROME_MAC('83.0.4103.122'), chromium('macOS', '10.15.7', '140'), () => 31.77, '10.15.7?,10.15.7,1,0'],
            ['Windows Server 2022', CHROME_WINDOWS('159.0.0.0'), chromium('Windows', '12.0.0', '159'), WINDOWS_10, '10,10,1,0'],
            ['Windows Server 2022, fonts that do not tell', CHROME_WINDOWS('159.0.0.0'), chromium('Windows', '12.0.0', '159'), () => 879.8, '10?,10,1,0'],
            ['a Windows hint that maps to no version', CHROME_WINDOWS('111.0.0.0'), chromium('Windows', '0.0.0', '111'), WINDOWS_11, '11,11,1,1'],
            // Windows 8, and programs without a manifest that say so
            ['Chrome 109, Windows 8', CHROME_WINDOWS('109.0.0.0'), chromium('Windows', '0.2.0', '109'), () => 879.7, '10?,8,1,1'],
            ['Chrome 106, Windows 8', WINDOWS_8('Chrome/106.0.0.0'), chromium('Windows', '0.2.0', '106'), () => 879.7, '8,8,1,1'],
            ['Chrome 94, Windows 8', WINDOWS_8('Chrome/94.0.4606.81'), chromium('Windows', '6.2.0', '94'), () => 879.7, '8,8,1,1'],
            // A UA that names an older Windows than a hint of 11: the fonts decide. A hint of 10 is right.
            ['Qt 6.7, Windows 11', QT_6, chromium('Windows', '15.0.0', '118'), WINDOWS_11, '11,11,1,1'],
            ['Qt 6.7, Windows 10', QT_6, chromium('Windows', '10.0.0', '118'), WINDOWS_10, '10,10,1,0'],
            ['Qt 6.7, Windows 10, fonts that are hidden', QT_6, chromium('Windows', '10.0.0', '118'), () => 879.8, '8,10,1,0'],
            ['Qt 6.7, Windows 11, fonts that are hidden', QT_6, chromium('Windows', '15.0.0', '118'), () => 879.8, '8,8,1,1'],
            ['Qt 6.7, Windows 11, fonts that do not tell', QT_6, chromium('Windows', '15.0.0', '118'), () => 900 + Math.random(), '8?,11?,1,1'],
            ['an app that names Windows by its build', CHROME_WINDOWS('140.0.0.0').replace('NT 10.0', 'NT 10.0.22631'), chromium('Windows', '14.0.0', '140'), () => 879.8, '10.0.22631,11,0,0'],
            ['an app that names no version of Windows', 'MyApp (Win32) ' + BLINK + ' Chrome/140.0.0.0 Safari/537.36', chromium('Windows', '14.0.0', '140'), () => 879.8, ',11,0,0'],
            ['Supermium as Windows 7, Windows 7', WINDOWS_8('Chrome/132.0.6834.223').replace('6.2', '6.1'), chromium('Windows', '15.0.0', '132'), WINDOWS_7, '7,7,1,1'],
            ['Supermium as XP, Windows 7', WINDOWS_8('Chrome/144.0.0.0').replace('6.2', '5.1'), chromium('Windows', '19.0.0', '144'), WINDOWS_7, 'XP,XP,1,1'],
            ['Supermium as Windows 7, Windows 8.1', WINDOWS_8('Chrome/144.0.0.0').replace('6.2', '6.1'), chromium('Windows', '19.0.0', '144'), WINDOWS_8_1, '7,8.1,1,1'],
            ['Supermium as Windows 8.1, Windows 8.1', WINDOWS_8('Chrome/144.0.0.0').replace('6.2', '6.3'), chromium('Windows', '19.0.0', '144'), WINDOWS_8_1, '8.1,8.1,1,1'],
            ['Supermium as Windows 7, Windows 10', WINDOWS_8('Chrome/144.0.0.0').replace('6.2', '6.1'), chromium('Windows', '19.0.0', '144'), WINDOWS_10, '7,10,1,1'],
            ['Supermium with its own UA, Windows 7', CHROME_WINDOWS('144.0.0.0'), chromium('Windows', '19.0.0', '144'), WINDOWS_7, '10?,11,1,0'],
            ['Qt 6.5, Windows 11', WINDOWS_8('QtWebEngine/6.5.3 Chrome/108.0.5359.220'), chromium('Windows', '0.2.0', '108'), WINDOWS_11, '11,11,1,1'],
            ['CEF, Windows 11', WINDOWS_8('Chrome/106.0.5249.119'), chromium('Windows', '', '106'), WINDOWS_11, '11,11,1,1'],
            ['an app that names Windows 7', WINDOWS_8('Chrome/140.0.0.0').replace('6.2', '6.1'), chromium('Windows', '19.0.0', '140'), WINDOWS_11, '7,11,1,1'],
            ['an app without a manifest that names Windows 7, Windows 11', WINDOWS_8('Chrome/108.0.5359.215').replace('6.2', '6.1'), chromium('Windows', '0.2.0', '108'), WINDOWS_11, '7,11,1,1'],
            ['an app that names Windows 7, Windows 8.1', WINDOWS_8('Chrome/108.0.5359.215').replace('6.2', '6.1'), chromium('Windows', '0.3.0', '108'), WINDOWS_8_1, '7,8.1,0,0'],
            ['Chrome 94, Windows 7', WINDOWS_8('Chrome/94.0.4606.81').replace('6.2', '6.1'), chromium('Windows', '6.1.0', '94'), () => 879.7, '7,7,0,0'],
            ['Chrome 94, Windows 8.1', WINDOWS_8('Chrome/94.0.4606.81').replace('6.2', '6.3'), chromium('Windows', '6.3.0', '94'), WINDOWS_8_1, '8.1,8.1,0,0'],
            ['Playwright as XP', WINDOWS_8('Chrome/49.0.2623.112').replace('6.2', '5.1'), chromium('Windows', '5.1', '140'), WINDOWS_10, 'XP,XP,0,0'],
            ['Playwright as Windows 10', CHROME_WINDOWS('140.0.0.0'), chromium('Windows', '10.0', '140'), WINDOWS_10, '10,10,1,0'],
            ['Windows 10 1803', CHROME_WINDOWS('140.0.0.0'), chromium('Windows', '6.0.0', '140'), WINDOWS_10, '10,10,1,0'],
            ['hints that name no system', CHROME_WINDOWS('140.0.0.0'), chromium('', '', '140'), WINDOWS_11, '11,11,1,1'],
            ['Chrome 106, Windows 7', WINDOWS_8('Chrome/106.0.0.0').replace('6.2', '6.1'), chromium('Windows', '0.1.0', '106'), () => 879.7, '7,7,0,0'],
            // A UA that names another system than the hints
            ['a UA of macOS on Windows', CHROME_MAC('140.0.0.0'), chromium('Windows', '19.0.0', '140'), () => 31.77, '10.15.7?,11,1,0'],
            ['a UA of macOS on Windows, hints without a version', CHROME_MAC('140.0.0.0'), chromium('Windows', '', '140'), () => 31.77, '10.15.7?,,1,0'],
            ['an app\'s own UA on Windows', 'MyApp/1.0', chromium('Windows', '10.0.0', '140'), WINDOWS_10, ',10,0,0'],
            ['an app\'s own UA, Qt 6.5 on Windows 11', 'MyApp/1.0', chromium('Windows', '0.2.0', '108'), WINDOWS_11, ',11,1,1'],
            // The fonts of the UA's system are not taken for those of the hints'.
            ['a UA of macOS on Windows 11, Chromium 94', CHROME_MAC('94.0.4606.81'), chromium('Windows', '10.0.0', '94'), WINDOWS_11, '10.15.7?,11,2,1'],
            ['a UA of Android 8.1 on Windows 11', 'Mozilla/5.0 (Linux; Android 8.1; Pixel 2) ' + BLINK + ' Chrome/140.0.0.0 Mobile Safari/537.36', chromium('Windows', '19.0.0', '140'), () => 879.8, '8.1,11,0,0'],
            ['a UA of macOS on Windows 8, Chromium 109', CHROME_MAC('109.0.0.0'), chromium('Windows', '0.2.0', '109'), () => 879.7, '10.15.7?,8,2,1'],
            ['a UA of macOS on Windows 8.1, Chromium 94', CHROME_MAC('94.0.4606.81'), chromium('Windows', '6.3.0', '94'), WINDOWS_8_1, '10.15.7?,8.1,1,0'],
            ['a UA of Windows on macOS 12, a hint of 10.16', CHROME_WINDOWS('109.0.0.0'), chromium('macOS', '10.16.0', '109'), MACS['12'], '10?,12,2,1'],
            ['a UA of Windows on macOS', CHROME_WINDOWS('140.0.0.0'), chromium('macOS', '26.3.0', '140'), () => 879.8, '10?,26.3.0,1,0'],
            ['a UA of Windows on macOS, hints without a version', CHROME_WINDOWS('140.0.0.0'), chromium('macOS', '', '140'), () => 879.8, '10?,,1,0'],
            ['a UA of Windows on Android', CHROME_WINDOWS('140.0.0.0'), chromium('Android', '14', '140'), () => 879.8, '10?,14,1,0'],
            ['a UA of macOS on Android 10', CHROME_MAC('140.0.0.0'), chromium('Android', '10', '140'), () => 31.77, '10.15.7?,10,1,0'],
            ['a UA of macOS on Linux', CHROME_MAC('140.0.0.0'), chromium('Linux', '6.8.0', '140'), () => 31.77, '10.15.7?,,1,0'],
        ]) {
            const {kit, count} = measured(width, {ua, hints});
            const early = kit.os;
            const first = told(early);
            await kit.ready;
            // The last number is of a page that reads the version after `ready` alone.
            const late = measured(width, {ua, hints});
            await late.kit.ready;
            const settled = told(late.kit.os);
            report('fonts, then hints: ' + name, [first, told(kit.os), count.canvases, late.count.canvases].join(), expected);
            report('the same without an early read: ' + name, settled, told(kit.os));
            report('an `os` from before the hints: ' + name, told(early), first);
        }

        {
            const {kit, count} = measured(MACS['26'], {ua: CHROME_MAC('159.0.0.0'), navigator: {userAgentData: {getHighEntropyValues: () => Promise.reject(new Error('NotAllowedError'))}}});
            await kit.ready;
            report('refused hints, then fonts', [kit.os.version, count.canvases].join(), '26,1');
        }

        // On the first read of the version alone, once, and for the real UA alone.
        {
            const {kit, count} = measured(MACS['26'], {ua: SAFARI});
            await kit.ready;
            report('nothing measured without a read of the version', [kit.os.name, kit.browser.version, kit.engine.version, kit.device, kit.webview, kit.inAppBrowser, kit.standalone, count.canvases].join(), 'macos,17.4,605.1.15,desktop,false,,false,0');
            report('one `os` object', String(kit.os === kit.os), 'true');
            report('measured once', [kit.os.version, kit.os.version, count.canvases].join(), '26,26,1');
            report('the version is an ordinary field', JSON.stringify([kit.os, Object.assign({}, kit.os), Object.keys(kit.os)]), '[{"name":"macos","version":"26","versionAmbiguous":false},{"name":"macos","version":"26","versionAmbiguous":false},["name","version","versionAmbiguous"]]');
            kit.userAgent = FIREFOX_MAC;
            report('a set UA is not measured', [told(kit.os), count.canvases].join(), '10.15?,1');
            kit.userAgent = FIREFOX('162.0');
            report('a set UA of Windows is not measured', [told(kit.os), count.canvases].join(), '10?,1');
            kit.userAgent = QT_5;
            report('a set UA of Windows 8 is not measured', [told(kit.os), count.canvases].join(), '8?,1');
            kit.reset();
            report('not measured again after reset', [kit.os.version, count.canvases].join(), '26,1');
        }
        {
            const {kit, count} = measured(MACS['26'], {ua: SAFARI});
            report('`versionAmbiguous` measures too, once', [count.canvases, kit.os.versionAmbiguous, kit.os.version, count.canvases].join(), '0,false,26,1');
        }
        {
            // The first answer comes while another UA is set.
            const {kit, count} = measured(() => 879.8, {ua: CHROME_WINDOWS('159.0.0.0'), hints: chromium('Windows', '19.0.0', '159')});
            kit.userAgent = CHROME_MAC('159.0.0.0');
            await new Promise((resolve) => setTimeout(resolve, 5));
            report('hints that arrive under a set UA', [told(kit.os), count.canvases].join(), '10.15.7?,0');
            kit.reset();
            await kit.ready;
            report('hints after that', [told(kit.os), count.canvases].join(), '11,0');
        }

        // Android names 10 in place of its version.
        const hinted = (platformVersion) => ({fullVersionList: CHROME, mobile: true, platform: 'Android', platformVersion, formFactors: ['Mobile'], model: ''});
        for (const [name, environment, before, after] of [
            ['Chrome', {ua: ANDROID_PHONE, hints: hinted('16.0.0')}, '10?', '16.0.0'],
            ['Chrome on a real 10', {ua: ANDROID_PHONE, hints: hinted('10.0.0')}, '10?', '10.0.0'],
            ['a web view, a shorter hint', {ua: ANDROID_PHONE.replace('Android 10; K)', 'Android 14.0.1; SM-S918N; wv)'), hints: hinted('14')}, '14.0.1', '14.0.1'],
            ['a web view on a real 10', {ua: ANDROID_PHONE.replace('; K)', '; K; wv)'), hints: hinted('10')}, '10?', '10'],
            ['Chrome, hints without a version', {ua: ANDROID_PHONE, hints: hinted('')}, '10?', '10?'],
            ['Chrome on http', {ua: ANDROID_PHONE}, '10?', '10?'],
            ['desktop site', {ua: DESKTOP_SITE, hints: DESKTOP_SITE_HINTS, original: {ua: ANDROID_PHONE, hints: hinted('16.0.0')}}, '', '16.0.0'],
            ['desktop site, hints without a version', {ua: DESKTOP_SITE, hints: DESKTOP_SITE_HINTS, original: {ua: ANDROID_PHONE, hints: hinted('')}}, '', '10?'],
            ['desktop site on http', {ua: DESKTOP_SITE, original: {ua: ANDROID_PHONE}}, '', '10?'],
            ['desktop site, Firefox on 9', {ua: DESKTOP_SITE_FIREFOX, original: {ua: 'Mozilla/5.0 (Android 10; Mobile; rv:151.0) Gecko/151.0 Firefox/151.0'}}, '', '10?'],
            ['desktop site, Firefox on 15', {ua: DESKTOP_SITE_FIREFOX, original: {ua: 'Mozilla/5.0 (Android 15; Mobile; rv:151.0) Gecko/151.0 Firefox/151.0'}}, '', '15'],
        ]) {
            const {kit} = load(Object.assign({globals: android}, environment));
            const first = told(kit.os);
            await kit.ready;
            report('Android: ' + name, [first, told(kit.os)].join(), [before, after].join());
        }

        for (const [name, environment, expected] of [
            ['an iPad', {ua: MAC_WEBKIT + ' Version/26.2 Safari/605.1.15', navigator: {standalone: false, maxTouchPoints: 5}}, '26.2,0'],
            ['Brave on an iPad', {ua: MAC_WEBKIT + ' Brave/1 Version/26.5.2 Safari/605.1.15', navigator: {standalone: false, maxTouchPoints: 5}}, '26.5.2,0'],
            ['Brave on an iPad with 18.7', {ua: MAC_WEBKIT + ' Brave/1 Version/18.7 Safari/605.1.15', navigator: {standalone: false, maxTouchPoints: 5}}, '18.7,0'],
            ['Chrome\'s constant on an iPad', {ua: MAC_WEBKIT + ' CriOS/159 Version/11.1.1 Safari/605.1.15', navigator: {standalone: false, maxTouchPoints: 5}}, ',0'],
            ['DuckDuckGo on an iPad with 17.7', {ua: MAC_WEBKIT + ' Version/18.3 Safari/605.1.15 Ddg/17.7', navigator: {standalone: false, maxTouchPoints: 5}}, '17.7,0'],
            ['an older DuckDuckGo on an iPad with 18.7 or 26', {ua: MAC_WEBKIT + ' Version/18.3 Safari/605.1.15 Ddg/18.7', navigator: {standalone: false, maxTouchPoints: 5}}, '18.7?,0'],
            ['DuckDuckGo on an iPad with 26', {ua: MAC_WEBKIT + ' Version/26.4 Safari/605.1.15 Ddg/26.4', navigator: {standalone: false, maxTouchPoints: 5}}, '26.4,0'],
            ['DuckDuckGo on an iPad with 26, built with an older SDK', {ua: MAC_WEBKIT + ' Version/18.3 Safari/605.1.15 Ddg/19.0', navigator: {standalone: false, maxTouchPoints: 5}}, '26,0'],
            ['DuckDuckGo on a Mac', {ua: MAC_WEBKIT + ' Version/17.4 Safari/605.1.15 Ddg/17.4'}, '26,1'],
            ['a worker, by OffscreenCanvas', {ua: SAFARI, globals: {document: undefined, OffscreenCanvas: function () { this.getContext = () => ({measureText(text) { return {width: MACS['15'](this.font, text)}; }}); }}}, '15,0'],
            ['a worker without a canvas', {ua: SAFARI, globals: {document: undefined}}, '10.15.7?,0'],
            ['a canvas without a context', {ua: SAFARI, globals: {document: {createElement: () => ({getContext: () => null})}}}, '10.15.7?,0'],
            ['a canvas without `getContext`', {ua: SAFARI, globals: {document: {createElement: () => ({})}}}, '10.15.7?,0'],
            ['a `getContext` that throws', {ua: SAFARI, globals: {document: {createElement: () => ({getContext: () => { throw new Error('getContext'); }})}}}, '10.15.7?,0'],
            ['a font that throws', {ua: FIREFOX_MAC, globals: {document: {createElement: () => ({getContext: () => Object.defineProperty({measureText: () => ({width: 1})}, 'font', {set() { throw new Error('font'); }})})}}}, '10.15?,0'],
            ['Windows without a canvas', {ua: FIREFOX('162.0'), globals: {document: undefined}}, '10?,0'],
            ['a UA of Windows 8 without a canvas', {ua: WEB_BROWSER, globals: {document: undefined}}, '8?,0'],
            ['IE 10 in a worker', {ua: 'Mozilla/5.0 (compatible; MSIE 10.0; Windows NT 6.2; Win64; x64; Trident/6.0)', globals: {document: undefined}}, '8,0'],
            ['no Promise', {ua: SAFARI, globals: {Promise: undefined}}, '26,1'],
        ]) {
            const {kit, count} = measured(MACS['26'], environment);
            report('fonts: ' + name, [told(kit.os), count.canvases].join(), expected);
        }
        // Firefox to 103 in a frame that is `display: none`: the failed measurement is not kept, the first one that works is.
        for (const [name, ua, widths, before, after] of [['Windows 11', FIREFOX('103.0'), WINDOWS_11, '10?', '11'], ['macOS 14', FIREFOX_MAC, MACS['14'], '10.15?', '14']]) {
            let hidden = true;
            let canvases = 0;
            const context = {_font: '', get font() { return this._font; }, set font(value) { if (hidden) throw new Error('hidden'); this._font = value; }, measureText(text) { return {width: widths(this._font, text)}; }};
            const {kit} = load({ua, globals: {document: {createElement: () => ({getContext: () => { canvases++; return context; }})}}});
            const first = told(kit.os);
            hidden = false;
            const shown = told(kit.os);
            const untilShown = canvases;
            report('a hidden frame that is shown, ' + name, [first, shown, told(kit.os), canvases - untilShown].join(), [before, after, after, 0].join());
        }
        {
            const {kit} = measured(WINDOWS_11, {ua: WINDOWS_8('Chrome/140.0.0.0').replace('6.2', '6.1'), hints: chromium('Windows', '19.0.0', '140'), globals: {document: undefined}});
            const first = told(kit.os);
            await kit.ready;
            report('an app that names Windows 7, without a canvas', [first, told(kit.os)].join(), '7,11?');
            kit.userAgent = CHROME_WINDOWS('140.0.0.0');
            report('a set UA is not taken for it', told(kit.os), '10?');
            kit.reset();
            report('gone after reset', told(kit.os), '7');
            await kit.ready;
            report('and back with the hints', told(kit.os), '11?');
        }
        // Each set UA and each `reset()` asks for the hints again, and an earlier answer may still come.
        for (const [name, ua, hints, width, expected] of [
            ['Supermium as Windows 7, Windows 7', WINDOWS_8('Chrome/144.0.0.0').replace('6.2', '6.1'), chromium('Windows', '19.0.0', '144'), WINDOWS_7, '7'],
            ['Supermium as Windows 7, Windows 8.1', WINDOWS_8('Chrome/144.0.0.0').replace('6.2', '6.1'), chromium('Windows', '19.0.0', '144'), WINDOWS_8_1, '8.1'],
            ['Qt 6.7, Windows 11', QT_6, chromium('Windows', '15.0.0', '118'), WINDOWS_11, '11'],
        ]) {
            const {kit} = measured(width, {ua, hints});
            kit.userAgent = 'x';
            kit.reset();
            await kit.ready;
            await new Promise((resolve) => setTimeout(resolve, 5));
            report('the hints merged twice: ' + name, told(kit.os), expected);
        }
        {
            const {kit, count} = measured(WINDOWS_11, {ua: CHROME_WINDOWS('159.0.0.0'), hints: chromium('Windows', '19.0.0', '159')});
            kit.userAgent = WINDOWS_8('Chrome/140.0.0.0').replace('6.2', '6.1');
            await new Promise((resolve) => setTimeout(resolve, 5));
            report('hints that arrive under a set UA of Windows 7', [told(kit.os), count.canvases].join(), '7,0');
        }
    }

    // A page that is not UTF-8 reads a letter outside ASCII as others.
    for (const [name, source] of [['the file', BUNDLE], ['the minified one', fs.readFileSync('dist/platform-kit.umd.min.js', 'utf8')]]) report('ASCII alone in ' + name, String(/^[\x00-\x7f]*$/.test(source)), 'true');

    // Installed apps
    for (const [mode, expected] of [['standalone', true], ['minimal-ui', true], ['window-controls-overlay', true], ['browser', false], ['fullscreen', false]]) {
        const matchMedia = (query) => ({matches: query.split(',').some((part) => part.trim() === '(display-mode: ' + mode + ')')});
        report('standalone in ' + mode, String(load({ua: WINDOWS + ' Chrome/152.0.0.0 Safari/537.36', globals: {matchMedia}}).kit.standalone), String(expected));
    }
    report('standalone on iOS', String(load({ua: MAC_WEBKIT + ' Version/26.2 Safari/605.1.15', navigator: {standalone: true, maxTouchPoints: 5}}).kit.standalone), 'true');
})();
