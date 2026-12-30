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

    ['WhatsApp, iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_6 like Mac OS X) ' + WEBKIT + ' Version/26.6 Mobile/15E148 Safari/604.1 [WAiOS/2.26.31]', 'ios 26.6', 'safari 26.6', 'webKit 605.1.15', 'mobile', true, 'whatsapp'],
    ['WhatsApp, Android', 'Mozilla/5.0 (Linux; Android 16; 2311DRK48G Build/BP2A.250605.031.A3; ) ' + BLINK + ' Version/4.0 Chrome/151.0.7922.83 Mobile Safari/537.36 WA4A/2.26.30.97', 'android 16', 'chrome 151.0.7922.83', 'blink 151.0.7922.83', 'mobile', true, 'whatsapp'],
    ['Bing, Android', 'Mozilla/5.0 (Linux; Android 9; MIX 2 Build/PKQ1.190118.001; wv) ' + BLINK + ' Version/4.0 Chrome/100.0.4893.0 Mobile Safari/537.36 BingWeb/6.9.12', 'android 9', 'chrome 100.0.4893.0', 'blink 100.0.4893.0', 'mobile', true, 'bing'],
    // On iOS it may be the default browser.
    ['Bing, iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_7_3 like Mac OS X) ' + WEBKIT + ' Version/26.7.3 Mobile/15E148 Safari/605.1.15 BingSapphire/33.4.440605001', 'ios 26.7.3', 'safari 26.7.3', 'webKit 605.1.15', 'mobile'],
    ['Alipay, Android', 'Mozilla/5.0 (Linux; U; Android 10; zh-CN; V2034A Build/QP1A.190711.020) ' + BLINK + ' Version/4.0 Chrome/69.0.3497.100 UWS/3.22.2.33 Mobile Safari/537.36 UCBS/3.22.2.33_211025173018 NebulaSDK/1.8.100112 Nebula AlipayDefined(nt:WIFI,ws:360|0|2.0) AliApp(AP/10.2.51.7100) AlipayClient/10.2.51.7100 Language/zh-Hans', 'android 10', 'chrome 69.0.3497.100', 'blink 69.0.3497.100', 'mobile', true, 'alipay'],
    ['GCash, a wallet on Alipay\'s platform', 'Mozilla/5.0 (Linux; Android 12; JLN-LX1 Build/HUAWEIJLN-LX1; wv) ' + BLINK + ' Version/4.0 Chrome/114.0.5735.196 Mobile Safari/537.36 Griver/2.87.0 AppContainer/10.5.10 GCash/6.05.0:1263 AlipayConnect', 'android 12', 'chrome 114.0.5735.196', 'blink 114.0.5735.196', 'mobile', true],
    ['Zalo, iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_4_1 like Mac OS X) ' + WEBKIT + ' Mobile/15E148 Zalo iOS/448 ZaloTheme/light ZaloLanguage/en', 'ios 15.4.1', 'safari', 'webKit 605.1.15', 'mobile', true, 'zalo'],
    ['Zalo, Android', 'Mozilla/5.0 (Linux; Android 10; Vsmart Live Build/QKQ1.190918.001; wv) ' + BLINK + ' Version/4.0 Chrome/78.0.3904.108 Mobile Safari/537.36 Zalo/20.04.02.r1', 'android 10', 'chrome 78.0.3904.108', 'blink 78.0.3904.108', 'mobile', true, 'zalo'],
    ['Klarna, iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6_1 like Mac OS X) ' + WEBKIT + ' Mobile/15E148 Klarna/23.36.223', 'ios 16.6.1', 'safari', 'webKit 605.1.15', 'mobile', true, 'klarna'],
    ['KakaoStory, Android', 'Mozilla/5.0 (Linux; Android 12; SM-G988N Build/SP1A.210812.016; wv) ' + BLINK + ' Version/4.0 Chrome/100.0.4896.79 Mobile Safari/537.36 KAKAOSTORY/6.8.3_21046', 'android 12', 'chrome 100.0.4896.79', 'blink 100.0.4896.79', 'mobile', true, 'kakaostory'],

    // Browsers with a web view's UA, and web views of other apps that carry such a browser's name
    ['UC Browser, Android', 'Mozilla/5.0 (Linux; U; Android 14; en-US; sdk_gphone64_arm64 Build/UPB4.230623.005) ' + BLINK + ' Version/4.0 Chrome/113.0.5672.136 UCBrowser/15.4.1.1417 Mobile Safari/537.36', 'android 14', 'chrome 113.0.5672.136', 'blink 113.0.5672.136', 'mobile'],
    ['UC Browser, iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 12_1 like Mac OS X; zh-CN) AppleWebKit/537.51.1 (KHTML, like Gecko) Mobile/16B92 UCBrowser/12.1.7.1109 Mobile  AliApp(TUnionSDK/0.1.20.3)', 'ios 12.1', 'safari', 'webKit 537.51.1', 'mobile'],
    ['UC Browser as UCMobile, iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_6 like Mac OS X; en-US) AppleWebKit/601.1.46 (KHTML, like Gecko) Mobile/23G71 UCMobile/12.2.0.1260 Mobile', 'ios 26.6', 'safari', 'webKit 601.1.46', 'mobile'],
    ['UC Browser Mini, with wv', 'Mozilla/5.0 (Linux; Android 11; RMX3231 Build/RP1A.201005.001; wv) ' + BLINK + ' Version/4.0 Chrome/90.0.4430.210 Mobile Safari/537.36 UCBrowser/11.5.2.1188 (UCMini) Mobile', 'android 11', 'chrome 90.0.4430.210', 'blink 90.0.4430.210', 'mobile', true],
    ['DingTalk on UC\'s core', 'Mozilla/5.0 (Linux; U; Android 7.0; zh-CN; PRO 5 Build/NRD90M) ' + BLINK + ' Version/4.0 Chrome/40.0.2214.89 UCBrowser/11.6.4.950 UWS/2.11.1.50 Mobile Safari/537.36 AliApp(DingTalk/4.5.8) com.alibaba.android.rimet/10380049 Channel/228200 language/zh-CN', 'android 7.0', 'chrome 40.0.2214.89', 'blink 40.0.2214.89', 'mobile', true],
    ['an Alibaba app on UC\'s core', 'Mozilla/5.0 (Linux; U; Android 4.4.4; zh-CN; Che1-CL10 Build/Che1-CL10) ' + BLINK + ' Version/4.0 Chrome/40.0.2214.89 UCBrowser/11.4.1.939 UCBS/2.10.1.8 Mobile Safari/537.36 Tx(Tx/6.8.4) WindVane/8.0.0 720X1280 GCanvas/1.4.2.21', 'android 4.4.4', 'chrome 40.0.2214.89', 'blink 40.0.2214.89', 'mobile', true],
    ['an app with AgentWeb', 'Mozilla/5.0 (Linux; U; Android 6.0.1; en-us; HD1910 Build/JOP24G) AppleWebKit/534.30 (KHTML, like Gecko) Version/4.0 Chrome/43.0.2357.65 Mobile Safari/534.30 agentweb/4.0.2 UCBrowser/11.6.4.950', 'android 6.0.1', 'chrome 43.0.2357.65', 'webKit 534.30', 'mobile', true],
    ['QQ Browser, Android', 'Mozilla/5.0 (Linux; U; Android 14; en-us; sdk_gphone64_arm64 Build/UPB4.230623.005) ' + BLINK + ' Version/4.0 Chrome/113.0.5672.136 MQQBrowser/20.9 Mobile Safari/537.36', 'android 14', 'chrome 113.0.5672.136', 'blink 113.0.5672.136', 'mobile'],
    ['QQ on Tencent\'s core', 'Mozilla/5.0 (Linux; Android 8.0; 1505-A01 Build/MRA58K) ' + BLINK + ' Version/4.0 Chrome/37.0.0.0 Mobile MQQBrowser/6.2 TBS/036555 Safari/537.36 V1_AND_SQ_6.5.3_398_YYB_D QQ/6.5.3.2855 NetType/WIFI WebP/0.3.0 Pixel/1080', 'android 8.0', 'chrome 37.0.0.0', 'blink 37.0.0.0', 'mobile', true],
    ['MIUI Browser', 'Mozilla/5.0 (Linux; U; Android 12; id-id; Redmi Pad Build/SP1A.210812.016) ' + BLINK + ' Version/4.0 Chrome/112.0.5615.136 Mobile Safari/537.36 XiaoMi/MiuiBrowser/14.1.1-gn', 'android 12', 'chrome 112.0.5615.136', 'blink 112.0.5615.136', 'mobile'],
    ['MIUI Browser that names Bing', 'Mozilla/5.0 (Linux; U; Android 16; zh-cn; 24122RKC7C Build/BP2A.250605.031.A3) ' + BLINK + ' Chrome/135.0.7049.79 Mobile Safari/537.36 baiduboxapp/3.2.5.10 BingWeb/9.1 ALiSearchApp/2.4 T7/10.3 SearchCraft/2.6.3 (Baidu; P1 8.0.0) XiaoMi/MiuiBrowser/20.6.71104', 'android 16', 'chrome 135.0.7049.79', 'blink 135.0.7049.79', 'mobile'],
    ['HeyTap Browser', 'Mozilla/5.0 (Linux; U; Android 15; zh-cn; PKG110 Build/UKQ1.231108.001) ' + BLINK + ' Version/4.0 Chrome/115.0.5790.168 Mobile Safari/537.36 HeyTapBrowser/40.9.9.2', 'android 15', 'chrome 115.0.5790.168', 'blink 115.0.5790.168', 'mobile'],
    ['Quark, Android', 'Mozilla/5.0 (Linux; U; Android 15; zh-CN; PJX110 Build/UKQ1.231108.001) ' + BLINK + ' Version/4.0 Chrome/123.0.6312.80 Quark/7.11.4.814 Mobile Safari/537.36', 'android 15', 'chrome 123.0.6312.80', 'blink 123.0.6312.80', 'mobile'],
    ['Quark, iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X; zh-cn) AppleWebKit/601.1.46 (KHTML, like Gecko) Mobile/20A362 Quark/5.8.9.1457 Mobile', 'ios 16.0', 'safari', 'webKit 601.1.46', 'mobile'],
    ['Android 4.4 WebView', 'Mozilla/5.0 (Linux; Android 4.4.2; SM-T330 Build/KOT49H) ' + BLINK + ' Version/4.0 Chrome/30.0.0.0 Safari/537.36', 'android 4.4.2', 'chrome 30.0.0.0', 'blink 30.0.0.0', 'tablet', true],

    // Meta Quest Browser said `SamsungBrowser/4.0`, as Samsung Internet for Gear VR did.
    ['Meta Quest Browser 24', 'Mozilla/5.0 (X11; Linux x86_64; Quest 2) ' + BLINK + ' OculusBrowser/24.3.0.4.63.416895357 SamsungBrowser/4.0 Chrome/106.0.5249.168 VR Safari/537.36', 'linux', 'chrome 106.0.5249.168', 'blink 106.0.5249.168', 'desktop'],
    ['Samsung Internet for Gear VR', 'Mozilla/5.0 (Linux; Android 5.1.1; SAMSUNG SM-G920F Build/LMY47X) ' + BLINK + ' SamsungBrowser/4.0 Chrome/44.0.2403.133 Mobile VR Safari/537.36', 'android 5.1.1', 'samsung 4.0', 'blink 44.0.2403.133', 'mobile'],

    // Windows Phone and Windows Mobile
    ['IE Mobile 11', 'Mozilla/5.0 (Mobile; Windows Phone 8.1; Android 4.0; ARM; Trident/7.0; Touch; rv:11.0; IEMobile/11.0; NOKIA; Lumia 635) like iPhone OS 7_0_3 Mac OS X AppleWebKit/537 (KHTML, like Gecko) Mobile Safari/537', 'windows 8.1', 'ie 11.0', 'trident 7.0', 'mobile'],
    ['IE Mobile 11, with Chrome/32', 'Mozilla/5.0 (Windows Phone 8.1; ARM; Trident/7.0; Touch; rv:11; IEMobile/11.0) like Android 4.1.2; compatible) like iPhone OS 7_0_3 Mac OS X WebKit/537.36 (KHTML, like Gecko) Chrome/32.0.1700.99 Mobile Safari/537.36', 'windows 8.1', 'ie 11.0', 'trident 7.0', 'mobile'],
    ['a Qt browser that says like IEMobile', 'Mozilla/5.0 (QtEmbedded;U;VxWorks;ru-RU) AppleWebKit/527+(KHTML, like Windows CE; IEMobile 6.12)Qt/4.8.5', 'windows', 'unknown', 'webKit 527', 'desktop'],
    ['Awesomium, Chromium with Trident in its UA', 'Mozilla/5.0 (Windows NT 6.1; WOW64; Trident/7.0) AppleWebKit/535.19 (KHTML, like Gecko) Chrome/18.0.1003.1 Safari/535.19 Awesomium/1.7.4.2', 'windows 7', 'chrome 18.0.1003.1', 'webKit 535.19', 'desktop'],
    ['IE Mobile 7.11', 'Mozilla/4.0 (compatible; MSIE 6.0; Windows CE; IEMobile 7.11)', 'windows', 'ie 7.11', 'unknown', 'mobile'],
    ['IE Mobile 6', 'Mozilla/4.0 (compatible; MSIE 6.0; Windows CE; IEMobile 8.12; MSIEMobile 6.0)', 'windows', 'ie 6.0', 'unknown', 'mobile'],
    ['IE Mobile without a number', 'Mozilla/4.0 (compatible; MSIE 4.01; Windows CE; IEMobile; Refrigerator)', 'windows', 'ie 4.01', 'unknown', 'mobile'],
    ['Edge, Windows 10 Mobile', 'Mozilla/5.0 (Windows Phone 10.0; Android 4.2.1; Microsoft; Lumia 950) ' + BLINK + ' Chrome/46.0.2486.0 Mobile Safari/537.36 Edge/13.10586', 'windows 10.0', 'edge 13.10586', 'edgeHtml 13.10586', 'mobile'],
    ['Edge, Xbox in its mobile view', 'Mozilla/5.0 (Windows Phone 10.0; Android 4.2.1; Xbox; Xbox One) ' + BLINK + ' Chrome/46.0.2486.0 Mobile Safari/537.36 Edge/13.10586', 'windows 10.0', 'edge 13.10586', 'edgeHtml 13.10586', 'desktop'],
    ['Edge, Xbox', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) ' + BLINK + ' Chrome/129.0.0.0 Safari/537.36 Edg/129.0.0.0', 'unknown', 'edge 129.0.0.0', 'blink 129.0.0.0', 'unknown'],

    // Windows versions
    ['Win98', 'Mozilla/5.0 (Windows; U; Win98; fr-FR; rv:1.7.7) Gecko/20050414 Firefox/1.0.3', 'windows 98', 'firefox 1.0.3', 'gecko 1.7.7', 'desktop'],
    ['Win 9x 4.90', 'Mozilla/4.0 (compatible; MSIE 5.5; Windows 98; Win 9x 4.90)', 'windows ME', 'ie 5.5', 'unknown', 'desktop'],
    ['WinNT', 'Mozilla/2.02 [fr] (WinNT; I)', 'windows NT', 'unknown', 'unknown', 'desktop'],
    ['WinNT4.0', 'Mozilla/5.0 (Windows; U; WinNT4.0; en-US; rv:1.7.5) Gecko/20041108 Firefox/1.0', 'windows NT 4.0', 'firefox 1.0', 'gecko 1.7.5', 'desktop'],
    ['WinNT4.0 before Windows NT 6.1', 'Mozilla/4.0 (compatible; Mozilla/5.0 (Windows; U; WinNT4.0; en-US; rv:1.4b) Gecko/20030610 Mozilla Firebird/0.6; Windows NT 6.1; Trident/4.0)', 'windows 7', 'unknown', 'trident 4.0', 'desktop'],
    ['Windows NT without a number', 'Mozilla/4.0 (compatible; MSIE 4.0; Windows NT)', 'windows NT', 'ie 4.0', 'unknown', 'desktop'],
    ['Windows NT 5.01', 'Mozilla/4.0 (compatible; MSIE 6.0; Windows NT 5.01)', 'windows 2000', 'ie 6.0', 'unknown', 'desktop'],
    ['Windows NT 6.1', 'Mozilla/5.0 (Windows NT 6.1) ' + BLINK + ' Chrome/109.0.0.0 Safari/537.36', 'windows 7', 'chrome 109.0.0.0', 'blink 109.0.0.0', 'desktop'],
    ['Windows NT 6.4', 'Mozilla/5.0 (Windows NT 6.4; WOW64) ' + BLINK + ' Chrome/36.0.1985.143 Safari/537.36', 'windows 10', 'chrome 36.0.1985.143', 'blink 36.0.1985.143', 'desktop'],
    ['Win32', 'Mozilla/4.0 (compatible; MSIE 6.0; Win32)', 'windows', 'ie 6.0', 'unknown', 'desktop'],
    ['PowerShell', 'Mozilla/5.0 (Windows NT; Windows NT 10.0; en-US) WindowsPowerShell/5.1.17134.228', 'windows 10', 'unknown', 'unknown', 'desktop'],
    ['Winnovo, an Android tablet', 'Mozilla/5.0 (Linux; Android 6.0; Winnovo VTab) ' + BLINK + ' Chrome/78.0.3904.62 Safari/537.36', 'android 6.0', 'chrome 78.0.3904.62', 'blink 78.0.3904.62', 'tablet'],

    // Crawlers that name an app are not that app's browser.
    ['WhatsApp crawler', 'WhatsApp/2.23.20.0', 'unknown', 'unknown', 'unknown', 'unknown'],
    ['Bing crawler', 'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) ' + BLINK + ' Chrome/143.0.0.0 Mobile Safari/537.36 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)', 'android 6.0.1', 'chrome 143.0.0.0', 'blink 143.0.0.0', 'mobile'],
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

for (const [name, ua, expected] of [
    ['Chrome, Windows', WINDOWS + ' Chrome/143.0.0.0 Safari/537.36', '10 true'],
    ['Internet Explorer 11', 'Mozilla/5.0 (Windows NT 10.0; WOW64; Trident/7.0; rv:11.0) like Gecko', '10 true'],
    ['Edge Legacy', WINDOWS + ' Chrome/64.0.3282.140 Safari/537.36 Edge/18.17763', '10 false'],
    ['Edge Legacy\'s engine, Windows 11', WINDOWS + ' Chrome/70.0.3538.102 Safari/537.36 Edge/18.22621', '11 false'],
    ['Edge Legacy\'s engine, Server 2022', WINDOWS + ' Chrome/70.0.3538.102 Safari/537.36 Edge/18.20348', '10 false'],
    ['Windows 8, as programs without a manifest state it too', 'Mozilla/5.0 (Windows NT 6.2; WOW64) ' + BLINK + ' Chrome/109.0.0.0 Safari/537.36', '8 true'],
    ['Windows 8, Internet Explorer 10', 'Mozilla/5.0 (compatible; MSIE 10.0; Windows NT 6.2; Trident/6.0)', '8 false'],
    ['Windows 8, Firefox', 'Mozilla/5.0 (Windows NT 6.2; Win64; x64; rv:109.0) Gecko/20100101 Firefox/115.0', '8 false'],
    ['Windows RT', 'Mozilla/5.0 (compatible; MSIE 10.0; Windows NT 6.2; ARM; Trident/6.0; Touch)', 'RT false'],
    ['Windows 7', 'Mozilla/5.0 (Windows NT 6.1) ' + BLINK + ' Chrome/109.0.0.0 Safari/537.36', '7 false'],
    ['Safari, macOS', MAC + WEBKIT + ' Version/26.2 Safari/605.1.15', '10.15.7 true'],
    ['Safari 14.0', MAC.replace('10_15_7', '10_15_6') + WEBKIT + ' Version/14.0.3 Safari/605.1.15', '10.15.6 true'],
    ['Firefox, macOS', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:146.0) Gecko/20100101 Firefox/146.0', '10.15 true'],
    ['macOS 10.14', MAC.replace('10_15_7', '10_14_6') + WEBKIT + ' Version/14.1.2 Safari/605.1.15', '10.14.6 false'],
    ['macOS 11.6.2, Chrome 89', MAC.replace('10_15_7', '11_6_2') + BLINK + ' Chrome/89.0.4389.90 Safari/537.36', '11.6.2 false'],
    ['Chrome, Android', ANDROID + ' Chrome/143.0.0.0 Mobile Safari/537.36', '10 true'],
    ['web view of an app that targets Android 17', ANDROID.replace('; K)', '; K; wv)') + ' Version/4.0 Chrome/159.0.0.0 Mobile Safari/537.36', '10 true'],
    ['Android 10 with a model', ANDROID.replace('; K)', '; KFTRWI)') + ' Chrome/109.0.0.0 Safari/537.36', '10 false'],
    ['Android 10 on a phone whose name begins with K', ANDROID.replace('; K)', '; K 30)') + ' Chrome/109.0.0.0 Mobile Safari/537.36', '10 false'],
    ['Firefox 121, Android 10', 'Mozilla/5.0 (Android 10; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0', '10 false'],
    ['Firefox 122, Android 10', 'Mozilla/5.0 (Android 10; Mobile; rv:122.0) Gecko/122.0 Firefox/122.0', '10 true'],
    ['Firefox, Android 16', 'Mozilla/5.0 (Android 16; Mobile; rv:146.0) Gecko/146.0 Firefox/146.0', '16 false'],
    ['Safari, iOS 26', IPHONE + ' Version/26.2 Mobile/15E148 Safari/604.1', '26.2 false'],
    ['Safari, iOS 18.7', IPHONE + ' Version/18.7.5 Mobile/15E148 Safari/604.1', '18.7 false'],
    ['web view, iOS', IPHONE + ' Mobile/15E148', '18.7 true'],
    ['web view that says 18.6', IPHONE.replace('18_7', '18_6') + ' Mobile/15E148', '18.6 true'],
    ['web view, iOS 18.5', IPHONE.replace('18_7', '18_5') + ' Mobile/15E148', '18.5 false'],
    ['web view, iOS 18.7.1', IPHONE.replace('18_7', '18_7_1') + ' Mobile/15E148', '18.7.1 false'],
    ['Firefox, iOS', IPHONE + ' FxiOS/162.1 Mobile/15E148 Safari/605.1.15', '18.7 true'],
    ['`Version/` at the end, iOS', IPHONE + ' Mobile/15E148 YaBrowser/26.4.3.680.10 Safari/604.1 Version/26.5', '18.7 true'],
    ['Facebook, iOS 18.7', IPHONE + ' Mobile/15E148 [FBAN/FBIOS;FBAV/540.0.0;FBDV/iPhone15,2;FBSN/iOS;FBSV/18.7]', '18.7 false'],
    ['Instagram, iOS 18.7', IPHONE + ' Mobile/15E148 Instagram 410.0.0 (iPhone15,2; iOS 18_7; en_US)', '18.7 false'],
    ['iOS 26 as 19.0, with `Version/`', IPHONE.replace('18_7', '19_0') + ' Version/26.0 Mobile/15E148 Safari/604.1', '26.0 false'],
    ['iOS 26 as 19.0, Chrome', IPHONE.replace('18_7', '19_0_0') + ' CriOS/139.0.7258.76 Mobile/15E148 Safari/604.1', '26 false'],
    ['iOS 26 as 19.0, Instagram', IPHONE.replace('18_7', '19_0') + ' Mobile/23A344 Instagram 335.0.8.11.121 (iPhone18,1; iOS 19_0; ru_RU)', '26 false'],
    ['iOS 26 as 19.0, Facebook', IPHONE.replace('18_7', '19_0') + ' Mobile/23A344 [FBAN/FBIOS;FBDV/iPhone18,2;FBSN/iOS;FBSV/19.0]', '26 false'],
    ['iOS 26 as 19.0, an app\'s own requests', 'MyApp/1.0 (iPhone; iOS 19.0; Scale/3.00)', '26 false'],
    ['iPadOS 26 as 19.0, Threads\' own requests', 'Barcelona 398.0.0.33.80 (iPad12,1; iPadOS 19_0; nl_NL; nl; scale=2.00; 750x1334; 1) AppleWebKit/420+', '26 false'],
    ['iPadOS 26, Threads', 'Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/23D8133 Barcelona 425.0.0.26.58 (iPad12,1; iPadOS 26_3_1; nl_NL)', '26.3.1 false'],
    ['iOS 14.8, an app of version 19', 'Flipp-iOS/19.0.0 (iPhone; iOS 14.8; Scale/2.00)', '19.0.0 false'],
    ['DuckDuckGo, iOS 18.7', IPHONE + ' Version/18.7 Mobile/15E148 DuckDuckGo/7 Safari/605.1.15 Ddg/18.7', '18.7 false'],
    ['Linux', 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0', ' false'],
    ['an empty string', '', ' false'],
]) {
    kit.userAgent = ua;
    report('versionAmbiguous: ' + name, kit.os.version + ' ' + kit.os.versionAmbiguous, expected);
}

for (const [lhs, rhs, expected] of VERSIONS) report(`compareVersion('${lhs}', '${rhs}')`, String(kit.compareVersion(lhs, rhs)), String(expected));

// Safari 5.1 refuses such a setter in strict mode, and with it the whole bundle.
report('no setter named like its parameter', (BUNDLE.match(/\bset\s+([\w$]+)\s*\(\s*\1\s*\)/g) || []).join(', '), '');
