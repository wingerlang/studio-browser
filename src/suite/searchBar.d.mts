/**
 * Avgör om ett objekt matchar aktivt sök- och filtertillstånd.
 * @param {{searchText?: string, type?: string, authorId?: string, authorName?: string, contributors?: string[], tags?: string[]}} entry
 */
export declare function matchesSearchFilter(entry: {
    searchText?: string;
    type?: string;
    authorId?: string;
    authorName?: string;
    contributors?: string[];
    tags?: string[];
}, filter?: {}): boolean;
/**
 * Monterar och styr den delade Ctrl/Cmd+F sök- och filterlisten i ett Studio-verktyg.
 */
export declare function createSuiteSearchController({ mountEl, placeholder, types, getPeople, onChange, onStepMatch, onClose }: {
    getPeople?: (() => never[]) | undefined;
    mountEl: any;
    onChange?: (() => void) | undefined;
    onClose?: (() => void) | undefined;
    onStepMatch?: (() => void) | undefined;
    placeholder?: string | undefined;
    types?: {
        id: string;
        label: string;
    }[] | undefined;
}): {
    el: HTMLDivElement;
    getState: () => {
        open: boolean;
        query: string;
        type: string;
        person: string;
        mode: string;
        matched: number;
        total: number;
        activeIndex: number;
        active: boolean;
    };
    isOpen: () => boolean;
    isActive: () => boolean;
    refreshPeople(list: any): void;
    open(): void;
    close(): void;
    setStats(matched: any, total: any, activeIndex?: number): void;
};
