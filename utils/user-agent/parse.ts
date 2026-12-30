import {isRefining, isVersionOpen, resolveFontVersion} from "../font-version";
import {ParsedCache, state} from "../state";
import {Engines, NameVersionPair, OS} from "../types";
import {parseBrowser} from "./browser";
import {parseEngine} from "./engine";
import {parseOS} from "./os";

export function getParsedCache(): ParsedCache {
    if (state.parsedCache !== null && state.parsedCache.userAgent === state.userAgent) return state.parsedCache;

    const os: NameVersionPair<OS> = parseOS();
    const engine: NameVersionPair<Engines> = parseEngine();

    state.parsedCache = {
        userAgent: state.userAgent,
        os: !isRefining() && isVersionOpen(os, engine) ? {
            name: os.name,
            // Measured on the first read, not at import: it holds the page up.
            get version(): string {
                return resolveFontVersion(os);
            }
        } : os,
        browser: parseBrowser(os.name),
        engine: engine,
    };

    return state.parsedCache;
}
