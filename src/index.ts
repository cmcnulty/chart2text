/**
 * chart2text - Chart.js plugin for accessible text descriptions
 *
 * Automatically generates natural language descriptions of chart data
 * for screen readers and other assistive technologies.
 *
 * @packageDocumentation
 */

export { chart2text } from './plugin.js';
export type { Chart2TextOptions, TemplateSet, TrendTemplates, Chart2TextPlugin } from './types.js';
export { describeLineChart } from './descriptors/line.js';
export { describeBarChart } from './descriptors/bar.js';
export { formatNumber } from './formatters/number.js';
export { englishTemplates } from './templates/en.js';

// Default export for convenience
export { chart2text as default } from './plugin.js';
