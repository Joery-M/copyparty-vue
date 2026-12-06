<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { computed, onMounted, readonly, shallowRef, useTemplateRef, watch } from 'vue';

import type { FileEntry } from '@/lib/interop';

import { provideMediaControls, useMediaSession } from '@/components/viewers/media/useMediaInterface';
import { getApiUrl } from '@/lib/api';
import { useShortcut } from '@/lib/keyboard';
import { computedWithExternalSetter } from '@/lib/utils';
import { useSettings } from '@/stores/useSettings';

const props = defineProps<{ file: FileEntry }>();

const settings = useSettings();

const video = useTemplateRef('video');

const mediaUrl = computed(() => getApiUrl(props.file.fullPath, ['raw']));
watch(mediaUrl, () => {
    isError.value = false;
    isLoading.value = true;
    duration.value = buffered.value = time.value = 0;
    size.value = null;
});

const time = computedWithExternalSetter(0, (v) => video.value && (video.value.currentTime = v));
const isLoading = shallowRef(true);
const isError = shallowRef(false);
const playing = computedWithExternalSetter(false, (v) =>
    v ? video.value?.play() : video.value?.pause()
);
const volume = computedWithExternalSetter(
    1,
    (v) =>
        video.value &&
        (video.value.volume = settings.preview.video.volume = Math.max(Math.min(v, 1), 0))
);
const muted = computedWithExternalSetter(
    false,
    (v) => video.value && (video.value.muted = settings.preview.video.muted = v)
);
const duration = shallowRef(0);
const buffered = shallowRef(0);
const size = shallowRef<[number, number] | null>(null);

onMounted(() => {
    if (!video.value) return;
    time.setInternal(video.value.currentTime);
    playing.setInternal(!video.value.paused);
    duration.value = video.value.duration;
    volume.value = settings.preview.video.volume;
    muted.value = settings.preview.video.muted;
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
    isLoading.value = false;
    duration.value = video.value?.duration ?? 0;
    size.value = video.value && [video.value.videoWidth, video.value.videoHeight];
});
useEventListener(video, 'error', () => (isError.value = true));

useEventListener(
    video,
    'volumechange',
    () =>
        video.value &&
        ((settings.preview.video.volume = volume.setInternal(video.value.volume)),
        (settings.preview.video.muted = muted.setInternal(video.value.muted)))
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

const controls = provideMediaControls({
    time,
    playing,
    volume,
    muted,
    duration,
    size: readonly(size),
    buffered: readonly(buffered),
    loading: readonly(isLoading),
    error: readonly(isError),
    node: video,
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
</script>

<template>
    <video ref="video" v-show="!isLoading" :src="mediaUrl" :alt="file.name" autoplay playsinline />
</template>
