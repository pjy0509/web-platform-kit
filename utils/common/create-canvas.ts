import {CanvasLike, DocumentLike, GLOBAL} from "./get-global";

export function createCanvas(): CanvasLike | null {
    try {
        const document: DocumentLike | undefined = GLOBAL.document;

        if (typeof document !== 'undefined' && document !== null && typeof document.createElement === 'function') return document.createElement('canvas') as CanvasLike;
        // Workers have no document, but may have OffscreenCanvas.
        if (typeof GLOBAL.OffscreenCanvas === 'function') return new GLOBAL.OffscreenCanvas(1, 1);
    } catch (_: unknown) {
    }

    return null;
}
