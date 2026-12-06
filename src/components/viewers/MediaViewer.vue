<script setup lang="ts">
import type { ComponentInstance, ComponentPublicInstance } from 'vue';

import { ChevronLeft, ChevronRight, Loader2, Maximize, Minimize, PaintBucket } from '@lucide/vue';
import {
    refDebounced,
    useElementBounding,
    useElementHover,
    useFullscreen,
    useIdle,
    useKeyModifier,
    whenever,
} from '@vueuse/core';
import { computed, ref, useId, useTemplateRef, watch } from 'vue';

import type { FileEntry } from '@/lib/interop';

import ImagePixelated from '@/assets/image-pixelated.svg?raw';
import ImageSmooth from '@/assets/image-smooth.svg?raw';
import Tooltip from '@/components/Tooltip.vue';
import AudioButtons from '@/components/viewers/media/audio/AudioButtons.vue';
import AudioViewer from '@/components/viewers/media/audio/AudioViewer.vue';
import ImageViewer from '@/components/viewers/media/image/ImageViewer.vue';
import PlaybackControls from '@/components/viewers/media/PlaybackControls.vue';
import PlaybackSpeedButton from '@/components/viewers/media/PlaybackSpeedButton.vue';
import { provideMediaViewerRoot } from '@/components/viewers/media/useMediaInterface.ts';
import VideoViewer from '@/components/viewers/media/video/VideoViewer.vue';
import ZoomableComponent from '@/components/viewers/media/ZoomableComponent.vue';
import ZoomControls from '@/components/viewers/media/ZoomControls.vue';
import { useLoadingState } from '@/lib/api';
import { FileClassification } from '@/lib/classifyExt';
import { useShortcut } from '@/lib/keyboard.ts';
import { usePreview } from '@/stores/usePreview.ts';
import { useSettings } from '@/stores/useSettings';

import DialogFooter from '../ui/dialog/DialogFooter.vue';

import { Button } from '@shadcn/button';
import { ButtonGroup } from '@shadcn/button-group';
import { Select, SelectContent, SelectGroup, SelectItem } from '@shadcn/select';

const props = defineProps<{ file: FileEntry }>();

const settings = useSettings();
const previewStore = usePreview();
const wrapperId = useId();

const backgroundClass = computed(() => {
    if (isLoading.value) return {};

    switch (settings.preview.bgType) {
        case 'black':
            return { 'bg-black': true };
        case 'white':
            return { 'bg-white': true };
        case 'transparent':
            return { 'bg-transparent': true };
        default:
            return {};
    }
});

const backgroundTypeButton = useTemplateRef('backgroundTypeButton');
const backgroundTypeSelectOpen = ref(false);

const mediaElem =
    useTemplateRef<ComponentInstance<typeof ImageViewer | typeof VideoViewer | typeof AudioViewer>>(
        'media'
    );

const mediaInterface = provideMediaViewerRoot();

const isLoading = computed(() => !mediaInterface.value || !!mediaInterface.value.loading.value);
const isError = computed(() => !!mediaInterface.value?.error.value);
const isLoadingDebounced = useLoadingState(isLoading);
const isHoldingShift = useKeyModifier('Shift');

// Restart the loading timer
watch(
    () => props.file,
    () => isLoadingDebounced.restart()
);

const controlsElem = useTemplateRef('controls');
const controlsBounds = useElementBounding(controlsElem);

const playbackControlsElem = useTemplateRef<ComponentPublicInstance<
    typeof PlaybackControls
> | null>('playbackControls');
const playbackControlsBounds = useElementBounding(playbackControlsElem);

const wrapperElem = useTemplateRef('wrapper');
const fullscreenElement = useFullscreen(wrapperElem);

const mediaBounds = useElementBounding(mediaElem);

const zoomable = useTemplateRef('zoomable');

const isOverlappingControls = refDebounced(
    computed(
        () =>
            !!zoomable.value &&
            !isLoading.value &&
            mediaBounds.top.value <= controlsBounds.bottom.value
    ),
    50
);
const isOverlappingPlaybackControls = refDebounced(
    computed(
        () =>
            !!zoomable.value &&
            !isLoading.value &&
            mediaBounds.bottom.value >= playbackControlsBounds.top.value
    ),
    50
);

const isIdle = useIdle(1500, {
    events: ['mousemove', 'resize', 'keydown', 'touchstart', 'wheel'],
});
const isCursorInsideWrapper = useElementHover(wrapperElem, { delayLeave: 250 });
const isCursorInside = computed(
    () => isCursorInsideWrapper.value || backgroundTypeSelectOpen.value
);
whenever(
    () => isOverlappingControls.value || isOverlappingPlaybackControls.value,
    () => isIdle.reset()
);

const hideControls = computed(
    () => isOverlappingControls.value && (isIdle.idle.value || !isCursorInside.value)
);
const hidePlaybackControls = computed(
    () =>
        !!playbackControlsElem.value &&
        isOverlappingPlaybackControls.value &&
        (isIdle.idle.value || !isCursorInside.value)
);

// Acts as if we opened another tooltip
whenever(hideControls, () => document.dispatchEvent(new CustomEvent('tooltip.open')));

useShortcut(['f'], () => fullscreenElement.toggle());
useShortcut(['p'], () => (settings.preview.pixelated = !settings.preview.pixelated));
useShortcut(['b'], () => (backgroundTypeSelectOpen.value = true));

useShortcut(['p'], () => previewStore.gotoSiblingMedia(0));
useShortcut(['n'], () => previewStore.gotoSiblingMedia(1));
</script>

<template>
    <div
        class="wrapper"
        ref="wrapper"
        :id="wrapperId"
        :class="{
            isFullScreen: fullscreenElement.isFullscreen.value,
            hideCursor: isIdle.idle.value,
        }"
    >
        <DialogFooter
            ref="controls"
            :class="{ hide: hideControls, overlap: isOverlappingControls }"
            class="flex-row sm:flex-row flex-wrap sm:justify-center max-w-full"
        >
            <ButtonGroup>
                <Tooltip :content="$t('viewer.media.prev') + ' (P)'">
                    <Button
                        variant="accent"
                        size="icon-lg"
                        :disabled="!previewStore.nextPrevItems[0]"
                        shortcut="p"
                        @click="previewStore.gotoSiblingMedia(0)"
                        @keydown.space.prevent
                        @keydown.enter.prevent
                    >
                        <ChevronLeft />
                    </Button>
                </Tooltip>
            </ButtonGroup>
            <ButtonGroup
                v-if="
                    file.classification === FileClassification.RasterImage ||
                    file.classification === FileClassification.VectorImage ||
                    file.classification === FileClassification.Video
                "
            >
                <Tooltip :content="$t('viewer.media.background') + ' (B)'">
                    <Button
                        @click="backgroundTypeSelectOpen = true"
                        variant="accent"
                        ref="backgroundTypeButton"
                        size="icon-lg"
                        :aria-label="$t('viewer.media.background')"
                        @keydown.space.prevent
                        @keydown.enter.prevent
                    >
                        <PaintBucket />
                    </Button>
                </Tooltip>
                <Tooltip
                    v-if="
                        file.classification === FileClassification.RasterImage ||
                        file.classification === FileClassification.VectorImage
                    "
                    :content="$t('viewer.media.smoothing')"
                >
                    <Button
                        @click="settings.preview.pixelated = !settings.preview.pixelated"
                        variant="accent"
                        size="icon-lg"
                        :aria-label="$t('viewer.media.smoothing')"
                        @keydown.space.prevent
                        @keydown.enter.prevent
                    >
                        <div
                            v-html="settings.preview.pixelated ? ImagePixelated : ImageSmooth"
                        ></div>
                    </Button>
                </Tooltip>
                <Tooltip
                    :content="
                        fullscreenElement.isFullscreen.value
                            ? $t('viewer.media.fullscreen_exit')
                            : $t('viewer.media.fullscreen_enter')
                    "
                >
                    <Button
                        @click="fullscreenElement.toggle()"
                        @keydown.space.prevent
                        @keydown.enter.prevent
                        variant="accent"
                        size="icon-lg"
                        :aria-label="
                            fullscreenElement.isFullscreen.value
                                ? $t('viewer.media.fullscreen_exit')
                                : $t('viewer.media.fullscreen_enter')
                        "
                    >
                        <Minimize v-if="fullscreenElement.isFullscreen.value" />
                        <Maximize v-else />
                    </Button>
                </Tooltip>
                <PlaybackSpeedButton
                    v-if="file.classification === FileClassification.Video"
                    :wrapper-id
                    :disabled="isLoading || isError"
                />
            </ButtonGroup>
            <ButtonGroup v-if="file.classification === FileClassification.Audio">
                <AudioButtons :disabled="isLoading || isError" :wrapper-id />
                <PlaybackSpeedButton :disabled="isLoading || isError" :wrapper-id />
            </ButtonGroup>
            <ZoomControls v-if="zoomable" :zoomable :disabled="isLoading || isError" />
            <ButtonGroup>
                <Tooltip :content="$t('viewer.media.next') + ' (N)'">
                    <Button
                        variant="accent"
                        size="icon-lg"
                        :disabled="!previewStore.nextPrevItems[1]"
                        shortcut="n"
                        @click="previewStore.gotoSiblingMedia(1)"
                        @keydown.space.prevent
                        @keydown.enter.prevent
                    >
                        <ChevronRight />
                    </Button>
                </Tooltip>
            </ButtonGroup>
        </DialogFooter>
        <!-- Background color select -->
        <Select v-model="settings.preview.bgType" v-model:open="backgroundTypeSelectOpen">
            <SelectContent position="popper" :reference="backgroundTypeButton?.$el">
                <SelectGroup>
                    <SelectItem value="transparent"> Transparent </SelectItem>
                    <SelectItem value="black"> Black </SelectItem>
                    <SelectItem value="white"> White </SelectItem>
                    <SelectItem value="grid"> Grid </SelectItem>
                </SelectGroup>
            </SelectContent>
        </Select>

        <div v-if="isLoadingDebounced" class="size-full flex items-center justify-center">
            <Loader2 class="animate-spin" :size="48" />
        </div>
        <div v-if="isError" class="size-full flex items-center justify-center">
            <p class="error-message">{{ $t('viewer.error') }}</p>
        </div>
        <template
            v-else-if="
                file.classification === FileClassification.RasterImage ||
                file.classification === FileClassification.VectorImage ||
                file.classification === FileClassification.Video
            "
        >
            <!-- This is a spacer for when we're in fullscreen -->
            <div v-if="fullscreenElement.isFullscreen.value" class="flex-1"></div>
            <ZoomableComponent
                v-slot="attrs"
                :raw-media-size="mediaInterface?.size.value"
                :is-loading="isLoading"
                ref="zoomable"
                class="zoom-container"
            >
                <div
                    v-if="settings.preview.bgType === 'grid' && !isLoading"
                    class="background-grid"
                    v-bind="fullscreenElement.isFullscreen.value ? { class: 'fullscreen' } : attrs"
                />
                <ImageViewer
                    ref="media"
                    v-if="
                        file.classification === FileClassification.RasterImage ||
                        file.classification === FileClassification.VectorImage
                    "
                    v-show="!isLoading"
                    v-bind="attrs"
                    :file
                    :style="{ cursor: isHoldingShift ? 'zoom-out' : 'zoom-in' }"
                    :class="[backgroundClass, 'media']"
                    @click="
                        zoomable?.zoom(
                            isHoldingShift ? zoomable.zoomOutFactor : zoomable.zoomInFactor
                        )
                    "
                />
                <VideoViewer
                    ref="media"
                    v-else-if="file.classification === FileClassification.Video"
                    v-show="!isLoading"
                    v-bind="attrs"
                    :file
                    :class="[backgroundClass, 'media']"
                    @dblclick="fullscreenElement.toggle()"
                />
            </ZoomableComponent>
        </template>
        <AudioViewer
            ref="media"
            v-else-if="file.classification === FileClassification.Audio"
            v-show="!isLoadingDebounced"
            class="pointer-events-auto"
            :file
            :is-fullscreen="fullscreenElement.isFullscreen.value"
        />
        <PlaybackControls
            ref="playbackControls"
            v-if="
                !isLoadingDebounced &&
                mediaInterface &&
                (file.classification === FileClassification.Video ||
                    file.classification === FileClassification.Audio)
            "
            :media="mediaInterface"
            :class="{ hide: hidePlaybackControls, overlap: isOverlappingPlaybackControls }"
            :file
            :hide="hidePlaybackControls"
            :wrapper-id
        />
    </div>
</template>

<style scoped>
@reference "@/style.css";

.wrapper {
    @apply flex flex-col size-full pointer-events-none gap-5;
    --viewer-margin-top: env(safe-area-inset-top);
    --viewer-margin-bottom: env(safe-area-inset-bottom);

    &.isFullScreen {
        @apply pointer-events-auto;
    }
}

[data-slot='dialog-footer'] > * {
    --spacing: 0.3rem;
}

@media (height < 20rem) {
    .wrapper {
        @apply gap-2;
    }
    [data-slot='dialog-footer'] > * {
        --spacing: 0.25rem;
    }
}

.zoom-container {
    @apply self-center justify-self-center size-full flex-1 relative;
    margin-top: var(--viewer-margin-top);
    margin-bottom: var(--viewer-margin-bottom);

    .background-grid {
        position: absolute;
        background-image: url('@/assets/transparency.png');
        background-size: 10px 10px;
        image-rendering: crisp-edges;
        &.fullscreen {
            left: 0;
            top: 0;
            width: 100lvw;
            height: 100lvh;
        }
    }

    /* Pass through to background and close dialog */
    pointer-events: none !important;
    .media {
        pointer-events: auto;
        position: absolute;
        max-width: none;
        max-height: none;

        will-change: transform, top, left;
    }
}
.wrapper {
    &.isFullScreen {
        @apply p-5;
        .zoom-container {
            @apply m-0 absolute left-0 top-0 w-lvw h-lvh;
        }
    }
    &.hideCursor .media,
    &.hideCursor.isFullScreen .card-wrapper {
        cursor: none !important;
    }
}

[data-slot='dialog-footer'] {
    @apply sm:justify-center pointer-events-none! *:pointer-events-auto z-10 h-8 opacity-100;
    top: calc(var(--viewer-margin-top) - calc(var(--spacing) * 8));

    > ::v-deep [data-slot='button-group'] {
        @apply transition-[opacity,filter] opacity-100;
    }

    &.hide > ::v-deep [data-slot='button-group'] {
        @apply opacity-0;
        & * {
            @apply cursor-none;
        }
    }

    &.overlap > [data-slot='button-group'] {
        filter: drop-shadow(0 4px 9px rgb(0 0 0 / 0.6));
    }
}
.vid-controls {
    @apply opacity-100 z-10 transition-[opacity,box-shadow];
    &.hide {
        @apply opacity-0;
        /* Idk why the & is required */
        & * {
            @apply cursor-none;
        }
    }
    &.overlap {
        box-shadow: 0 4px 9px rgb(0 0 0 / 0.6);
    }
}

.error-message {
    @apply font-bold text-accent dark:text-accent-foreground text-shadow-lg text-shadow-black/60 text-lg text-center whitespace-pre-line;
}
</style>
