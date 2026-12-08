/** Returnerar true om operationen ska registreras i ångra/gör-om-stacken. */
export declare function isUndoableOp(op: any): boolean;
/** Bygger en inverterad operation för att kunna ångra en lokal Ark-operation. */
export declare function buildInverseOp(prevDoc: any, op: any): any;
/** Beräknar visuell signatur för att undvika onödiga omrenderingar vid synk. */
export declare function docVisualSig(doc: any): string;
/** Hämtar grafkatalog för @-omnämnanden och [[ref:...]]-chips. */
export declare function loadArkGraphCatalog(host: any): Promise<any>;
/** Hämtar externa användningar för Röntgen-vyn. */
export declare function fetchArkExternalUsages(host: any): Promise<void>;
/** Ansluter WebSocket-realtidssynk för Ark-rummet. */
export declare function connectArkRealtime(host: any): void;
/** Applicerar granskat textförslag från Review-verktygsraden på en cell. */
export declare function applySuggestedArkEdit(host: any, review: any): boolean;
