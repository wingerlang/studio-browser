/**
 * Skapar kontroller för den globala AI-kommandopaletten (`Ctrl+J` / `Cmd+J`).
 */
export declare function createAiCommandBarController({ getServer, getRoomId, getHeaders, getHostEl, hostEl, canUse, onApplied, onToast }?: {
    canUse?: (() => true) | undefined;
    getHeaders?: (() => {}) | undefined;
    getHostEl?: (() => HTMLElement) | undefined;
    getRoomId?: (() => "") | undefined;
    getServer?: (() => "") | undefined;
    hostEl?: null | undefined;
    onApplied?: null | undefined;
    onToast?: null | undefined;
}): {
    open: () => void;
    close: () => void;
    toggle: () => void;
    destroy: () => void;
    isOpen: () => boolean;
};
