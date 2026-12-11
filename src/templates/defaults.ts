import type { TemplateSet } from '../types.js';
import { englishTemplates } from './en.js';

/** One section of templates, with the English template for any key the custom one leaves out */
function withDefaults<T extends object>(english: T | undefined, custom: T | undefined): T | undefined {
    if (!custom) {
        return english;
    }
    const merged: Record<string, unknown> = { ...english };
    for (const [key, value] of Object.entries(custom)) {
        if (value !== undefined) {
            merged[key] = value;
        }
    }
    return merged as T;
}

/**
 * The templates to describe a chart with: the custom ones, and English for everything they leave out. Custom
 * templates can override a single sentence without losing the rest of its section.
 */
export function templatesWithDefaults(templates: TemplateSet | undefined): TemplateSet {
    if (!templates) {
        return englishTemplates;
    }
    return {
        introduction: templates.introduction ?? englishTemplates.introduction,
        firstSegment: withDefaults(englishTemplates.firstSegment, templates.firstSegment),
        subsequentSegment: withDefaults(englishTemplates.subsequentSegment, templates.subsequentSegment),
        disconnectedSegment: withDefaults(englishTemplates.disconnectedSegment, templates.disconnectedSegment),
        finalSegment: withDefaults(englishTemplates.finalSegment, templates.finalSegment),
        categorical: withDefaults(englishTemplates.categorical, templates.categorical),
        multiDataset: withDefaults(englishTemplates.multiDataset, templates.multiDataset),
        general: withDefaults(englishTemplates.general, templates.general),
    };
}
