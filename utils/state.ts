import {USER_AGENT} from "./common/get-global";
import {Browsers, Devices, Engines, HighEntropyValues, NameVersionPair, OS, OSInfo} from "./types";

export interface ParsedCache {
    userAgent: string;
    os: OSInfo;
    browser: NameVersionPair<Browsers>;
    engine: NameVersionPair<Engines>;
}

interface State {
    userAgent: string;
    parsedCache: ParsedCache | null;
    hintedOSName: OS | undefined;
    hintedOSVersion: string | undefined;
    // `undefined` where no hint decides it.
    hintedOSVersionAmbiguous: boolean | undefined;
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
    hintedOSVersionAmbiguous: undefined,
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
    state.hintedOSVersionAmbiguous = undefined;
    state.hintedBrowserName = undefined;
    state.hintedBrowserVersion = undefined;
    state.hintedEngineVersion = undefined;
    state.hintedDevice = null;
    state.highEntropyValues = null;
    state.originalHighEntropyValues = null;
    state.refined = false;
}
