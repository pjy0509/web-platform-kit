export const SOFTWARE_RENDERER_PATTERN: RegExp = /swiftshader|llvmpipe|softpipe|software|basic render driver/i;

const GPU_VENDOR_RESOLVER_MAP: [RegExp, string][] = [
    [/\bapple\b/i, 'apple'],
    [/nvidia|geforce|quadro|\brtx\b/i, 'nvidia'],
    [/\bamd\b|\bati\b|radeon/i, 'amd'],
    [/intel/i, 'intel'],
    [/qualcomm|adreno/i, 'qualcomm'],
    [/\barm\b|mali/i, 'arm'],
    [/imagination|powervr/i, 'imagination'],
    [/microsoft|basic render driver/i, 'microsoft'],
    [/swiftshader/i, 'google'],
    [/mesa|llvmpipe|softpipe/i, 'mesa'],
];

export function toGPUString(value: unknown): string {
    return typeof value === 'string' ? value : '';
}

/**
 * Maps a vendor or renderer string to a known vendor, or `null` when none is recognised.
 */
export function matchGPUVendor(value: string): string | null {
    for (let i: number = 0; i < GPU_VENDOR_RESOLVER_MAP.length; i++) {
        if (GPU_VENDOR_RESOLVER_MAP[i][0].test(value)) return GPU_VENDOR_RESOLVER_MAP[i][1];
    }

    return null;
}
