// Phones that unfold to a tablet-sized screen; unfolded, Chrome drops `Mobile` from their UA. Models from Google Play's supported device list.
const FOLDABLE_MODEL_PATTERNS: RegExp[] = [
    // Google Pixel Fold, motorola razr fold
    /\bfold\b/i,
    // Samsung Galaxy Z Fold and TriFold, with the Chinese W series
    /\bsm-(?:f9\d\d|w20[2-9]\d|w90\d\d)/i,
    // Samsung Galaxy Z Fold sold by docomo and au
    /\b(?:sc-(?:55[b-e]|56[fg]|57g)|scv44|scg(?:11|16|22|28|34|39|41))\b/i,
    // OnePlus Open, Oppo Find N
    /\b(?:cph(?:2499|2551|2671|2765)|peum00|phn110|p(?:kh|lp)1[12]0)\b/i,
    // Honor Magic V
    /\b(?:ver|fcp|mbh|pnm|fri)-/i,
    // vivo X Fold
    /\bv(?:2178a|2229a|2266a|2303a|2330|2337a|2429|2436a|2545a|2559)\b/i,
    // Xiaomi MIX Fold, Xiaomi 18 Fold
    /\b(?:m2011j18c|22061218c|2308cpxd0c|24072px77c|2608bpx34c)\b/i,
    // Tecno Phantom V Fold, nubia Fold
    /\b(?:tecno a[de]10|a502zt)\b/i,
];

/**
 * Whether a model name, or a UA stating one, is a phone that unfolds to a tablet-sized screen.
 */
export function isFoldable(value: string | null | undefined): boolean {
    if (typeof value !== 'string') return false;

    for (let i: number = 0; i < FOLDABLE_MODEL_PATTERNS.length; i++) {
        if (FOLDABLE_MODEL_PATTERNS[i].test(value)) return true;
    }

    return false;
}
