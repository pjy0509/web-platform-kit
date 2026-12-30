import {USER_AGENT} from "../common/get-global";
import {isFontVersionAmbiguous, resolveFontVersion} from "../font-version";
import {ParsedCache, state} from "../state";
import {Engines, NameVersionPair, OS, OSInfo} from "../types";
import {isVersionAmbiguous} from "./ambiguous-version";
import {parseBrowser} from "./browser";
import {parseEngine} from "./engine";
import {parseOS} from "./os";

function resolveOS(os: NameVersionPair<OS>, engine: NameVersionPair<Engines>): OSInfo {
    const real: boolean = state.userAgent === USER_AGENT;
    const hinted: boolean | undefined = real ? state.hintedOSVersionAmbiguous : undefined;
    const ambiguous: boolean = typeof hinted === 'undefined' ? isVersionAmbiguous(os, engine) : hinted;

    if (!ambiguous || !real || typeof hinted !== 'undefined' || (os.name !== 'macos' && os.name !== 'windows')) return {
        name: os.name,
        version: os.version,
        versionAmbiguous: ambiguous
    };

    return {
        name: os.name,
        // Measured on the first read, not at import: it holds the page up.
        get version(): string {
            return resolveFontVersion(os, engine);
        },
        get versionAmbiguous(): boolean {
            return isFontVersionAmbiguous(os, engine);
        }
    };
}

export function getParsedCache(): ParsedCache {
    if (state.parsedCache !== null && state.parsedCache.userAgent === state.userAgent) return state.parsedCache;

    const os: NameVersionPair<OS> = parseOS();
    const engine: NameVersionPair<Engines> = parseEngine();

    state.parsedCache = {
        userAgent: state.userAgent,
        os: resolveOS(os, engine),
        browser: parseBrowser(os.name),
        engine: engine,
    };

    return state.parsedCache;
}
