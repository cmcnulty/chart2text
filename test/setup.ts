/**
 * Stand-ins for the browser APIs Chart.js needs that jsdom doesn't have, so tests can create real charts.
 */

// A 2D context that accepts every drawing call and does nothing. Chart.js checks that the context belongs to its
// canvas, and measureText needs a result to lay out labels.
function fakeContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
    return new Proxy({} as CanvasRenderingContext2D, {
        get: (_target, property) => {
            if (property === 'canvas') return canvas;
            if (property === 'measureText') return () => ({ width: 0 });
            if (property === 'getImageData' || property === 'createImageData') return () => ({ data: [] });
            if (property === 'getLineDash') return () => [];
            return () => undefined;
        },
        set: () => true,
    });
}
const contexts = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();
HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
    let context = contexts.get(this);
    if (!context) {
        context = fakeContext(this);
        contexts.set(this, context);
    }
    return context;
} as unknown as HTMLCanvasElement['getContext'];

globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
};
