import { adjustSegmentsToSnapIntersections, piecewise, type Coeffs, type FittedSegment } from 'segreg';

/** segreg's stopping rule, at its default */
const MIN_STOP_FRAC = 0.03;

/**
 * segreg's noise floor: a break that would explain less than this fraction of the data's total variation isn't a
 * new trend. This ignores changes smaller than roughly 3% of the data's range, which a description shouldn't call a
 * change of trend. segreg's default, 1e-6, splits a nearly straight line of a few points into several.
 */
const MIN_COST_FRAC = 1e-3;

/** How close two x values must be to count as the same */
const EPSILON = 0.001;

/**
 * The trends in the data: segreg's segments, with no segment of a single point, and neighbors snapped together where
 * their lines meet, or else joined at a data point.
 */
export function findTrends(xs: number[], ys: number[]): FittedSegment[] {
    const { segments } = piecewise(xs, ys, MIN_STOP_FRAC, MIN_COST_FRAC);
    return joinedAtDataPoints(adjustSegmentsToSnapIntersections(withoutSinglePoints(segments, xs, ys)), xs, ys);
}

/**
 * segreg gives each data point to one segment, so two trends in a series meet between points: one ends at age 69 and
 * the next starts at 70. A description that reads the second as carrying on from the first ("Finally, it goes up …")
 * would leave the step between them out. Where that step isn't a break, give it to the trend whose pace it matches, so
 * that trend runs on to the point where the other starts, and refit it with that point. The trends then share a data
 * point, and the step is counted in one of them.
 */
function joinedAtDataPoints(segments: FittedSegment[], xs: number[], ys: number[]): FittedSegment[] {
    const result = segments.map((segment) => ({ ...segment, coeffs: { ...segment.coeffs } }));
    for (let i = 0; i < result.length - 1; i++) {
        const previous = result[i];
        const next = result[i + 1];
        const step = next.start_t - previous.end_t;
        if (step < EPSILON || isBreak(previous, next, xs, ys)) {
            continue; // already joined, or a gap or jump that's described as a break
        }
        const change = valueAt(next, next.start_t, xs, ys) - valueAt(previous, previous.end_t, xs, ys);
        const missedByPrevious = Math.abs(change - previous.coeffs.slope * step);
        const missedByNext = Math.abs(change - next.coeffs.slope * step);
        if (missedByPrevious <= missedByNext) {
            previous.end_t = next.start_t;
            previous.coeffs = fitLine(indicesIn(previous.start_t, previous.end_t, xs), xs, ys);
        } else {
            next.start_t = previous.end_t;
            next.coeffs = fitLine(indicesIn(next.start_t, next.end_t, xs), xs, ys);
        }
    }
    return result;
}

function indicesIn(start: number, end: number, xs: number[]): number[] {
    return xs.flatMap((x, i) => (x >= start - EPSILON && x <= end + EPSILON ? [i] : []));
}

/** The least-squares line through the points */
function fitLine(indices: number[], xs: number[], ys: number[]): Coeffs {
    const meanX = indices.reduce((sum, i) => sum + xs[i], 0) / indices.length;
    const meanY = indices.reduce((sum, i) => sum + ys[i], 0) / indices.length;
    let sxy = 0;
    let sxx = 0;
    for (const i of indices) {
        sxy += (xs[i] - meanX) * (ys[i] - meanY);
        sxx += (xs[i] - meanX) ** 2;
    }
    const slope = sxx === 0 ? 0 : sxy / sxx;
    return { slope, intercept: meanY - slope * meanX };
}

/**
 * A single point has no trend, but segreg can leave one at the edge of short data, where it would be described as
 * "flat from 2020 to 2020". Join each one to the neighbor whose line it's closer to, and refit the joined segment.
 */
function withoutSinglePoints(segments: FittedSegment[], xs: number[], ys: number[]): FittedSegment[] {
    const result = [...segments];
    for (;;) {
        const lone = result.findIndex((segment) => indicesIn(segment.start_t, segment.end_t, xs).length < 2);
        if (lone === -1 || result.length < 2) {
            return result;
        }
        let neighbor = lone === 0 ? 1 : lone - 1;
        if (lone > 0 && lone < result.length - 1) {
            const [point] = indicesIn(result[lone].start_t, result[lone].end_t, xs);
            const missBy = (segment: FittedSegment) =>
                point === undefined
                    ? 0
                    : Math.abs(segment.coeffs.intercept + segment.coeffs.slope * xs[point] - ys[point]);
            neighbor = missBy(result[lone + 1]) < missBy(result[lone - 1]) ? lone + 1 : lone - 1;
        }
        const first = Math.min(lone, neighbor);
        const start_t = result[first].start_t;
        const end_t = result[first + 1].end_t;
        result.splice(first, 2, { start_t, end_t, coeffs: fitLine(indicesIn(start_t, end_t, xs), xs, ys) });
    }
}

/** The data's value at x, or the line's where there's no data point there */
function valueAt(segment: FittedSegment, x: number, xs: number[], ys: number[]): number {
    const index = xs.findIndex((value) => Math.abs(value - x) < EPSILON);
    return index === -1 ? segment.coeffs.intercept + segment.coeffs.slope * x : ys[index];
}

/**
 * Whether the data breaks between two trends, rather than one turning into the next: there's a gap in the x values,
 * or the data jumps between them by more than twice what either trend changes over that step.
 */
export function isBreak(previous: FittedSegment, next: FittedSegment, xs: number[], ys: number[]): boolean {
    const step = next.start_t - previous.end_t;
    if (Math.abs(step) < EPSILON) {
        return false; // snapped together where their lines meet
    }
    const spacings = xs
        .slice(1)
        .map((x, i) => x - xs[i])
        .sort((a, b) => a - b);
    const spacing = spacings[Math.floor(spacings.length / 2)];
    if (spacing > 0 && step > 1.5 * spacing) {
        return true;
    }
    const jump = Math.abs(valueAt(next, next.start_t, xs, ys) - valueAt(previous, previous.end_t, xs, ys));
    const expected = Math.max(Math.abs(previous.coeffs.slope), Math.abs(next.coeffs.slope)) * Math.abs(step);
    return jump > 2 * expected;
}
