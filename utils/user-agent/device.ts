import {USER_AGENT} from "../common/get-global";
import {state} from "../state";
import {Devices, OS} from "../types";
import {isFoldable} from "./foldable";
import {getParsedCache} from "./parse";

// Windows Phone and Windows Mobile. Edge on an Xbox names `Windows Phone` in its mobile view, and a Qt browser on VxWorks `IEMobile`.
const WINDOWS_PHONE_PATTERN: RegExp = /^(?!.*(?:\bxbox(?![a-z])|vxworks)).*(?:windows (?:phone|mobile)|\biemobile\b)/i;

/**
 * The device form factor.
 *
 * @remarks
 * Client Hints `formFactors` wins when present. Otherwise iOS is split by the `iPad`
 * marker (iPadOS sends a desktop UA, which `parseOS` already re-classifies via
 * `maxTouchPoints`), and Android by the presence of the `Mobile` token — tablets omit it.
 * So do unfolded foldables, which are told apart by their model.
 */
export function parseDevice(): Devices {
    if (state.userAgent === USER_AGENT && state.hintedDevice !== null) return state.hintedDevice;

    const osName: OS = getParsedCache().os.name;

    if (osName === 'ios') {
        if (/ipad/i.test(state.userAgent) || /macintosh/i.test(state.userAgent)) return 'tablet';

        return 'mobile';
    }

    if (osName === 'android') return /\bmobile\b/i.test(state.userAgent) || isFoldable(state.userAgent) ? 'mobile' : 'tablet';
    if (osName === 'windows' && WINDOWS_PHONE_PATTERN.test(state.userAgent)) return 'mobile';
    if (osName === 'windows' || osName === 'macos') return 'desktop';

    if (osName === 'linux') {
        // Linux-based TVs (Tizen, webOS) have no form factor in this union.
        if (/smart-?tv|\btv\b|web0?s|tizen.+tv|hbbtv/i.test(state.userAgent)) return 'unknown';
        // Tizen / KaiOS / Sailfish phones carry the `Mobile` token.
        if (/\bmobile\b/i.test(state.userAgent)) return 'mobile';
        if (/\btablet\b/i.test(state.userAgent)) return 'tablet';

        return 'desktop';
    }

    return 'unknown';
}
