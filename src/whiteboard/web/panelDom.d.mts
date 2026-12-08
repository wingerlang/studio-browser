/** Skapar ett DOM-element med attribut, egenskaper, stilar, händelser och barnnoder. */
export declare function dom(tag: any, opts?: null, ...children: any[]): any;
/** Skapar en säker SVG-ikon som DOM-nod utifrån ikonregistret. */
export declare function iconNode(name: any, size?: number): any;
/** Bygger ett enhetligt QR-kort som DOM-nod utan strängtolkning. */
export declare function qrCardNode({ joinUrl, size }?: {
    joinUrl?: string | undefined;
    size?: number | undefined;
}): any;
export declare function loadCustomTemplates(): any;
export declare function saveCustomTemplate(id: any, tpl: any): void;
export declare function openModal(board: any, contentNodes: any, { size, label }?: {
    label?: string | undefined;
    size?: string | undefined;
}): {
    el: any;
    close: () => void;
    onClose: (fn: any) => number;
};
export declare function confirmDialog(board: any, { title, body, confirmLabel, cancelLabel, danger }: {
    body: any;
    cancelLabel?: string | undefined;
    confirmLabel?: string | undefined;
    danger?: boolean | undefined;
    title: any;
}): Promise<any>;
export declare function copyBoardText(board: any, text: any, what: any): Promise<void>;
export declare function adminKey(board: any): any;
export declare function boardApi(board: any, path: any, init?: {}): Promise<Response>;
