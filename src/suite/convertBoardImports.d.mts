/**
 * Konvertera en Concept | Pulse-session till ett komplett Concept | Board-dokument.
 */
export declare function pulseToBoardState(pulseDoc: any, { id, actor }?: {
    actor?: {
        id: string;
        name: string;
    } | undefined;
    id?: string | undefined;
}): import("../whiteboard/modelState.mjs").BoardState;
/**
 * Konvertera en Concept | Mind-tankekarta till ett Concept | Board-dokument.
 */
export declare function mindToBoardState(mindDoc: any, { id, actor }?: {
    actor?: {
        id: string;
        name: string;
    } | undefined;
    id?: string | undefined;
}): import("../whiteboard/modelState.mjs").BoardState;
