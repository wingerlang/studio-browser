/** Bygger index över teman, slideMasters och slideLayouts (bakgrunder, platshållare och fasta layout-bilder). */
export declare function buildMasterLayoutIndex(entries: any, decoder: any): {
    masters: Map<any, any>;
    layouts: Map<any, any>;
};
/** Extraherar synliga slide-element i exakt z-ordning med procentsatta koordinater. */
export declare function extractOrderedSlideElements(slideXml: any, slideRels: any, layoutCtx: any, slideSize: any): any[];
/** Läser talaranteckningar för en slide via dess `.rels`. */
export declare function extractSlideNotes(slideRels: any, entries: any, decoder: any): string;
