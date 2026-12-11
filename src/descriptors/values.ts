/**
 * Whether a value is missing, rather than a number: Chart.js draws nothing for null, undefined or NaN, and leaves
 * a gap in a line.
 */
export function isMissing(value: unknown): boolean {
    return value === null || value === undefined || value === '' || !Number.isFinite(Number(value));
}
