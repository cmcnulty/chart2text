/**
 * Real charts, drawn by each Chart.js version the package supports (the peer range is >=3), with the real segreg
 * regression. The other tests use stand-in charts.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as chartjs4 from 'chart.js';
import chartjs3 from 'chart.js-3';
import { chart2text } from '../src/plugin.js';

// Chart.js 4 is ESM, with the controllers and scales registered by hand. Node loads Chart.js 3's UMD build, which
// exports the Chart class with everything registered.
chartjs4.Chart.register(...chartjs4.registerables);
const versions = [
    ['4', chartjs4.Chart],
    ['3', chartjs3 as unknown as typeof chartjs4.Chart],
] as const;

describe.each(versions)('with Chart.js %s', (_version, Chart) => {
    afterEach(() => {
        document.body.innerHTML = '';
        vi.restoreAllMocks();
    });

    function draw(config: chartjs4.ChartConfiguration) {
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
        // segreg finds the two trends, 2000 to 2014 and 2015 to 2029, and the second follows on from the first
        expect(description()).toBe(
            'This chart shows Sales based on units. At units 2000, it starts at 0.00 and increases by about 10 per ' +
                'units, until reaching 140 at units 2014. Finally, it decreases by about 10 per units, from 150 at ' +
                'units 2015 to 10 at units 2029.',
        );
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
