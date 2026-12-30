export type VersionResolver = undefined | string | ((value: string | undefined) => string);

export function resolveUnderscoreVersion(string: string | undefined): string {
    if (typeof string === 'undefined') return '';
    return string.replace(/_/g, '.');
}

export function resolveVersion(string: string | undefined, resolver: VersionResolver): string {
    if (typeof resolver === 'function') return resolver(string);
    if (typeof resolver === 'string') return resolver;
    if (typeof string === 'undefined') return '';
    return string;
}

export function compareVersion(lhs: string, rhs: string): -1 | 0 | 1 {
    const pa: string[] = lhs.split('.');
    const pb: string[] = rhs.split('.');
    const length: number = Math.max(pa.length, pb.length);

    for (let i: number = 0; i < length; i++) {
        let a: number;
        let b: number;

        if (i < pa.length) a = parseInt(pa[i], 10) || 0;
        else a = 0;

        if (i < pb.length) b = parseInt(pb[i], 10) || 0;
        else b = 0;

        if (a > b) return 1;
        if (a < b) return -1;
    }

    return 0;
}
