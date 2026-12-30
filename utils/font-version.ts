import {createCanvas} from "./common/create-canvas";
import {CanvasLike, TextContextLike, USER_AGENT} from "./common/get-global";
import {isRecord} from "./common/type-guards";
import {compareVersion} from "./common/version";
import {state} from "./state";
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
function measureWindowsVersion(measureText: MeasureText): string {
    const font: string = '100px "Sitka Text",monospace';

    const width: number = measureText(font, WINDOWS_FONT_TEXT);

    // No such font, or a width that changes from call to call.
    if (width === measureText('100px monospace', WINDOWS_FONT_TEXT) || width !== measureText(font, WINDOWS_FONT_TEXT)) return '';

    return measureText('600 ' + font, WINDOWS_FONT_TEXT) === measureText('700 ' + font, WINDOWS_FONT_TEXT) ? '10' : '11';
}

/**
 * Whether the UA and the Client Hints that are in leave the version open.
 */
export function isVersionOpen(os: NameVersionPair<OS>, engine: NameVersionPair<Engines>): boolean {
    if (state.userAgent !== USER_AGENT) return false;

    const hinted: boolean = state.highEntropyValues !== null && state.highEntropyValues.platformVersion !== '';

    // Browser:     Safari, Firefox, Chromium browsers until their Client Hints are in, 90 to 92 after that too
    // Version:     macOS ≥ 11
    // Bug:         They report 10.15, 10.15.6 (Safari 14.0), 10.15.7 or 10.16 on every later macOS.
    // Rationale:   From 93 on a 10.15 in the Client Hints is a real one. Run on 92 and 93, and on macOS 10.15 to 27.
    // Sources:     https://bugs.webkit.org/show_bug.cgi?id=216593
    //              https://github.com/chromium/chromium/blob/93.0.4577.82/components/embedder_support/user_agent_utils.cc#L148-L154
    if (os.name === 'macos') return (/^10\.(?:15(?:\.7)?|16(?:\.0)?)$/.test(os.version) || (os.version === '10.15.6' && engine.name === 'webKit')) && !(hinted && compareVersion(engine.version, '93') >= 0);

    // Browser:     Firefox, Internet Explorer, Chromium browsers until their Client Hints are in, 90 to 94 after that too
    // Version:     Windows 11
    // Bug:         They report `Windows NT 10.0`, and 90 to 94 a `platformVersion` of 10, as on Windows 10.
    // Rationale:   Run on 94 and 95. Edge 12 to 18 was never made for 11, and Firefox before 62 knows no variable fonts.
    // Sources:     https://learn.microsoft.com/en-us/microsoft-edge/web-platform/how-to-detect-win11
    //              https://www.firefox.com/en-US/firefox/62.0/releasenotes/
    if (os.name === 'windows') return os.version === '10' && engine.name !== 'edgeHtml' && !(engine.name === 'gecko' && compareVersion(engine.version, '62') < 0) && !(hinted && compareVersion(engine.version, '95') >= 0);

    return false;
}

/**
 * The version by the system's fonts, or the UA's where they do not tell it. The first call can take nearly a second.
 */
export function resolveFontVersion(os: NameVersionPair<OS>): string {
    if (fontVersion === null) {
        fontVersion = '';

        try {
            const measureText: MeasureText | null = getMeasureText();

            if (measureText !== null) fontVersion = os.name === 'macos' ? measureMacOSVersion(measureText) : measureWindowsVersion(measureText);
        } catch (_: unknown) {
            // Browser:     Firefox
            // Version:     v < 104
            // Bug:         In a frame that is `display: none` a canvas throws as soon as its font is set.
            // Rationale:   Run on 86, 87, 103 and 104.
            // Sources:     https://github.com/mozilla-firefox/firefox/blob/FIREFOX_102_0_RELEASE/dom/canvas/CanvasRenderingContext2D.cpp
        }
    }

    // The UA states 10.15 with its last part.
    return fontVersion === '' || fontVersion === '10.15' ? os.version : fontVersion;
}
