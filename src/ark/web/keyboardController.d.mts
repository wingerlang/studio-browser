/** Registrerar aktivt nedtryckt piltangent för "pil + Enter"-riktningsstöd. */
export declare function recordArrowKeyDown(host: any, key: any): void;
/** Returnerar riktning om en piltangent hålls nedtryckt samtidigt som Enter. */
export declare function getHeldArrowMoveDir(host: any): {
    dx: number;
    dy: number;
} | null;
/** Hanterar keyup på host/document för piltangenter och Alt-Röntgen. */
export declare function handleHostKeyUp(host: any, e: any): void;
/** Hanterar tangenttryckningar på värd- och dokumentnivå för Concept | Ark. */
export declare function handleHostKeyDown(host: any, e: any): void;
