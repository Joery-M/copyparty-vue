<script setup lang="ts">
import { Gauge } from '@lucide/vue';
import { useTimeout } from '@vueuse/core';
import { computed, shallowRef, useTemplateRef, watch, watchEffect } from 'vue';

import Tooltip from '@/components/Tooltip.vue';
import { Button } from '@/components/ui/button';
import { HoverCard, HoverCardContent } from '@/components/ui/hover-card';
import { Slider } from '@/components/ui/slider';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useMediaControls } from '@/components/viewers/media/useMediaInterface';

defineProps<{ disabled?: boolean; wrapperId: string }>();

const panelOpen = shallowRef(false);
const button = useTemplateRef('speed-button');

const media = useMediaControls();

const hideValue = useTimeout(1000, { immediate: false, controls: true });

// Don't show when media becomes available
let hasMedia = false;
watchEffect(() => (hasMedia = !!media.value), { flush: 'post' });
watch(
    () => media.value?.playbackRate.value,
    () => hasMedia && !panelOpen.value && hideValue.start()
);
const showValue = computed(() => !hideValue.ready.value && !panelOpen.value);
</script>

<template>
    <Tooltip :content="$t('viewer.media.speed')">
        <Tooltip
            disabled
            :content="$t('viewer.media.x_speed', [$n(media?.playbackRate.value ?? 0)])"
            :open="showValue"
        >
            <Button
                ref="speed-button"
                @click="panelOpen = true"
                @keydown.space.prevent
                @keydown.enter.prevent
                variant="accent"
                size="icon-lg"
                :aria-label="$t('viewer.media.speed')"
                :disabled="disabled"
            >
                <Gauge />
            </Button>
        </Tooltip>
    </Tooltip>
    <HoverCard v-model:open="panelOpen" v-if="media">
        <HoverCardContent :teleport-to="'#' + wrapperId" :reference="button?.$el">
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
