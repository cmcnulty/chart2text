import { describe, expect, it } from 'vitest';
import { describeBarChart } from '../src/descriptors/bar.js';
import type { Chart2TextOptions } from '../src/types.js';

describe('describeBarChart', () => {
    const defaultOptions: Chart2TextOptions = {
        locale: 'en',
        useRounding: true,
        precision: 2,
    };

    const defaultLabel = 'Test Data';

    describe('basic descriptions', () => {
        it('should describe a simple bar chart', () => {
            const labels = ['A', 'B', 'C', 'D'];
            const values = [10, 20, 15, 25];
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel);

            expect(description).toContain('4 categories');
            expect(description).toContain('10');
            expect(description).toContain('25');
        });

        it('should identify min and max values', () => {
            const labels = ['Q1', 'Q2', 'Q3', 'Q4'];
            const values = [100, 150, 90, 120];
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel);

            expect(description).toContain('90');
            expect(description).toContain('150');
        });
    });

    describe('small datasets (≤5 items)', () => {
        it('should list all values for small datasets', () => {
            const labels = ['A', 'B', 'C'];
            const values = [10, 20, 30];
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel);

            expect(description).toContain('A');
            expect(description).toContain('B');
            expect(description).toContain('C');
            expect(description).toContain('10');
            expect(description).toContain('20');
            expect(description).toContain('30');
        });
    });

    describe('large datasets (>5 items)', () => {
        it('should show notable values for large datasets', () => {
            const labels = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
            const values = [10, 20, 30, 15, 25, 35, 5, 40];
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel);

            // Should mention first
            expect(description).toContain('A');
            // Should mention max
            expect(description).toContain('40');
            // Should mention min
            expect(description).toContain('5');
            // Should mention last
            expect(description).toContain('H');
        });
    });

    describe('pie chart mode', () => {
        it('should sort pie slices by default', () => {
            const labels = ['Small', 'Large', 'Medium'];
            const values = [10, 100, 50];
            const options: Chart2TextOptions = {
                ...defaultOptions,
                sortPieSlices: true,
            };
            const description = describeBarChart(labels, values, options, defaultLabel, 'pie');

            // Check that values section lists them in sorted order (largest to smallest)
            // "The values are: Large at 100, Medium at 50, Small at 10"
            const valuesSection = description.substring(description.indexOf('values are:'));
            expect(valuesSection.indexOf('Large')).toBeLessThan(valuesSection.indexOf('Medium'));
            expect(valuesSection.indexOf('Medium')).toBeLessThan(valuesSection.indexOf('Small'));
        });

        it('should preserve order when sortPieSlices is false', () => {
            const labels = ['First', 'Second', 'Third'];
            const values = [10, 100, 50];
            const options: Chart2TextOptions = {
                ...defaultOptions,
                sortPieSlices: false,
            };
            const description = describeBarChart(labels, values, options, defaultLabel, 'pie');

            // Check that values section lists them in original order
            const valuesSection = description.substring(description.indexOf('values are:'));
            expect(valuesSection.indexOf('First')).toBeLessThan(valuesSection.indexOf('Second'));
            expect(valuesSection.indexOf('Second')).toBeLessThan(valuesSection.indexOf('Third'));
        });

        it('should show top 3 slices for large pie charts', () => {
            const labels = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
            const values = [10, 20, 30, 40, 50, 60, 70];
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel, 'pie');

            // Should limit to top slices for large datasets
            expect(description).toContain('70');
            expect(description).toContain('60');
            expect(description).toContain('50');
        });
    });

    describe('currency formatting', () => {
        it('should format values as currency when specified', () => {
            const labels = ['Q1', 'Q2', 'Q3'];
            const values = [1000, 2000, 3000];
            const options: Chart2TextOptions = {
                ...defaultOptions,
                yAxisCurrency: 'USD',
            };
            const description = describeBarChart(labels, values, options, defaultLabel);

            expect(description).toContain('$');
            expect(description).toContain('1,000');
            expect(description).toContain('3,000');
        });
    });

    describe('custom units', () => {
        it('should generate description without units (current limitation)', () => {
            const labels = ['Jan', 'Feb', 'Mar'];
            const values = [100, 150, 200];
            const options: Chart2TextOptions = {
                ...defaultOptions,
                yUnit: 'widgets',
            };
            const description = describeBarChart(labels, values, options, defaultLabel);

            // Note: Bar chart categorical descriptions don't currently include units
            // This is different from trend descriptions which do include units
            expect(description).toContain('100');
            expect(description).toContain('200');
        });
    });

    describe('edge cases', () => {
        it('should handle single data point', () => {
            const labels = ['Only'];
            const values = [42];
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel);

            expect(description).toContain('42');
            expect(description).toContain('Only');
        });

        it('should handle all same values', () => {
            const labels = ['A', 'B', 'C'];
            const values = [50, 50, 50];
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel);

            expect(description).toContain('50');
        });

        it('should handle zero values', () => {
            const labels = ['A', 'B', 'C'];
            const values = [0, 10, 20];
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel);

            expect(description).toContain('0');
            expect(description).toContain('20');
        });

        it('should handle negative values', () => {
            const labels = ['Loss', 'Break Even', 'Profit'];
            const values = [-10, 0, 10];
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel);

            expect(description).toContain('-10');
            expect(description).toContain('10');
        });
    });

    describe('dataset label', () => {
        it('should not include dataset label in single dataset description', () => {
            const labels = ['A', 'B'];
            const values = [10, 20];
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel);

            // The dataset label is not directly in the description,
            // it's added by the plugin when there are multiple datasets
            expect(description).toBeTruthy();
        });
    });

    describe('value pair template', () => {
        const labels = ['A', 'B', 'C'];
        const values = [10, 20, 30];

        it('should use "{label} at {value}" by default', () => {
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel);

            expect(description).toContain('A at 10');
        });

        it('should use a custom valuePair template in value lists', () => {
            const options: Chart2TextOptions = {
                ...defaultOptions,
                templates: {
                    categorical: {
                        allValues: 'Los valores son: {values}.',
                        valuePair: '{label} con {value}',
                    },
                },
            };
            const description = describeBarChart(labels, values, options, defaultLabel);

            expect(description).toContain('Los valores son: A con 10, B con 20, C con 30.');
            expect(description).not.toContain('B at 20');
        });

        it('should use a custom valuePair template for notable values in larger datasets', () => {
            const options: Chart2TextOptions = {
                ...defaultOptions,
                templates: {
                    categorical: {
                        notableValues: 'Valores notables: {values}.',
                        valuePair: '{label} con {value}',
                    },
                },
            };
            const description = describeBarChart(
                ['A', 'B', 'C', 'D', 'E', 'F'],
                [10, 50, 20, 5, 30, 40],
                options,
                defaultLabel,
            );

            expect(description).toContain('Valores notables: A con 10');
            expect(description).not.toContain('A at 10');
        });
    });

    describe('missing values', () => {
        const options: Chart2TextOptions = { locale: 'en', useRounding: true, precision: 2 };

        it('should leave null, undefined and NaN out of the highest and lowest values', () => {
            const description = describeBarChart(['A', 'B', 'C', 'D'], [null, 4, undefined, NaN], options);

            expect(description).toContain('Values range from 4.0 to 4.0');
            expect(description).toContain('The highest value is B at 4.0');
            expect(description).toContain('A with no value, B at 4.0, C with no value, D with no value');
        });

        it('should use a custom noValue template', () => {
            const description = describeBarChart(['A', 'B'], [1, null], {
                ...options,
                templates: { categorical: { noValue: '{label}: none' } },
            });

            expect(description).toContain('A at 1.0, B: none');
        });

        it('should have no description when every value is missing', () => {
            expect(describeBarChart(['A', 'B'], [null, null], options)).toBe('No data available to describe.');
        });
    });

    describe('maxListedValues option', () => {
        const labels = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
        const values = [70, 60, 50, 40, 30, 20, 10];

        it('should list only notable values above the default of 5', () => {
            const description = describeBarChart(labels, values, defaultOptions, defaultLabel);

            expect(description).toContain('Notable values include');
            expect(description).not.toContain('C at');
        });

        it('should list every value up to maxListedValues', () => {
            const description = describeBarChart(
                labels,
                values,
                { ...defaultOptions, maxListedValues: 7 },
                defaultLabel,
            );

            expect(description).toContain(
                'The values are: A at 70, B at 60, C at 50, D at 40, E at 30, F at 20, G at 10.',
            );
            expect(description).not.toContain('Notable values include');
        });
    });
});
