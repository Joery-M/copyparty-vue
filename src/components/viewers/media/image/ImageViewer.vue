<script setup lang="ts">
import { useEventListener } from '@vueuse/core';
import { computed, onMounted, readonly, shallowRef, useTemplateRef, watch } from 'vue';

import type { FileEntry } from '@/lib/interop';

import { provideMediaControls } from '@/components/viewers/media/useMediaInterface';
import { getApiUrl } from '@/lib/api';
import { useSettings } from '@/stores/useSettings';

const props = defineProps<{ file: FileEntry }>();

const image = useTemplateRef('image');

const settings = useSettings();

const mediaUrl = computed(() => getApiUrl(props.file.fullPath, ['raw']));
watch(mediaUrl, () => {
    isError.value = false;
    isLoading.value = true;
    size.value = null;
});

const isLoading = shallowRef(true);
const isError = shallowRef(false);
const size = shallowRef<[number, number] | null>(null);

onMounted(() => {
    if (!image.value) return;
    size.value = image.value && [image.value.naturalWidth, image.value.naturalHeight];
});

useEventListener(image, 'error', () => ((isError.value = true), (isLoading.value = false)));
useEventListener(image, 'load', () => {
    isLoading.value = false;
    size.value = image.value && [image.value.width, image.value.height];
});

provideMediaControls({
    buffered: shallowRef(0),
    time: shallowRef(0),
    volume: shallowRef(0),
    duration: shallowRef(0),
    playbackRate: shallowRef(0),
    muted: shallowRef(false),
    playing: shallowRef(false),
    size: readonly(size),
    loading: readonly(isLoading),
    buffering: readonly(shallowRef(false)),
    error: readonly(isError),
    node: image,
});
</script>

<template>
    <img
        ref="image"
        loading="eager"
        fetchpriority="high"
        :src="mediaUrl"
        :alt="file.name"
        :style="{ imageRendering: settings.preview.pixelated ? 'pixelated' : 'smooth' }"
    />
</template>
