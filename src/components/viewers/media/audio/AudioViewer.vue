<script lang="ts" setup>
import { defineQueryOptions, useQuery, useQueryCache } from '@pinia/colada';
import { useEventListener, useTimeoutFn, watchImmediate, whenever } from '@vueuse/core';
import { Howl } from 'howler';
import { computed, readonly, ref, shallowReadonly, shallowRef, useId } from 'vue';

import type { FileEntry } from '@/lib/interop';

import AlbumArt from '@/components/viewers/media/audio/AlbumArt.vue';
import {
    provideMediaControls,
    useMediaMeta,
    useMediaSession,
} from '@/components/viewers/media/useMediaInterface';
import { getApiUrl } from '@/lib/api';
import { useShortcut } from '@/lib/keyboard';
import { computedWithExternalSetter, useThumbnails } from '@/lib/utils';
import { usePreview } from '@/stores/usePreview';
import { useSettings } from '@/stores/useSettings';

const props = defineProps<{ file: FileEntry; isFullscreen?: boolean }>();

const previewStore = usePreview();
const settings = useSettings();
const titleId = useId();

const state = shallowRef<'unloaded' | 'loading' | 'loaded'>('unloaded');
const error = shallowRef<any>(undefined);
const playing = computedWithExternalSetter(false, (v) =>
    v ? !howl.value?.playing() && howl.value?.play() : howl.value?.playing() && howl.value?.pause()
);
const volume = computedWithExternalSetter(settings.preview.audio.volume, (v) =>
    howl.value?.volume(v)
);
const muted = computedWithExternalSetter(settings.preview.audio.muted, (v) => howl.value?.mute(v));
const duration = shallowRef(0);
const time = computedWithExternalSetter(0, (v) => (howl.value?.seek(v), time.setInternal(v)));
const playbackRate = computedWithExternalSetter(
    settings.preview.audio.playbackRate,
    (v) => (howl.value?.rate(v), playbackRate.setInternal(v))
);
const node = shallowRef<HTMLAudioElement | null>(null);

const useHowl = defineQueryOptions((file: FileEntry) => ({
    key: ['howl', ...file.fullPath],
    query: async () =>
        new Howl({
            src: [
                getApiUrl(file.fullPath, ['raw', 'cache']),
                getApiUrl(file.fullPath, { th: 'opus', cache: '' }),
                getApiUrl(file.fullPath, { th: 'mp3', cache: '' }),
                getApiUrl(file.fullPath, { th: 'wav', cache: '' }),
            ],
            format: [file.extension?.replace(/^\./, '') ?? '', 'opus', 'mp3', 'wav'],
            html5: true,
            preload: true,
        }),
    gcTime: 30_000,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
}));

const howl$ = useQuery(() => useHowl(props.file));
const howl = computed(() => howl$.data.value);

watchImmediate(howl, (howl, _, onCleanup) => {
    if (!howl) return;
    howl.volume(volume.value);
    howl.mute(muted.value);
    howl.rate(playbackRate.value);

    // Square these away before any festivities
    playing.setInternal(false);
    time.setInternal(0);
    duration.value = 0;
    state.value = howl.state();

    let updateLoop: number | null;
    const updateTime = () => {
        if (!playing.value) return;
        if (updateLoop) cancelAnimationFrame(updateLoop);
        updateLoop = requestAnimationFrame(updateTime);
        time.setInternal(Math.round(howl.seek() * 1000) / 1000);
    };
    onCleanup(() => updateLoop && cancelAnimationFrame(updateLoop));

    const loadTimeout = useTimeoutFn(() => {
        if (buffered.value === 0) error.value = 'timeout';
    }, 10_000);
    onCleanup(() => loadTimeout.stop());

    const loaded = () => {
        duration.value = howl.duration();
        state.value = howl.state();
        howl.play();
    };
    howl.on('play', () => (playing.setInternal(true), updateTime()));
    howl.on('pause', () => (playing.setInternal(false), updateTime()));
    howl.on('stop', () => (playing.setInternal(false), updateTime()));
    howl.on('seek', () => updateTime());
    howl.on('end', () => {
        playing.setInternal(false);
        if (updateLoop) cancelAnimationFrame(updateLoop);
        time.setInternal(duration.value);

        if (settings.preview.audio.autoPlayNext) {
            previewStore.gotoSiblingMedia(1);
        }
    });
    howl.on('volume', () => (settings.preview.audio.volume = volume.setInternal(howl.volume())));
    howl.on('mute', () => {
        const res = howl.mute();
        if (typeof res === 'boolean') settings.preview.audio.muted = muted.setInternal(res);
    });
    howl.on('rate', () => {
        const res = howl.rate();
        if (typeof res === 'number')
            settings.preview.audio.playbackRate = playbackRate.setInternal(res);
    });
    howl.on('loaderror', () => (state.value = howl.state()));
    howl.on('loaderror', (_, err) => ((error.value = err), howl.unload()));
    howl.on('playerror', (_, err) => ((error.value = err), howl.unload()));
    onCleanup(() => howl.off());

    if (state.value == 'loaded') {
        loaded();
    } else {
        if (state.value == 'unloaded') howl.load();
        howl.once('load', loaded);
    }
    onCleanup(() => {
        howl.stop();
        howl.off();
    });

    node.value = (howl as any)._sounds[0]?._node;
});

const buffered = ref(0);

const updateBuffered = () => {
    if (!node.value) return;
    const ranges = node.value.buffered;
    const curTime = node.value.currentTime;
    let max = 0;
    for (var i = 0; i < ranges.length; i++) {
        if (ranges.start(i) > curTime) break;
        const end = ranges.end(i);
        if (end > max) max = end;
    }
    if (max !== buffered.value) buffered.value = max;
};
useEventListener(node, ['timeupdate', 'progress'], updateBuffered);

const controls = provideMediaControls({
    time: time,
    playing: playing,
    muted: muted,
    volume: volume,
    buffered: readonly(buffered),
    duration: shallowReadonly(duration),
    playbackRate,
    size: readonly(shallowRef(null)),
    loading: computed(() => state.value === 'loading'),
    error: shallowReadonly(error),
    node: shallowReadonly(node),
});

const meta = useMediaMeta(() => props.file);

useMediaSession(
    () => controls,
    () => props.file
);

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

const queryCache = useQueryCache();
// This preloads the next track when there are less than 10 seconds left (accounting for playback rate)
whenever(
    () =>
        settings.preview.audio.autoPlayNext &&
        playing.value &&
        duration.value - time.value < 10 * playbackRate.value,
    async () => {
        const nextItem = previewStore.nextPrevItems[1];
        if (!nextItem) return;
        try {
            const nextHowl = useHowl(nextItem);
            const howl = await queryCache.refresh(queryCache.ensure(nextHowl));
            howl.data?.load();
        } catch {}
        // Also try to load the image
        const imageUrls = useThumbnails(nextItem, true).value;
        const picture = document.createElement('picture');
        const createSrcset = (src: string, type: string) => {
            const elem = document.createElement('source');
            elem.srcset = src;
            elem.type = type;
            return elem;
        };
        const image = document.createElement('img');
        image.src = imageUrls.jpeg;
        picture.append(
            createSrcset(imageUrls.webp, 'image/webp'),
            createSrcset(imageUrls.jxl, 'image/jxl'),
            image
        );
        document.head.appendChild(picture);
        setTimeout(() => {
            picture.remove();
        }, 100);
    }
);
</script>

<template>
    <div class="card-wrapper">
        <div class="card" :class="{ fullscreen: isFullscreen, mini: !isFullscreen }">
            <AlbumArt :fullscreen="isFullscreen" :file />
            <div class="info">
                <h1 class="title" :id="titleId">{{ meta.title }}</h1>
                <h2 class="subtitle" v-if="meta.circle || meta.artist || meta.album">
                    <span v-if="meta.circle">{{ meta.circle }}</span>
                    <span class="sep" v-if="meta.circle && meta.artist"> // </span>
                    <span v-if="meta.artist">{{ meta.artist }}</span>
                    <span class="sep" v-if="(meta.artist || meta.circle) && meta.album"> - </span>
                    <span v-if="meta.album">{{ meta.album }}</span>
                </h2>
            </div>
        </div>
    </div>
</template>

<style scoped>
@reference "@/style.css";

.card-wrapper {
    @apply min-h-0 flex flex-1 items-center justify-center pointer-events-none;
}

.card {
    @apply grid place-self-center;

    .info {
        @apply mb-2;
        .title {
            @apply text-lg;
        }
        .subtitle {
            @apply text-card-foreground/70;
            .sep {
                @apply text-card-foreground/50 font-thin;
            }
        }
    }

    &.fullscreen {
        @apply *:pointer-events-auto w-full h-full p-10 gap-10;
        grid-template-columns: 3fr 2fr;

        .info {
            @apply text-center flex flex-col justify-center mb-40;
            .title {
                @apply text-6xl mb-10;
            }
            .subtitle {
                @apply text-2xl;
            }
        }
    }
    &.mini {
        @apply *:pointer-events-auto min-h-0;
        @apply rounded-xl focus-within:ring-1 focus-within:ring-ring/50 relative min-w-0 shrink-0 border bg-card text-card-foreground gap-2 p-2 pt-4 px-4 text-sm w-full max-w-178 max-h-full;
        grid-template-rows: 1fr max-content;
        max-height: min(48rem, 100%);
    }
}
</style>
