/**
 * Skapar eller uppdaterar idempotent en deltagares rad i deltagar-arket utifrån `participantKey`.
 * Bevarar eventuellt manuellt ifyllt matval i `D{rad}` om inkommande `foodChoice` är tomt.
 *
 * @param {Record<string, any>} doc
 * @param {{
 *   sheetId?: string,
 *   participantKey: string,
 *   name: string,
 *   office?: string,
 *   rsvpStatus?: string,
 *   wantsFood?: boolean,
 *   foodChoice?: string | null,
 *   dietaryNotes?: string | null,
 *   actorId?: string,
 *   overwriteFood?: boolean
 * }} opts
 * @returns {{ changed: boolean, doc: Record<string, any>, sheetId: string, rowIndex: number, rowNumber: number, focusCellKey: string }}
 */
export declare function upsertParticipantRow(doc: Record<string, any>, opts: {
    sheetId?: string;
    participantKey: string;
    name: string;
    office?: string;
    rsvpStatus?: string;
    wantsFood?: boolean;
    foodChoice?: string | null;
    dietaryNotes?: string | null;
    actorId?: string;
    overwriteFood?: boolean;
}): {
    changed: boolean;
    doc: Record<string, any>;
    sheetId: string;
    rowIndex: number;
    rowNumber: number;
    focusCellKey: string;
};
