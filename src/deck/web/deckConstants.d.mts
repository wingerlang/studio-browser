export declare const EDITABLE_CE_SEL = "[contenteditable=\"true\"], [contenteditable=\"plaintext-only\"]";
export declare const FREE_BLOCK_KIND_LABELS: {
    heading: string;
    subheading: string;
    text: string;
    bullet: string;
    quote: string;
    badge: string;
    image: string;
    audio: string;
    video: string;
    file: string;
};
export declare const SMART_SLIDE_PRESETS: {
    upcoming: {
        layout: string;
        title: string;
        subtitle: string;
    };
    toc: {
        layout: string;
        title: string;
        subtitle: string;
    };
    'kpi-digest': {
        layout: string;
        title: string;
        kpis: {
            value: string;
            label: string;
            delta: string;
            source: string;
        }[];
        body: string;
    };
    spotlight: {
        layout: string;
        title: string;
        spotlight: {
            dateBadge: string;
            facts: {
                label: string;
                value: string;
            }[];
        };
    };
    'qa-live': {
        layout: string;
        title: string;
        subtitle: string;
    };
    bullets: {
        layout: string;
        title: string;
        body: string;
    };
    split: {
        layout: string;
        title: string;
        leftTitle: string;
        leftBody: string;
        rightTitle: string;
        rightBody: string;
    };
    quote: {
        layout: string;
        title: string;
        body: string;
        quoteAuthor: string;
    };
    embed: {
        layout: string;
        title: string;
        embedTool: string;
        embedRoomId: string;
    };
    'source-view': {
        layout: string;
        title: string;
        subtitle: string;
    };
    'chart-bar': {
        layout: string;
        title: string;
        subtitle: string;
        chart: {
            type: string;
            unit: string;
            items: {
                label: string;
                value: number;
            }[];
        };
    };
    'chart-line': {
        layout: string;
        title: string;
        subtitle: string;
        chart: {
            type: string;
            unit: string;
            items: {
                label: string;
                value: number;
            }[];
        };
    };
    'chart-donut': {
        layout: string;
        title: string;
        subtitle: string;
        chart: {
            type: string;
            unit: string;
            items: {
                label: string;
                value: number;
            }[];
        };
    };
    'chart-radial': {
        layout: string;
        title: string;
        subtitle: string;
        chart: {
            type: string;
            unit: string;
            items: {
                label: string;
                value: number;
            }[];
        };
    };
    title: {
        layout: string;
        title: string;
        subtitle: string;
    };
};
export declare const LAYOUT_LABELS: {
    title: string;
    bullets: string;
    split: string;
    quote: string;
    embed: string;
    toc: string;
    upcoming: string;
    spotlight: string;
    'qa-live': string;
    'kpi-digest': string;
    'source-view': string;
    chart: string;
    canvas: string;
};
export declare const EVENT_SOURCE_LABELS: {
    c3_activity: string;
    c3_food: string;
    c3_holiday: string;
    outlook: string;
    routine: string;
    manual: string;
};
export declare const TRANSITION_LABELS: {
    slide: string;
    fade: string;
    zoom: string;
    rotate: string;
    pixelate: string;
    flip: string;
    none: string;
};
export declare const REVEAL_LABELS: {
    all: string;
    'top-down': string;
    pop: string;
    unblur: string;
    'slide-up': string;
    'zoom-in': string;
    typewriter: string;
};
export declare const FONT_LABELS: {
    consid: string;
    sans: string;
    serif: string;
    mono: string;
};
export declare const RX_EMOJIS: string[];
export declare const EMBED_TOOL_META: {
    id: string;
    label: string;
    createLabel: string;
    prefix: string;
    defaultTitle: string;
}[];
export declare const EMBED_TOOL_SET: Set<string>;
export declare const normalizeEmbedToolId: (raw: any) => string;
export declare const STRUCTURED_CLIP_KINDS: Set<string>;
/**
 * Samlar och filtrerar inbäddningsbara rum från Graph-katalogen och öppna Space-flikar.
 */
export declare function collectEmbedRoomCandidates({ catalogLinks, liveDocs, currentRoomId, query, toolFilter }?: {
    catalogLinks?: never[] | undefined;
    currentRoomId?: string | undefined;
    liveDocs?: never[] | undefined;
    query?: string | undefined;
    toolFilter?: string | undefined;
}): any[];
/**
 * Beräknar atomär `slide.moveBlocks`-operation vid piltangents-nudge av markerade block.
 * @param {{ slide?: Record<string, unknown> | null, selectedBlockIds?: Set<string> | null, key?: string, stepPx?: number, slideRect?: DOMRect | { width?: number, height?: number } | null }} [opts]
 */
export declare function computeNudgeMoveBlocksOp({ slide, selectedBlockIds, key, stepPx, slideRect }?: {
    slide?: Record<string, unknown> | null;
    selectedBlockIds?: Set<string> | null;
    key?: string;
    stepPx?: number;
    slideRect?: DOMRect | {
        width?: number;
        height?: number;
    } | null;
}): {
    type: string;
    slideId: unknown;
    freeBlockPatches: {
        id: string;
        x: number;
        y: number;
    }[];
    offsetsPatch?: {} | undefined;
} | null;
/**
 * Avgör vilket steg i Esc-hierarkin som ska köras.
 */
export declare function resolveDeckEscapeAction({ hasSuiteModal, hasRefPopover, modalKind, themePopOpen, embedPickerOpen, activeEditable, selectedBlockCount, hasActiveFreeBlock, selectedThumbCount, hasInsertTool, presenting }?: {
    activeEditable?: boolean | undefined;
    embedPickerOpen?: boolean | undefined;
    hasActiveFreeBlock?: boolean | undefined;
    hasInsertTool?: boolean | undefined;
    hasRefPopover?: boolean | undefined;
    hasSuiteModal?: boolean | undefined;
    modalKind?: null | undefined;
    presenting?: boolean | undefined;
    selectedBlockCount?: number | undefined;
    selectedThumbCount?: number | undefined;
    themePopOpen?: boolean | undefined;
}): "blur-editable" | "clear-selection" | "close-modal" | "exit-present" | "ignore" | "none" | "ref-popover";
