<script setup lang="ts">
import { Music4 } from '@lucide/vue';
import { useTimeoutFn } from '@vueuse/core';
import { computed, ref, watch } from 'vue';

import type { FileEntry } from '@/lib/interop';

import { useThumbnails } from '@/lib/utils';

const props = defineProps<{ file: FileEntry; titleId?: string; fullscreen?: boolean }>();
const fullPath = computed(() => props.file.fullPath);

const imageUrls = useThumbnails(() => props.file, true);
const loaded = ref(false);
const errored = ref(false);
const resetArtLoadState = useTimeoutFn(() => (errored.value = loaded.value = false), 1000, {
    immediate: false,
});
watch(
    () => fullPath.value,
    () => {
        resetArtLoadState.start();
        errored.value = false;
    }
);
function didLoad() {
    resetArtLoadState.stop();
    loaded.value = true;
}
function didError() {
    resetArtLoadState.stop();
    loaded.value = true;
    errored.value = true;
}

const showFallback = computed(() => !loaded.value || errored.value);
</script>

<template>
    <div class="albumArt" :class="{ fullscreen }">
        <picture>
            <source :srcset="imageUrls.webp" type="image/webp" />
            <source :srcset="imageUrls.jxl" type="image/jxl" />
            <img
                :src="imageUrls.jpeg"
                :aria-labelledby="titleId"
                :class="{ hide: showFallback }"
                loading="eager"
                fetchpriority="low"
                @load="didLoad()"
                @error="didError()"
            />
        </picture>
        <div class="fallback" role="image" :aria-labelledby="titleId" v-show="showFallback">
            <Music4 size="96" />
        </div>
    </div>
</template>

<style scoped>
@reference "@/style.css";

.albumArt {
    @apply relative rounded-md overflow-hidden;
}

.fallback {
    @apply aspect-square size-full grid place-items-center bg-sidebar-accent pointer-events-none;
    > p {
        @apply text-center text-accent-foreground text-2xl font-mono select-none;
    }
}

img {
    @apply min-w-full min-h-full w-full object-center object-contain max-h-full bg-sidebar-accent opacity-100 z-1 relative;
    &.hide {
        @apply size-0 min-h-0 min-w-0 max-w-0 max-h-0 absolute;
    }
}

.albumArt.fullscreen {
    img {
        background: none;
    }

    &:has(.fallback) {
        @apply flex justify-center items-center;
        .fallback {
            @apply max-w-128 max-h-128 rounded-md;
        }
    }
}
</style>
