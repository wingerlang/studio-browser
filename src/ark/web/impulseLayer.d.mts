export declare function clearXrayHold(host: any): void;
export declare function toggleXray(host: any): void;
export declare function setXrayLens(host: any, lens: any, { enable }?: {
    enable?: boolean | undefined;
}): void;
export declare function cycleXrayLens(host: any): void;
/** Renderar Röntgen-överlägg (linjer, härkomst, känslighet eller död kod) med rena SVG-DOM-noder. */
export declare function renderXrayOverlay(host: any): void;
/** Startar beroendeimpuls-strålar mellan källcell och beroende celler. */
export declare function triggerDependencyImpulse(host: any, sheetId: any, impulse: any, { continuous }?: {
    continuous?: boolean | undefined;
}): void;
/** Uppdaterar beroende celler in-place när ett tickande smartobjekt (@klocka/@timer) ändras. */
export declare function handleLiveObjectTick(host: any, stats?: null): void;
/** Renderar aktiva beroendeimpulser som animerade SVG-strålar. */
export declare function renderImpulseOverlay(host: any, { replay }?: {
    replay?: boolean | undefined;
}): void;
