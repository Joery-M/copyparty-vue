export enum FileClassification {
    Audio,
    Video,
    RasterImage,
    VectorImage,
    PlainText,
    RichText,
    Directory,
    Unknown,
}

const rasterImageTypes = new Set([
    'jpg',
    'jpeg',
    'png',
    'avif',
    'bmp',
    'exif',
    'gif',
    'ico',
    'jp2',
    'jxl',
    'tga',
    'targa',
    'tiff',
    'ep',
    'webp',
]);

const vectorImageTypes = new Set(['svg', 'eps']);

const videoTypes = new Set(['mp4', 'webm', 'ogv', 'mkv', 'mov']);

const richTextTypes = new Set([
    'md',
    'markdown',
    // 'rtf' -- Try support again in the future
]);

const audioTypes = new Set([
    'aac',
    'ac3',
    'aif',
    'aiff',
    'alac',
    'alaw',
    'amr',
    'ape',
    'au',
    'bc',
    'bf',
    'br',
    'stm',
    'dfpwm',
    'dts',
    'flac',
    'gsm',
    'it',
    'itgz',
    'itxz',
    'itz',
    'm4a',
    'm4b',
    'm4r',
    'mdgz',
    'mdxz',
    'mdz',
    'mka',
    'mo3',
    'mod',
    'mp2',
    'mp3',
    'mpc',
    'mptm',
    'mt2',
    'mulaw',
    'oga',
    'ogg',
    'okt',
    'opus',
    'ra',
    's3m',
    's3gz',
    's3xz',
    's3z',
    'tak',
    'tta',
    'ulaw',
    'wav',
    'wma',
    'wv',
    'xm',
    'xmgz',
    'xmxz',
    'xmz',
    'xpk',
    '3gp',
    'asf',
    'avi',
    'flv',
    'm4v',
    'mkv',
    'mov',
    'mp4',
    'mpeg',
    'mpeg2',
    'mpegts',
    'mpg',
    'mpg2',
    'nut',
    'ogm',
    'ogv',
    'rm',
    'ts',
    'vob',
    'webm',
    'wmv',
]);

// Start with the smaller functions and work up
export function classifyExtension(ext: string | null | undefined) {
    if (typeof ext != 'string') return FileClassification.Unknown;
    const e = ext.toLowerCase().trim().replace(/^\.?/, '');

    if (e === '---') return FileClassification.Directory;
    if (e === 'txt') return FileClassification.PlainText;
    if (vectorImageTypes.has(e)) return FileClassification.VectorImage;
    if (videoTypes.has(e)) return FileClassification.Video;
    if (richTextTypes.has(e)) return FileClassification.RichText;
    if (rasterImageTypes.has(e)) return FileClassification.RasterImage;
    if (audioTypes.has(e)) return FileClassification.Audio;
    return FileClassification.Unknown;
}

export function canView(ext: FileClassification) {
    return (
        ext === FileClassification.PlainText ||
        ext === FileClassification.RichText ||
        ext === FileClassification.RasterImage ||
        ext === FileClassification.VectorImage ||
        ext === FileClassification.Video ||
        ext === FileClassification.Audio
    );
}
