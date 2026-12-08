/**
 * Synkar speglade kolumner (t.ex. `A–C`) från ett öppet käll-Ark till ett skyddat Vault-Ark
 * utan att någonsin röra chefens egna kolumner bredvid.
 * @param {Record<string, any>} vaultDoc
 * @param {Record<string, any>} sourceDoc
 * @returns {{ changed: boolean, doc: Record<string, any> }}
 */
export declare function syncVaultArkFromSource(vaultDoc: Record<string, any>, sourceDoc: Record<string, any>): {
    changed: boolean;
    doc: Record<string, any>;
};
/**
 * Skapar ett helt separat, skyddat Vault-Ark från ett öppet käll-Ark genom att spegla
 * valda kolumner (default `A–C`) med `liveRef.readOnly = true` och egna privata kolumner bredvid.
 * @param {Record<string, any>} sourceDoc
 * @param {{
 *   vaultId?: string,
 *   vaultTitle?: string,
 *   sourceRoomId: string,
 *   sourceSheetId?: string,
 *   mirrorCols?: number[],
 *   extraColumns?: Array<{title: string, type?: string, width?: number}>
 * }} opts
 */
export declare function createVaultArkFromSource(sourceDoc: Record<string, any>, opts: {
    vaultId?: string;
    vaultTitle?: string;
    sourceRoomId: string;
    sourceSheetId?: string;
    mirrorCols?: number[];
    extraColumns?: Array<{
        title: string;
        type?: string;
        width?: number;
    }>;
}): Record<string, any>;
