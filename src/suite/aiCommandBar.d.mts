/**
 * Skapar kontroller för den globala AI-kommandopaletten (`Ctrl+J` / `Cmd+J`).
 * @param {{
 *  getServer?: () => string,
 *  getRoomId?: () => string,
 *  getHeaders?: () => Record<string, string>,
 *  getHostEl?: () => HTMLElement | null,
 *  hostEl?: HTMLElement | null,
 *  canUse?: () => boolean,
 *  onApplied?: ((data: Record<string, unknown>) => void) | null,
 *  onToast?: ((msg: string, opts?: Record<string, unknown>) => void) | null
 * }} [opts]
 */
export declare function createAiCommandBarController({ getServer, getRoomId, getHeaders, getHostEl, hostEl, canUse, onApplied, onToast }?: {
    getServer?: () => string;
    getRoomId?: () => string;
    getHeaders?: () => Record<string, string>;
    getHostEl?: () => HTMLElement | null;
    hostEl?: HTMLElement | null;
    canUse?: () => boolean;
    onApplied?: ((data: Record<string, unknown>) => void) | null;
    onToast?: ((msg: string, opts?: Record<string, unknown>) => void) | null;
}): {
    open: () => void;
    close: () => void;
    toggle: () => void;
    destroy: () => void;
    isOpen: () => boolean;
};
