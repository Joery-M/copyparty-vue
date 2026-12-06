<script setup lang="ts">
import { ListVideo, ListXCorner } from '@lucide/vue';

import Tooltip from '@/components/Tooltip.vue';
import { Button } from '@/components/ui/button';
import { useMediaViewer } from '@/components/viewers/MediaViewer.vue';
import { useSettings } from '@/stores/useSettings';

const settings = useSettings();
const mediaViewerState = useMediaViewer();
</script>

<template>
    <Tooltip
        :content="
            settings.preview.audio.autoPlayNext
                ? $t('viewer.media.autoplay')
                : $t('viewer.media.autoplay_off')
        "
    >
        <Button
            @click="settings.preview.audio.autoPlayNext = !settings.preview.audio.autoPlayNext"
            @keydown.space.prevent
            @keydown.enter.prevent
            variant="accent"
            size="icon-lg"
            :aria-label="
                settings.preview.audio.autoPlayNext
                    ? $t('viewer.media.autoplay')
                    : $t('viewer.media.autoplay_off')
            "
            :disabled="mediaViewerState.controlsDisabled.value"
        >
            <ListVideo v-if="settings.preview.audio.autoPlayNext" />
            <ListXCorner v-else />
        </Button>
    </Tooltip>
</template>
