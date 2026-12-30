import {isRecord, UnknownRecord} from "../common/type-guards";
import {resolveUnderscoreVersion} from "../common/version";
import {HighEntropyBrand, HighEntropyValues} from "../types";

export function readHint(values: UnknownRecord, name: string): unknown {
    try {
        return values[name];
    } catch (_: unknown) {
        return undefined;
    }
}

function shapeString(value: unknown): string {
    return typeof value === 'string' ? value : '';
}

function shapeVersion(value: unknown): string {
    return typeof value === 'number' && isFinite(value) ? String(value) : shapeString(value);
}

function shapePlatformVersion(value: unknown): string {
    // Browser:     Chromium browsers (macOS)
    // Version:     90 ≤ v < 93
    // Bug:         The hint has underscores for dots: `10_14_6`. On every macOS from 11 on it is `10_15_7`.
    // Rationale:   89 has no Client Hints, and 93 sends the real version with dots. Run on 89, 90, 92 and 93.
    // Sources:     https://github.com/chromium/chromium/blob/92.0.4515.159/content/common/user_agent.cc#L134-L170
    //              https://github.com/chromium/chromium/blob/93.0.4577.82/components/embedder_support/user_agent_utils.cc#L148-L154
    return resolveUnderscoreVersion(shapeVersion(value));
}

/**
 * A single value counts as a list of one.
 */
function shapeList(value: unknown): unknown[] {
    if (typeof value === 'undefined' || value === null) return [];

    return Array.isArray(value) ? value : [value];
}

function shapeStrings(value: unknown): readonly string[] {
    const entries: unknown[] = shapeList(value);
    const strings: string[] = [];

    for (let i: number = 0; i < entries.length; i++) {
        const entry: string = shapeString(entries[i]);

        if (entry !== '') strings.push(entry);
    }

    return Object.freeze(strings);
}

function shapeBrands(value: unknown): readonly HighEntropyBrand[] {
    const entries: unknown[] = shapeList(value);
    const brands: HighEntropyBrand[] = [];

    for (let i: number = 0; i < entries.length; i++) {
        const entry: unknown = entries[i];
        const brand: string = shapeString(isRecord(entry) ? readHint(entry, 'brand') : entry);

        if (brand !== '') brands.push(Object.freeze({brand: brand, version: isRecord(entry) ? shapeVersion(readHint(entry, 'version')) : ''}));
    }

    return Object.freeze(brands);
}

/**
 * Brings the answer to the types of the standard's `UADataValues`: an extension may send others.
 * What cannot be brought to them is left out.
 */
export function shapeHighEntropyValues(values: UnknownRecord): HighEntropyValues {
    return Object.freeze({
        brands: shapeBrands(readHint(values, 'brands')),
        fullVersionList: shapeBrands(readHint(values, 'fullVersionList')),
        mobile: readHint(values, 'mobile') === true || /^(?:\?1|true)$/i.test(shapeString(readHint(values, 'mobile'))),
        platform: shapeString(readHint(values, 'platform')),
        platformVersion: shapePlatformVersion(readHint(values, 'platformVersion')),
        formFactors: shapeStrings(readHint(values, 'formFactors')),
        model: shapeString(readHint(values, 'model')),
    });
}
