<script setup lang="ts">
import type { HTMLAttributes } from 'vue';

import { Pause, Play, Volume, Volume1, Volume2, VolumeOff } from '@lucide/vue';
import { useEventListener } from '@vueuse/core';
import { computed, onMounted, ref, watch } from 'vue';

import type { Player } from '@/components/viewers/AudioViewer.vue';
import type { FileEntry } from '@/lib/interop';

import { formatTimeNoMs } from '@/lib/format';
import { useShortcut } from '@/lib/keyboard';
import { computedWithExternalSetter } from '@/lib/utils';

import { Button } from '@shadcn/button';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@shadcn/hover-card';
import { Slider } from '@shadcn/slider';

const props = defineProps<{
    player: Player;
    class?: HTMLAttributes['class'];
    file: FileEntry;
    wrapperId: string;
}>();

const duration = computed(() => props.player.duration.value);
const isDragging = ref(false);
const wasPlaying = ref(false);
const time = computedWithExternalSetter(0, (v) => props.player.seek(v));
const isPlaying = computed({
    get: () => props.player.playing.value,
    set: (v) => (v ? props.player.play() : props.player.pause()),
});
const muted = computed({
    get: () => props.player.muted.value,
    set: (v) => props.player.howl.mute(v),
});
const volume = computed({
    get: () => props.player.volume.value,
    set: (v) => props.player.howl.volume(Math.max(0, Math.min(v, 1))),
});

function writeTime(newTime: number[] | undefined) {
    const newTime0 = newTime?.[0];
    if (newTime0 == null) return;
    time.setInternal(newTime0);
}

// For HMR mostly
onMounted(() => time.setInternal(props.player.time.value));
watch(props.player.time, (t) => !isDragging.value && time.setInternal(t));

const buffered = ref(0);

const updateBuffered = () => {
    const ranges = props.player.node.buffered;
    const curTime = props.player.node.currentTime;
    let max = 0;
    for (var i = 0; i < ranges.length; i++) {
        if (ranges.start(i) > curTime) break;
        const end = ranges.end(i);
        if (end > max) max = end;
    }
    if (max !== buffered.value) buffered.value = max;
};
useEventListener(() => props.player.node, ['timeupdate', 'progress'], updateBuffered);

useShortcut([' ', 'k'], () => (isPlaying.value = !isPlaying.value));
useShortcut('ArrowUp', () => ((volume.value += 0.1), (muted.value = false)));
useShortcut('ArrowDown', () => ((volume.value -= 0.1), (muted.value = false)));
useShortcut('m', () => (muted.value = !muted.value));
useShortcut('ArrowLeft', () => (time.value -= 5));
useShortcut('ArrowRight', () => (time.value += 5));
useShortcut('j', () => (time.value -= 10));
useShortcut('l', () => (time.value += 10));
</script>

<template>
    <div class="vid-controls" :class>
        <Button variant="ghost" size="icon" @click="isPlaying = !isPlaying">
            <Pause v-if="isPlaying" />
            <Play v-else />
        </Button>
        <Slider
            :model-value="[time]"
            @update:model-value="writeTime"
            @pointerdown="
                wasPlaying = player.playing.value;
                isDragging = true;
                player.pause();
            "
            @pointerup="
                isDragging = false;
                wasPlaying ? player.play() : player.pause();
            "
            @value-commit="time = $event[0]"
            :max="duration"
            :loaded="buffered"
            :step="0.001"
        />
        <span class="timestamp"> {{ formatTimeNoMs(time) }} / {{ formatTimeNoMs(duration) }} </span>

        <HoverCard :open-delay="0">
            <HoverCardTrigger>
                <Button
                    variant="ghost"
                    size="icon"
                    @wheel="volume += $event.deltaY / -1000"
                    @pointerdown.stop
                    @click.stop="
                        () => {
                            if (volume !== 0) muted = !muted;
                            volume = volume || 1;
                        }
                    "
                >
                    <VolumeOff v-if="muted || !volume" />
                    <Volume2 v-else-if="volume === 1" />
                    <Volume1 v-else-if="volume >= 0.5" />
                    <Volume v-else />
                </Button>
            </HoverCardTrigger>
            <HoverCardContent class="w-min h-min p-0 py-2.5" :teleport-to="'#' + wrapperId">
                <Slider
                    class="min-h-24! px-2.5"
                    @wheel="volume += $event.deltaY / -1000"
                    :model-value="[muted ? 0 : volume]"
                    orientation="vertical"
                    :max="1"
                    :step="0.001"
                    @update:model-value="
                        $event && (volume = $event[0]);
                        muted = false;
                    "
                />
            </HoverCardContent>
        </HoverCard>
    </div>
</template>

<style scoped>
@reference "@/style.css";

.vid-controls {
    @apply pointer-events-auto
        mx-5 sm:mx-20 h-8 px-1
        bg-accent rounded-md
        flex items-center gap-2;

    bottom: calc(var(--viewer-margin-bottom) - calc(var(--spacing) * 8));

    > [data-slot='slider'] {
        @apply flex-1 h-8;
    }

    .timestamp {
        @apply min-w-[10ch] text-center;
    }
}
</style>
