import {createCanvas} from "./common/create-canvas";
import {CanvasLike, TextContextLike} from "./common/get-global";
import {isRecord} from "./common/type-guards";
import {compareVersion} from "./common/version";
import {Engines, NameVersionPair, OS} from "./types";

type MeasureText = (font: string, text: string) => number;

// Wide and narrow letters, so that two fonts hardly ever give the same width.
const WINDOWS_FONT_TEXT: string = 'mmmmwwwwaaaaeeee';

// By system, as after `ready` the hints can name another one than the UA. Empty until it is asked for.
const fontVersions: Partial<Record<OS, string>> = {};

function isTextContext(value: unknown): value is TextContextLike {
    return isRecord(value) && typeof value.measureText === 'function';
}

function getMeasureText(): MeasureText | null {
    const canvas: CanvasLike | null = createCanvas();
    const context: unknown = canvas !== null && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;

    if (!isTextContext(context)) return null;

    return function (font: string, text: string): number {
        context.font = font;

        return context.measureText(text).width;
    };
}

/**
 * The macOS version by the system's fonts, or `''` where they do not tell it.
 *
 * @remarks
 * Asked for by name, so a font installed by hand does not count. Keep the order: for a character a
 * font lacks the browser looks through all. Codes, as minifiers write out `\u`, which only UTF-8
 * pages read.
 */
function measureMacOSVersion(measureText: MeasureText): string {
    function isWidth(font: string, text: string, width: number): boolean {
        return Math.abs(measureText('72px ' + font + ',Arial', text) - width) < 0.1;
    }

    if (isWidth('"Tamil Sangam MN"', String.fromCharCode(0x0B82), 40.47)) return '10.15';
    if (isWidth('"Apple Symbols"', String.fromCharCode(0xD801, 0xDC00), 40.99)) return '11';
    // 13 and older. Kokonor has the character from 13 on.
    if (isWidth('"Euphemia UCAS"', String.fromCharCode(0x15E8), 59.17)) return isWidth('Kokonor', String.fromCharCode(0x0F8D), 34.31) ? '13' : '12';
    if (isWidth('"Khmer Sangam MN"', String.fromCharCode(0x17BE), 71.05)) return '27';
    // 15 and later. Kefa became Kefa III on 26, which Firefox hides in private windows.
    if (isWidth('"Tamil Sangam MN"', String.fromCharCode(0xD804, 0xDC05), 46.23)) return isWidth('Kefa,"Kefa III"', String.fromCharCode(0x1200), 49.99) ? '15' : '26';

    return isWidth('"Euphemia UCAS"', String.fromCharCode(0x15E8), 57.73) ? '14' : '';
}

/**
 * The Windows version by the system's fonts, or `''` where they do not tell it: `'8'` for 8 and older.
 */
function measureWindowsVersion(measureText: MeasureText, engine: NameVersionPair<Engines>): string {
    const font: string = '100px "Sitka Text",monospace';

    const none: number = measureText('100px monospace', WINDOWS_FONT_TEXT);
    const width: number = measureText(font, WINDOWS_FONT_TEXT);

    // A width that changes from call to call.
    if (width !== measureText(font, WINDOWS_FONT_TEXT)) return '';
    // The font came with 8.1. Run on 7, 8 and 8.1.
    if (width === none) return '8';

    // Browser:     Firefox
    // Version:     v < 62
    // Bug:         It knows no variable fonts, so 11's Sitka Text is as wide in 600 as in 700 there, like 10's.
    // Rationale:   Segoe UI Variable comes with 11. The others are not asked for it: people install it on 10 too.
    // Sources:     https://www.firefox.com/en-US/firefox/62.0/releasenotes/
    //              https://learn.microsoft.com/en-us/typography/fonts/windows_11_font_list
    if (engine.name === 'gecko' && compareVersion(engine.version, '62') < 0 && measureText('100px "Segoe UI Variable Text",monospace', WINDOWS_FONT_TEXT) !== none) return '11';

    if (measureText('600 ' + font, WINDOWS_FONT_TEXT) !== measureText('700 ' + font, WINDOWS_FONT_TEXT)) return '11';

    // 8.1 has the same Sitka Text. This font came with 10. Run on 7, 8.1, 10 and 11.
    return measureText('100px "Segoe UI Historic",monospace', WINDOWS_FONT_TEXT) === none ? '8.1' : '10';
}

// The first call can take nearly a second.
function readFontVersion(os: NameVersionPair<OS>, engine: NameVersionPair<Engines>): string {
    const known: string | undefined = fontVersions[os.name];
    let fontVersion: string = '';

    if (typeof known !== 'undefined') return known;

    try {
        const measureText: MeasureText | null = getMeasureText();

        if (measureText !== null) fontVersion = os.name === 'macos' ? measureMacOSVersion(measureText) : measureWindowsVersion(measureText, engine);
    } catch (_: unknown) {
        // Browser:     Firefox
        // Version:     v < 104
        // Bug:         In a frame that is `display: none` a canvas throws as soon as its font is set.
        // Rationale:   So nothing is kept, and the next read measures again. Run on 86, 87, 103 and 104.
        // Sources:     https://github.com/mozilla-firefox/firefox/blob/FIREFOX_102_0_RELEASE/dom/canvas/CanvasRenderingContext2D.cpp
        return '';
    }

    fontVersions[os.name] = fontVersion;

    return fontVersion;
}

/**
 * The version by the system's fonts, or `os.version` where they do not tell it.
 *
 * @param contradicted The UA's version, where it names an older Windows than a hint of 11.
 */
export function resolveFontVersion(os: NameVersionPair<OS>, engine: NameVersionPair<Engines>, contradicted: string | undefined): string {
    const version: string = readFontVersion(os, engine);

    if (version === '10.15') {
        // Browser:     Firefox to 86, Chromium browsers to 85, apps built with an SDK before macOS 11
        // Version:     macOS 11
        // Bug:         They report 10.16, while the fonts of 11.0 to 11.6.1 may be as wide as those of 10.15.
        // Rationale:   Only macOS 11 and later call themselves 10.16, so it is 11. Widths run on 11.6.2, not before it.
        // Sources:     https://github.com/mozilla-firefox/firefox/blob/FIREFOX_86_0_RELEASE/widget/cocoa/nsCocoaFeatures.mm#L167-L172
        //              https://github.com/chromium/chromium/blob/86.0.4240.75/base/system/sys_info_mac.mm#L65-L76
        if (os.version.indexOf('10.16') === 0) return '11';

        // Browser:     Chromium browsers
        // Version:     v ≥ 129
        // Bug:         They report 10.15.7 on macOS 11, whose fonts may be as wide as those of 10.15.
        // Rationale:   129 and later do not start on 10.15, so it is 11. By their build files, not run.
        // Sources:     https://github.com/chromium/chromium/blob/129.0.6668.58/build/config/mac/mac_sdk.gni#L28-L35
        if (engine.name === 'blink' && compareVersion(engine.version, '129') >= 0) return '11';

        // The UA states it with its last part.
        return os.version;
    }

    // `8` only says that the font is missing. Without it a UA of 10 can stand for 7 to 11.
    if (version === '8') return typeof contradicted !== 'undefined' ? contradicted : os.version;

    // Browser:     Chromium browsers
    // Version:     107 to 109
    // Bug:         They can report `Windows NT 10.0` on Windows 8.1 too, and send no hint over http.
    // Rationale:   Chrome 110 needs Windows 10, so elsewhere the font is only missing. Read, not run: 109 said 6.3 on 8.1.
    // Sources:     https://github.com/chromium/chromium/blob/109.0.5414.168/components/embedder_support/user_agent_utils.cc#L196-L204
    //              https://support.google.com/chrome/thread/185534985
    if (version === '8.1' && os.version === '10' && (engine.name !== 'blink' || compareVersion(engine.version, '107') < 0 || compareVersion(engine.version, '110') >= 0)) return '10';

    return version === '' ? os.version : version;
}

/**
 * Whether the fonts leave open which system the version stands for.
 */
export function isFontVersionAmbiguous(os: NameVersionPair<OS>, engine: NameVersionPair<Engines>, contradicted: string | undefined): boolean {
    const version: string = readFontVersion(os, engine);

    return version === '' || (version === '8' && typeof contradicted === 'undefined' && os.version !== '8');
}
