# chart2text

> Chart.js plugin for generating natural language descriptions of chart data

[![CI](https://github.com/cmcnulty/chart2text/actions/workflows/ci.yml/badge.svg)](https://github.com/cmcnulty/chart2text/actions/workflows/ci.yml)
[![Coverage](https://cmcnulty.github.io/chart2text/coverage/badges/lines.svg)](https://cmcnulty.github.io/chart2text/coverage/)
[![npm](https://img.shields.io/npm/v/chart2text)](https://www.npmjs.com/package/chart2text)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

A Chart.js plugin that generates natural language descriptions for screen readers and assistive technologies.

**[View the demo](https://cmcnulty.github.io/chart2text/)**

## Features

- Trend analysis using piecewise linear regression
- Detects disconnected segments in data
- Supports line, bar, and pie charts
- Reads data in any form Chart.js accepts: values with labels, `{x, y}` points, `[x, y]` pairs, custom `parsing`
  keys, and linear and time axes
- Automatic pie chart sorting (largest to smallest)
- Fully localizable template system
- WCAG compliant ARIA attributes
- TypeScript definitions included

## Installation

```bash
npm install chart2text
```

chart2text works with Chart.js 3 and 4; the tests draw real charts with both. It's an ES module, for bundlers and
browsers. In Node, it needs version 22 or later.

### Upgrading from 1.x

- 2.0 is ESM only: there's no CommonJS build. Use `import`; from Node 22.12, `require('chart2text')` also works.
- Only the built files are published, not `src/`.
- Older examples passed a `datasetLabel` option, which chart2text never read: each series is named by its dataset's
  `label`. TypeScript now reports it as an unknown option.

## Quick Start

```javascript
import Chart from 'chart.js/auto';
import { chart2text } from 'chart2text';

Chart.register(chart2text);

const ctx = document.getElementById('myChart');
new Chart(ctx, {
    type: 'line',
    data: {
        labels: ['2018', '2019', '2020', '2021', '2022', '2023', '2024'],
        datasets: [
            {
                label: 'Revenue',
                data: [50000, 52000, 54000, 56000, 66000, 76000, 86000],
            },
        ],
    },
    options: {
        plugins: {
            chart2text: {
                enabled: true,
                xUnit: 'year',
                yUnit: 'dollars',
                yAxisCurrency: 'USD',
            },
        },
    },
});
```

Generated description (the wording varies from chart to chart):

> "This chart shows Revenue based on year. At year 2018, it starts at $50,000 and increases by about $2,000 per year,
> until reaching $56,000 at year 2021. Finally, it increases by about $10,000 per year, from $66,000 at year 2022 to
> $86,000 at year 2024."

## Usage Examples

### Line Chart

```javascript
new Chart(ctx, {
    type: 'line',
    data: {
        labels: [55, 60, 65, 70],
        datasets: [
            {
                label: 'Retirement Income',
                data: [2500, 3200, 4000, 4500],
            },
        ],
    },
    options: {
        plugins: {
            chart2text: {
                xUnit: 'age',
                xRateUnit: 'year',
                yUnit: 'dollars',
                yAxisCurrency: 'USD',
                useRounding: true,
            },
        },
    },
});
```

### Bar Chart (Categorical)

```javascript
new Chart(ctx, {
    type: 'bar',
    data: {
        labels: ['Q1', 'Q2', 'Q3', 'Q4'],
        datasets: [
            {
                label: 'Quarterly Sales',
                data: [45000, 52000, 48000, 61000],
            },
        ],
    },
    options: {
        plugins: {
            chart2text: {
                yAxisCurrency: 'USD',
            },
        },
    },
});
```

Generated description:

> "This bar chart shows Quarterly Sales. There are 4 categories. Values range from $45,000 to $61,000. The highest
> value is Q4 at $61,000. The lowest value is Q1 at $45,000. The values are: Q1 at $45,000, Q2 at $52,000, Q3 at
> $48,000, Q4 at $61,000."

### Bar Chart with Trend Analysis

For sequential data (time series, ages), use `descriptor: 'trend'`:

```javascript
new Chart(ctx, {
    type: 'bar',
    data: {
        labels: [55, 60, 65, 70, 75],
        datasets: [
            {
                label: 'Retirement Balance',
                data: [150000, 225000, 320000, 385000, 420000],
            },
        ],
    },
    options: {
        plugins: {
            chart2text: {
                descriptor: 'trend',
                xUnit: 'age',
                xRateUnit: 'year',
                yUnit: 'dollars',
                yAxisCurrency: 'USD',
            },
        },
    },
});
```

### Custom Templates

```javascript
new Chart(ctx, {
    type: 'line',
    data: {/* ... */},
    options: {
        plugins: {
            chart2text: {
                templates: {
                    introduction: 'The data shows {datasetLabel} over {xUnit}.',
                    firstSegment: {
                        increasing: 'Beginning at {startY}, it increases to {endY}.',
                        decreasing: 'Beginning at {startY}, it decreases to {endY}.',
                        flat: 'It stays constant at {startY}.',
                    },
                },
            },
        },
    },
});
```

## Configuration Options

| Option                     | Type                                     | Default     | Description                                                                                                                                       |
| -------------------------- | ---------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `enabled`                  | `boolean`                                | `true`      | Enable/disable the plugin                                                                                                                         |
| `descriptor`               | `'auto'` \| `'trend'` \| `'categorical'` | `'auto'`    | Description strategy                                                                                                                              |
| `multiDatasetIntroduction` | `boolean`                                | `true`      | List all datasets before describing each                                                                                                          |
| `sortPieSlices`            | `boolean`                                | `true`      | Sort pie slices largest to smallest                                                                                                               |
| `maxListedValues`          | `number`                                 | `5`         | Categorical descriptions list every value up to this many categories, otherwise only notable ones                                                 |
| `combineStacks`            | `boolean`                                | `false`     | Combine stacked datasets into totals                                                                                                              |
| `locale`                   | `string`                                 | `'en'`      | Locale for number formatting                                                                                                                      |
| `xUnit`                    | `string`                                 | `'units'`   | Unit name for x-axis                                                                                                                              |
| `xRateUnit`                | `string`                                 | `xUnit`     | What rates are per, when it isn't `xUnit`: an `'age'` axis changes per `'year'`. On a time axis, the axis's unit                                  |
| `yUnit`                    | `string`                                 | `'units'`   | Unit name for y-axis                                                                                                                              |
| `xAxisCurrency`            | `string`                                 | `undefined` | Currency code for x-axis                                                                                                                          |
| `yAxisCurrency`            | `string`                                 | `undefined` | Currency code for y-axis                                                                                                                          |
| `useRounding`              | `boolean`                                | `true`      | Use natural rounding for readability; currency amounts of 1 or more drop minor units (`$1,234`, not `$1,234.56`)                                  |
| `precision`                | `number`                                 | `2`         | Decimal places when rounding disabled (currency defaults to its own, e.g. 2 for USD)                                                              |
| `variationStrategy`        | `'random'` \| `'sequential'`             | `'random'`  | Template variation selection                                                                                                                      |
| `templates`                | `TemplateSet`                            | Built-in    | Custom template overrides                                                                                                                         |
| `descriptionElement`       | `HTMLElement`                            | `undefined` | Element to write the description into (e.g. a paragraph in a visible `<details>`); by default a visually hidden `div` is created after the canvas |

### Description Modes

The `descriptor` option controls analysis strategy:

- **`'auto'`** (default):
    - Line charts: trend analysis
    - Bar/Pie charts: categorical description

- **`'trend'`**: Use piecewise regression
    - Best for sequential data (years, ages, time series)
    - Describes trends and rates of change

- **`'categorical'`**: Describe min/max and list values
    - Best for independent categories (regions, products)

### Stacked Charts

For stacked bar/area charts, use `combineStacks: true` to describe totals instead of individual datasets:

```javascript
new Chart(ctx, {
    type: 'bar',
    data: {
        labels: ['Q1', 'Q2', 'Q3', 'Q4'],
        datasets: [
            { label: 'Product A', data: [30, 40, 35, 50] },
            { label: 'Product B', data: [20, 25, 30, 35] },
        ],
    },
    options: {
        scales: {
            x: { stacked: true },
            y: { stacked: true },
        },
        plugins: {
            chart2text: {
                combineStacks: true,
                // What to call the totals (the default is "Total")
                templates: { general: { datasetLabel: 'Total revenue' } },
            },
        },
    },
});
```

### Point Data and Time Axes

chart2text reads the values Chart.js has parsed, so data can be labels with values, `{x, y}` points, `[x, y]` pairs or
objects read with `parsing` keys, and bar charts can be horizontal (`indexAxis: 'y'`). On a linear or time axis, points
are described in order along the axis, and trends are measured with their x values.

On a time axis, rates are per the axis's `time.unit`, or, when it has none, per the unit closest to the spacing of the
data, so monthly data changes "per month". That unit is what rates are per, and the `xUnit`, unless you set `xRateUnit`
or `xUnit`. Dates are written in the axis's `time.tooltipFormat`, or its display format for the unit (`Jan 2024` for
months). Time axes need a
[date adapter](https://www.chartjs.org/docs/latest/axes/cartesian/time.html#date-adapters), as they do in Chart.js.

```javascript
new Chart(ctx, {
    type: 'line',
    data: {
        datasets: [
            {
                label: 'Orders',
                data: [
                    { x: '2024-01-01', y: 120 },
                    { x: '2024-02-01', y: 135 },
                    { x: '2024-03-01', y: 160 },
                ],
            },
        ],
    },
    options: {
        scales: { x: { type: 'time' } },
        plugins: { chart2text: {} },
    },
});
// "... At month Jan 2024, it starts at 120 and increases by about 20 per month, until reaching 160 at month Mar 2024."
```

## Template System

All text is generated from templates. No English is hardcoded in the logic.

Custom templates only need the ones you want to change: any template you leave out, in any category, uses the English
one. To leave a sentence out, set its template to `''`.

### Template Categories

**Trend Analysis** (line charts):

- `introduction` - Chart introduction
- `firstSegment` - First trend segment
- `subsequentSegment` - Middle segments
- `disconnectedSegment` - Segments after a gap or a jump in the data
- `finalSegment` - Final segment

Each has `increasing`, `decreasing` and `flat` templates. `firstSegment` and `disconnectedSegment` also have `point`, for
a single value with missing values on both sides (`At {xUnit} {startX}, it has a single value of {startY}.`).

**Categorical** (bar/pie charts):

- `chartIntroduction` - Chart type and dataset
- `categoryCount` - Number of categories
- `valueRange` - Min/max range
- `highestValue`, `lowestValue` - Extreme values
- `allValues`, `topValues`, `notableValues` - Value lists
- `valuePair` - One entry in a value list (default `{label} at {value}`)
- `noValue` - An entry in a value list for a category with no value (default `{label} with no value`)

**Multi-Dataset**:

- `introduction` - Lists all datasets

**General**:

- `seriesLabel` - Default label for unnamed datasets
- `datasetLabel` - Name for the totals with `combineStacks`, and for a dataset with no label (default `Total`)
- `barChartLabel`, `pieChartLabel` - The chart type in categorical descriptions (defaults `bar chart`, `pie chart`)
- `chartLabel` - Canvas `aria-label` (default `{title} with {count} data series.`)
- `listPair`, `listMany` - How lists are joined (defaults `{first} and {second}`, `{rest}, and {last}`)
- `stackIncludes`, `stackHiddenOne`, `stackHiddenMany` - With `combineStacks`, an opt-in sentence after the introduction naming the parts in the total and any hidden ones, e.g. `It includes {datasets}.` / `{datasets} is hidden.` Parts that are zero everywhere aren't named.
- `untitledChart` - Title used in `chartLabel` when the chart has no title (default `Chart`)

### Template Variables

**Trend templates**: `{datasetLabel}`, `{xUnit}`, `{xRateUnit}`, `{yUnit}`, `{startX}`, `{endX}`, `{startY}`, `{endY}`, `{changeRate}`

**Categorical templates**: `{chartType}`, `{datasetLabel}`, `{count}`, `{minValue}`, `{maxValue}`, `{label}`, `{value}`, `{values}`

**Multi-dataset templates**: `{count}`, `{datasets}`

**`chartLabel`**: `{title}`, `{count}`

## Accessibility

Follows WCAG 2.1 Level AA:

- Adds `aria-describedby` linking the canvas to a hidden `<div>` with the full description
- Adds `aria-label` and `role="img"` only when the canvas doesn't already have them, so your own label, or another plugin's role (e.g. `role="application"` for keyboard-navigable charts), is preserved
- The description `<div>` is not a tab stop; screen readers reach it through `aria-describedby`
- Compatible with NVDA, JAWS, VoiceOver

### Required CSS

```css
.visually-hidden {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
}
```

## How It Works

**Trend Analysis** (line charts, optional for bar charts):

1. Performs piecewise linear regression via `segreg` library
2. Maps regression results back to original labels
3. Uses actual data values (never fitted/interpolated)
4. Identifies trend segments (increasing, decreasing, flat)
5. Detects disconnected segments: where the data jumps, and where it resumes after missing values (`null`, `undefined`
   or `NaN`, which Chart.js leaves as a gap in the line). Each run of data between missing values is described on its
   own, and missing values at the start or end are left out.

**Categorical** (bar/pie charts):

1. Finds min/max values, leaving out missing values, which are listed as having no value
2. Lists all values if ≤5 categories
3. For pie: sorts by size, shows top 3 if >5 slices
4. For bar: highlights first, max, min, last values

## Examples

The **[demo](https://cmcnulty.github.io/chart2text/)** (source in [`demo/`](demo/)) shows each chart's description
next to it:

- A line chart
- A bar chart
- Several lines
- Bars over time, described as a trend
- A pie chart, with sorted slices
- A month of daily data, with new data on demand
- Stacked bars, described as totals

## Contributing

Pull requests welcome.

### Development

```bash
npm test               # run the tests
npm run test:coverage  # with coverage
npm run lint           # ESLint and Prettier
npm run typecheck      # type-check the plugin, tests and demo
npm run demo:dev       # run the demo locally
```

#### Releasing

```bash
npm run release:patch  # or release:minor, release:major
```

Run it on an up-to-date `main`. It checks lint, types and tests, bumps the version, and pushes the commit and tag.
The tag starts the [publish workflow](.github/workflows/publish.yml), which stages the release on npm with
provenance and creates the GitHub Release. To put it live, approve it with 2FA in the package's Staged Packages tab
on npmjs.com (or `npm stage approve <id>`). Don't run `npm publish` yourself.

## License

MIT © Charles McNulty

## Acknowledgments

- [segreg](https://github.com/cmcnulty/segreg) - Piecewise linear regression
- [Chart.js](https://www.chartjs.org/)

## Support

- [GitHub Issues](https://github.com/cmcnulty/chart2text/issues)
- [npm package](https://www.npmjs.com/package/chart2text)
