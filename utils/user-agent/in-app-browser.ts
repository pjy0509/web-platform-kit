import {state} from "../state";
import {InAppBrowsers} from "../types";

const IN_APP_BROWSER_RESOLVER_MAP: [RegExp, InAppBrowsers][] = [
    // `kakaotalk-scrap` is a crawler
    [/kakaotalk(?!-scrap)/i, 'kakaotalk'],
    [/\bline\/[\d.]/i, 'line'],
    [/instagram/i, 'instagram'],
    [/\bbarcelona[ \/][\d.]/i, 'threads'],
    [/\bfban\/|\bfbav\/|fb_iab/i, 'facebook'],
    [/naver\(inapp/i, 'naver'],
    [/daumapps/i, 'daum'],
    [/\bband\/[\d.]/i, 'band'],
    [/micromessenger/i, 'wechat'],
    [/twitter for|twitterandroid/i, 'twitter'],
    // `TikTokSpider` is a crawler with a `tiktok.com` address
    [/musical_ly|bytedancewebview|\btiktok(?!spider|\.com)/i, 'tiktok'],
    [/\blinkedinapp\b/i, 'linkedin'],
    [/snapchat\/[\d.]/i, 'snapchat'],
    [/\bgsa\/[\d.]/i, 'google'],
    // Its crawler and its desktop apps say `WhatsApp/`
    [/\bwa(?:4a|ios)\/\d/i, 'whatsapp'],
    // Not on iOS, where the app may be the default browser. MIUI Browser can name it too
    [/^(?!.*(?:iphone|ipad|ipod|miuibrowser)).*bing(?:web|sapphire)\//i, 'bing'],
    // Other wallets on Alipay's platform say `AlipayConnect`
    [/\balipayclient\/\d/i, 'alipay'],
    [/\bzalo[ \/](?:android|ios|\d)/i, 'zalo'],
    // `KlarnaBot` is a crawler
    [/\bklarna\/\d+\.\d/i, 'klarna'],
    // `kakaostory-og-reader` is a crawler
    [/\bkakaostory[ \/]\d/i, 'kakaostory'],
];

export function parseInAppBrowser(): InAppBrowsers | null {
    for (let i: number = 0; i < IN_APP_BROWSER_RESOLVER_MAP.length; i++) {
        if (IN_APP_BROWSER_RESOLVER_MAP[i][0].test(state.userAgent)) return IN_APP_BROWSER_RESOLVER_MAP[i][1];
    }

    return null;
}
