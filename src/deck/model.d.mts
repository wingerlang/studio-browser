export { DECK_DATA_KINDS, DECK_DATA_KIND_LABELS, DECK_DATA_PRESETS, DECK_DATA_VIEW_LABELS, DECK_DATA_VIEW_MODES, parseDataSourceContent, resolveDataSourceToken, sanitizeDataSource, sanitizeDataSources, sanitizeSlideDataView } from './dataSources.mjs';
export { makeSlide } from './modelSlide.mjs';
export { DECK_FONTS, DECK_FREE_BLOCK_KINDS, DECK_LAYOUTS, DECK_REVEAL_MODES, DECK_SLIDE_NUMBER_MODES, DECK_SLIDE_NUMBER_POSITIONS, DECK_TRANSITIONS, DECK_ZONE_ALIGNS, DECK_ZONE_ORIENTATIONS, applyDeckPatch, canAddSlides, canEditSlides, getDeckPermissions, parseEmbedRoomInput, projectDeck } from './modelState.mjs';
export { DECK_TEMPLATES, createDeckState } from './modelTemplates.mjs';
export { computeAutoToc, getDeckContext, getDeckMaster, getSlideAutoStatus, resolveDeckTokens, sanitizeMasterStamp, toIsoDateStockholm } from './modelTokens.mjs';
export declare const DECK_OPS: {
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
    'deck.dataSource.upsert'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
            slides?: boolean | undefined;
        };
    };
    'deck.dataSource.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
            slides: boolean;
        };
    };
    'deck.accessScope'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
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
};
export declare function applyDeckOp(state: any, op: any, actor: any, at?: number): any;
