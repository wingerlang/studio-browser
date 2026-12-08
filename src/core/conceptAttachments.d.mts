import { addNode, getNode } from './node.mjs';
/**
 * Normaliserar bilagemetadata från `source/blobStore.mjs` eller `SourceObject.media[]` utan osäkra URL:er.
 * @param {Record<string, any> | null | undefined} raw
 */
export declare function normalizeAttachmentMeta(raw: Record<string, any> | null | undefined): {
    blobId: string;
    sha256: string;
    url: string;
    thumbUrl: string;
    mime: string;
    filename: string;
    size: number | null;
    width: number | null;
    height: number | null;
    createdAt: number;
} | null;
/**
 * Skapar en enhetlig bilage-facet ovanpå `blobStore.mjs`-metadata och/eller `SourceObject`.
 * Privata bilagor skyddas automatiskt med `inheritParent:false` + `denyMode:'invisible'` och läggs i `partitionStore`.
 * @param {Parameters<typeof addNode>[0]} graph
 * @param {string | null} conceptNodeId
 * @param {Record<string, any>} [opts]
 */
export declare function createAttachmentFacet(graph: Parameters<typeof addNode>[0], conceptNodeId: string | null, { id, blobMeta, sourceObject, sourceRoomId, title, tags, visibilityPartition, ownerPrincipalId, security, unbound, actorId, now, partitionStore }?: Record<string, any>): any;
/**
 * Synkar bilagor från ett `Source`-dokument till ett Koncepts bilagefacets utan dubbletter.
 * @param {Parameters<typeof getNode>[0]} graph
 * @param {Record<string, any>} sourceDoc
 * @param {string} conceptNodeId
 * @param {Record<string, any>} [opts]
 */
export declare function syncSourceAttachmentsToConcept(graph: Parameters<typeof getNode>[0], sourceDoc: Record<string, any>, conceptNodeId: string, { actorId, now, partitionStore, onlyApproved, onlyBound }?: Record<string, any>): {
    created: any[];
    skipped: number;
};
/**
 * Zero-Leak-projektion av alla bilagefacets under ett Koncept för en given `principalId`.
 * Privata eller nekade bilagor med `denyMode:'invisible'` ger 0 bytes och räknas inte in.
 * @param {Parameters<typeof getNode>[0]} graph
 * @param {string} conceptNodeId
 * @param {string} principalId
 * @param {{ directory?: any, labelRegistry?: any, partitionStore?: Map<string, unknown> | null }} [opts]
 */
export declare function listConceptAttachments(graph: Parameters<typeof getNode>[0], conceptNodeId: string, principalId: string, { directory, labelRegistry, partitionStore }?: {
    directory?: any;
    labelRegistry?: any;
    partitionStore?: Map<string, unknown> | null;
}): ({
    title?: undefined;
    visibilityPartition?: undefined;
    provenance?: undefined;
    id: any;
    redacted: boolean;
    labelHint: any;
    attachment?: undefined;
    sourceObjectId?: undefined;
} | {
    labelHint?: undefined;
    id: any;
    redacted: boolean;
    title: any;
    attachment: any;
    visibilityPartition: any;
    sourceObjectId: any;
    provenance: any;
})[];
