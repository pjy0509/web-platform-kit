declare const global: unknown;

interface NavigatorLike {
    userAgent?: string;
    userAgentData?: UserAgentData;
    standalone?: boolean;
    maxTouchPoints?: number;
    gpu?: WebGPULike;
}

export interface WebGPUAdapterInfoLike {
    vendor?: string;
    architecture?: string;
    device?: string;
    description?: string;
    isFallbackAdapter?: boolean;
}

export interface WebGPUAdapterLike {
    info?: WebGPUAdapterInfoLike;
    isFallbackAdapter?: boolean;

    requestAdapterInfo?(): Promise<WebGPUAdapterInfoLike>;
}

export interface WebGPULike {
    requestAdapter?(): Promise<WebGPUAdapterLike | null>;
}

export interface WebGLDebugRendererInfoLike {
    UNMASKED_VENDOR_WEBGL: number;
    UNMASKED_RENDERER_WEBGL: number;
}

export interface WebGLLoseContextLike {
    loseContext(): void;
}

export interface WebGLContextLike {
    VENDOR: number;
    RENDERER: number;

    getExtension(name: string): unknown;

    getParameter(name: number): unknown;
}

export interface CanvasLike {
    getContext(contextId: string, options?: unknown): unknown;
}

export interface TextContextLike {
    font: string;

    measureText(text: string): { width: number };
}

export interface DocumentLike {
    createElement?(tagName: string): unknown;
}

interface NodeProcessVersionsLike {
    node?: string;
}

export interface NodeProcessLike {
    versions?: NodeProcessVersionsLike;
}

interface MediaQueryListLike {
    matches: boolean;
}

interface MessagePortLike {
    onmessage: ((event: { data: unknown }) => void) | null;
}

export interface SharedWorkerLike {
    port: MessagePortLike;
    onerror: (() => void) | null;
}

export interface URLLike {
    createObjectURL(blob: unknown): string;

    revokeObjectURL(url: string): void;
}

interface GlobalLike {
    navigator?: NavigatorLike;
    process?: NodeProcessLike;
    document?: DocumentLike;
    orientation?: unknown;
    OffscreenCanvas?: new (width: number, height: number) => CanvasLike;
    SharedWorker?: new (url: string) => SharedWorkerLike;
    Blob?: new (parts: string[], options: { type: string }) => unknown;
    URL?: URLLike;

    matchMedia?(query: string): MediaQueryListLike;

    setTimeout?(handler: () => void, timeout: number): unknown;
}

interface UserAgentData {
    getHighEntropyValues?(hints: string[]): Promise<unknown>;
}

function getGlobal(): GlobalLike {
    if (typeof globalThis !== 'undefined') return globalThis as GlobalLike;
    if (typeof self !== 'undefined') return self as GlobalLike;
    if (typeof window !== 'undefined') return window as GlobalLike;
    if (typeof global !== 'undefined') return global as GlobalLike;

    return {};
}

export const GLOBAL: GlobalLike = getGlobal();
export const NAVIGATOR: NavigatorLike | undefined = GLOBAL.navigator;
export const USER_AGENT: string = typeof NAVIGATOR !== 'undefined' && NAVIGATOR !== null && typeof NAVIGATOR.userAgent === 'string' ? NAVIGATOR.userAgent : '';
export const USER_AGENT_DATA: UserAgentData | undefined = typeof NAVIGATOR !== 'undefined' && NAVIGATOR !== null ? NAVIGATOR.userAgentData : undefined;

// Android browsers send a desktop Linux UA for "Desktop site", which is on by default on many tablets. `window.orientation` exists in every Android browser and in no desktop one.
export const ANDROID_DESKTOP_SITE: boolean = /\bx11; .*linux/i.test(USER_AGENT) && typeof GLOBAL.orientation !== 'undefined';
