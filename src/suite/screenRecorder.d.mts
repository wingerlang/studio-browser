/**
 * Kontrollerar om webbläsaren stödjer skärminspelning via `getDisplayMedia` och `MediaRecorder`.
 * @param {typeof globalThis} [win]
 * @returns {boolean}
 */
export declare function isScreenRecordingSupported(win?: typeof globalThis): boolean;
/**
 * Väljer hårdvaruvänligaste stödda MIME-typ för MediaRecorder.
 * @param {{ isTypeSupported?: (mime: string) => boolean } | null | undefined} [mediaRecorderCtor]
 * @returns {string}
 */
export declare function selectPreferredRecordingMimeType(mediaRecorderCtor?: {
    isTypeSupported?: (mime: string) => boolean;
} | null | undefined): string;
/**
 * Formaterar millisekunder till kompakt `MM:SS`.
 * @param {number} ms
 * @returns {string}
 */
export declare function formatRecordingDuration(ms: number): string;
/**
 * Triggar ren lokal nedladdning av en färdig inspelning och städar objekt-URL.
 * @param {{ blob: Blob, filename: string }} result
 * @param {Document} [doc]
 */
export declare function downloadRecording(result: {
    blob: Blob;
    filename: string;
}, doc?: Document): boolean;
/**
 * Skapar en kontroller för skärminspelning med ren state-maskin och automatisk spårstädning.
 * @param {{
 *  includeMic?: boolean,
 *  filePrefix?: string,
 *  onStateChange?: ((snapshot: { status: 'idle' | 'requesting' | 'recording' | 'saving' | 'error', elapsedMs: number, error?: string | null, lastResult?: { blob: Blob, filename: string, mimeType: string, durationMs: number } | null }) => void) | null,
 *  getMediaDevices?: (() => { getDisplayMedia: (constraints: Record<string, unknown>) => Promise<MediaStream>, getUserMedia?: (constraints: Record<string, unknown>) => Promise<MediaStream> }) | null,
 *  MediaRecorderCtor?: typeof MediaRecorder | null
 * }} [opts]
 */
export declare function createScreenRecorder({ includeMic, filePrefix, onStateChange, getMediaDevices, MediaRecorderCtor }?: {
    includeMic?: boolean;
    filePrefix?: string;
    onStateChange?: ((snapshot: {
        status: 'idle' | 'requesting' | 'recording' | 'saving' | 'error';
        elapsedMs: number;
        error?: string | null;
        lastResult?: {
            blob: Blob;
            filename: string;
            mimeType: string;
            durationMs: number;
        } | null;
    }) => void) | null;
    getMediaDevices?: (() => {
        getDisplayMedia: (constraints: Record<string, unknown>) => Promise<MediaStream>;
        getUserMedia?: (constraints: Record<string, unknown>) => Promise<MediaStream>;
    }) | null;
    MediaRecorderCtor?: typeof MediaRecorder | null;
}): {
    getState: () => {
        status: "error" | "idle" | "recording" | "requesting" | "saving";
        elapsedMs: number;
        error: string | null;
        lastResult: {
            blob: Blob;
            filename: string;
            mimeType: string;
            durationMs: number;
        } | null;
    };
    start: (startOpts?: {
        includeMic?: boolean;
    }) => Promise<boolean>;
    stop: () => Promise<{
        blob: Blob;
        filename: string;
        mimeType: string;
        durationMs: number;
    } | null>;
    dispose: () => void;
};
