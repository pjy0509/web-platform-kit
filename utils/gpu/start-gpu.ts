import {GLOBAL, NAVIGATOR, WebGPUAdapterInfoLike, WebGPUAdapterLike, WebGPULike} from "../common/get-global";
import {resolvedThenable} from "../common/resolved-thenable";
import {GPU} from "../types";
import {readWebGL, resolveWebGLVendor} from "./read-webgl";
import {matchGPUVendor, SOFTWARE_RENDERER_PATTERN, toGPUString} from "./vendors";

const GPU_LOOKUP_TIMEOUT: number = 2000;

export let gpu: GPU | null = null;
let gpuReady: Promise<void> | null = null;

function setGPU(next: GPU): void {
    if (typeof Object.freeze === 'function') Object.freeze(next);

    gpu = next;
}

function mergeWebGPUInfo(info: WebGPUAdapterInfoLike | undefined, fallbackAdapter: boolean): void {
    if (typeof info === 'undefined' || info === null || gpu === null) return;

    const current: GPU = gpu;
    const vendor: string = toGPUString(info.vendor);
    const description: string = toGPUString(info.description);
    let resolvedVendor: string = current.vendor;

    if (vendor.length > 0) resolvedVendor = matchGPUVendor(vendor) || vendor.toLowerCase();

    setGPU({
        vendor: resolvedVendor,
        architecture: toGPUString(info.architecture) || current.architecture,
        device: toGPUString(info.device) || current.device,
        description: description || current.description,
        renderer: current.renderer,
        software: current.software || fallbackAdapter || info.isFallbackAdapter === true || SOFTWARE_RENDERER_PATTERN.test(description),
    });
}

function lookupWebGPU(): Promise<void> {
    const webGPU: WebGPULike | undefined = typeof NAVIGATOR !== 'undefined' && NAVIGATOR !== null ? NAVIGATOR.gpu : undefined;

    if (typeof Promise !== 'function' || typeof webGPU === 'undefined' || webGPU === null || typeof webGPU.requestAdapter !== 'function') return resolvedThenable();

    let lookup: Promise<void>;

    try {
        lookup = webGPU
            .requestAdapter()
            .then(function (adapter: WebGPUAdapterLike | null): Promise<void> | void {
                if (adapter === null || typeof adapter !== 'object') return;

                const fallbackAdapter: boolean = adapter.isFallbackAdapter === true;

                if (typeof adapter.info !== 'undefined' && adapter.info !== null) return mergeWebGPUInfo(adapter.info, fallbackAdapter);
                // Browser:     Chromium browsers
                // Version:     113 ≤ v < 127
                // Bug:         The adapter has no `info`, only the async `requestAdapterInfo()`, which 131 removed.
                // Rationale:   Told by whether the method exists. From MDN's data and Chrome's notes, not run.
                // Sources:     https://developer.chrome.com/blog/new-in-webgpu-127
                //              https://github.com/mdn/browser-compat-data/blob/v8.1.14/api/GPUAdapter.json
                if (typeof adapter.requestAdapterInfo === 'function') {
                    return adapter.requestAdapterInfo().then(function (info: WebGPUAdapterInfoLike): void {
                        mergeWebGPUInfo(info, fallbackAdapter);
                    });
                }
            })
            .then(undefined, function (): void {
            });
    } catch (_: unknown) {
        return resolvedThenable();
    }

    if (typeof GLOBAL.setTimeout !== 'function') return lookup;

    const setTimeout: (handler: () => void, timeout: number) => unknown = GLOBAL.setTimeout;

    // Some drivers stall adapter creation. A late answer still updates `gpu`.
    return Promise.race([
        lookup,
        new Promise<void>(function (resolve: () => void): void {
            setTimeout(resolve, GPU_LOOKUP_TIMEOUT);
        }),
    ]);
}

export function startGPU(): Promise<void> {
    if (gpuReady !== null) return gpuReady;

    const webGL: { vendor: string; renderer: string } = readWebGL();

    setGPU({
        vendor: resolveWebGLVendor(webGL.vendor, webGL.renderer),
        architecture: '',
        device: '',
        description: '',
        renderer: webGL.renderer,
        software: SOFTWARE_RENDERER_PATTERN.test(webGL.renderer),
    });

    return gpuReady = lookupWebGPU();
}
