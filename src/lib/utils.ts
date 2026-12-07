import type {
    ComputedGetter,
    ComputedRef,
    DebuggerOptions,
    MaybeRefOrGetter,
    WritableComputedRef,
} from 'vue';

import { isEqual } from '@ver0/deep-equal';
import { useMemoize } from '@vueuse/core';
import { computed, ref, shallowRef, toRef, toValue, watch } from 'vue';

import type { FileEntry } from '@/lib/interop';

import { getApiUrl } from '@/lib/api';

export function arrayStartsWith(whole: any[], part: any[]) {
    return part.length === 0 || !part.some((v, i) => whole[i] !== v);
}

export function pathToParts(path: string) {
    return path.split(/[/\\]+/g).filter((v) => !!v);
}

export interface FetchProgress {
    transferred: number;
    size: number;
}
export async function fetchWithProgress(
    onProgress: (progress: FetchProgress) => void,
    input: string | URL | Request,
    init?: RequestInit
) {
    const req = await fetch(input, init);
    const size = parseInt(req.headers.get('Content-Length') ?? '0') || 0;
    let transferred = 0;
    const reader = req.body!.getReader();
    const stream = new ReadableStream({
        async start(controller) {
            let chunk;
            while (((chunk = await reader.read()), !chunk.done)) {
                transferred += chunk.value.byteLength;
                onProgress({ size, transferred });
                controller.enqueue(chunk.value);
            }
            onProgress({ size, transferred });
            controller.close();
        },
    });
    return new Response(stream, {
        headers: req.headers,
        status: req.status,
        statusText: req.statusText,
    });
}

/**
 * Computed that deeply checks if the previous value and current value are equal
 */
export function dedupedComputed<T>(
    getter: ComputedGetter<T>,
    debugOptions?: DebuggerOptions
): ComputedRef<T> {
    return computed((last?: T) => {
        const v = getter(last);
        return isEqual(v, last) ? (last ?? v) : v;
    }, debugOptions);
}

export const seededRandom = useMemoize(async (source: string) => {
    const hash = await crypto.subtle.digest('sha-256', new TextEncoder().encode(source));
    return new Uint8Array(hash)[0] / 256;
});

export function HSVtoRGB(h: number, s: number, v: number) {
    let r, g, b, i, f, p, q, t;
    i = Math.floor(h * 6);
    f = h * 6 - i;
    p = v * (1 - s);
    q = v * (1 - f * s);
    t = v * (1 - (1 - f) * s);
    // oxlint-disable no-unused-expressions
    switch (i % 6) {
        case 0:
            ((r = v), (g = t), (b = p));
            break;
        case 1:
            ((r = q), (g = v), (b = p));
            break;
        case 2:
            ((r = p), (g = v), (b = t));
            break;
        case 3:
            ((r = p), (g = q), (b = v));
            break;
        case 4:
            ((r = t), (g = p), (b = v));
            break;
        default:
            ((r = v), (g = p), (b = q));
            break;
    }
    // oxlint-enable no-unused-expressions
    return [r * 255, g * 255, b * 255] as [number, number, number];
}

export function computedWithExternalSetter<T>(initial: T, set: (v: NoInfer<T>) => void) {
    const _value = ref<T>(initial);
    const comp = computed({
        get: () => _value.value,
        set: (v) => set(v),
    }) as WritableComputedRef<T, T> & { setInternal: (v: T) => T };
    comp.setInternal = (v: T) => (_value.value = v);
    return comp;
}

export function refWithInit<T>(
    init: MaybeRefOrGetter<T>
): WritableComputedRef<T, T> & { reset: () => void } {
    const wasSet = shallowRef(false);
    const inner = shallowRef<T>();
    const initial = computed(() => toValue(init));
    const c = computed({
        get: () => (wasSet.value ? inner.value! : initial.value),
        set: (v) => ((wasSet.value = true), (inner.value = v)),
    }) as WritableComputedRef<T, T> & { reset: () => void };
    c.reset = () => (wasSet.value = false);
    return c;
}

export function linkedRef<T>(init: MaybeRefOrGetter<T>): WritableComputedRef<T, T> {
    const wasSet = shallowRef(false);
    const inner = shallowRef<T>();
    const initial = computed(() => toValue(init));
    watch(initial, () => (wasSet.value = false));
    return computed({
        get: () => (wasSet.value ? inner.value! : initial.value),
        set: (v) => ((wasSet.value = true), (inner.value = v)),
    }) as WritableComputedRef<T, T> & { reset: () => void };
}

export enum TableCellFormat {
    DataSize,
    DateTime,
    Duration,
    Other,
}

export function getTableCellFormat(tag: string) {
    switch (tag) {
        case 'sz':
        case '.q':
        case '.aq':
        case '.vq':
            return TableCellFormat.DataSize;
        case 'ts':
        case 'tdate':
            return TableCellFormat.DateTime;
        case '.dur':
            return TableCellFormat.Duration;
        default:
            return TableCellFormat.Other;
    }
}

export function deselectAll() {
    // Remove selection ranges, but keep active node
    const selection = window.getSelection() ?? document.getSelection();
    selection?.setPosition(selection.anchorNode, selection.anchorOffset);
}

export const useThumbnails = (file: MaybeRefOrGetter<FileEntry | string[]>, big = false) => {
    const p = toRef(file);
    const path = computed(() => (Array.isArray(p.value) ? p.value : p.value.fullPath));
    return computed(() => ({
        webp: getApiUrl(path.value, { th: 'w' + (big ? '^' : ''), no_fallback: '', cache: '' }),
        jxl: getApiUrl(path.value, { th: 'x' + (big ? '^' : ''), no_fallback: '', cache: '' }),
        jpeg: getApiUrl(path.value, { th: 'j' + (big ? '^' : ''), no_fallback: '', cache: '' }),
    }));
};

export function clamp(value: number, lower?: number, upper?: number) {
    if (lower != null) value = Math.max(value, lower);
    if (upper != null) value = Math.min(value, upper);
    return value;
}
