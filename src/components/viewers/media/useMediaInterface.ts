import type { InjectionKey, MaybeRefOrGetter, ShallowRef } from 'vue';

import { useQueryCache } from '@pinia/colada';
import { computedAsync, watchImmediate, watchThrottled } from '@vueuse/core';
import {
    computed,
    inject,
    markRaw,
    onBeforeUnmount,
    onMounted,
    onScopeDispose,
    provide,
    shallowRef,
    toRef,
    watchEffect,
} from 'vue';

import type { AnyDirectoryEntry, FileEntry } from '@/lib/interop';

import { API, getApiUrl } from '@/lib/api';
import { usePreview } from '@/stores/usePreview';

export interface MediaControlsInterface {
    time: ShallowRef<number>;
    duration: ShallowRef<number>;
    playing: ShallowRef<boolean>;
    muted: ShallowRef<boolean>;
    volume: ShallowRef<number>;
    playbackRate: ShallowRef<number>;
    size: Readonly<ShallowRef<readonly [number, number] | null>>;
    buffered: Readonly<ShallowRef<number>>;
    buffering: Readonly<ShallowRef<boolean>>;
    loading: Readonly<ShallowRef<boolean>>;
    error: Readonly<ShallowRef<boolean>>;
    node: Readonly<ShallowRef<HTMLVideoElement | HTMLAudioElement | HTMLImageElement | null>>;
    fastSeek?: (time: number) => void;
}

const ROOT_MEDIA_VIEWER: InjectionKey<ShallowRef<MediaControlsInterface | null>> = Symbol();

export const provideMediaViewerRoot = () => {
    const controls = shallowRef<MediaControlsInterface | null>(null);
    provide(ROOT_MEDIA_VIEWER, controls);
    return controls;
};

export const provideMediaControls = (controls: MediaControlsInterface) => {
    const root = inject(ROOT_MEDIA_VIEWER);
    if (!root) throw new Error('No media viewer root found');
    root.value = controls;
    onScopeDispose(() => (root.value = null));
    return controls;
};

export const useMediaControls = () => {
    const root = inject(ROOT_MEDIA_VIEWER);
    if (!root) throw new Error('No media viewer root found');
    return root;
};

const stringOrUndefined = (v: any) =>
    typeof v === 'string' || !!v
        ? v
        : typeof v === 'number' && !Number.isNaN(v)
          ? v.toString()
          : undefined;
const isValidNum = (v: number | null | undefined) =>
    v != null && Number.isNaN(v) && Number.isFinite(v);

export function useMediaMeta(f: MaybeRefOrGetter<FileEntry>) {
    const file = toRef(markRaw(f));
    const queryCache = useQueryCache();
    const originalEntry = computedAsync<AnyDirectoryEntry | undefined>(async () => {
        const entries =
            queryCache.getQueryData(API.getListDirectoryQuery(file.value.fullPath.slice(0, -1)).key)
                ?.entries ??
            (await queryCache
                .refresh(
                    queryCache.ensure(API.getListDirectoryQuery(file.value.fullPath.slice(0, -1)))
                )
                .then((v) => v.data?.entries)) ??
            [];

        return entries.find((v) => v.name === file.value.name);
    });
    const tags = computed(() => originalEntry.value?.tags ?? file.value.tags);

    return computed(() => {
        const circle = stringOrUndefined(tags.value.get('circle'));
        const artist = stringOrUndefined(tags.value.get('artist'));
        return {
            title: stringOrUndefined(tags.value.get('title')) ?? file.value.name,
            artist,
            circle: stringOrUndefined(circle !== artist ? circle : undefined),
            album: stringOrUndefined(tags.value.get('album')),
        };
    });
}

export function useMediaSession(
    c: MaybeRefOrGetter<MediaControlsInterface>,
    f: MaybeRefOrGetter<FileEntry>
) {
    const controls = toRef(markRaw(c));
    const file = toRef(markRaw(f));

    const meta = useMediaMeta(file);

    const getArtwork = (th: string, type: string) => ({
        src: getApiUrl(file.value.fullPath, { th, cache: '' }),
        type,
    });
    const previewStore = usePreview();

    const isMounted = shallowRef(false);

    onMounted(async () => {
        if (!('mediaSession' in navigator)) return;
        const mediaSession = navigator.mediaSession;
        isMounted.value = true;

        watchEffect(() => {
            mediaSession.metadata = new MediaMetadata({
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

        mediaSession.setActionHandler('play', () => (controls.value.playing.value = true));
        mediaSession.setActionHandler('pause', () => (controls.value.playing.value = false));
        mediaSession.setActionHandler('seekbackward', () => (controls.value.time.value -= 10));
        mediaSession.setActionHandler('seekforward', () => (controls.value.time.value += 10));
        mediaSession.setActionHandler(
            'seekto',
            (v) => v.seekTime != null && (controls.value.time.value = v.seekTime)
        );

        const prevTrackFn = () => {
            if (controls.value.time.value < 5) {
                void previewStore.gotoSiblingMedia(0);
            } else {
                controls.value.time.value = 0;
            }
        };
        watchImmediate(
            () => !!previewStore.nextPrevItems[0],
            (v) => mediaSession.setActionHandler('previoustrack', v ? prevTrackFn : null)
        );
        watchImmediate(
            () => !!previewStore.nextPrevItems[1],
            (v) =>
                mediaSession.setActionHandler(
                    'nexttrack',
                    v ? () => previewStore.gotoSiblingMedia(1) : null
                )
        );

        watchEffect(
            () => (mediaSession.playbackState = controls.value.playing.value ? 'playing' : 'paused')
        );

        watchThrottled(
            () =>
                [
                    controls.value.duration.value,
                    controls.value.playbackRate.value,
                    controls.value.time.value,
                ] as const,
            ([dur, rate, pos]) =>
                // Could be called after unmount due to throttle
                isMounted.value &&
                isValidNum(dur) &&
                isValidNum(pos) &&
                mediaSession.setPositionState({
                    duration: dur,
                    playbackRate: rate,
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
        navigator.mediaSession.setActionHandler('previoustrack', null);
        navigator.mediaSession.setActionHandler('nexttrack', null);
        navigator.mediaSession.setPositionState();
    });
}
