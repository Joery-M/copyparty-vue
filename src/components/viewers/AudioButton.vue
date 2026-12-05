<script setup lang="ts">
import { ListVideo, ListXCorner } from '@lucide/vue';

import Tooltip from '@/components/Tooltip.vue';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { useSettings } from '@/stores/useSettings';

defineProps<{ disabled?: boolean }>();

const settings = useSettings();
</script>

<template>
    <ButtonGroup>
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
                shortcut="+"
                :aria-label="$t('viewer.media.zoom.in')"
                :disabled="disabled"
            >
                <ListVideo v-if="settings.preview.audio.autoPlayNext" />
                <ListXCorner v-else />
            </Button>
        </Tooltip>
    </ButtonGroup>
</template>
