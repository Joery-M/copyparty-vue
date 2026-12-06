<script setup lang="ts">
import type { ComponentInstance } from 'vue';

import { Fullscreen, RotateCcw, RotateCw, ZoomIn, ZoomOut } from '@lucide/vue';

import Tooltip from '@/components/Tooltip.vue';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { useMediaViewer } from '@/components/viewers/MediaViewer.vue';

import type ZoomableComponent from './ZoomableComponent.vue';

defineProps<{ zoomable: ComponentInstance<typeof ZoomableComponent> }>();

const mediaViewerState = useMediaViewer();
</script>

<template>
    <ButtonGroup>
        <Tooltip :content="$t('viewer.media.zoom.in') + ' (+)'">
            <Button
                @click="zoomable.zoom(zoomable.zoomInFactor)"
                @keydown.space.prevent
                @keydown.enter.prevent
                variant="accent"
                size="icon-lg"
                shortcut="+"
                :aria-label="$t('viewer.media.zoom.in')"
                :disabled="zoomable.isTooLarge || mediaViewerState.controlsDisabled.value"
            >
                <ZoomIn />
            </Button>
        </Tooltip>
        <Tooltip :content="$t('viewer.media.zoom.to', { perc: 100 }) + ' (1)'">
            <Button
                @click="
                    zoomable.clickedZoom();
                    zoomable.zoomedMediaSize = zoomable.mediaSize;
                "
                @keydown.space.prevent
                @keydown.enter.prevent
                variant="accent"
                size="lg"
                class="text-base"
                shortcut="1"
                :aria-label="$t('viewer.media.zoom.to', { perc: 100 })"
                :disabled="mediaViewerState.controlsDisabled.value"
            >
                {{
                    zoomable.enableZoomToFit
                        ? $t('viewer.media.zoom.fit_perc')
                        : $n(zoomable.zoomFactor, { style: 'percent' })
                }}
            </Button>
        </Tooltip>
        <Tooltip :content="$t('viewer.media.zoom.fit') + ' (0)'">
            <Button
                @click="zoomable.resetZoom()"
                @keydown.space.prevent
                @keydown.enter.prevent
                variant="accent"
                size="icon-lg"
                shortcut="0"
                :aria-label="$t('viewer.media.zoom.fit')"
                :disabled="mediaViewerState.controlsDisabled.value"
            >
                <Fullscreen />
            </Button>
        </Tooltip>
        <Tooltip :content="$t('viewer.media.zoom.out') + ' (-)'">
            <Button
                @click="
                    zoomable.clickedZoom();
                    zoomable.zoom(zoomable.zoomOutFactor);
                "
                @keydown.space.prevent
                @keydown.enter.prevent
                :disabled="
                    zoomable.smallestMediaAxis < 5 || mediaViewerState.controlsDisabled.value
                "
                variant="accent"
                size="icon-lg"
                aria-keyshortcuts="-"
                :aria-label="$t('viewer.media.zoom.out')"
            >
                <ZoomOut />
            </Button>
        </Tooltip>
    </ButtonGroup>
    <ButtonGroup>
        <Tooltip :content="$t('viewer.media.rotate_ccw') + ' (Shift + R)'">
            <Button
                @click="
                    zoomable.clickedRotation();
                    zoomable.rotation--;
                "
                @keydown.space.prevent
                @keydown.enter.prevent
                variant="accent"
                size="icon-lg"
                shortcut="Shift+R"
                :aria-label="$t('viewer.media.rotate_ccw')"
                :disabled="mediaViewerState.controlsDisabled.value"
            >
                <RotateCcw />
            </Button>
        </Tooltip>
        <Tooltip :content="$t('viewer.media.rotate_cw') + ' (R)'">
            <Button
                @click="
                    zoomable.clickedRotation();
                    zoomable.rotation++;
                "
                @keydown.space.prevent
                @keydown.enter.prevent
                variant="accent"
                size="icon-lg"
                :aria-label="$t('viewer.media.rotate_cw')"
                :disabled="mediaViewerState.controlsDisabled.value"
            >
                <RotateCw />
            </Button>
        </Tooltip>
    </ButtonGroup>
</template>
