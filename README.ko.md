![npm](https://img.shields.io/npm/v/web-platform-kit)
![bundle size](https://img.shields.io/bundlephobia/minzip/web-platform-kit)
![types](https://img.shields.io/npm/types/web-platform-kit)

*[English](./README.md) · 한국어*

# web-platform-kit

IE 9까지 동작하는 TypeScript User-Agent·플랫폼 감지 라이브러리입니다.

- UA 문자열에서 OS, 브라우저, 엔진, 디바이스 형태를 파싱합니다. Chromium에서는 User-Agent Client Hints로 결과를 보정합니다.
- macOS와 Windows 8.1, 10, 11의 버전을 시스템 글꼴로 감지합니다. Client Hints가 있으면 Client Hints의 버전을 사용합니다.
- 인앱 브라우저, 웹뷰, 설치된 PWA, Node를 감지합니다.
- WebGL과 WebGPU에서 GPU 정보를 조회합니다.
- 점으로 구분된 버전 문자열을 비교합니다.

```bash
npm install web-platform-kit
```

## API 한눈에 보기

| 멤버 | 타입 | 설명 |
| --- | --- | --- |
| `PlatformKit.version` | `string` | 설치된 패키지 버전 |
| `PlatformKit.ready` | `Promise<void>` | Client Hints 보정 후 이행 |
| `PlatformKit.whenReady(callback)` | `void` | `ready`의 콜백 형태 |
| `PlatformKit.userAgent` | `string` (get/set) | 현재 사용하는 UA 문자열 · 지정하면 해당 문자열 파싱 |
| `PlatformKit.reset()` | `void` | 실제 UA로 복원 · Client Hints 다시 요청 |
| `PlatformKit.highEntropyValues` | `HighEntropyValues \| null` | 브라우저가 보낸 Client Hints(동결된 스냅샷) · 없으면 `null` |
| `PlatformKit.os` | `OSInfo` | 운영체제 |
| `PlatformKit.browser` | `NameVersionPair<Browsers>` | 브라우저 |
| `PlatformKit.engine` | `NameVersionPair<Engines>` | 렌더링 엔진 |
| `PlatformKit.device` | `Devices` | 디바이스 형태 |
| `PlatformKit.webview` | `boolean` | 웹뷰 또는 인앱 브라우저에서 실행 중인지 여부 |
| `PlatformKit.inAppBrowser` | `InAppBrowsers \| null` | 페이지를 표시하는 인앱 브라우저 · 없으면 `null` |
| `PlatformKit.node` | `boolean` | Node.js에서 실행 중인지 여부 |
| `PlatformKit.standalone` | `boolean` | 설치된 PWA로 실행 중인지 여부 |
| `PlatformKit.gpu` | `GPU` | 그래픽 어댑터(동결된 스냅샷) |
| `PlatformKit.gpuReady` | `Promise<void>` | WebGPU 조회 후 이행 · 거부되지 않음 |
| `PlatformKit.compareVersion(a, b)` | `-1 \| 0 \| 1` | 점으로 구분된 버전의 숫자 비교 · `''`는 가장 낮은 버전 |

| 타입 | 값 |
| --- | --- |
| `OS` | `'unknown' \| 'windows' \| 'macos' \| 'android' \| 'ios' \| 'linux'` |
| `Browsers` | `'unknown' \| 'chrome' \| 'safari' \| 'edge' \| 'firefox' \| 'opera' \| 'ie' \| 'samsung'` |
| `Engines` | `'unknown' \| 'blink' \| 'webKit' \| 'gecko' \| 'presto' \| 'trident' \| 'edgeHtml' \| 'arkWeb' \| 'netFront' \| 'khtml' \| 'tasman'` |
| `Devices` | `'unknown' \| 'mobile' \| 'tablet' \| 'desktop'` |
| `InAppBrowsers` | `'kakaotalk' \| 'line' \| 'instagram' \| 'facebook' \| 'naver' \| 'daum' \| 'band' \| 'wechat' \| 'twitter' \| 'tiktok' \| 'threads' \| 'linkedin' \| 'snapchat' \| 'google' \| 'whatsapp' \| 'bing' \| 'alipay' \| 'zalo' \| 'klarna' \| 'kakaostory'` |
| `NameVersionPair<T>` | `{ name: T, version: string }` · 알 수 없는 `version`은 `''` |
| `OSInfo` | `NameVersionPair<OS> & { versionAmbiguous: boolean }` · [모호한 OS 버전](#모호한-os-버전) 참조 |
| `HighEntropyValues` | [Client Hints](#client-hints) 참조 |
| `HighEntropyBrand` | `{ brand: string, version: string }` |
| `GPU` | [GPU](#gpu) 참조 |

---

## ESM

```js
import PlatformKit from 'web-platform-kit'

console.log(PlatformKit.os)      // { name: 'ios', version: '17.4', versionAmbiguous: false }
console.log(PlatformKit.browser) // { name: 'safari', version: '17.4' }
console.log(PlatformKit.device)  // 'mobile'

await PlatformKit.ready
console.log(PlatformKit.os.version) // Chromium에서 Client Hints로 보정한 버전

PlatformKit.whenReady(function () {
  console.log(PlatformKit.os.version) // 콜백 형태
})

if (PlatformKit.os.name === 'ios' && PlatformKit.compareVersion(PlatformKit.os.version, '15.0') >= 0) {
  // iOS 15 이상
}
```

## CommonJS

```js
const { default: PlatformKit } = require('web-platform-kit')

console.log(PlatformKit.browser.name, PlatformKit.browser.version)
```

## UMD (브라우저 `<script>`)

```html
<script src="https://unpkg.com/web-platform-kit/dist/platform-kit.umd.min.js"></script>
<script>
    var p = window.PlatformKit.default

    document.body.setAttribute('data-os', p.os.name)
    document.body.setAttribute('data-browser', p.browser.name)

    if (p.webview) {
        console.log('웹뷰에서 실행 중')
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

export하는 타입은 `OS`, `Browsers`, `Engines`, `Devices`, `InAppBrowsers`, `NameVersionPair<T>`, `OSInfo`, `HighEntropyValues`, `HighEntropyBrand`, `GPU`, `PlatformKitInstance`(싱글톤)입니다.

## Client Hints

`ready`는 Chromium의 User-Agent Client Hints로 값을 보정한 뒤 이행됩니다. 이행되기 전에는 UA 문자열로 파싱한 값을 반환하며, macOS와 Windows 8.1, 10, 11의 버전은 시스템 글꼴로 감지한 값입니다. 다른 브라우저에서는 `ready`가 이미 이행된 상태입니다. [Android의 '데스크톱 사이트'](#참고)에서는 최대 1초가 걸립니다.

Client Hints로 보정하는 값은 다음과 같습니다.

- 브라우저 전체 버전
- 엔진 버전(`Chromium` 브랜드)
- Windows 버전: `'7'`, `'8'`, `'8.1'`, `'10'`, `'11'`
- macOS, Android 버전(`'15.1.0'`, `'14.0.0'` 형식)
- 디바이스 형태

Safari, Firefox, HTTP 페이지에서는 Client Hints를 사용할 수 없습니다. macOS 11 이상의 UA 문자열은 대부분 macOS 10.15와 같고, Windows 11의 UA 문자열은 Windows 10과 같습니다. Chrome 107–109는 Windows 8.1에서도 Windows 10의 UA 문자열을 보낼 수 있습니다. 애플리케이션 매니페스트에 Windows 8.1 이상 지원을 선언하지 않은 프로그램의 웹뷰(Qt WebEngine, .NET, CEF)는 Windows 8.1 이상에서도 Windows 8의 UA 문자열을 보냅니다. 이때 `os.version`은 시스템 글꼴의 너비를 canvas로 측정해 감지합니다.

- 주 버전만 반환합니다. macOS는 `'11'`–`'15'`, `'26'`, `'27'`, Windows는 `'8.1'`, `'10'`, `'11'`입니다. macOS 10.15와 Windows 8은 UA 문자열의 버전을 그대로 반환합니다.
- `os.version`이나 `os.versionAmbiguous`에 처음 접근할 때 한 번만 측정합니다. 환경에 따라 1초 가까이 걸릴 수 있습니다. import할 때는 측정하지 않습니다.
- 감지하지 못하면 UA 문자열의 버전을 그대로 반환합니다. macOS는 `'10.15.7'`(Firefox는 `'10.15'`), Windows는 `'10'`이나 `'8'`입니다. canvas가 없는 워커, 글꼴을 숨기는 브라우저, Firefox 103 이하에서 `display: none`인 동안의 프레임이 이에 해당합니다. UA 문자열은 Windows 8.1 이하이고 Client Hints는 Windows 11인데 글꼴을 측정할 수 없으면 `ready` 이후에 `'11'`을 반환합니다.
- macOS 11.0–11.6.1은 10.15로 감지될 수 있습니다.
- Client Hints가 있는 브라우저에서는 `ready` 이후에 Client Hints의 버전으로 바뀝니다. Chrome 90–92(macOS), Chrome 90–94(Windows), macOS 버전을 `10.16`으로 보내는 앱, Windows 8의 UA 문자열을 보내는 Chromium 111 이하의 웹뷰, UA 문자열은 Windows 8.1 이하이고 Client Hints는 Windows 11인 브라우저와 웹뷰에서는 `ready` 이후에도 글꼴로 감지합니다.

`highEntropyValues`는 브라우저가 보낸 Client Hints입니다.

```js
await PlatformKit.ready
PlatformKit.highEntropyValues
// { brands: [{ brand: 'Chromium', version: '159' }, …],
//   fullVersionList: [{ brand: 'Chromium', version: '159.0.8154.59' }, …],
//   mobile: false, platform: 'Windows', platformVersion: '19.0.0',
//   formFactors: ['Desktop'], model: '' }
```

- `ready`가 이행되기 전에는 `null`입니다. Client Hints가 없는 브라우저와 HTTP 페이지에서는 이행된 뒤에도 `null`입니다. `userAgent`에 다른 문자열을 지정해 둔 동안에도 `null`입니다.
- 접근할 때마다 동결된 스냅샷을 반환합니다. 브라우저가 보내지 않은 값은 문자열이면 `''`, 목록이면 `[]`, `mobile`이면 `false`입니다.
- 타입이 표준과 다른 값은 표준 타입으로 변환합니다. 쓸 수 없는 값은 보내지 않은 것으로 처리합니다.
- Windows에서 `platformVersion`은 Windows 버전이 아닙니다. Windows 버전은 `os.version`으로 확인합니다.
- Android의 데스크톱 사이트에서는 브라우저가 페이지에 데스크톱 값을 보냅니다. 이때도 `highEntropyValues`는 `SharedWorker`로 확인한 원래 값입니다. `SharedWorker`가 없으면 `platform`은 `'Linux'`, `platformVersion`과 `model`은 `''`입니다.

`Promise`가 없는 엔진(IE 9–11 등)에서 `ready`는 `then`, `catch`, `finally`만 있는 객체이며, 콜백을 바로 실행합니다. `whenReady(callback)`는 모든 엔진에서 같은 방식으로 사용합니다.

## 모호한 OS 버전

브라우저가 여러 OS 버전에서 같은 값을 보내고 글꼴과 Client Hints로도 구분하지 못하면 `os.versionAmbiguous`는 `true`입니다.

```js
const { version, versionAmbiguous } = PlatformKit.os

if (versionAmbiguous) {
  // version이 실제 OS 버전과 다를 수 있음
}
```

| `os.version` | `true`인 환경 |
| --- | --- |
| macOS `'10.15.7'`, `'10.15.6'`, `'10.15'`, `'10.16'`, `'10.16.0'` | 글꼴로 감지하지 못하는 환경 |
| Windows `'10'`, `'11'` | 글꼴로 감지하지 못하는 환경 |
| Windows `'8'` | 글꼴을 측정할 수 없는 환경(Firefox, IE 10 제외) |
| Android `'10'` | Chrome 110, Samsung Internet 24 이상과 Android 17을 대상으로 한 앱의 웹뷰에서 `ready` 이전과 HTTP 페이지 · Firefox 122 이상 |
| iOS `'18.6'`, `'18.7'` | `Version/`이 없는 UA(Facebook, Instagram, Threads 제외) · iPad의 구버전 DuckDuckGo |

- `false`는 `os.version`이 정확하다는 뜻이 아닙니다. macOS 11.0–11.6.1이 10.15로 감지되거나 iPad의 Firefox가 다른 버전을 보내도 `false`입니다.
- `userAgent`를 지정하면 문자열만으로 `versionAmbiguous`를 정합니다. Windows 11의 UA 문자열에서는 `true`입니다.

## 다른 UA 문자열 파싱

`userAgent`에 문자열을 지정하면 해당 문자열만으로 파싱합니다. Client Hints 보정, 글꼴로 버전 감지, iPadOS 재분류는 적용되지 않고, `ready`는 바로 이행됩니다.

```js
PlatformKit.userAgent = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) ' +
  'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36'

console.log(PlatformKit.os)      // { name: 'android', version: '14', versionAmbiguous: false }
console.log(PlatformKit.browser) // { name: 'chrome', version: '124.0' }

PlatformKit.reset() // 실제 UA로 복원
```

`userAgent`는 공유 상태입니다. 지정한 문자열은 `PlatformKit`을 사용하는 모든 코드에 적용됩니다. 다른 코드에 실제 환경이 필요하면 `reset()`을 호출합니다.

## 인앱 브라우저

```js
PlatformKit.webview      // true
PlatformKit.inAppBrowser // 'kakaotalk'
```

- iOS의 인앱 브라우저에서 `browser.name`은 `'safari'`입니다. UA에 `Version/`이 없으면 `browser.version`은 `''`입니다. 앱 이름은 `inAppBrowser`로 확인합니다.
- `webview`가 `true`인 경우는 다음과 같습니다.
  - Android의 `wv` 토큰
  - `Version/x Chrome/y` 조합(Android 웹뷰, 구형 Android 기본 브라우저)
  - `Electron/` 토큰
  - `Safari` 토큰이 없는 iPhone, iPad, iPod UA
  - `Safari` 토큰이 없는 iPad 앱의 macOS UA
  - 인앱 브라우저
- UC 브라우저, QQ 브라우저, MIUI 브라우저, HeyTap 브라우저, Quark의 UA는 웹뷰의 UA와 형식이 같을 수 있습니다. 브라우저 이름으로 구분하며, `wv` 토큰이 없으면 `webview`는 `false`입니다.
- iOS의 Bing 앱은 구분하지 않습니다. `inAppBrowser`는 `null`입니다.

## GPU

`gpu`는 그래픽 어댑터 정보입니다. `gpu`나 `gpuReady`에 처음 접근하면 WebGL 정보를 바로 조회합니다. WebGPU 어댑터는 백그라운드에서 요청합니다. import할 때는 아무것도 실행하지 않습니다.

```js
PlatformKit.gpu
// { vendor: 'apple', architecture: '', device: '', description: '',
//   renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1 Pro, Unspecified Version)',
//   software: false }

await PlatformKit.gpuReady
PlatformKit.gpu.architecture // 'metal-3'
```

| 필드 | 출처 | 설명 |
| --- | --- | --- |
| `vendor` | WebGPU, 없으면 WebGL | `'apple'`, `'nvidia'`, `'amd'`, `'intel'`, `'qualcomm'`, `'arm'`, `'imagination'`, `'microsoft'`, `'google'`, `'mesa'`, 기타 벤더 문자열(소문자) 또는 `''` |
| `architecture` | WebGPU | 아키텍처 계열(`'metal-3'`, `'ampere'` 등) |
| `device` | WebGPU | 벤더별 장치 식별자 |
| `description` | WebGPU | 어댑터 설명 |
| `renderer` | WebGL | 마스킹 해제된 렌더러 문자열 |
| `software` | 둘 다 | 소프트웨어 래스터라이저 사용 여부(SwiftShader, llvmpipe, Microsoft Basic Render Driver, WebGPU 폴백 어댑터) |

- 접근할 때마다 동결된 스냅샷을 반환합니다. WebGPU 필드는 `gpuReady` 이후 `gpu`에 다시 접근해 확인합니다.
- `gpuReady`는 2초 안에 이행되며 거부되지 않습니다. 이후에 도착한 WebGPU 결과도 `gpu`에 반영됩니다.
- 브라우저는 GPU 정보를 의도적으로 단순화합니다. Safari는 `Apple GPU`, Firefox는 묶음 처리된 모델명을 반환하고, Chromium의 WebGPU는 `device`와 `description`을 비워 둡니다. 알 수 없는 필드는 `''`입니다.
- 브라우저의 기본 어댑터를 요청합니다.
- `userAgent`를 지정해도 `gpu`는 바뀌지 않습니다.

---

## 참고

- UA 문자열은 위조할 수 있습니다. 브라우저가 지원하는 기능은 기능 감지로 확인합니다.
- **iPadOS** Safari는 macOS UA를 사용합니다. 실제 UA에서는 `navigator.standalone`이 있고 `maxTouchPoints > 2`인 macOS를 iPadOS로 감지합니다(`os.name`은 `ios`, `device`는 `tablet`). `os.version`은 UA의 `Version/` 값(DuckDuckGo는 `Ddg/` 값)이며, 해당 값이 없으면 `''`입니다.
- **Android의 데스크톱 사이트**를 켜면 UA가 Linux로 바뀝니다. 실제 UA에서는 `window.orientation`이 있는 Linux를 `android`로 감지합니다.
  - `os.version`과 `device`는 `SharedWorker`로 확인하며, `ready` 이후에 반영됩니다.
  - `SharedWorker`가 없으면 `os.version`은 `''`, `device`는 `tablet`입니다.
  - CSP를 적용한 페이지에는 `worker-src blob:`을 추가합니다.
- **폴더블**(Galaxy Z Fold, Pixel Fold 등)은 모델명으로 감지합니다. 접거나 펼친 상태 모두 `device`는 `mobile`입니다. Firefox와 HTTP 페이지에서는 모델명을 확인할 수 없습니다. 이때 펼친 폴더블은 `tablet`으로 감지될 수 있습니다.
- `standalone`은 디스플레이 모드가 `standalone`, `minimal-ui`, `window-controls-overlay`이면 `true`입니다. `fullscreen` 모드의 PWA는 `false`입니다.
- **Linux 기반 플랫폼**(ChromeOS, Tizen, webOS, KaiOS)은 `linux`로 감지되고 `version`은 `''`입니다. `device`는 다음과 같습니다.
  - TV: `unknown`
  - `Mobile` 토큰: `mobile`
  - `Tablet` 토큰: `tablet`
  - 나머지: `desktop`
- `device`는 Client Hints의 디바이스 형태를 먼저 사용합니다. Client Hints가 없거나 Android에서 `Desktop`이면 다음과 같습니다.
  - iOS: iPad 또는 Macintosh UA는 `tablet`, 나머지는 `mobile`
  - Android: `Mobile` 토큰이 있으면 `mobile`, 없으면 `tablet`
  - Windows: UA에 `Windows Phone`, `Windows Mobile`, `IEMobile`이 있으면 `mobile`, 없으면 `desktop`
  - macOS: `desktop`

  Client Hints의 `mobile: false`만으로는 값을 정하지 않습니다.

## 브라우저 지원

**IE 9**까지 동작합니다.

| 기능 | 지원 브라우저 | 미지원 시 |
| --- | --- | --- |
| Client Hints | Chrome 90, Edge 90, Opera 76 | UA 문자열과 시스템 글꼴 사용 · `highEntropyValues`는 `null` |
| `Promise`(`ready`, `gpuReady`) | Chrome 32, Edge 12, Firefox 29, Safari 8 | `then`, `catch`, `finally`만 있는 객체 · 콜백 바로 실행 |
| `SharedWorker`(Android '데스크톱 사이트'의 `os.version`, `device`, `highEntropyValues`) | Chrome 148, Samsung Internet 31, Firefox 33 | `''`, `tablet`, 데스크톱 값 |
| `OffscreenCanvas`(워커에서 글꼴로 감지하는 `os.version`) | Chrome 69, Edge 79, Firefox 105, Safari 16.4 | UA 문자열의 버전(`'10.15.7'`, `'10.15'`, `'10'`, `'8'`) |
| `display-mode` 미디어 쿼리(iOS 외 `standalone`) | Chrome 42, Edge 79, Firefox 47, Safari 13 | `false` |
| WebGL(`gpu.vendor`, `gpu.renderer`) | Chrome 9, Firefox 4, Safari 5.1, IE 11 | `''` |
| WebGPU(`gpu.architecture`, `gpu.device`, `gpu.description`) | Chrome 113, Edge 113, Safari 26, Firefox 141(Windows), 147(Apple Silicon macOS) | `''` |

버전은 MDN browser-compat-data 기준입니다.
