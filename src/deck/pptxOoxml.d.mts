export type OoxmlTextStyle = {
    align?: string;
    fontSize?: number;
    bold?: boolean;
    italic?: boolean;
    color?: string;
    bulletChar?: string;
    hasBuNone?: boolean;
};
/** @typedef {{ align?: string, fontSize?: number, bold?: boolean, italic?: boolean, color?: string, bulletChar?: string, hasBuNone?: boolean }} OoxmlTextStyle */
/** Avkodar vanliga XML-entiteter och numeriska kodpunkter. */
export declare function decodeXmlEntities(xmlText: any): string;
/** Läser ett attributvärde ur en öppen XML-taggsträng. */
export declare function readXmlAttr(attrs: any, attrName: any): string;
/** Löser en relativ OOXML-sökväg (`ppt/slides/../media/image1.png` -> `ppt/media/image1.png`). */
export declare function resolveOoxmlTarget(baseDir: any, target: any): string | null;
/** Läser alla `<Relationship .../>` ur en `.rels`-XML-fil. */
export declare function parseRelationships(relsXml: any): Map<string, {
    id: string;
    type: string;
    target: string;
    targetMode: string;
}>;
/** Extraherar innehållet i det första matchande balanserade XML-elementet `<tagName ...>...</tagName>`. */
export declare function extractTagBlock(xml: any, tagName: any): any;
/** Itererar direkta `<p:sp>`, `<p:pic>`, `<p:grpSp>` och `<p:graphicFrame>` i dokumentordning. */
export declare function iterSpTreeChildren(spTreeXml: any): {
    tag: string;
    xml: any;
}[];
/** @type {Record<string, string>} */
export declare const DEFAULT_CLR_MAP: Record<string, string>;
/** Beräknar läsbar kontrastfärg (`#FFFFFF` eller `#1E1B18`) mot given hex-bakgrund. */
export declare function pickContrastTextColor(bgHex: any): "#1E1B18" | "#FFFFFF";
/** Läser `<a:clrScheme>` ur `ppt/theme/theme*.xml`. */
export declare function parseThemeColors(themeXml: any): Record<string, string>;
/** Läser `<p:clrMap ...>` eller `<p:clrMapOvr><a:overrideClrMapping .../></p:clrMapOvr>`. */
export declare function parseColorMap(xml: any, fallbackMap?: Record<string, string>): {
    [x: string]: string;
};
/** Löser `<a:solidFill>...</a:solidFill>` eller `<a:srgbClr>`/`<a:schemeClr>` inklusive `lumMod`/`lumOff`/`tint`/`shade`. */
export declare function resolveFillColor(fillXml: any, themeColors?: {}, clrMap?: Record<string, string>): string;
/** Läser slidedimensioner i EMU ur `ppt/presentation.xml`. */
export declare function parseSlideSizeEmu(presXml: any): {
    w: number;
    h: number;
};
/** Läser `<a:xfrm>` (off, ext, rotation) från en `<p:spPr>`/`<p:grpSpPr>`. */
export declare function parseXfrmEmu(spPrXml: any): {
    hasXfrm: boolean;
    offX: number;
    offY: number;
    extW: number;
    extH: number;
    rotation: number;
};
/** Läser nivåstil (`<a:lvl1pPr>`). @returns {OoxmlTextStyle} */
export declare function parseTextLevelStyle(lvlXml: any, themeColors: any, clrMap: any): OoxmlTextStyle;
/** Extraherar box-fyllning, kantlinje och hörnradie från `<p:spPr>` (isolerad från textfärg). */
export declare function extractShapeBoxStyle(spXml: any, opts?: {}): {
    bg: string;
    borderColor: string;
    borderWidth: number;
    radius: number;
    padding: number;
};
/**
 * Extraherar stycken med `<a:br/>`, fet/kursiv stil, storlek, färg, justering och Wingdings-symboler.
 * @param {string} txBodyXml
 * @param {{ themeColors?: Record<string, string>, clrMap?: Record<string, string>, defaultStyle?: OoxmlTextStyle, isBody?: boolean }} [opts]
 */
export declare function extractRichTextFromTxBody(txBodyXml: string, { themeColors, clrMap, defaultStyle, isBody }?: {
    themeColors?: Record<string, string>;
    clrMap?: Record<string, string>;
    defaultStyle?: OoxmlTextStyle;
    isBody?: boolean;
}): {
    text: string;
    plainLines: never[];
    fontSize: number;
    fontWeight: string;
    fontStyle: string;
    color: any;
    align: string | undefined;
};
