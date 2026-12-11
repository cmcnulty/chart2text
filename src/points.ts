import type { Chart, Scale } from 'chart.js';

/** One data point of a dataset, as Chart.js read it */
export interface Point {
    /** Where Chart.js put it on the index axis: the label's index on a category axis, or the x value */
    key: number;
    /** What the description calls its place on the index axis: the label, the number, or the formatted date */
    label: unknown;
    /** Its numeric place on a linear or time axis (on a time axis, in the axis's unit), for trends */
    x?: number;
    /** Its value: null, undefined or NaN when it's missing */
    value: unknown;
}

/** A dataset's points, in order along the index axis */
export interface Series {
    points: Point[];
    /** On a time axis, the unit x is counted in, such as 'month' */
    timeUnit?: string;
}

/** Chart.js's lengths of its time units */
const TIME_UNIT_MS: Record<string, number> = {
    millisecond: 1,
    second: 1000,
    minute: 60000,
    hour: 3600000,
    day: 86400000,
    week: 604800000,
    month: 2.628e9,
    quarter: 7.884e9,
    year: 3.154e10,
};

/**
 * The unit to count time in: the one set in the scale's options, or the unit closest to the usual spacing of the
 * data, so monthly data changes "per month". (Chart.js's own choice of tick unit depends on the chart's width.)
 */
function timeUnitOf(scale: Scale, times: number[]): string {
    const unit = (scale.options as { time?: { unit?: string } }).time?.unit;
    if (unit && TIME_UNIT_MS[unit]) {
        return unit;
    }
    const spacings = times
        .slice(1)
        .map((time, i) => time - times[i])
        .filter((spacing) => spacing > 0)
        .sort((a, b) => a - b);
    const spacing = spacings[Math.floor(spacings.length / 2)];
    if (!spacing) {
        return 'day';
    }
    const distance = (name: string) => Math.abs(Math.log(TIME_UNIT_MS[name] / spacing));
    return Object.keys(TIME_UNIT_MS).reduce((best, name) => (distance(name) < distance(best) ? name : best));
}

/** A date as the scale shows it: in its tooltip format, or its tick format for the unit */
function formatTime(scale: Scale, value: number, unit: string): unknown {
    const time = (scale.options as { time?: { tooltipFormat?: string; displayFormats?: Record<string, string> } }).time;
    const format = time?.tooltipFormat || time?.displayFormats?.[unit];
    const adapter = (scale as { _adapter?: { format(value: number, format?: string): string } })._adapter;
    return format && adapter ? adapter.format(value, format) : scale.getLabelForValue(value);
}

/**
 * A dataset's points, from the values Chart.js parsed. This reads data in any form Chart.js accepts (numbers with
 * labels, {x, y} objects, [x, y] arrays, custom parsing keys) on either axis, horizontal bars included. Charts with no
 * index axis, such as pie charts, pair the labels with the data.
 */
export function readSeries(chart: Chart, datasetIndex: number): Series {
    const meta = chart.getDatasetMeta(datasetIndex);
    const { iScale, vScale } = meta;
    if (!iScale || !vScale) {
        const labels = (chart.data.labels ?? []) as unknown[];
        const data = chart.data.datasets[datasetIndex].data as unknown[];
        return { points: labels.map((label, i) => ({ key: i, label, value: data[i] })) };
    }

    const parsed = meta._parsed as Record<string, unknown>[];
    const iAxis = iScale.axis;
    const vAxis = vScale.axis;
    const keyed = parsed
        .map((point) => ({ key: Number(point?.[iAxis]), value: point?.[vAxis] }))
        .filter((point) => Number.isFinite(point.key));

    if (iScale.type === 'category') {
        // In label order, as the line is drawn. The descriptors read numbers in the labels themselves.
        return {
            points: keyed.map(({ key, value }) => ({ key, label: iScale.getLabelForValue(key), value })),
        };
    }

    const sorted = [...keyed].sort((a, b) => a.key - b.key);
    if (iScale.type === 'time' || iScale.type === 'timeseries') {
        const timeUnit = timeUnitOf(
            iScale,
            sorted.map((point) => point.key),
        );
        const unitMs = TIME_UNIT_MS[timeUnit];
        return {
            timeUnit,
            points: sorted.map(({ key, value }) => ({
                key,
                label: formatTime(iScale, key, timeUnit),
                x: key / unitMs,
                value,
            })),
        };
    }
    return { points: sorted.map(({ key, value }) => ({ key, label: key, x: key, value })) };
}
