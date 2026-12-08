/** Beräknar min/max/steg för ett inline sifferreglage utifrån basvärde och ev. explicita gränser. */
export declare function deriveSliderBounds(baseValue?: number, spec?: {}): {
    min: number;
    max: number;
    step: number;
};
/** Tolkar `{{slider:Ark@Doc!B4|0..500|step=10|unit=kr}}` eller `{{edit:Ark@...}}`. */
export declare function parseLivingSliderToken(raw: any): {
    kind: string;
    raw: string;
    target: string;
    min: number | undefined;
    max: number | undefined;
    step: number | undefined;
    unit: string;
    label: string;
    hasExplicitBounds: boolean;
} | null;
/** Tolkar `{{chart:Ark@Doc!A1:B5|type=bar}}` / `{{diagram:...}}` / `{{sparkline:...}}`. */
export declare function parseLivingChartToken(raw: any): {
    kind: string;
    raw: string;
    target: string;
    chartType: string;
    title: string;
} | null;
/** Klassificerar levande prosa-tokens (`{{slider:...}}`, `{{edit:...}}`, `{{chart:...}}`) till ConceptChip. */
export declare function classifyLivingProseChip(raw: any, { resolveToken, graphResolved, catalog }?: {
    catalog?: null | undefined;
    graphResolved?: null | undefined;
    resolveToken?: null | undefined;
}): {
    kind: string;
    raw: any;
    target: string;
    min: number;
    max: number;
    step: number;
    value: any;
    unit: string;
    label: string;
    dirty: boolean;
    display: string;
    plain: string;
    meta: any;
    chartType?: undefined;
} | {
    unit?: undefined;
    value?: undefined;
    min?: undefined;
    max?: undefined;
    step?: undefined;
    label?: undefined;
    dirty?: undefined;
    kind: string;
    raw: any;
    target: string;
    chartType: string;
    display: string;
    plain: string;
    meta: any;
} | null;
/** Klassificerar `[[ref:ark:...]]`, `{{...}}` samt levande prosa-tokens. */
export declare function classifyDataOrLivingToken(raw: any, { resolveToken, graphResolved, catalog, preserveContextTokens }?: {
    catalog?: null | undefined;
    graphResolved?: null | undefined;
    preserveContextTokens?: boolean | undefined;
    resolveToken?: null | undefined;
}): {
    kind: string;
    raw: any;
    target: string;
    min: number;
    max: number;
    step: number;
    value: any;
    unit: string;
    label: string;
    dirty: boolean;
    display: string;
    plain: string;
    meta: any;
    chartType?: undefined;
} | {
    unit?: undefined;
    value?: undefined;
    min?: undefined;
    max?: undefined;
    step?: undefined;
    label?: undefined;
    dirty?: undefined;
    kind: string;
    raw: any;
    target: string;
    chartType: string;
    display: string;
    plain: string;
    meta: any;
} | {
    kind: string;
    raw: any;
    liveClock?: string | undefined;
    liveKey?: any;
    isArkNumeric?: boolean | undefined;
    dirty?: boolean | undefined;
    display: string;
    plain: string;
    meta: any;
} | null;
