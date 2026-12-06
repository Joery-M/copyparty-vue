<script setup lang="ts">
import { PaintBucket } from '@lucide/vue';
import { whenever } from '@vueuse/core';
import { shallowRef, useTemplateRef } from 'vue';

import Tooltip from '@/components/Tooltip.vue';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectGroup, SelectItem } from '@/components/ui/select';
import { useMediaViewer } from '@/components/viewers/MediaViewer.vue';
import { useShortcut } from '@/lib/keyboard';
import { useSettings } from '@/stores/useSettings';

const settings = useSettings();
const mediaViewerState = useMediaViewer();

const button = useTemplateRef('button');
const selectOpen = shallowRef(false);

useShortcut(['b'], () => (selectOpen.value = true));

whenever(mediaViewerState.hideControls, () => (selectOpen.value = false));
</script>

<template>
    <Tooltip :content="$t('viewer.media.background') + ' (B)'">
        <Button
            @click="selectOpen = true"
            variant="accent"
            ref="button"
            size="icon-lg"
            :aria-label="$t('viewer.media.background')"
            @keydown.space.prevent
            @keydown.enter.prevent
        >
            <PaintBucket />
        </Button>
    </Tooltip>
    <!-- Background color select -->
    <Select v-model="settings.preview.bgType" v-model:open="selectOpen">
        <SelectContent
            position="popper"
            :reference="button?.$el"
            :teleport-to="'#' + mediaViewerState.wrapperId"
        >
            <SelectGroup>
                <SelectItem value="transparent"> Transparent </SelectItem>
                <SelectItem value="black"> Black </SelectItem>
                <SelectItem value="white"> White </SelectItem>
                <SelectItem value="grid"> Grid </SelectItem>
            </SelectGroup>
        </SelectContent>
    </Select>
</template>
