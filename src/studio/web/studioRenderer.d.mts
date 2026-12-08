import { toolFullName } from '../../suite/tokens.mjs';
export declare const TOOL_TEMPLATES: {
    notes: {
        id: string;
        label: string;
    }[];
    whiteboard: {
        id: string;
        label: string;
    }[];
    pulse: {
        id: string;
        label: string;
    }[];
    mindmap: {
        id: string;
        label: string;
    }[];
    deck: {
        id: string;
        label: string;
    }[];
    ark: {
        id: string;
        label: string;
    }[];
    source: {
        id: string;
        label: string;
    }[];
    messages: {
        id: string;
        label: string;
    }[];
};
export declare const LAYOUT_LABELS: {
    id: string;
    label: string;
}[];
export declare const TOOL_META: {
    notes: {
        tag: string;
        label: string;
    };
    whiteboard: {
        tag: string;
        label: string;
    };
    pulse: {
        tag: string;
        label: string;
    };
    mindmap: {
        tag: string;
        label: string;
    };
    deck: {
        tag: string;
        label: string;
    };
    ark: {
        tag: string;
        label: string;
    };
    source: {
        tag: string;
        label: string;
    };
    messages: {
        tag: string;
        label: string;
    };
};
export declare function createToolSvgIcon(doc: any, kind: any): any;
export declare function renderStudioSplitZonesNode(doc: any): any;
export declare function renderStudioDockNode(doc: any, studio: any, { themeDef, timerActive, saveUi, activeTabMeta }: {
    activeTabMeta?: null | undefined;
    saveUi: any;
    themeDef: any;
    timerActive: any;
}): any;
export declare function renderStudioTabbarNode(doc: any, studio: any, { visiblePanes, slotByTabId, getTabLifecycle }: {
    getTabLifecycle: any;
    slotByTabId: any;
    visiblePanes: any;
}): any;
export declare function renderStudioThemePopoverNode(doc: any, activeThemeId: any): any;
export declare function renderStudioLasersDom(doc: any, layerEl: any, dots: any): void;
export declare function renderStudioModalNode(doc: any, studio: any, { theme, surface, getTabLifecycle }: {
    getTabLifecycle: any;
    surface: any;
    theme: any;
}): any;
export { toolFullName };
