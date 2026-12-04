/** Matchar Ctrl/Cmd+B, Ctrl/Cmd+I, Ctrl/Cmd+U samt Alt+Shift+5 (överstrykning). */
export declare function matchTextFormatShortcut(e: any): "bold" | "italic" | "strike" | "underline" | null;
/**
 * Växlar markdown-markering (`**`, `*`, `__`, `~~`) runt markerad text eller aktuellt ord/label.
 */
export declare function toggleMarkdownWrap(rawText: any, selStart?: number, selEnd?: number, kind?: string): {
    value: string;
    selectionStart: any;
    selectionEnd: any;
};
/** Växlar formatering på en hel textsträng (för t.ex. valda lappar, noder eller fria block). */
export declare function toggleMarkdownWholeText(rawText: any, kind?: string): string;
/**
 * Omvandlar redan HTML-eskaperad text med inline-markdown (`**`, `*`, `__`, `~~`) till säker HTML
 * utan att förstöra http/https-URL:er.
 */
export declare function applyInlineMarkdownHtml(escapedText: any): string;
/** Applicerar fetstil/kursiv/understrykning/genomstrykning på aktivt contenteditable-, input- eller textarea-element. */
export declare function applyFormatToEditableElement(el: any, kind: any): boolean;
/**
 * Kopplar universella textformateringsgenvägar (Ctrl+B, Ctrl+I, Ctrl+U, Alt+Shift+5)
 * till en webbkomponents ShadowRoot eller root-element.
 */
export declare function attachUniversalTextFormatShortcuts(targetRoot: any, { onObjectFormat, shouldIgnore }?: {
    onObjectFormat?: null | undefined;
    shouldIgnore?: null | undefined;
}): () => void;
