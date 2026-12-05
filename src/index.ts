import type { PiniaColadaPlugin } from '@pinia/colada';

import messages from '@intlify/unplugin-vue-i18n/messages';
import { PiniaColada } from '@pinia/colada';
import { createPinia } from 'pinia';
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate';
import { createApp } from 'vue';
import { createI18n } from 'vue-i18n';
import { DataLoaderPlugin } from 'vue-router/experimental';

import App from './App.vue';
import { vContextMenu } from './lib/ContextMenu/ContextMenuDirective.ts';
import { router } from './router';

const pinia = createPinia();
pinia.use(piniaPluginPersistedstate);

const i18n = createI18n({
    locale: 'en',
    messages,
});

const unloadHowlPlugin: PiniaColadaPlugin = (ctx) => {
    ctx.queryCache.$onAction(({ name, args }) => {
        if (name === 'remove') {
            const howl = args[0].state.value.data;
            if (howl instanceof Howl) howl.unload();
        } else if (name === 'create' && args[0][0] === 'howl') {
            const howlEntries = ctx.queryCache
                .getEntries({ key: ['howl'] })
                .filter((h) => !h.active);
            if (howlEntries.length > 5) {
                howlEntries.sort((a, b) => a.when - b.when);
                for (const howl of howlEntries.slice(0, 5)) {
                    ctx.queryCache.remove(howl);
                }
            }
        }
    });
};

createApp(App)
    .use(i18n)
    .use(pinia)
    .use(PiniaColada, { plugins: [unloadHowlPlugin] })
    .use(DataLoaderPlugin, { router })
    .use(router)
    .directive('context-menu', vContextMenu)
    .mount('#app');
