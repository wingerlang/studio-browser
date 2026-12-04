/** @type {Record<string, {id: string, name: string, description: string, emoji: string, title: string, sections: any[], notes: any[], settings: Record<string, unknown>}>} */
export declare const TEMPLATES: Record<string, {
    id: string;
    name: string;
    description: string;
    emoji: string;
    title: string;
    sections: any[];
    notes: any[];
    settings: Record<string, unknown>;
}>;
export declare function listTemplates(extra?: {}): {
    id: any;
    name: any;
    description: any;
    emoji: any;
}[];
/** Gör en mall av ett befintligt board (admin: ”Spara som mall”). */
export declare function templateFromState(state: any, { id, name, description }: {
    description?: string | undefined;
    id: any;
    name: any;
}): {
    id: any;
    name: any;
    emoji: string;
    description: string;
    title: any;
    sections: {
        id: any;
        title: any;
        hint: any;
        x: any;
        y: any;
        w: any;
        h: any;
        color: any;
        pickLimit: any;
        locked: any;
    }[];
    notes: {
        id: any;
        kind: any;
        text: any;
        color: any;
        x: any;
        y: any;
        w: any;
        h: any;
        pinned: boolean;
    }[];
    settings: any;
};
