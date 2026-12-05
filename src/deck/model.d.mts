export declare const DECK_LAYOUTS: string[];
export declare const DECK_TRANSITIONS: string[];
export declare const DECK_REVEAL_MODES: string[];
export declare const DECK_FONTS: string[];
export declare const DECK_SLIDE_NUMBER_MODES: string[];
export declare const DECK_SLIDE_NUMBER_POSITIONS: string[];
export declare const DECK_ZONE_ALIGNS: string[];
export declare const DECK_ZONE_ORIENTATIONS: string[];
export declare const DECK_FREE_BLOCK_KINDS: string[];
/** @param {Date | number | string} [dateInput] */
export declare function toIsoDateStockholm(dateInput?: Date | number | string): string;
export declare function getDeckContext(stateOrRaw: any, fallbackOfficeName?: string): {
    organizationName: string;
    officeName: string;
    meetingDate: any;
    meetingTime: string;
    periodStart: any;
    periodEnd: any;
    seriesId: string | null;
    eventId: string | null;
    frozenAt: any;
    frozenValues: {
        nowIso: any;
        organizationName: string;
        officeName: string;
        meetingDate: any;
        meetingTime: string;
        periodStart: any;
        periodEnd: any;
    } | null;
};
export declare function resolveDeckTokens(text: any, stateOrContext?: null, opts?: {}): string;
export declare function computeAutoToc(state: any, { tocSlideId, fallbackOfficeName, nowDate }?: {
    fallbackOfficeName?: string | undefined;
    nowDate?: undefined;
    tocSlideId?: null | undefined;
}): {
    items: {
        slideId: any;
        index: number;
        number: number;
        title: string;
        sectionGroup: string;
        ownerName: string;
        estimatedMinutes: any;
        slideCount: number;
        isCurrent: boolean;
        isDone: boolean;
    }[];
    totalMinutes: number;
};
export declare function getDeckMaster(state: any): {
    header: string;
    footer: string;
    leftZone: string;
    rightZone: string;
    showDeckTitleInFooter: boolean;
    slideNumber: {
        mode: any;
        position: any;
        orientation: any;
        rotation: number;
        offsetX: number;
        offsetY: number;
    };
    zones: {
        header: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        footer: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        leftZone: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        rightZone: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        content: {
            align: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
    };
    font: any;
    stageSize: {
        w: number;
        h: number;
    };
};
export declare function getSlideAutoStatus(slide: any, state?: null): {
    isAuto: boolean;
    frozen: boolean;
    kind: string;
    label: string;
    title: string;
} | null;
export declare const DECK_TEMPLATES: {
    blank: {
        id: string;
        name: string;
        slides: {
            layout: string;
            title: string;
            subtitle: string;
            accent: string;
        }[];
    };
    kickoff: {
        id: string;
        name: string;
        slides: ({
            layout: string;
            title: string;
            subtitle: string;
            accent: string;
            revealMode?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            body?: undefined;
            quoteAuthor?: undefined;
        } | {
            subtitle?: undefined;
            layout: string;
            title: string;
            body: string;
            accent: string;
            revealMode: string;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            quoteAuthor?: undefined;
        } | {
            subtitle?: undefined;
            revealMode?: undefined;
            layout: string;
            title: string;
            leftTitle: string;
            leftBody: string;
            rightTitle: string;
            rightBody: string;
            accent: string;
            body?: undefined;
            quoteAuthor?: undefined;
        } | {
            subtitle?: undefined;
            revealMode?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            layout: string;
            title: string;
            body: string;
            quoteAuthor: string;
            accent: string;
        })[];
    };
    retro_summary: {
        id: string;
        name: string;
        slides: ({
            revealMode?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            body?: undefined;
            layout: string;
            title: string;
            subtitle: string;
            accent: string;
        } | {
            subtitle?: undefined;
            revealMode?: undefined;
            body?: undefined;
            layout: string;
            title: string;
            leftTitle: string;
            leftBody: string;
            rightTitle: string;
            rightBody: string;
            accent: string;
        } | {
            subtitle?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            layout: string;
            title: string;
            body: string;
            accent: string;
            revealMode: string;
        })[];
    };
    pitch: {
        id: string;
        name: string;
        slides: ({
            revealMode?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            body?: undefined;
            quoteAuthor?: undefined;
            layout: string;
            title: string;
            subtitle: string;
            accent: string;
        } | {
            subtitle?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            quoteAuthor?: undefined;
            layout: string;
            title: string;
            body: string;
            accent: string;
            revealMode: string;
        } | {
            subtitle?: undefined;
            revealMode?: undefined;
            body?: undefined;
            quoteAuthor?: undefined;
            layout: string;
            title: string;
            leftTitle: string;
            leftBody: string;
            rightTitle: string;
            rightBody: string;
            accent: string;
        } | {
            subtitle?: undefined;
            revealMode?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            layout: string;
            title: string;
            body: string;
            quoteAuthor: string;
            accent: string;
        })[];
    };
    monthly_meeting: {
        id: string;
        name: string;
        slides: ({
            revealMode?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            body?: undefined;
            layout: string;
            title: string;
            subtitle: string;
            accent: string;
            notes: string;
            showTocProgress?: undefined;
            kpis?: undefined;
            sectionGroup?: undefined;
            dataBinding?: undefined;
            ownerName?: undefined;
            estimatedMinutes?: undefined;
            qaConfig?: undefined;
        } | {
            notes?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            body?: undefined;
            layout: string;
            title: string;
            subtitle: string;
            accent: string;
            showTocProgress: boolean;
            revealMode: string;
            kpis?: undefined;
            sectionGroup?: undefined;
            dataBinding?: undefined;
            ownerName?: undefined;
            estimatedMinutes?: undefined;
            qaConfig?: undefined;
        } | {
            notes?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            showTocProgress?: undefined;
            layout: string;
            title: string;
            subtitle: string;
            ownerName: string;
            estimatedMinutes: number;
            accent: string;
            kpis: {
                value: string;
                label: string;
                delta: string;
                source: string;
            }[];
            body: string;
            revealMode: string;
            sectionGroup?: undefined;
            dataBinding?: undefined;
            qaConfig?: undefined;
        } | {
            notes?: undefined;
            subtitle?: undefined;
            revealMode?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            showTocProgress?: undefined;
            kpis?: undefined;
            layout: string;
            title: string;
            sectionGroup: string;
            ownerName: string;
            estimatedMinutes: number;
            accent: string;
            body: string;
            dataBinding?: undefined;
            qaConfig?: undefined;
        } | {
            notes?: undefined;
            subtitle?: undefined;
            revealMode?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            showTocProgress?: undefined;
            kpis?: undefined;
            sectionGroup?: undefined;
            layout: string;
            title: string;
            ownerName: string;
            estimatedMinutes: number;
            accent: string;
            body: string;
            dataBinding?: undefined;
            qaConfig?: undefined;
        } | {
            notes?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            body?: undefined;
            showTocProgress?: undefined;
            kpis?: undefined;
            sectionGroup?: undefined;
            layout: string;
            title: string;
            subtitle: string;
            ownerName: string;
            estimatedMinutes: number;
            accent: string;
            dataBinding: {
                source: string;
                horizonDays: number;
                includeOutlook: boolean;
                includeRoutines: boolean;
                viewStyle: string;
                selectedUids: never[];
                customOverrides: {};
                manualItems: never[];
                routineFooter: string;
                promptFooter: string;
                lastSyncedAt: string;
                cachedItems: never[];
            };
            revealMode: string;
            qaConfig?: undefined;
        } | {
            notes?: undefined;
            subtitle?: undefined;
            revealMode?: undefined;
            body?: undefined;
            showTocProgress?: undefined;
            kpis?: undefined;
            sectionGroup?: undefined;
            dataBinding?: undefined;
            layout: string;
            title: string;
            leftTitle: string;
            leftBody: string;
            rightTitle: string;
            rightBody: string;
            ownerName: string;
            estimatedMinutes: number;
            accent: string;
            qaConfig?: undefined;
        } | {
            notes?: undefined;
            revealMode?: undefined;
            leftTitle?: undefined;
            leftBody?: undefined;
            rightTitle?: undefined;
            rightBody?: undefined;
            body?: undefined;
            showTocProgress?: undefined;
            kpis?: undefined;
            sectionGroup?: undefined;
            dataBinding?: undefined;
            ownerName?: undefined;
            estimatedMinutes?: undefined;
            layout: string;
            title: string;
            subtitle: string;
            accent: string;
            qaConfig: {
                subprompt: string;
                showQr: boolean;
                qaSource: string;
                pulseRoomId: string;
            };
        })[];
    };
};
export declare function makeSlide(raw?: {}, fallbackId?: string): {
    id: any;
    layout: any;
    transition: any;
    revealMode: any;
    revealStep: number;
    blockEffects: {};
    stageSize: {
        w: number;
        h: number;
    } | null;
    offsets: {};
    sizes: {};
    title: string;
    subtitle: string;
    body: string;
    leftTitle: string;
    leftBody: string;
    rightTitle: string;
    rightBody: string;
    quoteAuthor: string;
    embedTool: any;
    embedRoomId: any;
    accent: any;
    notes: string;
    includeInToc: any;
    tocTitle: string;
    sectionGroup: string;
    ownerName: string;
    estimatedMinutes: number | null;
    hidden: boolean;
    showTocProgress: boolean;
    freeBlocks: {
        id: any;
        kind: any;
        text: string;
        imageUrl: string;
        x: number;
        y: number;
        w: number | null;
        h?: number | undefined;
        zIndex?: number | undefined;
        align: any;
        color: string;
        bg?: string | undefined;
        rotation: number;
        updatedById?: string | undefined;
        updatedByName?: string | undefined;
        meta?: import("../types/core.mjs").ItemMeta | undefined;
    }[];
    dataBinding?: {
        source: string;
        horizonDays: number;
        includeOutlook: boolean;
        includeRoutines: boolean;
        viewStyle: any;
        selectedUids: any;
        customOverrides: {};
        manualItems: any;
        routineFooter: string;
        promptFooter: string;
        lastSyncedAt: string;
        cachedItems: any;
    } | null | undefined;
    spotlight?: {
        dateBadge: string;
        facts: any;
        qrUrl: any;
        qrLabel: string;
        imageUrl: string;
    } | null | undefined;
    qaConfig?: {
        subprompt: string;
        showQr: boolean;
        qaSource: string;
        pulseRoomId: string;
    } | null | undefined;
    kpis?: {
        value: string;
        label: string;
        delta: string;
        source: string;
    }[] | undefined;
    sourceBinding?: {
        sourceId: string;
        viewId: string;
        mode: any;
        layout: any;
        limit: number;
        filter: any;
        frozenAt: number | null;
        frozenBy: string | null;
        snapshotItems: any;
    } | null | undefined;
    liveRef?: {
        sourceTool: any;
        sourceRoomId: any;
        sourcePageId: any;
        sourceBlockId: any;
        sourceEntityId: any;
        field: any;
        itemIndex: number;
    } | null | undefined;
    coreRefNodeId?: string | undefined;
    interactionMode?: string | undefined;
    createdBy?: string | undefined;
    updatedById?: string | undefined;
    updatedByName?: string | undefined;
    meta?: import("../types/core.mjs").ItemMeta | undefined;
};
export declare function getDeckPermissions(state: any): {
    editMode: any;
    navMode: string;
    allowQa: boolean;
    allowReactions: boolean;
};
export declare function canEditSlides(state: any, actor: any): boolean;
export declare function canAddSlides(state: any, actor: any): boolean;
export declare function createDeckState({ id, title, template, createdAt, organizationName, officeName, meetingDate, periodStart }?: {
    createdAt?: number | undefined;
    id?: string | undefined;
    meetingDate?: string | undefined;
    officeName?: string | undefined;
    organizationName?: string | undefined;
    periodStart?: string | undefined;
    template?: string | undefined;
    title?: string | undefined;
}): {
    schemaVersion: number;
    kind: string;
    id: string;
    title: string;
    createdAt: number;
    seq: number;
    theme: string;
    surface: string;
    followOnly: boolean;
    context: {
        organizationName: string;
        officeName: string;
        meetingDate: any;
        meetingTime: string;
        periodStart: any;
        periodEnd: any;
        seriesId: string | null;
        eventId: string | null;
        frozenAt: any;
        frozenValues: {
            nowIso: any;
            organizationName: string;
            officeName: string;
            meetingDate: any;
            meetingTime: string;
            periodStart: any;
            periodEnd: any;
        } | null;
    };
    permissions: {
        editMode: string;
        navMode: string;
        allowQa: boolean;
        allowReactions: boolean;
    };
    master: {
        header: string;
        footer: string;
        leftZone: string;
        rightZone: string;
        showDeckTitleInFooter: boolean;
        slideNumber: {
            mode: any;
            position: any;
            orientation: any;
            rotation: number;
            offsetX: number;
            offsetY: number;
        };
        zones: {
            header: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
            footer: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
            leftZone: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
            rightZone: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
            content: {
                align: any;
                orientation: any;
                rotation: number;
                offsetX: number;
                offsetY: number;
            };
        };
        font: any;
        stageSize: {
            w: number;
            h: number;
        };
    };
    activeSlideId: any;
    slides: any;
    qa: never[];
    reactions: never[];
    timer: null;
    watermark: null;
    liveWidgets: {};
};
export declare const DECK_OPS: {
    'slide.goto'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'slide.step'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.add'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.update'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.appendBullet'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.move'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides?: undefined;
        };
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'deck.follow'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'deck.permissions'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'deck.title'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'deck.theme'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'deck.surface'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'deck.master'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'deck.restore'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
            meta: boolean;
        };
    };
    'deck.context.set'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'slide.createFromEvent'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'deck.timer'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'deck.watermark'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'qa.add'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            qa: boolean;
        };
    };
    'qa.resolve'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            qa: boolean;
        };
    };
    'qa.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            qa: boolean;
        };
    };
    'reaction.send'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            reactions: boolean;
        };
    };
    'slide.bindSource'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.freezeSource'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.addFreeBlock'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.updateFreeBlock'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.deleteFreeBlock'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides?: undefined;
        };
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.reorderFreeBlock'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.moveBlocks'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.deleteBlocks'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides?: undefined;
        };
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'slide.duplicateFreeBlocks'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            slides: boolean;
        };
    };
    'widget.update'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            widgets: boolean;
        };
    };
};
/**
 * Tolkar rums-ID, relativ sökväg, query-sträng eller fullständig länk för inbäddat verktyg.
 * Returnerar `{ok: true, roomId, tool}` eller `{ok: false, error}`.
 */
export declare function parseEmbedRoomInput(raw: any, _depth?: number): {
    ok: boolean;
    error: any;
} | {
    ok: boolean;
    roomId: string;
    tool: string;
};
export declare function applyDeckOp(state: any, op: any, actor: any, at?: number): any;
export declare function projectDeck(state: any, actor: any): any;
export declare function applyDeckPatch(state: any, patch: any): any;
