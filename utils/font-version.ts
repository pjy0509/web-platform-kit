import {createCanvas} from "./common/create-canvas";
import {CanvasLike, TextContextLike} from "./common/get-global";
import {isRecord} from "./common/type-guards";
import {compareVersion} from "./common/version";
import {Engines, NameVersionPair, OS} from "./types";

type MeasureText = (font: string, text: string) => number;

// Wide and narrow letters, so that two fonts hardly ever give the same width.
const WINDOWS_FONT_TEXT: string = 'mmmmwwwwaaaaeeee';

// `null` until it is asked for.
let fontVersion: string | null = null;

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
 * The Windows version by the system's fonts, or `''` where they do not tell it.
 */
function measureWindowsVersion(measureText: MeasureText, engine: NameVersionPair<Engines>): string {
    const font: string = '100px "Sitka Text",monospace';

    const none: number = measureText('100px monospace', WINDOWS_FONT_TEXT);
    const width: number = measureText(font, WINDOWS_FONT_TEXT);

    // No such font, or a width that changes from call to call.
    if (width === none || width !== measureText(font, WINDOWS_FONT_TEXT)) return '';

    // Browser:     Firefox
    // Version:     v < 62
    // Bug:         It knows no variable fonts, so 11's Sitka Text is as wide in 600 as in 700 there, like 10's.
    // Rationale:   Segoe UI Variable comes with 11. The others are not asked for it: people install it on 10 too.
    // Sources:     https://www.firefox.com/en-US/firefox/62.0/releasenotes/
    //              https://learn.microsoft.com/en-us/typography/fonts/windows_11_font_list
    if (engine.name === 'gecko' && compareVersion(engine.version, '62') < 0 && measureText('100px "Segoe UI Variable Text",monospace', WINDOWS_FONT_TEXT) !== none) return '11';

    return measureText('600 ' + font, WINDOWS_FONT_TEXT) === measureText('700 ' + font, WINDOWS_FONT_TEXT) ? '10' : '11';
}

// The first call can take nearly a second.
function readFontVersion(os: NameVersionPair<OS>, engine: NameVersionPair<Engines>): string {
    if (fontVersion !== null) return fontVersion;

    fontVersion = '';

    try {
        const measureText: MeasureText | null = getMeasureText();

        if (measureText !== null) fontVersion = os.name === 'macos' ? measureMacOSVersion(measureText) : measureWindowsVersion(measureText, engine);
    } catch (_: unknown) {
        // Browser:     Firefox
        // Version:     v < 104
        // Bug:         In a frame that is `display: none` a canvas throws as soon as its font is set.
        // Rationale:   Run on 86, 87, 103 and 104.
        // Sources:     https://github.com/mozilla-firefox/firefox/blob/FIREFOX_102_0_RELEASE/dom/canvas/CanvasRenderingContext2D.cpp
    }

    return fontVersion;
}

/**
 * The version by the system's fonts, or the UA's where they do not tell it.
 */
export function resolveFontVersion(os: NameVersionPair<OS>, engine: NameVersionPair<Engines>): string {
    const version: string = readFontVersion(os, engine);

    // The UA states 10.15 with its last part.
    return version === '' || version === '10.15' ? os.version : version;
}

/**
 * Whether the fonts leave open which system the version stands for.
 */
export function isFontVersionAmbiguous(os: NameVersionPair<OS>, engine: NameVersionPair<Engines>): boolean {
    const version: string = readFontVersion(os, engine);

    // A UA of `10.16` is never on 10.15.
    return version === '' || (version === '10.15' && os.version.indexOf('10.15') !== 0);
}
