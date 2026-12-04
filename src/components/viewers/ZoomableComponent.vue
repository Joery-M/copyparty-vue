<script setup lang="ts">
import {
    refWithControl,
    useElementSize,
    usePreferredReducedMotion,
    useTimeoutFn,
} from '@vueuse/core';
import { computed, shallowRef, useTemplateRef, watchEffect } from 'vue';

import { useShortcut } from '@/lib/keyboard';
import { refWithInit } from '@/lib/utils';

const { rawMediaSize, isLoading } = defineProps<{
    isLoading: boolean;
    rawMediaSize?: readonly [number, number] | null;
}>();

const preferrersReducedMotion = usePreferredReducedMotion();

const containerElem = useTemplateRef('container');
const containerSize = useElementSize(containerElem);

const enableZoomToFit = shallowRef(true);
const enableTransition = refWithControl(false, {
    onBeforeChange(value) {
        if (value && preferrersReducedMotion.value === 'reduce') return false;
    },
});

const mediaSize = computed<readonly [number, number]>(() =>
    !rawMediaSize || isLoading
        ? [containerSize.width.value, containerSize.height.value]
        : rawMediaSize
);

const containerMiddle = computed<[number, number]>(() => [
    containerSize.width.value / 2,
    containerSize.height.value / 2,
]);

const zoomedMediaSize = refWithInit<readonly [number, number]>(mediaSize);
const smallestMediaAxis = computed(() =>
    Math.min(zoomedMediaSize.value[0], zoomedMediaSize.value[1])
);
const largestMediaAxis = computed(() => Math.max(mediaSize.value[0], mediaSize.value[1]));
const largestContainerAxis = computed(() =>
    Math.max(containerSize.width.value, containerSize.height.value)
);
const smallestContainerAxis = computed(() =>
    Math.min(containerSize.width.value, containerSize.height.value)
);
const largestZoomedMediaAxis = computed(() =>
    Math.max(zoomedMediaSize.value[0], zoomedMediaSize.value[1])
);
const zoomFactor = computed(() => largestZoomedMediaAxis.value / largestMediaAxis.value || 0);

// If 99.99% of the image is outside the container, it might be time to stop zooming
const zoomedMediaArea = computed(() => zoomedMediaSize.value[0] * zoomedMediaSize.value[1]);
const containerArea = computed(() => containerSize.width.value * containerSize.height.value);
const isTooLarge = computed(() => containerArea.value / zoomedMediaArea.value < 0.0001);

function zoom(ratio: number) {
    clickedZoom();
    if (ratio < 0) {
        if (smallestMediaAxis.value < 5) return;
    } else if (ratio > 0 && largestContainerAxis.value > 0 && isTooLarge.value) {
        return;
    }

    const r = 1 + ratio;
    zoomedMediaSize.value = [zoomedMediaSize.value[0] * r, zoomedMediaSize.value[1] * r];
}

/**
 * @source https://stackoverflow.com/a/14731922
 */
function calculateFitRatio(
    srcWidth: number,
    srcHeight: number,
    maxWidth: number,
    maxHeight: number,
    minWidth: number,
    minHeight: number
): [number, number] {
    const ratio = Math.min(maxWidth / srcWidth, maxHeight / srcHeight);
    return [
        Math.floor(Math.max(srcWidth, minWidth) * ratio),
        Math.floor(Math.max(srcHeight, minHeight) * ratio),
    ];
}

function zoomToFit() {
    const isSideways = (rotation.value / 2) % 1 != 0;
    const ratio = calculateFitRatio(
        mediaSize.value[isSideways ? 1 : 0],
        mediaSize.value[isSideways ? 0 : 1],
        containerSize.width.value,
        containerSize.height.value,
        mediaSize.value[0],
        mediaSize.value[1]
    );
    zoomedMediaSize.value = ratio;
}

// These 2 numbers work and I don't really care why
const zoomOutFactor = -0.25;
const zoomInFactor = 1 / 3;

const rotation = shallowRef(0);

const computedStyle = computed(() => ({
    transform: `translateX(-50%) translateY(-50%) rotateZ(${rotation.value * 90}deg)`,
    left: containerMiddle.value[0] + 'px',
    top: containerMiddle.value[1] + 'px',
    width: mediaSize.value[0] * zoomFactor.value + 'px',
    height: mediaSize.value[1] * zoomFactor.value + 'px',
}));

watchEffect(() => {
    if (
        enableZoomToFit.value &&
        smallestContainerAxis.value !== 0 &&
        largestZoomedMediaAxis.value !== 0
    )
        zoomToFit();
});

function clickedZoom() {
    enableTransition.value = true;
    enableZoomToFit.value = false;
}
function resetZoom() {
    enableTransition.value = true;
    enableZoomToFit.value = true;
}
function clickedRotation() {
    enableTransition.value = true;
}

const disableTransition$ = useTimeoutFn(() => (enableTransition.value = false), 100, {
    immediate: false,
});
const disableTransition = disableTransition$.start;

defineExpose({
    clickedZoom,
    clickedRotation,
    resetZoom,
    zoom,
    zoomFactor,
    zoomInFactor,
    zoomOutFactor,
    rotation,
    mediaSize,
    zoomedMediaSize,
    smallestMediaAxis,
    largestMediaAxis,
    isTooLarge,
    enableZoomToFit,
});

// Zoom in
useShortcut(
    (e) => e.key === '+' || e.code === 'Equal',
    (e) => (e.preventDefault(), zoom(zoomInFactor))
);
// Zoom out
useShortcut(
    (e) => e.key === '-' || e.code === 'Minus',
    (e) => (e.preventDefault(), zoom(zoomOutFactor))
);
// Rotate CW/CCW
useShortcut(['r', 'R'], (e) => {
    clickedRotation();
    rotation.value += e.shiftKey ? -1 : 1;
});
// Zoom to perc/fit
useShortcut(
    (e) => !Number.isNaN(parseInt(e.key)),
    (e) => {
        const num = parseInt(e.key);
        // If 0, zoom to fit
        if (!num) {
            resetZoom();
        } else {
            clickedZoom();
            zoomedMediaSize.value = [mediaSize.value[0] * num, mediaSize.value[1] * num];
        }
    }
);
</script>

<template>
    <div ref="container">
        <slot
            @transitionend="disableTransition()"
            v-bind="{
                style: computedStyle,
                class: { 'transition-all': enableTransition },
            }"
        />
    </div>
</template>
