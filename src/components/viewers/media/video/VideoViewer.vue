<script setup lang="ts">
import { useEventListener, useRafFn } from '@vueuse/core';
import { computed, onMounted, readonly, shallowRef, useTemplateRef, watch } from 'vue';

import type { FileEntry } from '@/lib/interop';

import {
    provideMediaControls,
    useMediaSession,
} from '@/components/viewers/media/useMediaInterface';
import { getApiUrl } from '@/lib/api';
import { useShortcut } from '@/lib/keyboard';
import { clamp, computedWithExternalSetter } from '@/lib/utils';
import { useSettings } from '@/stores/useSettings';

const props = defineProps<{ file: FileEntry }>();

const settings = useSettings();

const video = useTemplateRef('video');

const mediaUrl = computed(() => getApiUrl(props.file.fullPath, ['raw']));
watch(mediaUrl, () => {
    error.value = false;
    loading.value = true;
    duration.value = buffered.value = time.value = 0;
    size.value = null;
});

const time = computedWithExternalSetter(0, (v) => video.value && (video.value.currentTime = v));
const buffering = shallowRef(true);
const loading = shallowRef(true);
const error = shallowRef(false);
const playing = computedWithExternalSetter(false, (v) =>
    v ? video.value?.play() : video.value?.pause()
);
const volume = computedWithExternalSetter(
    1,
    (v) => video.value && (video.value.volume = settings.preview.video.volume = clamp(v, 0, 1))
);
const muted = computedWithExternalSetter(
    false,
    (v) => video.value && (video.value.muted = settings.preview.video.muted = v)
);
const duration = shallowRef(0);
const buffered = shallowRef(0);
const playbackRate = computedWithExternalSetter(
    1,
    (v) =>
        video.value &&
        (video.value.playbackRate = settings.preview.video.playbackRate = clamp(v, 0.001, 16))
);
const size = shallowRef<[number, number] | null>(null);

onMounted(() => {
    time.setInternal(video.value?.currentTime ?? 0);
    playing.setInternal(!video.value?.paused);
    duration.value = video.value?.duration ?? 0;
    volume.value = settings.preview.video.volume;
    muted.value = settings.preview.video.muted;
    playbackRate.value = settings.preview.video.playbackRate;
    size.value = video.value && [video.value.width, video.value.height];
    updateBuffered();
});

useEventListener(
    video,
    ['timeupdate', 'seeked', 'seeking'],
    () => video.value && time.setInternal(video.value.currentTime)
);
useEventListener(video, ['play', 'playing'], () => playing.setInternal(true));
useEventListener(video, 'pause', () => playing.setInternal(false));
useEventListener(video, 'click', () => (playing.value = !playing.value));

useEventListener(video, ['loadedmetadata', 'loadeddata'], () => {
    loading.value = false;
    duration.value = video.value?.duration ?? 0;
    size.value = video.value && [video.value.videoWidth, video.value.videoHeight];
});
useEventListener(video, 'error', () => (error.value = true));

useEventListener(
    video,
    'volumechange',
    () =>
        video.value &&
        ((settings.preview.video.volume = volume.setInternal(video.value.volume)),
        (settings.preview.video.muted = muted.setInternal(video.value.muted)))
);
useEventListener(
    video,
    'ratechange',
    () =>
        video.value &&
        (settings.preview.video.playbackRate = playbackRate.setInternal(video.value.playbackRate))
);

const updateBuffered = () => {
    if (!video.value) return;
    const ranges = video.value.buffered;
    const curTime = video.value.currentTime;
    let max = 0;
    for (var i = 0; i < ranges.length; i++) {
        if (ranges.start(i) > curTime) break;
        const end = ranges.end(i);
        if (end > max) max = end;
    }
    if (max !== buffered.value) buffered.value = max;
};
useEventListener(video, ['progress', 'timeupdate'], updateBuffered);

useRafFn(() => {
    if (!video.value) return;
    buffering.value = !video.value.ended && video.value?.readyState < 3;
});

const controls = provideMediaControls({
    time,
    playing,
    volume,
    muted,
    duration,
    playbackRate,
    size: readonly(size),
    buffered: readonly(buffered),
    loading: readonly(loading),
    buffering: readonly(buffering),
    error: readonly(error),
    node: video,
    fastSeek: (n) => video.value?.fastSeek(n),
});
useMediaSession(controls, () => props.file);

useShortcut([' ', 'k'], () => (playing.value = !playing.value));
useShortcut('ArrowUp', () => ((volume.value += 0.1), (muted.value = false)));
useShortcut('ArrowDown', () => ((volume.value -= 0.1), (muted.value = false)));
useShortcut('m', () => (muted.value = !muted.value));
useShortcut('ArrowLeft', () => (time.value -= 5));
useShortcut('ArrowRight', () => (time.value += 5));
useShortcut('j', () => (time.value -= 10));
useShortcut('l', () => (time.value += 10));

const steps = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 4, 6, 8, 12, 14, 16];

function stepSpeed(dir: -1 | 1) {
    const curRate = playbackRate.value;
    const closest = steps.reduce((prev, curr) =>
        Math.abs(curr - curRate) < Math.abs(prev - curRate) ? curr : prev
    );
    const index = steps.indexOf(closest);
    if ((dir === -1 && index === 0) || (dir === 1 && index === steps.length - 1))
        return (playbackRate.value = closest);
    playbackRate.value = steps[index + dir];
}
useShortcut('<', () => stepSpeed(-1));
useShortcut('>', () => stepSpeed(1));
</script>

<template>
    <video ref="video" v-show="!loading" :src="mediaUrl" :alt="file.name" autoplay playsinline />
</template>
