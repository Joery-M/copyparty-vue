<script lang="ts" setup>
import type { ShallowRef } from 'vue';

import { Music4 } from '@lucide/vue';
import { useQueryCache } from '@pinia/colada';
import { computedAsync, computedWithControl, watchThrottled, whenever } from '@vueuse/core';
import { Howl } from 'howler';
import {
    computed,
    onBeforeUnmount,
    onMounted,
    readonly,
    ref,
    shallowRef,
    useId,
    watchEffect,
} from 'vue';

import type { AnyDirectoryEntry, FileEntry } from '@/lib/interop';

import AudioControls from '@/components/viewers/AudioControls.vue';
import { API, getApiUrl } from '@/lib/api';
import { useSettings } from '@/stores/useSettings';

const props = defineProps<{ file: FileEntry }>();

const queryCache = useQueryCache();
const settings = useSettings();

const wrapperId = useId();

const mediaUrls = computed(() => ({
    src: [
        getApiUrl(props.file.fullPath, { raw: '' }),
        getApiUrl(props.file.fullPath, { th: 'opus' }),
        getApiUrl(props.file.fullPath, { th: 'mp3' }),
        getApiUrl(props.file.fullPath, { th: 'wav' }),
    ],
    format: [props.file.extension?.replace(/^\./, '') ?? '', 'opus', 'mp3', 'wav'],
}));

export interface Player {
    howl: Howl;
    node: HTMLAudioElement;
    playing: Readonly<ShallowRef<boolean>>;
    volume: Readonly<ShallowRef<number>>;
    muted: Readonly<ShallowRef<boolean>>;
    duration: Readonly<ShallowRef<number>>;
    time: Readonly<ShallowRef<number>>;
    seek: (time: number) => void;
    play: () => void;
    pause: () => void;
    stop: () => void;
    toggleMute: () => void;
    destroy: () => void;
}

const player = computedWithControl<Player>(mediaUrls, (h) => {
    h?.destroy();

    const howl = new Howl({
        ...mediaUrls.value,
        html5: true,
        preload: 'metadata',
        autoplay: true,
    });
    const playing = shallowRef(howl.playing());
    const volume = shallowRef(settings.preview.audio.volume);
    const muted = shallowRef(settings.preview.audio.muted);
    howl.volume(volume.value);
    howl.mute(muted.value);
    const duration = shallowRef(0);
    const time = shallowRef(0);

    howl.on('play', () => ((playing.value = true), updateTime()));
    howl.on('pause', () => ((playing.value = false), updateTime()));
    howl.on('stop', () => ((playing.value = false), updateTime()));
    howl.on('end', () => {
        playing.value = false;
        if (updateLoop) cancelAnimationFrame(updateLoop);
        time.value = duration.value;
    });
    howl.on('volume', () => (settings.preview.audio.volume = volume.value = howl.volume()));
    howl.on('mute', () => (settings.preview.audio.muted = muted.value = howl.mute()));
    howl.on('load', () => (duration.value = howl.duration()));

    let updateLoop: number | null;
    const updateTime = () => {
        if (!playing.value) return;
        updateLoop = requestAnimationFrame(updateTime);
        time.value = Math.round(howl.seek() * 1000) / 1000;
    };

    const node: HTMLAudioElement = (howl as any)._sounds[0]?._node;

    return <Player>{
        howl,
        node,
        playing: readonly(playing),
        volume: readonly(volume),
        muted: readonly(muted),
        duration: readonly(duration),
        time: readonly(time),

        seek: (t) => howl.seek(t) && (time.value = t),
        play: () => !howl.playing() && howl.play(),
        pause: () => howl.playing() && howl.pause(),
        stop: () => howl.stop(),
        toggleMute: () => howl.mute(!muted.value),
        destroy: () => {
            howl.unload();
            if (updateLoop) cancelAnimationFrame(updateLoop);
        },
    };
});
onMounted(() => whenever(player, () => player.value.play(), { once: true }));

onBeforeUnmount(() => {
    player.value.destroy();
});

const imageUrls = computed(() => ({
    webp: getApiUrl(props.file.fullPath, { th: 'wf3', no_fallback: '', cache: '' }),
    jxl: getApiUrl(props.file.fullPath, { th: 'xf3', no_fallback: '', cache: '' }),
    jpeg: getApiUrl(props.file.fullPath, { th: 'jf3', no_fallback: '', cache: '' }),
}));
const hasArtLoaded = ref(false);

const originalEntry = computedAsync(() =>
    queryCache
        .refresh(queryCache.ensure(API.getListDirectoryQuery(props.file.fullPath.slice(0, -1))))
        .then(
            (r) =>
                r.data?.entries.find((v) => v.name === props.file.name) as
                    | AnyDirectoryEntry
                    | undefined
        )
);

const tags = computed(() => originalEntry.value?.tags ?? props.file.tags);

const meta = computed(() => {
    const circle = stringOrUndefined(tags.value.get('circle'));
    const artist = stringOrUndefined(tags.value.get('artist'));
    return {
        title: stringOrUndefined(tags.value.get('title')) ?? props.file.name,
        artist,
        circle: stringOrUndefined(circle !== artist ? circle : undefined),
        album: stringOrUndefined(tags.value.get('album')),
    };
});

// MediaSession

const isMounted = ref(false);

const stringOrUndefined = (v: any) => (typeof v === 'string' && !!v ? v : undefined);
const isValidNum = (v: number) => !Number.isNaN(Number(v)) && Number.isFinite(v);
const getArtwork = (th: string, type: string) => ({
    src: getApiUrl(props.file.fullPath, { th, cache: '' }),
    type,
});

onMounted(async () => {
    if (!('mediaSession' in navigator)) return;
    isMounted.value = true;

    watchEffect(() => {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: meta.value.title,
            album: meta.value.album,
            artist: meta.value.circle
                ? `${meta.value.circle} // ${meta.value.artist}`
                : meta.value.artist,
            artwork: [
                getArtwork('w', 'image/webp'),
                getArtwork('x', 'image/jxl'),
                getArtwork('j', 'image/jpeg'),
            ],
        });
    });

    navigator.mediaSession.setActionHandler('play', () => player.value.play());
    navigator.mediaSession.setActionHandler('pause', () => player.value.pause());
    navigator.mediaSession.setActionHandler('stop', () => player.value.stop());
    navigator.mediaSession.setActionHandler('seekbackward', () =>
        player.value.seek(player.value.time.value - 10)
    );
    navigator.mediaSession.setActionHandler('seekforward', () =>
        player.value.seek(player.value.time.value - 10)
    );
    navigator.mediaSession.setActionHandler(
        'seekto',
        (v) => v.seekTime != null && player.value.seek(v.seekTime)
    );

    watchEffect(
        () =>
            (navigator.mediaSession.playbackState = player.value.playing.value
                ? 'playing'
                : 'paused')
    );

    watchThrottled(
        () => [player.value.duration.value, player.value.time.value] as const,
        ([dur, pos]) =>
            // Could be called after unmount due to throttle
            isMounted.value &&
            isValidNum(dur) &&
            isValidNum(pos) &&
            navigator.mediaSession.setPositionState({
                duration: dur,
                position: Math.min(dur, pos),
            }),
        { throttle: 500 }
    );
});

onBeforeUnmount(() => {
    if (!('mediaSession' in navigator)) return;
    isMounted.value = false;
    navigator.mediaSession.metadata = null;
    navigator.mediaSession.playbackState = 'none';
    navigator.mediaSession.setActionHandler('play', null);
    navigator.mediaSession.setActionHandler('pause', null);
    navigator.mediaSession.setActionHandler('stop', null);
    navigator.mediaSession.setActionHandler('seekbackward', null);
    navigator.mediaSession.setActionHandler('seekforward', null);
    navigator.mediaSession.setActionHandler('seekto', null);
    navigator.mediaSession.setPositionState();
});
</script>

<template>
    <div class="wrapper" :id="wrapperId">
        <section>
            <div class="card">
                <div class="albumArt">
                    <picture
                        :aria-hidden="!hasArtLoaded"
                        :style="{
                            opacity: !hasArtLoaded ? 0 : 1,
                        }"
                    >
                        <source :srcset="imageUrls.webp" type="image/webp" />
                        <source :srcset="imageUrls.jxl" type="image/jxl" />
                        <img
                            :src="imageUrls.jpeg"
                            aria-labelledby="filename"
                            loading="lazy"
                            fetchpriority="low"
                            @load="hasArtLoaded = true"
                        />
                    </picture>
                    <div
                        class="fallback"
                        role="image"
                        aria-labelledby="filename"
                        :style="{
                            opacity: hasArtLoaded ? 0 : 1,
                        }"
                        :aria-hidden="hasArtLoaded"
                    >
                        <Music4 size="96" />
                    </div>
                </div>
                <div class="info">
                    <h1 class="title">
                        {{ tags.get('title') || file.name }}
                    </h1>
                    <h2 class="subtitle" v-if="meta.circle || meta.artist || meta.album">
                        <span v-if="meta.circle">{{ meta.circle }}</span>
                        <span class="sep" v-if="meta.circle && meta.artist"> // </span>
                        <span v-if="meta.artist">{{ meta.artist }}</span>
                        <span class="sep" v-if="(meta.artist || meta.circle) && meta.album">
                            -
                        </span>
                        <span v-if="meta.album">{{ meta.album }}</span>
                    </h2>
                </div>
            </div>
        </section>
        <div class="controls">
            <AudioControls :file="file ?? originalEntry" :player :wrapperId />
        </div>
    </div>
</template>

<style scoped>
@reference "@/style.css";

.albumArt {
    @apply relative rounded-md overflow-hidden w-full min-w-48 min-h-48 aspect-square;

    .fallback {
        @apply absolute left-0 top-0 size-full grid place-items-center transition-opacity bg-sidebar-accent;
        > p {
            @apply text-center text-accent-foreground text-2xl font-mono select-none;
        }
    }

    img {
        @apply size-full object-contain bg-black;
    }
}

.wrapper {
    @apply flex flex-col size-full pointer-events-none gap-5 justify-center items-center;
    section {
        @apply flex-1 grid place-items-center;
        .card {
            @apply *:pointer-events-auto;
            @apply rounded-xl focus-within:ring-1 focus-within:ring-ring/50 relative flex max-w-full min-w-0 shrink-0 flex-wrap border bg-card text-card-foreground transition-colors gap-2 p-2 pt-4 px-4 text-sm w-md flex-col;

            .info {
                @apply mb-2;
                .title {
                    @apply text-lg;
                }
                .subtitle {
                    @apply text-card-foreground/70 font-semibold;
                    .sep {
                        @apply text-card-foreground/50 font-normal;
                    }
                }
            }
        }
    }
    .controls {
        @apply *:pointer-events-auto w-full;
    }
}
</style>
