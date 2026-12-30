import {USER_AGENT} from "./common/get-global";
import {Browsers, Devices, Engines, HighEntropyValues, NameVersionPair, OS} from "./types";

export interface ParsedCache {
    userAgent: string;
    os: NameVersionPair<OS>;
    browser: NameVersionPair<Browsers>;
    engine: NameVersionPair<Engines>;
}

interface State {
    userAgent: string;
    parsedCache: ParsedCache | null;
    hintedOSName: OS | undefined;
    hintedOSVersion: string | undefined;
    hintedBrowserName: Browsers | undefined;
    hintedBrowserVersion: string | undefined;
    hintedEngineVersion: string | undefined;
    hintedDevice: Devices | null;
    highEntropyValues: HighEntropyValues | null;
    // The shared worker's, which "Desktop site" does not replace.
    originalHighEntropyValues: HighEntropyValues | null;
    refined: boolean;
}

// One object, as an imported variable cannot be assigned to.
export const state: State = {
    userAgent: USER_AGENT,
    parsedCache: null,
    hintedOSName: undefined,
    hintedOSVersion: undefined,
    hintedBrowserName: undefined,
    hintedBrowserVersion: undefined,
    hintedEngineVersion: undefined,
    hintedDevice: null,
    highEntropyValues: null,
    originalHighEntropyValues: null,
    refined: false,
};

export function invalidateCache(): void {
    state.parsedCache = null;

    state.hintedOSName = undefined;
    state.hintedOSVersion = undefined;
    state.hintedBrowserName = undefined;
    state.hintedBrowserVersion = undefined;
    state.hintedEngineVersion = undefined;
    state.hintedDevice = null;
    state.highEntropyValues = null;
    state.originalHighEntropyValues = null;
    state.refined = false;
}
