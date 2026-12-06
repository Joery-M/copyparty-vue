<script setup lang="ts">
import { Gauge } from '@lucide/vue';
import { useTimeout, whenever } from '@vueuse/core';
import { shallowRef, useTemplateRef, watch, watchEffect } from 'vue';

import Tooltip from '@/components/Tooltip.vue';
import { Button } from '@/components/ui/button';
import { HoverCard, HoverCardContent } from '@/components/ui/hover-card';
import { Slider } from '@/components/ui/slider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useMediaControls } from '@/components/viewers/media/useMediaInterface';
import { useMediaViewer } from '@/components/viewers/MediaViewer.vue';
import { linkedRef } from '@/lib/utils';

const panelOpen = shallowRef(false);
const button = useTemplateRef('speed-button');

const media = useMediaControls();
const mediaViewerState = useMediaViewer();

const hideValue = useTimeout(1000, { immediate: false, controls: true });

// Don't show when media becomes available
let hasMedia = false;
watchEffect(() => (hasMedia = !!media.value), { flush: 'post' });
watch(
    () => media.value?.playbackRate.value,
    () => hasMedia && !panelOpen.value && hideValue.start()
);
const showValue = linkedRef(() => !hideValue.ready.value && !panelOpen.value);

whenever(mediaViewerState.hideControls, () => (panelOpen.value = false));
</script>

<template>
    <Tooltip :content="$t('viewer.media.speed')">
        <Button
            ref="speed-button"
            @click="panelOpen = true"
            @keydown.space.prevent
            @keydown.enter.prevent
            variant="accent"
            size="icon-lg"
            :aria-label="$t('viewer.media.speed')"
            :disabled="mediaViewerState.controlsDisabled.value"
            class="relative"
        >
            <Gauge />
            <Tooltip
                :content="$t('viewer.media.x_speed', [$n(media?.playbackRate.value ?? 0)])"
                v-model:open="showValue"
            >
                <div id="tooltipTarget"></div>
            </Tooltip>
        </Button>
    </Tooltip>
    <HoverCard v-model:open="panelOpen" v-if="media">
        <HoverCardContent :teleport-to="'#' + mediaViewerState.wrapperId" :reference="button?.$el">
            <TooltipProvider>
                <Slider
                    tooltip
                    :min="0.25"
                    :max="16"
                    :step="0.25"
                    :model-value="[media.playbackRate.value]"
                    @update:model-value="$event && (media.playbackRate.value = $event[0])"
                    @value-commit="media.playbackRate.value = $event[0]"
                />
            </TooltipProvider>
        </HoverCardContent>
    </HoverCard>
</template>

<style scoped>
@reference "@/style.css";

#tooltipTarget {
    @apply absolute left-0 top-0 size-full invisible;
}
</style>
