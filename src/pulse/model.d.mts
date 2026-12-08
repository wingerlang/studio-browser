import { buildPulseCheckinWidgetTokens, computePulseCheckinSummary, emitPulseAttendanceToStore } from './checkin.mjs';
export { buildPulseCheckinWidgetTokens, computePulseCheckinSummary, emitPulseAttendanceToStore };
export declare function createPulseState({ id, title, prompt, kind, options, checkin, eventId, boundConceptId, createdAt }?: {
    boundConceptId?: string | undefined;
    checkin?: boolean | undefined;
    createdAt?: number | undefined;
    eventId?: string | undefined;
    id?: string | undefined;
    kind?: string | undefined;
    options?: never[] | undefined;
    prompt?: string | undefined;
    title?: string | undefined;
}): {
    kind: string;
    id: string;
    title: string;
    createdAt: number;
    seq: number;
    closedAt: null;
    resultsVisible: boolean;
    answerPreview: string;
    maxVotesPerWord: number;
    wordVotes: {};
    activeQuestionId: string;
    people: {};
    questions: {
        q_1: {
            id: string;
            kind: string;
            prompt: string;
            options: {
                id: string;
                label: string;
            }[];
            min: number;
            max: number;
        };
    };
    responses: never[];
};
export declare function getUserWordVoteCount(state: any, questionId: any, word: any, userId: any): any;
export declare function hasUserContributedWord(state: any, questionId: any, word: any, userId: any): any;
export declare const PULSE_OPS: {
    'question.add'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            questions: any[];
            meta?: boolean | undefined;
        };
    };
    'question.activate'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'response.submit'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        error?: undefined;
        ok: boolean;
        state: any;
        touched: {
            responses: boolean;
        };
        duplicateWord?: undefined;
    } | {
        state?: undefined;
        touched?: undefined;
        ok: boolean;
        error: string;
        duplicateWord: string;
    };
    'response.update'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            responses: boolean;
        };
    };
    'response.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            responses: boolean;
        };
    };
    'results.toggle'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'preview.set'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'votes.limit.set'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'reaction.bump'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            reactions: boolean;
        };
    };
    'duel.vote'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            duelVotes: boolean;
        };
    };
    'layout.set'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'word.color'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            wordColors: boolean;
        };
    };
    'word.move'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            wordPositions: boolean;
        };
    };
    'annotation.create'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            annotations: boolean;
        };
    };
    'annotation.update'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            annotations: boolean;
        };
    };
    'annotation.delete'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            annotations: boolean;
        };
    };
    'timer.start'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'timer.stop'(state: any, _op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'watermark.set'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'pulse.title'(state: any, op: any, actor: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            meta: boolean;
        };
    };
    'word.echo'(state: any, op: any, actor: any, at: any): {
        ok: boolean;
        error: any;
    } | {
        ok: boolean;
        state: any;
        touched: {
            responses: boolean;
        };
    };
};
export declare function applyPulseOp(state: any, op: any, actor?: {
    id: string;
    name: string;
    role: string;
}, at?: number): any;
export declare function projectPulseState(state: any, viewerId?: string, opts?: {}): any;
export declare function patchForPulse(state: any, touched: any): {
    seq: any;
    full: any;
} | {
    seq: any;
};
export declare function applyPulsePatch(state: any, patch: any): any;
/** Räkna frekvenser för ordmoln med skiftlägesoberoende gruppering. */
export declare function computeWordFrequencies(responses: any, questionId: any): any[];
export declare function computeChoiceStats(question: any, responses: any): any;
export declare function computeScaleStats(responses: any, questionId: any, min?: number, max?: number): {
    avg: number;
    count: any;
    buckets: {};
};
/** Konvertera topp 5 ord eller alternativ till Live Board-lappar. */
export declare function topPulseItems(state: any, limit?: number): any;
/**
 * Placerar ord i ett sammanflätat korsordsliknande rutnät där gemensamma bokstäver korsar varandra.
 * @param {{word: string, count: number, weight: number}[]} words
 */
export declare function buildCrosswordLayout(words: {
    word: string;
    count: number;
    weight: number;
}[]): {
    cells: any[];
    placed: any[];
    bounds: {
        minX: number;
        maxX: number;
        minY: number;
        maxY: number;
    };
};
/**
 * Packar ord tätt i en sammanhängande typografisk klump (blandat horisontellt och vertikalt).
 * @param {{word: string, count: number, weight: number}[]} words
 */
export declare function buildPackedPosterLayout(words: {
    word: string;
    count: number;
    weight: number;
}[], compact?: boolean): {
    items: {
        w: number;
        h: number;
        idx: number;
        word: string;
        count: number;
        weight: number;
        fontSize: number;
        vertical: boolean;
        x: number;
        y: number;
    }[];
    width: number;
    height: number;
};
/**
 * Placerar ord i en gyllene vinkel-konstellation med kollisionslösning så att inga noder klipps eller överlappar.
 * @param {{word: string, count: number, weight: number}[]} words
 */
export declare function buildConstellationLayout(words: {
    word: string;
    count: number;
    weight: number;
}[], compact?: boolean): {
    width: number;
    height: number;
    items: {
        word: string;
        count: number;
        weight: number;
        fontSize: number;
        boxW: number;
        boxH: number;
        x: number;
        y: number;
    }[];
};
