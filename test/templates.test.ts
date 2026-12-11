import { describe, expect, it } from 'vitest';
import { describeBarChart } from '../src/descriptors/bar.js';
import { describeLineChart } from '../src/descriptors/line.js';
import { englishTemplates } from '../src/templates/en.js';
import { templatesWithDefaults } from '../src/templates/defaults.js';

describe('custom templates', () => {
    it('uses the English templates when there are none', () => {
        expect(templatesWithDefaults(undefined)).toBe(englishTemplates);
    });

    it('keeps the English templates a custom section leaves out', () => {
        const templates = templatesWithDefaults({ general: { datasetLabel: 'Total revenue' } });

        expect(templates.general?.datasetLabel).toBe('Total revenue');
        expect(templates.general?.barChartLabel).toEqual(englishTemplates.general?.barChartLabel);
        expect(templates.firstSegment).toEqual(englishTemplates.firstSegment);
    });

    it('still names the chart type when only another general template is set', () => {
        const description = describeBarChart(
            ['A', 'B'],
            [1, 2],
            { templates: { general: { datasetLabel: 'x' } } },
            'Sales',
        );

        expect(description).toMatch(/^This bar chart shows Sales\./);
    });

    it('describes a line when only general templates are set', () => {
        const description = describeLineChart([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6], {
            templates: { general: { seriesLabel: 'Serie {number}' } },
        });

        expect(description).toContain('6.0');
    });

    it('describes a fall when only the rising template is custom', () => {
        const options = { templates: { firstSegment: { increasing: 'Sube de {startY} a {endY}.' } } };

        expect(describeLineChart([1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5, 6], options)).toContain('Sube de 1.0 a 6.0.');
        expect(describeLineChart([1, 2, 3, 4, 5, 6], [6, 5, 4, 3, 2, 1], options)).toMatch(/6\.0.*1\.0/);
    });

    it('leaves out a sentence whose template is empty', () => {
        const description = describeBarChart(
            ['A', 'B'],
            [1, 2],
            { templates: { categorical: { highestValue: '' } } },
            'Sales',
        );

        expect(description).not.toContain('highest');
        expect(description).toContain('The lowest value is A at 1');
    });
});
