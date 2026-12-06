<script lang="ts">
import { defineColadaLoader } from 'vue-router/experimental/pinia-colada';

import FileList from '@/components/fileList/FileList.vue';
import { API } from '@/lib/api';
import { FileClassification } from '@/lib/classifyExt.ts';
import { refWithInit } from '@/lib/utils.ts';
import { useDiskUsage } from '@/stores/useDiskUsage.ts';
import { getDirFromRouteParams } from '@/stores/useRouteState';

export const useListDirQuery = defineColadaLoader(
    (to) => ({
        key: ['ls', ...getDirFromRouteParams(to.params)],
        query: ({ signal }) => API.getListDirectory(getDirFromRouteParams(to.params), signal),
        staleTime: 30_000,
        errors: true,
    }),
    {
        lazy: true,
    }
);
</script>

<script setup lang="ts">
import { isEqual } from '@ver0/deep-equal';
import { until, useDropZone, useEventListener, useTitle, whenever } from '@vueuse/core';
import { computed, defineAsyncComponent, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router';
import { toast } from 'vue-sonner';

import ConfirmDialog from '@/components/ConfirmDialog.vue';
import FileViewContextMenu from '@/components/fileList/FileViewContextMenu.vue';
import OnlyUploadCard from '@/components/fileList/OnlyUploadCard.vue';
import ViewSelector from '@/components/fileList/ViewSelector.vue';
import LoginDialog from '@/components/LoginDialog.vue';
import PromptDialog from '@/components/PromptDialog.vue';
import RouteBreadCrumb from '@/components/RouteBreadCrumb.vue';
import Toolbar from '@/components/Toolbar.vue';
import FileViewer from '@/components/viewers/FileViewer.vue';
import ContextMenuRoot from '@/lib/ContextMenu/ContextMenuRoot.vue';
import { isCurrentGuardActive, useShortcut } from '@/lib/keyboard.ts';
import { useAuth } from '@/stores/useAuth';
import { useFileSelection } from '@/stores/useFileSelection.ts';
import { useHandlers } from '@/stores/useHandlers.ts';
import { useRouteState } from '@/stores/useRouteState';
import { useUploader } from '@/stores/useUploader';

import TreeView from '../components/TreeView.vue';

import { Separator } from '@shadcn/separator';

const uploader = useUploader();
const routeState = useRouteState();
const route = useRoute();
const router = useRouter();
const authStore = useAuth();
const fileSelection = useFileSelection();
const handlers = useHandlers();
const i18n = useI18n();
const diskUsage = useDiskUsage();

const listDirQuery = useListDirQuery();
watch(
    () => listDirQuery.data.value?.du ?? [],
    ([free, total]) => {
        diskUsage.free = free;
        diskUsage.total = total;
    }
);

const readmes = computed(() => (listDirQuery.data.value?.readmes ?? []).filter((v) => !!v));
const MarkdownViewer = defineAsyncComponent(
    () => import('@/components/viewers/MarkdownViewer.vue')
);

const gridView = refWithInit(() => {
    if (listDirQuery.data.value?.grid) return true;
    const items = listDirQuery.data.value?.entries ?? [];
    const mediaItems = items.filter(
        (e) =>
            e.classification === FileClassification.RasterImage ||
            e.classification === FileClassification.VectorImage ||
            e.classification === FileClassification.Audio ||
            e.classification === FileClassification.Video
    );
    return mediaItems.length / items.length > 0.4;
});

const dropzone = useDropZone(document.body, {
    onDrop(files, event) {
        const f = event.dataTransfer?.items ?? files;
        if (f && f.length > 0) uploader.upload(f, routeState.dir);
    },
});
const allowInteractions = isCurrentGuardActive();
useEventListener('paste', async (ev) => {
    if (!ev.clipboardData || !allowInteractions.value) return;
    const items = ev.clipboardData.items;
    console.log(items.length);
    if (items.length > 0) uploader.upload(items, routeState.dir);

    if (ev.clipboardData.getData('text/html')) {
        const html = ev.clipboardData.getData('text/html');
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const metaTag = doc.querySelector<HTMLMetaElement>('meta[name="copyparty-copied-files"]');
        if (!metaTag) return;
        console.log(metaTag.content);
    }
});

useTitle(() => {
    if (routeState.file) {
        return `${routeState.file} - copyparty`;
    } else {
        return routeState.dir.length > 0 ? `${routeState.dir.at(-1)} - copyparty` : `copyparty`;
    }
});

whenever(listDirQuery.error, (err) => {
    if (err instanceof API.ApiError) {
        if (err.cause.code === 403 || err.cause.code === 401) {
            authStore.loginDialog.reveal({
                path: routeState.dir,
                reason: 'unauthorized',
                canCancel: false,
            });
        } else if (err.cause.code === 404) {
            authStore.loginDialog.reveal({
                path: routeState.dir,
                reason: 'not found',
                canCancel: false,
            });
        }
    }
});
const canOnlyUpload = computed(
    () =>
        listDirQuery.data.value &&
        listDirQuery.data.value.perms.length > 0 &&
        listDirQuery.data.value.perms.includes('write') &&
        !listDirQuery.data.value.perms.includes('read')
);

onMounted(() => {
    whenever(
        () => route.query.s,
        async () => {
            const sel = JSON.parse(typeof route.query['s'] === 'string' ? route.query['s'] : '');
            router.push({
                ...router.currentRoute.value,
                query: {},
                replace: true,
            });
            await until(listDirQuery.isPending).not.toBeTruthy();
            const queryRes = listDirQuery.data.value;
            try {
                const dirEntries = queryRes?.entries ?? [];
                const selection = new Set([sel].flat());
                const entries = dirEntries.filter(({ name }) => selection.has(name));
                fileSelection.selectNone();
                for (let i = 0; i < entries.length; i++) {
                    const entry = entries[i];

                    fileSelection.selectedFiles.add(entry);
                    if (i === entries.length - 1) {
                        fileSelection.lastSelected = entry;
                        fileSelection.lastSelectedNonRange = entry;
                    }
                }
            } catch {}
        }
    );
});
onBeforeRouteUpdate((to, from) => {
    if (!isEqual(getDirFromRouteParams(to.params), getDirFromRouteParams(from.params))) {
        fileSelection.selectNone();
    }
});

useShortcut('Escape', () => {
    if (fileSelection.selectedFiles.size) {
        fileSelection.selectNone();
    } else {
        // Dismiss all toasts if escape is pressed and no files are selected
        toast.dismiss();
    }
});
useShortcut('g', () => (gridView.value = !gridView.value));
useShortcut(
    (e) => e.key === 'i' && e.ctrlKey,
    (e) => (e.preventDefault(), fileSelection.invertSelection())
);
useShortcut(
    (e) => e.key === 'a' && e.ctrlKey,
    (e) => (e.preventDefault(), fileSelection.selectAll())
);

function onCopy(event: ClipboardEvent) {
    if (!window.getSelection()?.isCollapsed || fileSelection.selectedFiles.size === 0) return;
    event.preventDefault();

    const entries = Array.from(fileSelection.selectedFiles);
    handlers
        .copyEntriesToClipboard(entries)
        .then(() => toast(() => i18n.t('toast.copied', entries.length)))
        .catch((error) => {
            console.error(error);
            toast.error(() => i18n.t('toast.error'), {
                description: () => i18n.t('error.couldnt_copy', 1),
            });
        });
}
</script>

<template>
    <Toolbar />
    <div class="flex flex-col flex-1 mb-[env(safe-area-inset-bottom)]">
        <Separator class="mb-2" />
        <TreeView wrapper-class="inline-flex flex-1" class="flex flex-col gap-3" @copy="onCopy">
            <ContextMenuRoot>
                <div class="flex flex-col gap-3 p-6" :class="{ grow: !readmes.length }">
                    <div class="flex sm:items-center sm:h-7 max-sm:flex-col max-sm:gap-2">
                        <RouteBreadCrumb class="flex-1" />
                        <ViewSelector v-if="!canOnlyUpload" v-model:grid-view="gridView" />
                    </div>
                    <OnlyUploadCard
                        v-if="canOnlyUpload"
                        :file-over="dropzone.isOverDropZone.value"
                    />
                    <FileList :grid-view />
                    <Separator v-if="readmes.length" class="mt-5" />
                </div>
                <template v-slot:menu="{ data }">
                    <FileViewContextMenu
                        :dir="routeState.dir"
                        :file="data"
                        :perms="listDirQuery.data.value?.perms ?? []"
                    />
                </template>
            </ContextMenuRoot>
            <template v-for="readme in readmes">
                <MarkdownViewer class="p-6 pt-0 grow" :input="readme"></MarkdownViewer>
            </template>
            <footer>
                <p class="text-xs text-neutral-600 text-right px-6 mb-1">
                    <a
                        class="transition-colors hover:underline hover:text-foreground"
                        href="https://github.com/9001/copyparty"
                        target="_blank"
                        >copyparty</a
                    >
                    -
                    <a
                        class="transition-colors hover:underline hover:text-foreground"
                        href="https://github.com/Joery-M/copyparty-vue"
                        target="_blank"
                        >frontend</a
                    >
                </p>
            </footer>
        </TreeView>
    </div>

    <!-- Overlays -->
    <FileViewer />
    <ConfirmDialog />
    <PromptDialog />
    <!-- Only show login dialog if there is no preview open -->
    <LoginDialog v-if="!routeState.file" />
</template>
