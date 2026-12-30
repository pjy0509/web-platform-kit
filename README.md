![npm](https://img.shields.io/npm/v/web-platform-kit)
![bundle size](https://img.shields.io/bundlephobia/minzip/web-platform-kit)
![types](https://img.shields.io/npm/types/web-platform-kit)

*English · [한국어](./README.ko.md)*

# web-platform-kit

A TypeScript user-agent and platform detection library that runs down to IE 9.

- Parses the OS, browser, engine and device form factor from the UA string, refined with User-Agent Client Hints on Chromium.
- Detects the version of macOS and of Windows 8.1, 10 and 11 from the system's fonts. With Client Hints, their version is used.
- Detects in-app browsers, WebViews, installed PWAs and Node.
- Reads GPU details from WebGL and WebGPU.
- Compares dotted version strings.

```bash
npm install web-platform-kit
```

## API at a glance

| Member | Type | Description |
| --- | --- | --- |
| `PlatformKit.version` | `string` | Installed package version |
| `PlatformKit.ready` | `Promise<void>` | Resolves once Client Hints have refined the values |
| `PlatformKit.whenReady(callback)` | `void` | Callback form of `ready` |
| `PlatformKit.userAgent` | `string` (get/set) | UA string in use · setting a string parses it |
| `PlatformKit.reset()` | `void` | Restores the real UA and requests Client Hints again |
| `PlatformKit.highEntropyValues` | `HighEntropyValues \| null` | Client Hints the browser sent (frozen snapshot) · `null` if none |
| `PlatformKit.os` | `OSInfo` | Operating system |
| `PlatformKit.browser` | `NameVersionPair<Browsers>` | Browser |
| `PlatformKit.engine` | `NameVersionPair<Engines>` | Rendering engine |
| `PlatformKit.device` | `Devices` | Device form factor |
| `PlatformKit.webview` | `boolean` | Whether the page runs in a WebView or an in-app browser |
| `PlatformKit.inAppBrowser` | `InAppBrowsers \| null` | In-app browser showing the page · `null` if none |
| `PlatformKit.node` | `boolean` | Whether the code runs under Node.js |
| `PlatformKit.standalone` | `boolean` | Whether the page runs as an installed PWA |
| `PlatformKit.gpu` | `GPU` | Graphics adapter (frozen snapshot) |
| `PlatformKit.gpuReady` | `Promise<void>` | Resolves once the WebGPU lookup is done · never rejects |
| `PlatformKit.compareVersion(a, b)` | `-1 \| 0 \| 1` | Numeric comparison of dotted versions · `''` is the lowest |

| Type | Values |
| --- | --- |
| `OS` | `'unknown' \| 'windows' \| 'macos' \| 'android' \| 'ios' \| 'linux'` |
| `Browsers` | `'unknown' \| 'chrome' \| 'safari' \| 'edge' \| 'firefox' \| 'opera' \| 'ie' \| 'samsung'` |
| `Engines` | `'unknown' \| 'blink' \| 'webKit' \| 'gecko' \| 'presto' \| 'trident' \| 'edgeHtml' \| 'arkWeb' \| 'netFront' \| 'khtml' \| 'tasman'` |
| `Devices` | `'unknown' \| 'mobile' \| 'tablet' \| 'desktop'` |
| `InAppBrowsers` | `'kakaotalk' \| 'line' \| 'instagram' \| 'facebook' \| 'naver' \| 'daum' \| 'band' \| 'wechat' \| 'twitter' \| 'tiktok' \| 'threads' \| 'linkedin' \| 'snapchat' \| 'google' \| 'whatsapp' \| 'bing' \| 'alipay' \| 'zalo' \| 'klarna' \| 'kakaostory'` |
| `NameVersionPair<T>` | `{ name: T, version: string }` · an unknown `version` is `''` |
| `OSInfo` | `NameVersionPair<OS> & { versionAmbiguous: boolean }` · see [Ambiguous OS versions](#ambiguous-os-versions) |
| `HighEntropyValues` | See [Client Hints](#client-hints) |
| `HighEntropyBrand` | `{ brand: string, version: string }` |
| `GPU` | See [GPU](#gpu) |

---

## ESM

```js
import PlatformKit from 'web-platform-kit'

console.log(PlatformKit.os)      // { name: 'ios', version: '17.4', versionAmbiguous: false }
console.log(PlatformKit.browser) // { name: 'safari', version: '17.4' }
console.log(PlatformKit.device)  // 'mobile'

await PlatformKit.ready
console.log(PlatformKit.os.version) // version refined by Client Hints on Chromium

PlatformKit.whenReady(function () {
  console.log(PlatformKit.os.version) // callback form
})

if (PlatformKit.os.name === 'ios' && PlatformKit.compareVersion(PlatformKit.os.version, '15.0') >= 0) {
  // iOS 15 and later
}
```

## CommonJS

```js
const { default: PlatformKit } = require('web-platform-kit')

console.log(PlatformKit.browser.name, PlatformKit.browser.version)
```

## UMD (browser `<script>`)

```html
<script src="https://unpkg.com/web-platform-kit/dist/platform-kit.umd.min.js"></script>
<script>
    var p = window.PlatformKit.default

    document.body.setAttribute('data-os', p.os.name)
    document.body.setAttribute('data-browser', p.browser.name)

    if (p.webview) {
        console.log('running in a WebView')
    }

    p.whenReady(function () {
        console.log(p.os.version)
    })
</script>
```

## TypeScript

```ts
import PlatformKit, {
  type InAppBrowsers,
  type OSInfo,
} from 'web-platform-kit'

const os: OSInfo = PlatformKit.os
const host: InAppBrowsers | null = PlatformKit.inAppBrowser

function isModernSafari(): boolean {
  return PlatformKit.browser.name === 'safari'
    && PlatformKit.compareVersion(PlatformKit.browser.version, '16.0') >= 0
}
```

The exported types are `OS`, `Browsers`, `Engines`, `Devices`, `InAppBrowsers`, `NameVersionPair<T>`, `OSInfo`, `HighEntropyValues`, `HighEntropyBrand`, `GPU` and `PlatformKitInstance` (the singleton).

## Client Hints

`ready` resolves once Chromium's User-Agent Client Hints have refined the values. Until then, the values are parsed from the UA string, and the version of macOS and of Windows 8.1, 10 and 11 is detected from the system's fonts. On other browsers `ready` has already resolved, except in [Android's "Desktop site"](#notes), where it takes up to 1 second.

Client Hints refine these values:

- the full browser version
- the engine version (the `Chromium` brand)
- the Windows version: `'7'`, `'8'`, `'8.1'`, `'10'` or `'11'`
- the macOS and Android versions, in the form `'15.1.0'`, `'14.0.0'`
- the device form factor

Client Hints are not available in Safari, in Firefox and on HTTP pages. The UA string of macOS 11 and later is mostly that of macOS 10.15, and the UA string of Windows 11 is that of Windows 10. Chrome 107–109 can send the UA string of Windows 10 on Windows 8.1 too. Web views of programs whose application manifest does not declare support for Windows 8.1 or later (Qt WebEngine, .NET, CEF) send the UA string of Windows 8 on Windows 8.1 and later too. There, `os.version` is detected by measuring the system's fonts on a canvas.

- It is the major version only: `'11'`–`'15'`, `'26'` and `'27'` for macOS, `'8.1'`, `'10'` and `'11'` for Windows. On macOS 10.15 and Windows 8 it is the version of the UA string.
- The fonts are measured once, on the first access to `os.version` or `os.versionAmbiguous`. This can take nearly a second, depending on the environment. Nothing is measured at import.
- Where it cannot be detected, it is the version of the UA string: `'10.15.7'` on macOS (`'10.15'` in Firefox), `'10'` or `'8'` on Windows. This applies to workers without a canvas, browsers that hide fonts, and, until they are shown, frames with `display: none` in Firefox 103 and earlier. Where the UA string names Windows 8.1 or earlier, the hints name Windows 11 and the fonts cannot be measured, it is `'11'` after `ready`.
- macOS 11.0–11.6.1 can be detected as 10.15.
- In browsers with Client Hints, it changes to the version of the hints after `ready`. In Chrome 90–92 (macOS), Chrome 90–94 (Windows), apps that send `10.16` as the macOS version, web views up to Chromium 111 that send the UA string of Windows 8, and browsers and web views that send Windows 8.1 or earlier in the UA string but Windows 11 in the hints, the fonts are used after `ready` too.

`highEntropyValues` holds the hints the browser sent.

```js
await PlatformKit.ready
PlatformKit.highEntropyValues
// { brands: [{ brand: 'Chromium', version: '159' }, …],
//   fullVersionList: [{ brand: 'Chromium', version: '159.0.8154.59' }, …],
//   mobile: false, platform: 'Windows', platformVersion: '19.0.0',
//   formFactors: ['Desktop'], model: '' }
```

- It is `null` until `ready` resolves, and stays `null` in browsers without Client Hints and on HTTP pages. It is also `null` while `userAgent` is set to another string.
- Each access returns a frozen snapshot. What the browser did not send is `''` for a string, `[]` for a list, `false` for `mobile`.
- A value whose type differs from the standard is converted to the standard type. An unusable value counts as not sent.
- On Windows, `platformVersion` is not the Windows version. Use `os.version` for the Windows version.
- In Android's "Desktop site", the browser sends the page a desktop's values. `highEntropyValues` still holds the original ones, read through a `SharedWorker`. Without `SharedWorker`, `platform` is `'Linux'`, and `platformVersion` and `model` are `''`.

On engines without `Promise` (IE 9–11 and others), `ready` is an object with only `then`, `catch` and `finally`, which runs its callback at once. `whenReady(callback)` is used the same way on every engine.

## Ambiguous OS versions

Where the browser sends the same value on several versions of the OS, and neither the fonts nor Client Hints tell them apart, `os.versionAmbiguous` is `true`.

```js
const { version, versionAmbiguous } = PlatformKit.os

if (versionAmbiguous) {
  // version can differ from the real OS version
}
```

| `os.version` | `true` in |
| --- | --- |
| macOS `'10.15.7'`, `'10.15.6'`, `'10.15'`, `'10.16'`, `'10.16.0'` | Environments where the fonts do not tell |
| Windows `'10'`, `'11'` | Environments where the fonts do not tell |
| Windows `'8'` | Environments where the fonts cannot be measured, except Firefox and IE 10 |
| Android `'10'` | Chrome 110, Samsung Internet 24 and later, and web views of apps that target Android 17, before `ready` and on HTTP pages · Firefox 122 and later |
| iOS `'18.6'`, `'18.7'` | UAs without `Version/`, except Facebook, Instagram and Threads · older DuckDuckGo versions on iPad |

- `false` does not mean that `os.version` is exact. It is also `false` where macOS 11.0–11.6.1 is detected as 10.15, and where Firefox on iPad sends another version.
- With `userAgent` set, `versionAmbiguous` is based on the string alone. It is `true` for the UA string of Windows 11.

## Parsing another UA string

Setting `userAgent` parses that string alone. Client Hints, version detection by fonts and the iPadOS re-classification do not apply, and `ready` resolves at once.

```js
PlatformKit.userAgent = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) ' +
  'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36'

console.log(PlatformKit.os)      // { name: 'android', version: '14', versionAmbiguous: false }
console.log(PlatformKit.browser) // { name: 'chrome', version: '124.0' }

PlatformKit.reset() // back to the real UA
```

`userAgent` is shared state: the string applies to all code that uses `PlatformKit`. Call `reset()` when other code needs the real environment.

## In-app browsers

```js
PlatformKit.webview      // true
PlatformKit.inAppBrowser // 'kakaotalk'
```

- In an in-app browser on iOS, `browser.name` is `'safari'`, and `browser.version` is `''` where the UA has no `Version/`. `inAppBrowser` names the app.
- `webview` is `true` for:
  - the Android `wv` token
  - the `Version/x Chrome/y` pair (Android WebView, the old Android browser)
  - an `Electron/` token
  - an iPhone, iPad or iPod UA without a `Safari` token
  - the macOS UA of an iPad app, which has no `Safari` token
  - any in-app browser
- The UA of UC Browser, QQ Browser, MIUI Browser, HeyTap Browser and Quark can have the same form as a web view's. They are told by name, and without a `wv` token their `webview` is `false`.
- The Bing app on iOS is not told apart. Its `inAppBrowser` is `null`.

## GPU

`gpu` holds the graphics adapter details. The first access to `gpu` or `gpuReady` reads WebGL at once. The WebGPU adapter is requested in the background. Nothing runs at import.

```js
PlatformKit.gpu
// { vendor: 'apple', architecture: '', device: '', description: '',
//   renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)',
//   software: false }

await PlatformKit.gpuReady
PlatformKit.gpu.architecture // 'metal-3'
```

| Field | Source | Description |
| --- | --- | --- |
| `vendor` | WebGPU, else WebGL | `'apple'`, `'nvidia'`, `'amd'`, `'intel'`, `'qualcomm'`, `'arm'`, `'imagination'`, `'microsoft'`, `'google'`, `'mesa'`, another vendor string in lower case, or `''` |
| `architecture` | WebGPU | Architecture family (`'metal-3'`, `'ampere'`, …) |
| `device` | WebGPU | Vendor-specific device id |
| `description` | WebGPU | Adapter description |
| `renderer` | WebGL | Unmasked renderer string |
| `software` | both | Whether a software rasteriser renders (SwiftShader, llvmpipe, Microsoft Basic Render Driver, WebGPU fallback adapter) |

- Each access returns a frozen snapshot. Access `gpu` again after `gpuReady` for the WebGPU fields.
- `gpuReady` resolves within 2 seconds and never rejects. A WebGPU result that arrives later still updates `gpu`.
- Browsers coarsen these values: Safari returns `Apple GPU`, Firefox a bucketed model, and Chromium's WebGPU leaves `device` and `description` empty. An unknown field is `''`.
- The browser's default adapter is requested.
- Setting `userAgent` does not change `gpu`.

---

## Notes

- UA strings can be spoofed. Use feature detection to check what a browser supports.
- **iPadOS** Safari uses a macOS UA. On the real UA, macOS with `navigator.standalone` and `maxTouchPoints > 2` is detected as iPadOS (`os.name` is `ios`, `device` is `tablet`). `os.version` is the UA's `Version/` value (`Ddg/` in DuckDuckGo), or `''` where it has none.
- **Android's "Desktop site"** changes the UA to a Linux one. On the real UA, Linux with `window.orientation` is detected as `android`.
  - `os.version` and `device` are read through a `SharedWorker` and are set once `ready` resolves.
  - Without `SharedWorker`, `os.version` is `''` and `device` is `tablet`.
  - A page with a CSP needs `worker-src blob:`.
- **Foldables** (Galaxy Z Fold, Pixel Fold and others) are detected by model name. `device` is `mobile`, folded or unfolded. Firefox and HTTP pages give no model name, and an unfolded foldable can read `tablet` there.
- **`standalone`** is `true` in the `standalone`, `minimal-ui` and `window-controls-overlay` display modes. A PWA in `fullscreen` reads `false`.
- **Linux-based platforms** (ChromeOS, Tizen, webOS, KaiOS) are detected as `linux` with a `version` of `''`. Their `device`:
  - TV: `unknown`
  - `Mobile` token: `mobile`
  - `Tablet` token: `tablet`
  - otherwise: `desktop`
- **`device`** takes the Client Hints form factor first. Without it, or when it is `Desktop` on Android:
  - iOS: `tablet` for an iPad or Macintosh UA, `mobile` otherwise
  - Android: `mobile` with a `Mobile` token, `tablet` without
  - Windows: `mobile` with `Windows Phone`, `Windows Mobile` or `IEMobile` in the UA, `desktop` without
  - macOS: `desktop`

  A Client Hints `mobile: false` alone sets no value.

## Browser support

Runs down to **IE 9**.

| Feature | Browsers | Elsewhere |
| --- | --- | --- |
| Client Hints | Chrome 90, Edge 90, Opera 76 | UA string and the system's fonts · `highEntropyValues` is `null` |
| `Promise` (`ready`, `gpuReady`) | Chrome 32, Edge 12, Firefox 29, Safari 8 | Object with only `then`, `catch`, `finally` · runs its callback at once |
| `SharedWorker` (`os.version`, `device`, `highEntropyValues` in Android's "Desktop site") | Chrome 148, Samsung Internet 31, Firefox 33 | `''`, `tablet`, a desktop's values |
| `OffscreenCanvas` (`os.version` by fonts in a worker) | Chrome 69, Edge 79, Firefox 105, Safari 16.4 | Version of the UA string (`'10.15.7'`, `'10.15'`, `'10'`, `'8'`) |
| `display-mode` media query (`standalone` outside iOS) | Chrome 42, Edge 79, Firefox 47, Safari 13 | `false` |
| WebGL (`gpu.vendor`, `gpu.renderer`) | Chrome 9, Firefox 4, Safari 5.1, IE 11 | `''` |
| WebGPU (`gpu.architecture`, `gpu.device`, `gpu.description`) | Chrome 113, Edge 113, Safari 26, Firefox 141 (Windows), 147 (macOS on Apple silicon) | `''` |

Versions are from MDN browser-compat-data.
