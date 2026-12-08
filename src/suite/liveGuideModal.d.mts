/**
 * Monterar levande, kodgenererad guide i angivet DOM-element (0 innerHTML).
 * @param {HTMLElement | ShadowRoot | null} mountEl
 * @param {{ initialTab?: string, tool?: string, themeMode?: 'dark' | 'light', now?: string, onOpenDemo?: ((demoId: string) => void) | null, onApplyQuery?: ((query: string) => void) | null, onClose?: (() => void) | null }} [opts]
 */
export declare function mountLiveGuideView(mountEl: HTMLElement | ShadowRoot | null, opts?: {
    initialTab?: string;
    tool?: string;
    themeMode?: 'dark' | 'light';
    now?: string;
    onOpenDemo?: ((demoId: string) => void) | null;
    onApplyQuery?: ((query: string) => void) | null;
    onClose?: (() => void) | null;
}): {
    destroy(): void;
    render?: undefined;
    getState?: undefined;
} | {
    render: () => void;
    getState: () => {
        activeTab: string;
        searchQuery: string;
        widgetInput: string;
        formulaInput: string;
        refFilter: string;
        showDsl: boolean;
        audienceView: boolean;
        sandboxPersona: string;
        sandboxEntity: string;
    };
    destroy(): void;
};
/** @param {HTMLElement | ShadowRoot | null} mountEl @param {{ initialTab?: string, tool?: string, themeMode?: 'dark' | 'light', themeSourceEl?: Node | Element | ShadowRoot | null, onOpenDemo?: ((demoId: string) => void) | null, onApplyQuery?: ((query: string) => void) | null, onClose?: (() => void) | null }} [opts] */
export declare function openLiveGuideModal(mountEl: HTMLElement | ShadowRoot | null, opts?: {
    initialTab?: string;
    tool?: string;
    themeMode?: 'dark' | 'light';
    themeSourceEl?: Node | Element | ShadowRoot | null;
    onOpenDemo?: ((demoId: string) => void) | null;
    onApplyQuery?: ((query: string) => void) | null;
    onClose?: (() => void) | null;
}): {
    backdrop: any;
    close: () => void;
    view: {
        destroy(): void;
        render?: undefined;
        getState?: undefined;
    } | {
        render: () => void;
        getState: () => {
            activeTab: string;
            searchQuery: string;
            widgetInput: string;
            formulaInput: string;
            refFilter: string;
            showDsl: boolean;
            audienceView: boolean;
            sandboxPersona: string;
            sandboxEntity: string;
        };
        destroy(): void;
    };
} | null;
