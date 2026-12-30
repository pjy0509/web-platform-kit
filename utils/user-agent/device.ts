import {USER_AGENT} from "../common/get-global";
import {state} from "../state";
import {Devices, OS} from "../types";
import {isFoldable} from "./foldable";
import {getParsedCache} from "./parse";

// Edge on an Xbox names `Windows Phone` in its mobile view, a Qt browser on VxWorks `IEMobile`.
const WINDOWS_PHONE_PATTERN: RegExp = /^(?!.*(?:\bxbox(?![a-z])|vxworks)).*(?:windows (?:phone|mobile)|\biemobile\b)/i;

/**
 * Client Hints first, then the UA: iOS by `iPad` or `Macintosh`, Android by `Mobile`, which tablets
 * omit. Unfolded foldables omit it too and are told by their model.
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
        // TVs have no form factor here.
        if (/smart-?tv|\btv\b|web0?s|tizen.+tv|hbbtv/i.test(state.userAgent)) return 'unknown';
        if (/\bmobile\b/i.test(state.userAgent)) return 'mobile';
        if (/\btablet\b/i.test(state.userAgent)) return 'tablet';

        return 'desktop';
    }

    return 'unknown';
}
