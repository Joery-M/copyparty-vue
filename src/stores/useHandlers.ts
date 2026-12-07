import { useQueryCache } from '@pinia/colada';
import { defineStore } from 'pinia';
import { withTrailingSlash } from 'ufo';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { toast } from 'vue-sonner';

import type { UrlQueryObject } from '@/lib/api';
import type { AnyDirectoryEntry } from '@/lib/interop';

import { API, getApiUrl } from '@/lib/api';
import { FileClassification } from '@/lib/classifyExt';
import { Directory } from '@/lib/interop';
import { useConfirm } from '@/stores/useConfirm';
import { usePrompt } from '@/stores/usePrompt';

/**
 * Handlers for various actions that might be called from multiple locations
 */
export const useHandlers = defineStore('handlers', () => {
    const router = useRouter();
    const queryCache = useQueryCache();

    const i18n = useI18n();
    const dialog = useConfirm();
    const prompt = usePrompt();

    function view(dir: string[], fileName: string): Promise<void>;
    function view(file: AnyDirectoryEntry): Promise<void>;
    async function view(entry: string[] | AnyDirectoryEntry, name?: string): Promise<void> {
        const dir = Array.isArray(entry) ? entry : entry.fullPath.slice(0, -1);
        const fileName = Array.isArray(entry) ? name : entry.name;
        await router.push({
            name: 'viewer',
            params: { path: dir.concat('') },
            hash: '#' + fileName,
        });
    }

    return {
        view: view,
        download(file: AnyDirectoryEntry) {
            const aTag = document.createElement('a');
            aTag.setAttribute('href', getApiUrl(file.fullPath, ['dl']));
            aTag.setAttribute('download', file.name);
            aTag.click();
            aTag.remove();
        },
        downloadArchive(dir: string[], files: AnyDirectoryEntry[], params: UrlQueryObject) {
            // Check if it is a single directory that's being downloaded
            const isSingleDir = files.length === 1 && files[0] instanceof Directory;
            if (isSingleDir) {
                const target = withTrailingSlash(getApiUrl(files[0].fullPath, params), true);
                open(target, '_blank');
                return;
            }
            const form = document.createElement('form');
            form.action = withTrailingSlash(getApiUrl(dir, params), true);
            form.method = 'post';
            form.target = '_blank';
            form.enctype = 'multipart/form-data';

            const act = document.createElement('input');
            act.name = 'act';
            act.value = 'zip';

            const filesInput = document.createElement('textarea');
            filesInput.name = 'files';
            filesInput.value = files.map((v) => encodeURIComponent(v.name)).join('\n');

            form.appendChild(act);
            form.appendChild(filesInput);

            form.style.display = 'none';
            document.body.appendChild(form);

            form.submit();
            form.remove();
        },
        openNewTab(file: AnyDirectoryEntry) {
            const url =
                file.classification === FileClassification.Directory
                    ? router.resolve({
                          name: 'viewer',
                          params: { path: file.fullPath.concat('') },
                      }).href
                    : getApiUrl(file.fullPath);
            const aTag = document.createElement('a');
            aTag.setAttribute('href', url);
            aTag.setAttribute('target', '_blank');
            aTag.click();
            aTag.remove();
        },
        async mkdir(baseDir: string[]) {
            const newDir = await prompt.reveal({
                title: () => i18n.t('dialogs.prompt_new_dir.title'),
                description: () => i18n.t('dialogs.prompt_new_dir.description'),
            });
            if (!newDir.data) return;
            await API.mkdir(baseDir, newDir.data).catch((error) => {
                console.error(error);
                toast.error(() => i18n.t('toast.error'), {
                    description: () => i18n.t('error.folder_create'),
                });
            });
            await Promise.all([
                queryCache.invalidateQueries({ key: ['tree', ...baseDir] }, true),
                queryCache.invalidateQueries({ key: ['full-tree'] }, true),
                queryCache.invalidateQueries({ key: ['ls', ...baseDir] }, true),
            ]);
        },
        async delete(paths: string[][]) {
            const canDelete = await dialog.reveal({
                title: () => i18n.t('dialogs.confirm_delete.title'),
                description: () => i18n.t('dialogs.confirm_delete.description'),
                confirmLabel: () => i18n.t('actions.delete'),
                confirmVariant: 'destructive',
                files: paths,
            });
            if (!canDelete.data) return;

            await API.rm(paths);
            for (const path of paths) {
                const parentPath = path.slice(0, -1);
                void Promise.all([
                    queryCache.invalidateQueries({ key: ['tree', ...parentPath] }, true),
                    queryCache.invalidateQueries({ key: ['ls', ...parentPath] }, true),
                ]);
            }
            await queryCache.invalidateQueries({ key: ['full-tree'] }, true);
        },
        async copyEntriesToClipboard(entries: AnyDirectoryEntry[]) {
            const entryPaths = entries.map((v) => getApiUrl(v.fullPath));

            const list = document.createElement('ul');
            for (const entry of entries) {
                const listItem = document.createElement('li');
                const anchor = document.createElement('a');
                anchor.href = getApiUrl(entry.fullPath);
                anchor.innerText = entry.fullPath.join('/');
                listItem.appendChild(anchor);
                list.appendChild(listItem);
            }
            const meta = document.createElement('meta');
            meta.name = 'copyparty-copied-files';
            meta.content = JSON.stringify({
                origin: location.origin,
                entries: entries.map((v) => v.fullPath),
            });
            const html = meta.outerHTML + list.outerHTML;

            const itemTypes: Record<string, any> = {
                'text/plain': entryPaths.join('\n'),
                'text/html': html,
            };

            // This really sucks but ATM Firefox and Chromium don't support copying multiple clipboard items
            if (entries.length === 1) {
                const entry = entries[0];

                // Fetch to get content type and potentially the body
                let fetched;
                if (entry.classification !== FileClassification.Directory) {
                    fetched = await fetch(getApiUrl(entry.fullPath, ['dl'])).then((r) => {
                        const type = (r.headers.get('content-type') ?? '').split(';')[0];

                        // Only continue with body if the browser supports copying the file type
                        const supported = ClipboardItem.supports(type);
                        if (!supported) {
                            void r.body?.cancel();
                            return undefined;
                        }

                        const file = r.blob().then(
                            (b) =>
                                new File([b], entry.name, {
                                    type,
                                    lastModified: entry.created?.getTime(),
                                })
                        );

                        return { type, file };
                    });
                }

                if (fetched) itemTypes[fetched.type] = fetched.file;
            }

            const clipItem = new ClipboardItem(itemTypes);
            await navigator.clipboard.write([clipItem]);
        },
    };
});
