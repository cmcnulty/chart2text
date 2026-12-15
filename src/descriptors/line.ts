import type { FittedSegment } from 'segreg';
import type { Chart2TextOptions, TemplateValues } from '../types.js';
import { formatNumber } from '../formatters/number.js';
import { templatesWithDefaults } from '../templates/defaults.js';
import { findTrends, isBreak } from './trends.js';
import { isMissing } from './values.js';

/**
 * Classifies the slope type based on its value
 */
function getSlopeType(slope: number): 'increasing' | 'decreasing' | 'flat' {
    const THRESHOLD = 0.0001; // Threshold for considering a slope as flat
    if (Math.abs(slope) < THRESHOLD) return 'flat';
    return slope > 0 ? 'increasing' : 'decreasing';
}

/**
 * Fills in a template with the provided values
 */
function fillTemplate(template: string, values: TemplateValues): string {
    return template.replace(/{(\w+)}/g, (match, key) => {
        return values[key] !== undefined ? values[key].toString() : match;
    });
}

function variableRound(
    x: number,
    ratio: number = 0.5, // 0.5 means keep ~half the digits
): number {
    if (x === 0) return 0;

    const digits = Math.floor(Math.log10(Math.abs(x))) + 1;
    const keep = Math.max(2, Math.ceil(digits * ratio)); // never fewer than 2 sig digits

    const drop = digits - keep;
    const factor = Math.pow(10, drop);

    return Math.round(x / factor) * factor;
}

/**
 * Selects a template from potentially multiple variations
 */
function selectTemplate(
    templateOption: string | string[] | undefined,
    strategy: 'random' | 'sequential' = 'random',
    usedTemplates: Set<string> = new Set(),
): string {
    if (!templateOption) return '';

    // If it's a single string, return it
    if (typeof templateOption === 'string') {
        return templateOption;
    }

    // If it's an array, select based on strategy
    if (Array.isArray(templateOption) && templateOption.length > 0) {
        // Try to find unused templates first
        const unusedTemplates = templateOption.filter((t) => !usedTemplates.has(t));

        // If all templates have been used, consider all templates again
        const candidateTemplates = unusedTemplates.length > 0 ? unusedTemplates : templateOption;

        let selectedTemplate: string;

        if (strategy === 'random') {
            // Random selection
            const randomIndex = Math.floor(Math.random() * candidateTemplates.length);
            selectedTemplate = candidateTemplates[randomIndex];
        } else {
            // Sequential selection - take the first unused one
            selectedTemplate = candidateTemplates[0];
        }

        // Add to used templates set
        usedTemplates.add(selectedTemplate);
        return selectedTemplate;
    }

    return '';
}

/** A trend to describe, with the run of data it's in */
interface Piece {
    segment: FittedSegment;
    /** The run's indices in the chart's data */
    indices: number[];
    xs: number[];
    ys: number[];
    /** Whether the data breaks before it: after a gap, or a jump */
    disconnected: boolean;
    /** A run of a single point, between gaps */
    point: boolean;
}

/** The runs of data between missing values, as indices */
function runsOfValues(values: unknown[]): number[][] {
    const runs: number[][] = [];
    let run: number[] = [];
    values.forEach((value, i) => {
        if (isMissing(value)) {
            if (run.length > 0) runs.push(run);
            run = [];
        } else {
            run.push(i);
        }
    });
    if (run.length > 0) runs.push(run);
    return runs;
}

/**
 * Generates natural language description for line chart segments
 *
 * @param xScale - What to call each point's place on the x axis
 * @param yScale - Each point's value
 * @param xValues - Each point's numeric place on the x axis. When omitted, the labels that are numbers are used, and
 * each of the others counts as its index.
 */
export function describeLineChart(
    xScale: any[],
    yScale: any[],
    options: Chart2TextOptions,
    datasetLabel?: string,
    afterIntroduction?: string,
    xValues?: number[],
): string {
    if (!xScale || !yScale || xScale.length === 0 || yScale.length === 0) {
        return 'No data available to describe.';
    }

    // Get dataset label from parameter, or fall back to template, or use 'data' as last resort
    const generalTemplates = templatesWithDefaults(options.templates).general;
    const templateLabel =
        typeof generalTemplates?.datasetLabel === 'string'
            ? generalTemplates.datasetLabel
            : generalTemplates?.datasetLabel?.[0] || 'data';
    const datasetLabelToUse = datasetLabel || templateLabel;

    // Convert labels to numeric values if needed for regression
    const numericXScale =
        xValues ??
        xScale.map((x, i) => {
            const num = Number(x);
            return isNaN(num) ? i : num;
        });

    // Missing values are left out, and each run of data between them is described on its own
    const runs = runsOfValues(yScale);
    if (runs.length === 0) {
        return 'No data available to describe.';
    }

    // The trends in each run. A run after a gap starts with a break; within a run, a trend breaks from the one
    // before when the data jumps.
    const pieces: Piece[] = [];
    for (const [runIndex, run] of runs.entries()) {
        const xs = run.map((i) => numericXScale[i]);
        const ys = run.map((i) => Number(yScale[i]));
        const afterGap = runIndex > 0;

        if (run.length === 1) {
            const point = { start_t: xs[0], end_t: xs[0], coeffs: { slope: 0, intercept: ys[0] } };
            pieces.push({ segment: point, indices: run, xs, ys, disconnected: afterGap, point: true });
            continue;
        }

        let segments: FittedSegment[];
        try {
            segments = findTrends(xs, ys);
        } catch (error) {
            console.error('Error in piecewise regression:', error);
            return 'Unable to analyze trend data.';
        }

        segments.forEach((segment, index) => {
            const disconnected = index === 0 ? afterGap : isBreak(segments[index - 1], segment, xs, ys);
            pieces.push({ segment, indices: run, xs, ys, disconnected, point: false });
        });
    }

    if (pieces.length === 0) {
        return 'No trend segments identified.';
    }

    // The original label at a data point's x value
    const labelAt = (numericX: number, piece: Piece): string => {
        const at = piece.xs.findIndex((x) => Math.abs(x - numericX) < 0.001);
        if (at !== -1) {
            return xScale[piece.indices[at]];
        }
        // Not a data point: the label of the closest one
        let closest = piece.indices[0];
        for (const i of piece.indices) {
            if (Math.abs(numericXScale[i] - numericX) < Math.abs(numericXScale[closest] - numericX)) {
                closest = i;
            }
        }
        return xScale[closest];
    };

    // Use templates from options or fall back to English
    const templates = templatesWithDefaults(options.templates);

    // Track used templates to avoid immediate repetition
    const usedTemplates = new Set<string>();

    // Initialize result with introduction if provided
    let result = '';

    if (options.introduction !== false && templates.introduction) {
        const selectedIntro = selectTemplate(templates.introduction, options.variationStrategy, usedTemplates);

        if (selectedIntro) {
            result =
                fillTemplate(selectedIntro, {
                    datasetLabel: datasetLabelToUse,
                    xUnit: options.xUnit || 'units',
                    xRateUnit: options.xRateUnit || options.xUnit || 'units',
                    yUnit: options.yUnit || 'units',
                } as TemplateValues) + ' ';
        }
    }

    if (afterIntroduction) {
        result += afterIntroduction + ' ';
    }

    // Generate description for each segment
    pieces.forEach((piece, index) => {
        const { segment } = piece;
        const isFirstSegment = index === 0;
        const isLastSegment = index === pieces.length - 1;

        // Select appropriate template group based on segment position and connectivity: whether the data breaks
        // before this segment (a gap, or a jump), rather than turning into it
        let templateGroup;
        if (isFirstSegment) {
            templateGroup = templates.firstSegment;
        } else if (piece.disconnected && templates.disconnectedSegment) {
            // Use disconnected templates when there's a gap from previous segment
            templateGroup = templates.disconnectedSegment;
        } else if (isLastSegment && templates.finalSegment) {
            templateGroup = templates.finalSegment;
        } else {
            templateGroup = templates.subsequentSegment;
        }

        if (!templateGroup) return;

        // Calculate key values
        const startX = segment.start_t;
        const endX = segment.end_t;

        // Always use actual data points - never report values that don't exist in the data
        // Find the closest actual data points to segment boundaries
        const startIndex = piece.xs.findIndex((x) => Math.abs(x - startX) < 0.001);
        const endIndex = piece.xs.findIndex((x) => Math.abs(x - endX) < 0.001);

        const startY =
            startIndex !== -1 ? piece.ys[startIndex] : segment.coeffs.intercept + segment.coeffs.slope * startX; // Fallback to fitted if not found

        const endY = endIndex !== -1 ? piece.ys[endIndex] : segment.coeffs.intercept + segment.coeffs.slope * endX; // Fallback to fitted if not found

        const shape = piece.point ? 'point' : getSlopeType(segment.coeffs.slope);

        const yAxisCurrency = options.yAxisCurrency;

        // Map numeric x-values back to original labels
        const startXLabel = labelAt(startX, piece);
        const endXLabel = labelAt(endX, piece);

        // because the slope is y definition an estimate of delta y / delta x
        // we take absolute value to report the magnitude of change
        // and then round it according to the scale of the data
        // TODO: expose rounding logic via options
        const roundedSlope = variableRound(Math.abs(segment.coeffs.slope));

        // Format values for presentation
        const formattedValues: TemplateValues = {
            startX: startXLabel,
            endX: endXLabel,
            startY: formatNumber(startY, options, yAxisCurrency),
            endY: formatNumber(endY, options, yAxisCurrency),
            changeRate: formatNumber(roundedSlope, options, yAxisCurrency),
            xUnit: options.xUnit || 'units',
            xRateUnit: options.xRateUnit || options.xUnit || 'units',
            yUnit: options.yUnit || 'units',
            datasetLabel: datasetLabelToUse,
        };

        // Select appropriate template based on segment position and slope type
        const templateOption = templateGroup[shape];

        if (templateOption) {
            const selectedTemplate = selectTemplate(templateOption, options.variationStrategy, usedTemplates);

            // Fill in the template and add to result
            if (selectedTemplate) {
                result += fillTemplate(selectedTemplate, formattedValues) + ' ';
            }
        }
    });

    return result.trim();
}
