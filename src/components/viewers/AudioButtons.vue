<script setup lang="ts">
import { ListVideo, ListXCorner, Sliders } from '@lucide/vue';
import { shallowRef, useTemplateRef } from 'vue';

import Tooltip from '@/components/Tooltip.vue';
import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Popover, PopoverContent } from '@/components/ui/popover';
import { useSettings } from '@/stores/useSettings';

defineProps<{ disabled?: boolean; wrapperId: string }>();

const settings = useSettings();

const eqPanelOpen = shallowRef(false);
const eqButton = useTemplateRef('eq-button');
</script>

<template>
    <ButtonGroup>
        <Tooltip :content="$t('viewer.media.eq')">
            <Button
                ref="eq-button"
                @click="eqPanelOpen = true"
                @keydown.space.prevent
                @keydown.enter.prevent
                variant="accent"
                size="icon-lg"
                :aria-label="$t('viewer.media.eq')"
                :disabled="disabled"
            >
                <Sliders />
            </Button>
        </Tooltip>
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
    </ButtonGroup>
    <Popover v-model:open="eqPanelOpen">
        <PopoverContent :teleport-to="'#' + wrapperId" :reference="eqButton?.$el"> </PopoverContent>
    </Popover>
</template>
