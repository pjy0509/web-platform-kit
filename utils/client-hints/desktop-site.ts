import {GLOBAL, SharedWorkerLike, URLLike} from "../common/get-global";
import {resolvedThenable} from "../common/resolved-thenable";
import {isRecord} from "../common/type-guards";
import {state} from "../state";
import {HighEntropyValues} from "../types";
import {isAndroidVersionAmbiguous} from "../user-agent/ambiguous-version";
import {isFoldable} from "../user-agent/foldable";
import {HIGH_ENTROPY_HINTS} from "./merge-values";
import {shapeHighEntropyValues} from "./shape-values";

interface OriginalUserAgent {
    userAgent?: string;
    hints?: unknown;
}

const ORIGINAL_USER_AGENT_TIMEOUT: number = 1000;
const ORIGINAL_USER_AGENT_WORKER: string = 'onconnect=function(e){var n=navigator,d=n.userAgentData;function s(h){e.ports[0].postMessage({userAgent:n.userAgent,hints:h});close()}if(d&&d.getHighEntropyValues)d.getHighEntropyValues(["' + HIGH_ENTROPY_HINTS.join('","') + '"]).then(s,function(){s()});else s()}';

function mergeOriginalUserAgent(original: OriginalUserAgent | null | undefined): void {
    if (typeof original === 'undefined' || original === null || typeof original.userAgent !== 'string') return;

    const values: HighEntropyValues | null = isRecord(original.hints) ? shapeHighEntropyValues(original.hints) : null;

    if (values !== null) state.originalHighEntropyValues = values;

    const matched: RegExpExecArray | null = /android ([\d.]+)/i.exec(original.userAgent);

    if (matched === null) return;

    const platformVersion: string = values !== null ? values.platformVersion : '';

    state.hintedOSVersion = platformVersion || matched[1];
    state.hintedOSVersionAmbiguous = platformVersion === '' && isAndroidVersionAmbiguous(original.userAgent);

    // Firefox says `Mobile` on tablets too.
    if ((values !== null && isFoldable(values.model)) || (/\bmobile\b/i.test(original.userAgent) && !/firefox/i.test(original.userAgent))) state.hintedDevice = 'mobile';

    state.parsedCache = null;
}

/**
 * Reads the UA and Client Hints that "Desktop site" replaced.
 *
 * @remarks
 * Chromium and Firefox replace them per tab, and a shared worker belongs to no tab. Without its
 * answer the version stays `''` and the device `'tablet'`.
 */
export function lookupOriginalUserAgent(): Promise<void> {
    const SharedWorkerConstructor: (new (url: string) => SharedWorkerLike) | undefined = GLOBAL.SharedWorker;
    const BlobConstructor: (new (parts: string[], options: { type: string }) => unknown) | undefined = GLOBAL.Blob;
    const url: URLLike | undefined = GLOBAL.URL;

    if (typeof Promise !== 'function' || typeof SharedWorkerConstructor !== 'function' || typeof BlobConstructor !== 'function' || typeof url === 'undefined' || typeof url.createObjectURL !== 'function') return resolvedThenable();

    return new Promise<void>(function (resolve: () => void): void {
        try {
            const source: string = url.createObjectURL(new BlobConstructor([ORIGINAL_USER_AGENT_WORKER], {type: 'text/javascript'}));

            const settle: () => void = function (): void {
                url.revokeObjectURL(source);
                resolve();
            };

            // A late answer still updates the result.
            if (typeof GLOBAL.setTimeout === 'function') GLOBAL.setTimeout(resolve, ORIGINAL_USER_AGENT_TIMEOUT);

            const worker: SharedWorkerLike = new SharedWorkerConstructor(source);

            worker.onerror = settle;
            worker.port.onmessage = function (event: { data: unknown }): void {
                mergeOriginalUserAgent(event.data as OriginalUserAgent);
                settle();
            };
        } catch (_: unknown) {
            resolve();
        }
    });
}
