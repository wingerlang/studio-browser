export declare const SMART_SLIDE_CATEGORIES: readonly {
    id: string;
    label: string;
}[];
export declare function getSmartSlideCards(): {
    id: string;
    cat: string;
    badge: string;
    title: string;
    hint: string;
    keywords: string;
}[];
export declare function renderSmartSlideGridHtml(query?: string, category?: string): string;
export declare function renderSmartSlideModalHtml(el: any): string;
