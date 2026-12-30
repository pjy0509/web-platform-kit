export interface UnknownRecord {
    [key: string]: unknown;
}

export function isRecord(value: unknown): value is UnknownRecord {
    return typeof value === 'object' && value !== null;
}
