import { describe, expect, it } from 'vitest';
import type { FittedSegment } from 'segreg';
import { findTrends, isBreak } from '../src/descriptors/trends.js';
import { describeLineChart } from '../src/descriptors/line.js';

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const segment = (start_t: number, end_t: number, slope: number, intercept: number): FittedSegment => ({
    start_t,
    end_t,
    coeffs: { slope, intercept },
});
const pointsIn = (trend: FittedSegment, xs: number[]) => xs.filter((x) => x >= trend.start_t && x <= trend.end_t);

describe('findTrends', () => {
    it('keeps a nearly straight line as one trend', () => {
        const years = range(2018, 2024);
        const trends = findTrends(years, [50000, 56000, 61000, 67000, 72000, 78000, 84000]);

        expect(trends).toHaveLength(1);
        expect(trends[0].coeffs.slope).toBeCloseTo(5607, 0);
    });

    it('leaves no trend of a single point', () => {
        const years = range(2020, 2023);
        const trends = findTrends(years, [50000, 65000, 72000, 85000]);

        for (const trend of trends) {
            expect(pointsIn(trend, years).length).toBeGreaterThanOrEqual(2);
        }
    });

    it('still finds a real change of trend', () => {
        const xs = range(0, 29);
        const trends = findTrends(
            xs,
            xs.map((i) => (i < 15 ? i * 10 : 150 - (i - 15) * 10)),
        );

        expect(trends).toHaveLength(2);
        expect(trends[0].coeffs.slope).toBeCloseTo(10);
        expect(trends[1].coeffs.slope).toBeCloseTo(-10);
    });
});

describe('isBreak', () => {
    const xs = range(0, 9);

    it('is false when one trend turns into the next', () => {
        const ys = [0, 10, 20, 30, 40, 50, 40, 30, 20, 10];

        expect(isBreak(segment(0, 4, 10, 0), segment(5, 9, -10, 100), xs, ys)).toBe(false);
    });

    it('is true when the data jumps between trends', () => {
        const ys = [0, 1, 2, 3, 4, 50, 51, 52, 53, 54];

        expect(isBreak(segment(0, 4, 1, 0), segment(5, 9, 1, 45), xs, ys)).toBe(true);
    });

    it('is true across a gap in the x values', () => {
        const gappy = [2020, 2021, 2022, 2030, 2031, 2032];
        const ys = [10, 11, 12, 20, 21, 22];

        expect(isBreak(segment(2020, 2022, 1, -2010), segment(2030, 2032, 1, -2010), gappy, ys)).toBe(true);
    });

    it('is false where the trends were snapped together', () => {
        expect(isBreak(segment(0, 4.5, 10, 0), segment(4.5, 9, -10, 90), xs, [])).toBe(false);
    });
});

describe('line descriptions', () => {
    const options = {
        xUnit: 'year',
        yAxisCurrency: 'USD',
        variationStrategy: 'sequential' as const,
        introduction: false as const,
    };

    it('describes a nearly straight line as one trend', () => {
        expect(describeLineChart(range(2018, 2024), [50000, 56000, 61000, 67000, 72000, 78000, 84000], options)).toBe(
            'At year 2018, it starts at $50,000 and increases by about $5,600 per year, until reaching $84,000 at year 2024.',
        );
    });

    it('describes four points as one trend, not a single year and the rest', () => {
        expect(describeLineChart(range(2020, 2023), [50000, 65000, 72000, 85000], options)).toBe(
            'At year 2020, it starts at $50,000 and increases by about $11,200 per year, until reaching $85,000 at year 2023.',
        );
    });

    it('describes a change of pace as one trend following another', () => {
        expect(describeLineChart(range(2018, 2024), [50000, 52000, 54000, 56000, 66000, 76000, 86000], options)).toBe(
            'At year 2018, it starts at $50,000 and increases by about $2,000 per year, until reaching $56,000 at year ' +
                '2021. Finally, it increases by about $10,000 per year, from $66,000 at year 2022 to $86,000 at year 2024.',
        );
    });
});
