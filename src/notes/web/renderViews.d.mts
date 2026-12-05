export declare const PIN_SVG = "<svg viewBox=\"0 0 24 24\" width=\"14\" height=\"14\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path class=\"n-pin-body\" d=\"M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z\"/></svg>";
export declare function renderNotesShellHtml(el: any, { theme, surface, customSurface, viewMode, allPages, allTags, filteredPages }: {
    allPages: any;
    allTags: any;
    customSurface: any;
    filteredPages: any;
    surface: any;
    theme: any;
    viewMode: any;
}): string;
export declare function renderKeepViewHtml(el: any, pages: any): string;
export declare function renderKeepCardPreviewHtml(el: any, page: any, editable: any): any;
export declare function renderKeepCardHtml(el: any, page: any): string;
export declare function renderNotebookViewHtml(el: any, filteredPages: any): string;
export declare function renderPageEditorHtml(el: any, page: any, editable: any): string;
export declare function renderNotesModalHtml(el: any): string;
