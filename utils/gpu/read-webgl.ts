import {createCanvas} from "../common/create-canvas";
import {CanvasLike, WebGLContextLike, WebGLDebugRendererInfoLike, WebGLLoseContextLike} from "../common/get-global";
import {matchGPUVendor, toGPUString} from "./vendors";

const BROWSER_GPU_VENDOR_PATTERN: RegExp = /^(?:webkit|mozilla|google inc\.?)$/i;

export function readWebGL(): { vendor: string; renderer: string } {
    const canvas: CanvasLike | null = createCanvas();

    if (canvas === null || typeof canvas.getContext !== 'function') return {vendor: '', renderer: ''};

    let gl: WebGLContextLike | null = null;

    try {
        gl = (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')) as WebGLContextLike | null;

        if (gl === null || typeof gl.getParameter !== 'function') return {vendor: '', renderer: ''};

        // Chromium is retiring the extension: VENDOR and RENDERER already have the same strings there.
        const info: WebGLDebugRendererInfoLike | null = gl.getExtension('WEBGL_debug_renderer_info') as WebGLDebugRendererInfoLike | null;
        let vendor: string = '';
        let renderer: string = '';

        if (info !== null && typeof info === 'object') {
            vendor = toGPUString(gl.getParameter(info.UNMASKED_VENDOR_WEBGL));
            renderer = toGPUString(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
        }

        if (vendor.length === 0) vendor = toGPUString(gl.getParameter(gl.VENDOR));
        if (renderer.length === 0) renderer = toGPUString(gl.getParameter(gl.RENDERER));

        return {vendor: vendor, renderer: renderer};
    } catch (_: unknown) {
        return {vendor: '', renderer: ''};
    } finally {
        // Browsers cap live WebGL contexts at about 16.
        try {
            if (gl !== null) {
                const lose: WebGLLoseContextLike | null = gl.getExtension('WEBGL_lose_context') as WebGLLoseContextLike | null;

                if (lose !== null && typeof lose === 'object') lose.loseContext();
            }
        } catch (_: unknown) {
        }
    }
}

export function resolveWebGLVendor(vendor: string, renderer: string): string {
    // The renderer usually names the chip, the vendor often the browser (`Google Inc. (NVIDIA)`, `WebKit`).
    const fromRenderer: string | null = matchGPUVendor(renderer);

    if (fromRenderer !== null) return fromRenderer;

    const fromVendor: string | null = matchGPUVendor(vendor);

    if (fromVendor !== null) return fromVendor;
    if (vendor.length === 0 || BROWSER_GPU_VENDOR_PATTERN.test(vendor)) return '';

    return vendor.toLowerCase();
}
