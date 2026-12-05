/** Tolka svenskt/internationellt talformat ('1 250,50', '42.5', '15%', '1200 kr', '150 km', '8 h'). */
export declare function parseNumericInput(raw: any): {
    numeric: number;
    kind: string;
    unit?: any;
} | null;
/** Formatera beräknat cellvärde enligt kolumntyp och metadata. */
export declare function formatCellValue(value: any, colType?: string, colMeta?: {}): any;
