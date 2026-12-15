import { Chart, type ChartConfiguration } from 'chart.js/auto';
import { chart2text, type Chart2TextOptions } from '../src/index.js';

Chart.register(chart2text);

// Chart text and grid lines in the page's colors, light or dark
const style = getComputedStyle(document.documentElement);
Chart.defaults.color = style.getPropertyValue('--muted').trim();
Chart.defaults.borderColor = style.getPropertyValue('--line').trim();

const palette = ['#4e79a7', '#f28e2b', '#59a14f', '#e15759', '#76b7b2', '#edc948', '#b07aa1'];

// A seeded random number generator, so the example data is the same on every visit
function mulberry32(seed: number) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
        return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
}

// 31 days of orders: busier as each week goes on, quiet at weekends, and growing through the month
function dailyOrders(seed: number) {
    const random = mulberry32(seed);
    const labels: string[] = [];
    const data: number[] = [];
    for (let day = 1; day <= 31; day++) {
        const weekday = new Date(2024, 0, day).getDay(); // 0 is Sunday
        labels.push(`1/${day}`);
        const weekend = weekday === 0 || weekday === 6;
        const volume = weekend
            ? 50 * (0.3 + random() * 0.1)
            : 50 * (0.8 + (weekday / 5) * 0.4) + Math.floor((day - 1) / 7) * 5 + (random() - 0.5) * 10;
        data.push(Math.round(volume));
    }
    return { labels, data };
}

interface Example {
    title: string;
    note?: string;
    config: ChartConfiguration;
    /** Shown under the chart: makes new data, to show the description following it */
    newData?: (chart: Chart) => void;
}

const titled = (text: string) => ({ title: { display: true, text } });

const examples: Example[] = [
    {
        title: 'A line chart: retirement income by age',
        note: 'Line charts are described as trends: where the line rises, falls or levels off, and how fast.',
        config: {
            type: 'line',
            data: {
                labels: [55, 60, 65, 70, 75],
                datasets: [
                    {
                        label: 'Monthly income',
                        data: [2500, 3200, 4000, 4200, 4100],
                        borderColor: palette[0],
                        tension: 0.4,
                    },
                ],
            },
            options: {
                plugins: {
                    ...titled('Retirement income by age'),
                    chart2text: {
                        xUnit: 'age',
                        xRateUnit: 'year',
                        yUnit: 'dollars',
                        yAxisCurrency: 'USD',
                    },
                },
            },
        },
    },
    {
        title: 'A bar chart: quarterly sales',
        note: 'Bar charts are described by their values: the range, the highest and lowest, and each value when there are only a few.',
        config: {
            type: 'bar',
            data: {
                labels: ['Q1', 'Q2', 'Q3', 'Q4'],
                datasets: [{ label: 'Sales', data: [45000, 52000, 48000, 61000], backgroundColor: palette[0] }],
            },
            options: {
                plugins: {
                    ...titled('Quarterly sales'),
                    chart2text: { yAxisCurrency: 'USD' },
                },
            },
        },
    },
    {
        title: 'Several lines: sales by product',
        note: 'With more than one series, the description names them all, then describes each. Hide one with the legend.',
        config: {
            type: 'line',
            data: {
                labels: [2020, 2021, 2022, 2023, 2024],
                datasets: [
                    { label: 'Product A', data: [30, 45, 55, 65, 70], borderColor: palette[0], tension: 0.4 },
                    { label: 'Product B', data: [20, 30, 40, 45, 48], borderColor: palette[1], tension: 0.4 },
                ],
            },
            options: {
                plugins: {
                    ...titled('Product sales over time'),
                    chart2text: { xUnit: 'year', yUnit: 'units sold' },
                },
            },
        },
    },
    {
        title: 'Bars over time, described as a trend',
        note: "These bars are ages in order, so <code>descriptor: 'trend'</code> describes them as a trend rather than as separate categories.",
        config: {
            type: 'bar',
            data: {
                labels: [55, 60, 65, 70, 75],
                datasets: [
                    {
                        label: 'Retirement balance',
                        data: [150000, 225000, 320000, 385000, 420000],
                        backgroundColor: palette[4],
                    },
                ],
            },
            options: {
                plugins: {
                    ...titled('Projected retirement balance by age'),
                    chart2text: {
                        descriptor: 'trend',
                        xUnit: 'age',
                        xRateUnit: 'year',
                        yUnit: 'dollars',
                        yAxisCurrency: 'USD',
                    },
                },
            },
        },
    },
    {
        title: 'A pie chart: department budgets',
        note: 'Slices are described from largest to smallest (<code>sortPieSlices: false</code> keeps their order). With more slices than <code>maxListedValues</code>, only the largest are listed. Hide a slice with the legend.',
        config: {
            type: 'pie',
            data: {
                labels: ['Marketing', 'Development', 'Sales', 'Operations', 'HR', 'Legal', 'Support'],
                datasets: [
                    {
                        label: 'Department budget',
                        data: [45000, 120000, 85000, 60000, 35000, 25000, 40000],
                        backgroundColor: palette,
                    },
                ],
            },
            options: {
                plugins: {
                    ...titled('Annual department budgets'),
                    chart2text: { yAxisCurrency: 'USD' },
                },
            },
        },
    },
    {
        title: 'A month of daily data',
        note: 'Thirty-one days of orders that climb through each week and drop at the weekend: segreg finds each climb. Try new data, and the description follows it.',
        config: {
            type: 'line',
            data: {
                labels: dailyOrders(1).labels,
                datasets: [{ label: 'Daily orders', data: dailyOrders(1).data, borderColor: palette[6], tension: 0.3 }],
            },
            options: {
                plugins: {
                    ...titled('Daily orders, January 2024'),
                    chart2text: { xUnit: 'day', yUnit: 'orders' },
                },
                scales: { x: { ticks: { maxTicksLimit: 10 } } },
            },
        },
        newData: (() => {
            let seed = 1;
            return (chart: Chart) => {
                chart.data.datasets[0].data = dailyOrders(++seed).data;
                chart.update();
            };
        })(),
    },
    {
        title: 'Stacked bars, described as totals',
        note: 'With <code>combineStacks: true</code>, a stacked chart is described by its totals rather than one series at a time. Hide a series and the totals change.',
        config: {
            type: 'bar',
            data: {
                labels: ['Q1', 'Q2', 'Q3', 'Q4'],
                datasets: [
                    { label: 'Software', data: [28000, 32000, 35000, 42000], backgroundColor: palette[0] },
                    { label: 'Hardware', data: [18000, 22000, 19000, 25000], backgroundColor: palette[2] },
                    { label: 'Services', data: [15000, 17000, 21000, 24000], backgroundColor: palette[1] },
                ],
            },
            options: {
                scales: { x: { stacked: true }, y: { stacked: true } },
                plugins: {
                    ...titled('Quarterly revenue by product'),
                    chart2text: {
                        yAxisCurrency: 'USD',
                        combineStacks: true,
                    },
                },
            },
        },
    },
];

// The chart2text options as they'd be written in code
function optionsCode(options: object): string {
    const body = Object.entries(options)
        .map(([key, value]) => `    ${key}: ${typeof value === 'string' ? `'${value}'` : String(value)},`)
        .join('\n');
    return `chart2text: {\n${body}\n}`;
}

const container = document.getElementById('examples')!;

examples.forEach((example, index) => {
    const section = document.createElement('section');
    const headingId = `example-${index + 1}`;
    section.setAttribute('aria-labelledby', headingId);
    section.innerHTML = `
        <h2 id="${headingId}">${example.title}</h2>
        ${example.note ? `<p class="note">${example.note}</p>` : ''}
        <div class="example">
            <div class="chart"><canvas></canvas></div>
            <div class="output">
                <h3>Description</h3>
                <p class="description" aria-live="polite"></p>
                ${example.newData ? '<button type="button">New data</button>' : ''}
                <details>
                    <summary>Options</summary>
                    <pre><code></code></pre>
                </details>
            </div>
        </div>`;
    container.append(section);

    const plugins = example.config.options!.plugins!;
    const options = plugins.chart2text as Chart2TextOptions;
    section.querySelector('details code')!.textContent = optionsCode(options);
    plugins.chart2text = { ...options, descriptionElement: section.querySelector<HTMLElement>('.description')! };

    const chart = new Chart(section.querySelector('canvas')!, example.config);
    section.querySelector('button')?.addEventListener('click', () => example.newData!(chart));
});

document.getElementById('version')!.textContent = `v${__VERSION__}`;
