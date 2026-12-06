<script setup lang="ts">
import { ListVideo, ListXCorner } from '@lucide/vue';

import Tooltip from '@/components/Tooltip.vue';
import { Button } from '@/components/ui/button';
import { useSettings } from '@/stores/useSettings';

defineProps<{ disabled?: boolean; wrapperId: string }>();

const settings = useSettings();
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
            :disabled="disabled"
        >
            <ListVideo v-if="settings.preview.audio.autoPlayNext" />
            <ListXCorner v-else />
        </Button>
    </Tooltip>
</template>
