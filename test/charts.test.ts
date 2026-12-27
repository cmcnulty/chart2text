/**
 * Real charts, drawn by each Chart.js version the package supports (the peer range is >=3), with the real segreg
 * regression. The other tests use stand-in charts.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as chartjs4 from 'chart.js';
import chartjs3 from 'chart.js-3';
import 'chartjs-adapter-date-fns';
import { chart2text } from '../src/plugin.js';

// Chart.js 4 is ESM, with the controllers and scales registered by hand. Node loads Chart.js 3's UMD build, which
// exports the Chart class with everything registered.
chartjs4.Chart.register(...chartjs4.registerables);

// The date adapter registers itself with Chart.js 4, the version it imports. Give Chart.js 3 the same methods.
const dateAdapter = chartjs4._adapters._date.prototype as unknown as Record<string, unknown>;
(chartjs3 as unknown as typeof chartjs4)._adapters._date.override(
    Object.fromEntries(
        Object.getOwnPropertyNames(dateAdapter)
            .filter((name) => name !== 'constructor')
            .map((name) => [name, dateAdapter[name]]),
    ),
);
const versions = [
    ['4', chartjs4.Chart],
    ['3', chartjs3 as unknown as typeof chartjs4.Chart],
] as const;

describe.each(versions)('with Chart.js %s', (_version, Chart) => {
    afterEach(() => {
        document.body.innerHTML = '';
        vi.restoreAllMocks();
    });

    function draw(config: chartjs4.ChartConfiguration<chartjs4.ChartType, unknown[]>) {
        const canvas = document.createElement('canvas');
        canvas.id = 'chart';
        document.body.append(canvas);
        config.options = { ...config.options, animation: false, responsive: false };
        config.plugins = [chart2text];
        return new Chart(canvas, config);
    }

    const description = () => document.getElementById('chart-description')?.textContent ?? '';

    it('describes the rise and fall of a line chart', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0); // the first of each template's wordings
        const years = Array.from({ length: 30 }, (_, i) => 2000 + i);
        const sales = years.map((_, i) => (i < 15 ? i * 10 : 150 - (i - 15) * 10));
        const chart = draw({ type: 'line', data: { labels: years, datasets: [{ label: 'Sales', data: sales }] } });

        expect(chart.canvas.getAttribute('role')).toBe('img');
        expect(chart.canvas.getAttribute('aria-describedby')).toBe('chart-description');
        // segreg finds the two trends, 2000 to 2014 and 2015 to 2029; the step from 140 to 150 matches the rise, so
        // the rise runs on to the peak and the fall starts there
        expect(description()).toBe(
            'This chart shows Sales based on units. At units 2000, it starts at 0.00 and increases by about 10 per ' +
                'units, until reaching 150 at units 2015. Finally, it decreases by about 10 per units, from 150 at ' +
                'units 2015 to 10 at units 2029.',
        );
    });

    it('gives rates per the x rate unit, and places per the x unit', () => {
        vi.spyOn(Math, 'random').mockReturnValue(0);
        draw({
            type: 'bar',
            data: {
                labels: [55, 60, 65, 70, 75],
                datasets: [{ label: 'Retirement balance', data: [150000, 225000, 320000, 385000, 420000] }],
            },
            options: {
                plugins: {
                    chart2text: { descriptor: 'trend', xUnit: 'age', xRateUnit: 'year', yAxisCurrency: 'USD' },
                },
            },
        });

        expect(description()).toBe(
            'This chart shows Retirement balance based on age. At age 55, it starts at $150,000 and increases by ' +
                'about $16,000 per year, until reaching $385,000 at age 70. Finally, it increases by about $7,000 ' +
                'per year, from $385,000 at age 70 to $420,000 at age 75.',
        );
    });

    describe('with missing values', () => {
        const years = Array.from({ length: 9 }, (_, i) => 2016 + i);
        const describeLine = (data: (number | null)[]) => {
            vi.spyOn(Math, 'random').mockReturnValue(0);
            draw({
                type: 'line',
                data: { labels: years, datasets: [{ data }] },
                options: { plugins: { chart2text: { xUnit: 'year', introduction: false } } },
            });
            return description();
        };

        it('says where the line resumes after a gap, even when the trend carries on', () => {
            expect(describeLine([10, 12, 14, 16, null, null, 22, 24, 26])).toBe(
                'At year 2016, it starts at 10 and increases by about 2.0 per year, until reaching 16 at year 2019. ' +
                    'The data resumes at year 2022 with a value of 22, then increases by about 2.0 per year to 26 at ' +
                    'year 2024.',
            );
        });

        it('describes the trend after a gap from the values after it', () => {
            expect(describeLine([10, 12, 14, 16, null, null, 20, 15, 10])).toContain(
                'The data resumes at year 2022 with a value of 20, then decreases by about 5.0 per year to 10 at ' +
                    'year 2024.',
            );
        });

        it('leaves out missing values at the start and end', () => {
            expect(describeLine([null, null, 14, 16, 18, 20, 22, null, null])).toBe(
                'At year 2018, it starts at 14 and increases by about 2.0 per year, until reaching 22 at year 2022.',
            );
        });

        it('describes a single value between gaps', () => {
            expect(describeLine([10, 12, 14, null, 30, null, 22, 24, 26])).toContain(
                'until reaching 14 at year 2018. The data resumes at year 2020 with a single value of 30. The data ' +
                    'resumes at year 2022 with a value of 22,',
            );
        });

        it('has no description of a line with no values', () => {
            expect(describeLine(years.map(() => null))).toBe('No data available to describe.');
        });

        it("leaves missing values out of a bar chart's range, and says they have none", () => {
            draw({
                type: 'bar',
                data: { labels: ['A', 'B', 'C'], datasets: [{ label: 'Votes', data: [5, null, 10] }] },
            });

            expect(description()).toContain(
                'Values range from 5.0 to 10. The highest value is C at 10. The lowest ' +
                    'value is A at 5.0. The values are: A at 5.0, B with no value, C at 10.',
            );
        });

        it("lists a pie chart's missing slices last", () => {
            draw({
                type: 'pie',
                data: { labels: ['A', 'B', 'C'], datasets: [{ label: 'Votes', data: [5, null, 10] }] },
            });

            expect(description()).toContain('The values are: C at 10, A at 5.0, B with no value.');
        });
    });

    describe('with point data', () => {
        const sales = [10, 12, 14, 16, 18, 15, 12, 9];
        const months = sales.map((_, i) => `2024-${String(i + 1).padStart(2, '0')}-01`);
        const trend = (config: chartjs4.ChartConfiguration<chartjs4.ChartType, unknown[]>) => {
            vi.spyOn(Math, 'random').mockReturnValue(0);
            const plugins = { ...config.options?.plugins } as Record<string, object>;
            plugins.chart2text = { introduction: false, ...plugins.chart2text };
            draw({ ...config, options: { ...config.options, plugins } });
            return description();
        };
        const linear = { scales: { x: { type: 'linear' as const } } };
        const risingThenFalling =
            'At units 2016, it starts at 10 and increases by about 2.0 per units, until reaching 18 at units 2020. ' +
            'Finally, it decreases by about 3.0 per units, from 18 at units 2020 to 9.0 at units 2023.';

        it('describes {x, y} points on a linear axis', () => {
            const data = sales.map((y, i) => ({ x: 2016 + i, y }));
            expect(trend({ type: 'line', data: { datasets: [{ data }] }, options: linear })).toBe(risingThenFalling);
        });

        it('describes [x, y] pairs, and objects read with parsing keys', () => {
            const pairs = sales.map((y, i) => [2016 + i, y]);
            expect(trend({ type: 'line', data: { datasets: [{ data: pairs }] }, options: linear })).toBe(
                risingThenFalling,
            );

            document.body.innerHTML = '';
            const rows = sales.map((amount, i) => ({ year: 2016 + i, amount }));
            const parsing = { xAxisKey: 'year', yAxisKey: 'amount' };
            expect(
                trend({
                    type: 'line',
                    data: { datasets: [{ data: rows, parsing }] },
                    options: linear,
                }),
            ).toBe(risingThenFalling);
        });

        it('describes points in order along the axis, with a gap where one is missing', () => {
            const data = [
                { x: 2020, y: 18 },
                { x: 2016, y: 10 },
                { x: 2017, y: 12 },
                { x: 2018, y: null },
                { x: 2019, y: 16 },
                { x: 2021, y: 20 },
            ];
            expect(trend({ type: 'line', data: { datasets: [{ data }] }, options: linear })).toBe(
                'At units 2016, it starts at 10 and increases by about 2.0 per units, until reaching 12 at units ' +
                    '2017. The data resumes at units 2019 with a value of 16, then increases by about 2.0 per units ' +
                    'to 20 at units 2021.',
            );
        });

        it('describes a time axis in the unit of the data, as the axis shows dates', () => {
            const data = sales.map((y, i) => ({ x: months[i], y }));
            expect(
                trend({ type: 'line', data: { datasets: [{ data }] }, options: { scales: { x: { type: 'time' } } } }),
            ).toBe(
                'At month Jan 2024, it starts at 10 and increases by about 2.0 per month, until reaching 18 at month ' +
                    'May 2024. Finally, it decreases by about 3.0 per month, from 18 at month May 2024 to 9.0 at month ' +
                    'Aug 2024.',
            );
        });

        it("gives rates per a time axis's own unit, with the x unit in the options", () => {
            const data = sales.map((y, i) => ({ x: `${2016 + i}-07-01`, y }));
            const options = {
                scales: { x: { type: 'time' as const, time: { unit: 'year' as const } } },
                plugins: { chart2text: { xUnit: 'fiscal year' } },
            };
            expect(trend({ type: 'line', data: { datasets: [{ data }] }, options })).toMatch(
                /^At fiscal year 2016, it starts at 10 and increases by about 2\.0 per year/,
            );
        });

        it('describes {x, y} points on a category axis, and horizontal bars', () => {
            const votes = [
                { x: 'A', y: 5 },
                { x: 'B', y: 20 },
                { x: 'C', y: 10 },
            ];
            draw({ type: 'bar', data: { datasets: [{ label: 'Votes', data: votes }] } });
            expect(description()).toContain('The values are: A at 5.0, B at 20, C at 10.');

            document.body.innerHTML = '';
            const sideways = votes.map(({ x, y }) => ({ x: y, y: x }));
            draw({
                type: 'bar',
                data: { datasets: [{ label: 'Votes', data: sideways }] },
                options: { indexAxis: 'y' },
            });
            expect(description()).toContain('The values are: A at 5.0, B at 20, C at 10.');
        });

        it('combines stacks of points on a time axis', () => {
            const data = sales.map((y, i) => ({ x: months[i], y }));
            const ones = months.map((x) => ({ x, y: 1 }));
            expect(
                trend({
                    type: 'line',
                    data: { datasets: [{ data }, { data: ones }] },
                    options: {
                        scales: { x: { type: 'time', stacked: true }, y: { stacked: true } },
                        plugins: { chart2text: { combineStacks: true } },
                    },
                }),
            ).toMatch(/^At month Jan 2024, it starts at 11 and increases by about 2\.0 per month, until reaching 19 /);
        });
    });

    it('describes a bar chart', () => {
        draw({ type: 'bar', data: { labels: ['A', 'B', 'C'], datasets: [{ label: 'Votes', data: [5, 20, 10] }] } });

        expect(description()).toContain('Votes');
        expect(description()).toContain('The highest value is B at 20');
    });

    it('describes a pie chart', () => {
        draw({ type: 'pie', data: { labels: ['A', 'B', 'C'], datasets: [{ label: 'Budget', data: [5, 20, 10] }] } });

        expect(description()).toContain('pie chart');
        expect(description()).toContain('The highest value is B at 20');
    });

    it('describes stacked totals under a custom name, keeping the other templates', () => {
        draw({
            type: 'bar',
            data: {
                labels: ['Q1', 'Q2'],
                datasets: [
                    { label: 'Software', data: [30, 40] },
                    { label: 'Hardware', data: [20, 25] },
                ],
            },
            options: {
                scales: { x: { stacked: true }, y: { stacked: true } },
                plugins: {
                    chart2text: { combineStacks: true, templates: { general: { datasetLabel: 'Total revenue' } } },
                },
            },
        });

        expect(description()).toMatch(/^This bar chart shows Total revenue\./);
        expect(description()).toContain('The highest value is Q2 at 65');
    });

    it('names visible and hidden stack parts from parsed points, ignoring zeros and gaps', () => {
        const points = (y: number) => [
            { x: 'Q1', y },
            { x: 'Q2', y: null },
        ];
        const general = { stackIncludes: 'It includes {datasets}.', stackHiddenOne: '{datasets} is hidden.' };
        draw({
            type: 'bar',
            data: {
                labels: ['Q1', 'Q2'],
                datasets: [
                    { label: 'Software', data: points(30) },
                    { label: 'Hardware', data: [20, 25] },
                    { label: 'Support', data: points(15), hidden: true },
                    { label: 'Empty', data: points(0) },
                ],
            },
            options: {
                scales: { x: { stacked: true }, y: { stacked: true } },
                plugins: { chart2text: { combineStacks: true, templates: { general } } },
            },
        });

        expect(description()).toContain('It includes Software and Hardware. Support is hidden.');
        expect(description()).not.toContain('Empty');
        expect(description()).toContain('The highest value is Q1 at 50');
    });

    it('adds nothing to the page when disabled', () => {
        const chart = draw({
            type: 'bar',
            data: { labels: ['A', 'B'], datasets: [{ label: 'Votes', data: [5, 20] }] },
            options: { plugins: { chart2text: { enabled: false } } },
        });

        expect(document.getElementById('chart-description')).toBeNull();
        expect(chart.canvas.hasAttribute('aria-describedby')).toBe(false);
        expect(chart.canvas.hasAttribute('aria-label')).toBe(false);
        expect(chart.canvas.hasAttribute('role')).toBe(false);
    });

    it('takes the description away when disabled later, and brings it back when enabled', () => {
        const chart = draw({
            type: 'bar',
            data: { labels: ['A', 'B'], datasets: [{ label: 'Votes', data: [5, 20] }] },
        });
        const plugins = chart.options.plugins as { chart2text?: { enabled?: boolean } };

        plugins.chart2text = { enabled: false };
        chart.update();
        expect(document.getElementById('chart-description')).toBeNull();
        expect(chart.canvas.hasAttribute('aria-describedby')).toBe(false);
        expect(chart.canvas.hasAttribute('role')).toBe(false);

        plugins.chart2text = { enabled: true };
        chart.update();
        expect(description()).toContain('The highest value is B at 20');
        expect(chart.canvas.getAttribute('aria-describedby')).toBe('chart-description');
        expect(chart.canvas.getAttribute('role')).toBe('img');
    });

    it('updates the description when the data changes', () => {
        const chart = draw({
            type: 'bar',
            data: { labels: ['A', 'B'], datasets: [{ label: 'Votes', data: [5, 20] }] },
        });
        chart.data.datasets[0].data = [30, 20];
        chart.update();

        expect(description()).toContain('The highest value is A at 30');
    });

    it('removes the description and its ARIA attributes when the chart is destroyed', () => {
        const chart = draw({
            type: 'bar',
            data: { labels: ['A', 'B'], datasets: [{ label: 'Votes', data: [5, 20] }] },
        });
        const canvas = chart.canvas;
        chart.destroy();

        expect(document.getElementById('chart-description')).toBeNull();
        expect(canvas.hasAttribute('aria-describedby')).toBe(false);
    });
});
