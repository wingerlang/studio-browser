/**
 * Projicerar ett Ark-dokument med strikt Zero-Leak-filtrering för inbäddning i Deck.
 * @param {Record<string, unknown>} rawDoc
 * @param {{ id?: string, name?: string, role?: string, isGuest?: boolean, via?: string } | null} [actor]
 */
export declare function projectArkDocForDeck(rawDoc: Record<string, unknown>, actor?: {
    id?: string;
    name?: string;
    role?: string;
    isGuest?: boolean;
    via?: string;
} | null): any;
/**
 * Skapar en reaktiv kontroller för inbäddade Ark-reglage, scenarier och Multiversum (Värld A / B) i Deck.
 * @param {{
 *  doc: Record<string, unknown>,
 *  actor?: { id?: string, name?: string, role?: string, isGuest?: boolean, via?: string } | null,
 *  presenting?: boolean,
 *  initialMode?: 'sandbox' | 'live',
 *  onLiveOp?: ((op: Record<string, unknown>) => void | Promise<void>) | null,
 *  onStateChange?: ((state: Record<string, unknown>) => void) | null
 * }} opts
 */
export declare function createDeckArkLiveController(opts: {
    doc: Record<string, unknown>;
    actor?: {
        id?: string;
        name?: string;
        role?: string;
        isGuest?: boolean;
        via?: string;
    } | null;
    presenting?: boolean;
    initialMode?: 'sandbox' | 'live';
    onLiveOp?: ((op: Record<string, unknown>) => void | Promise<void>) | null;
    onStateChange?: ((state: Record<string, unknown>) => void) | null;
}): {
    getState: () => {
        sliders: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            unit: any;
            display: string;
            value: any;
            min: any;
            max: any;
            step: any;
            delta: any;
            deltaBadge: any;
        }[];
        toggles: {
            id: any;
            sheetId: any;
            cellKey: string;
            title: string;
            checked: boolean;
        }[];
        kpis: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            display: string;
            numeric: any;
            delta: any;
            deltaBadge: any;
            multiverse: {
                aDisplay: any;
                bDisplay: any;
                deltaDisplay: any;
                diverges: any;
            } | null;
        }[];
        ready: boolean;
        title: string;
        mode: string;
        canLiveEdit: boolean;
        guest: boolean;
        activeWorld: string;
        hasMultiverse: boolean;
        multiverseInputs: {
            sheetId: string;
            key: string;
            fullId: string;
            spec: import("../../types/ark.mjs").MultiverseSpec;
        }[];
        scenarios: {
            id: any;
            name: string;
            isActive: boolean;
            isBase: boolean;
        }[];
        activeScenarioId: any;
        dirtyCount: number;
        evalWorkbook?: {
            sheets: {};
        } | undefined;
        multiverse?: {
            hasMultiverse: boolean;
            inputs: never[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: null;
            worldB: null;
        } | {
            hasMultiverse: boolean;
            inputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: {
                sheets: {};
            };
            worldB: {
                sheets: {};
            };
        } | null | undefined;
    };
    setMode: (nextMode: any) => {
        sliders: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            unit: any;
            display: string;
            value: any;
            min: any;
            max: any;
            step: any;
            delta: any;
            deltaBadge: any;
        }[];
        toggles: {
            id: any;
            sheetId: any;
            cellKey: string;
            title: string;
            checked: boolean;
        }[];
        kpis: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            display: string;
            numeric: any;
            delta: any;
            deltaBadge: any;
            multiverse: {
                aDisplay: any;
                bDisplay: any;
                deltaDisplay: any;
                diverges: any;
            } | null;
        }[];
        ready: boolean;
        title: string;
        mode: string;
        canLiveEdit: boolean;
        guest: boolean;
        activeWorld: string;
        hasMultiverse: boolean;
        multiverseInputs: {
            sheetId: string;
            key: string;
            fullId: string;
            spec: import("../../types/ark.mjs").MultiverseSpec;
        }[];
        scenarios: {
            id: any;
            name: string;
            isActive: boolean;
            isBase: boolean;
        }[];
        activeScenarioId: any;
        dirtyCount: number;
        evalWorkbook?: {
            sheets: {};
        } | undefined;
        multiverse?: {
            hasMultiverse: boolean;
            inputs: never[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: null;
            worldB: null;
        } | {
            hasMultiverse: boolean;
            inputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: {
                sheets: {};
            };
            worldB: {
                sheets: {};
            };
        } | null | undefined;
    };
    setSliderValue: (cellKey: any, rawValue: any, sheetId?: null) => {
        sliders: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            unit: any;
            display: string;
            value: any;
            min: any;
            max: any;
            step: any;
            delta: any;
            deltaBadge: any;
        }[];
        toggles: {
            id: any;
            sheetId: any;
            cellKey: string;
            title: string;
            checked: boolean;
        }[];
        kpis: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            display: string;
            numeric: any;
            delta: any;
            deltaBadge: any;
            multiverse: {
                aDisplay: any;
                bDisplay: any;
                deltaDisplay: any;
                diverges: any;
            } | null;
        }[];
        ready: boolean;
        title: string;
        mode: string;
        canLiveEdit: boolean;
        guest: boolean;
        activeWorld: string;
        hasMultiverse: boolean;
        multiverseInputs: {
            sheetId: string;
            key: string;
            fullId: string;
            spec: import("../../types/ark.mjs").MultiverseSpec;
        }[];
        scenarios: {
            id: any;
            name: string;
            isActive: boolean;
            isBase: boolean;
        }[];
        activeScenarioId: any;
        dirtyCount: number;
        evalWorkbook?: {
            sheets: {};
        } | undefined;
        multiverse?: {
            hasMultiverse: boolean;
            inputs: never[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: null;
            worldB: null;
        } | {
            hasMultiverse: boolean;
            inputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: {
                sheets: {};
            };
            worldB: {
                sheets: {};
            };
        } | null | undefined;
    };
    toggleCell: (cellKey: any, checked: any, sheetId?: null) => {
        sliders: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            unit: any;
            display: string;
            value: any;
            min: any;
            max: any;
            step: any;
            delta: any;
            deltaBadge: any;
        }[];
        toggles: {
            id: any;
            sheetId: any;
            cellKey: string;
            title: string;
            checked: boolean;
        }[];
        kpis: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            display: string;
            numeric: any;
            delta: any;
            deltaBadge: any;
            multiverse: {
                aDisplay: any;
                bDisplay: any;
                deltaDisplay: any;
                diverges: any;
            } | null;
        }[];
        ready: boolean;
        title: string;
        mode: string;
        canLiveEdit: boolean;
        guest: boolean;
        activeWorld: string;
        hasMultiverse: boolean;
        multiverseInputs: {
            sheetId: string;
            key: string;
            fullId: string;
            spec: import("../../types/ark.mjs").MultiverseSpec;
        }[];
        scenarios: {
            id: any;
            name: string;
            isActive: boolean;
            isBase: boolean;
        }[];
        activeScenarioId: any;
        dirtyCount: number;
        evalWorkbook?: {
            sheets: {};
        } | undefined;
        multiverse?: {
            hasMultiverse: boolean;
            inputs: never[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: null;
            worldB: null;
        } | {
            hasMultiverse: boolean;
            inputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: {
                sheets: {};
            };
            worldB: {
                sheets: {};
            };
        } | null | undefined;
    };
    selectMultiverseWorld: (branch: any) => {
        sliders: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            unit: any;
            display: string;
            value: any;
            min: any;
            max: any;
            step: any;
            delta: any;
            deltaBadge: any;
        }[];
        toggles: {
            id: any;
            sheetId: any;
            cellKey: string;
            title: string;
            checked: boolean;
        }[];
        kpis: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            display: string;
            numeric: any;
            delta: any;
            deltaBadge: any;
            multiverse: {
                aDisplay: any;
                bDisplay: any;
                deltaDisplay: any;
                diverges: any;
            } | null;
        }[];
        ready: boolean;
        title: string;
        mode: string;
        canLiveEdit: boolean;
        guest: boolean;
        activeWorld: string;
        hasMultiverse: boolean;
        multiverseInputs: {
            sheetId: string;
            key: string;
            fullId: string;
            spec: import("../../types/ark.mjs").MultiverseSpec;
        }[];
        scenarios: {
            id: any;
            name: string;
            isActive: boolean;
            isBase: boolean;
        }[];
        activeScenarioId: any;
        dirtyCount: number;
        evalWorkbook?: {
            sheets: {};
        } | undefined;
        multiverse?: {
            hasMultiverse: boolean;
            inputs: never[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: null;
            worldB: null;
        } | {
            hasMultiverse: boolean;
            inputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: {
                sheets: {};
            };
            worldB: {
                sheets: {};
            };
        } | null | undefined;
    };
    selectScenario: (scenarioId: any) => {
        sliders: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            unit: any;
            display: string;
            value: any;
            min: any;
            max: any;
            step: any;
            delta: any;
            deltaBadge: any;
        }[];
        toggles: {
            id: any;
            sheetId: any;
            cellKey: string;
            title: string;
            checked: boolean;
        }[];
        kpis: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            display: string;
            numeric: any;
            delta: any;
            deltaBadge: any;
            multiverse: {
                aDisplay: any;
                bDisplay: any;
                deltaDisplay: any;
                diverges: any;
            } | null;
        }[];
        ready: boolean;
        title: string;
        mode: string;
        canLiveEdit: boolean;
        guest: boolean;
        activeWorld: string;
        hasMultiverse: boolean;
        multiverseInputs: {
            sheetId: string;
            key: string;
            fullId: string;
            spec: import("../../types/ark.mjs").MultiverseSpec;
        }[];
        scenarios: {
            id: any;
            name: string;
            isActive: boolean;
            isBase: boolean;
        }[];
        activeScenarioId: any;
        dirtyCount: number;
        evalWorkbook?: {
            sheets: {};
        } | undefined;
        multiverse?: {
            hasMultiverse: boolean;
            inputs: never[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: null;
            worldB: null;
        } | {
            hasMultiverse: boolean;
            inputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: {
                sheets: {};
            };
            worldB: {
                sheets: {};
            };
        } | null | undefined;
    };
    resetSandbox: () => {
        sliders: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            unit: any;
            display: string;
            value: any;
            min: any;
            max: any;
            step: any;
            delta: any;
            deltaBadge: any;
        }[];
        toggles: {
            id: any;
            sheetId: any;
            cellKey: string;
            title: string;
            checked: boolean;
        }[];
        kpis: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            display: string;
            numeric: any;
            delta: any;
            deltaBadge: any;
            multiverse: {
                aDisplay: any;
                bDisplay: any;
                deltaDisplay: any;
                diverges: any;
            } | null;
        }[];
        ready: boolean;
        title: string;
        mode: string;
        canLiveEdit: boolean;
        guest: boolean;
        activeWorld: string;
        hasMultiverse: boolean;
        multiverseInputs: {
            sheetId: string;
            key: string;
            fullId: string;
            spec: import("../../types/ark.mjs").MultiverseSpec;
        }[];
        scenarios: {
            id: any;
            name: string;
            isActive: boolean;
            isBase: boolean;
        }[];
        activeScenarioId: any;
        dirtyCount: number;
        evalWorkbook?: {
            sheets: {};
        } | undefined;
        multiverse?: {
            hasMultiverse: boolean;
            inputs: never[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: null;
            worldB: null;
        } | {
            hasMultiverse: boolean;
            inputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: {
                sheets: {};
            };
            worldB: {
                sheets: {};
            };
        } | null | undefined;
    };
    updateSourceDoc: (nextDoc: any, nextActor?: {
        id?: string;
        name?: string;
        role?: string;
        isGuest?: boolean;
        via?: string;
    }) => {
        sliders: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            unit: any;
            display: string;
            value: any;
            min: any;
            max: any;
            step: any;
            delta: any;
            deltaBadge: any;
        }[];
        toggles: {
            id: any;
            sheetId: any;
            cellKey: string;
            title: string;
            checked: boolean;
        }[];
        kpis: {
            id: any;
            sheetId: any;
            cellKey: any;
            title: any;
            display: string;
            numeric: any;
            delta: any;
            deltaBadge: any;
            multiverse: {
                aDisplay: any;
                bDisplay: any;
                deltaDisplay: any;
                diverges: any;
            } | null;
        }[];
        ready: boolean;
        title: string;
        mode: string;
        canLiveEdit: boolean;
        guest: boolean;
        activeWorld: string;
        hasMultiverse: boolean;
        multiverseInputs: {
            sheetId: string;
            key: string;
            fullId: string;
            spec: import("../../types/ark.mjs").MultiverseSpec;
        }[];
        scenarios: {
            id: any;
            name: string;
            isActive: boolean;
            isBase: boolean;
        }[];
        activeScenarioId: any;
        dirtyCount: number;
        evalWorkbook?: {
            sheets: {};
        } | undefined;
        multiverse?: {
            hasMultiverse: boolean;
            inputs: never[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: null;
            worldB: null;
        } | {
            hasMultiverse: boolean;
            inputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            diffKeysBySheet: Record<string, Set<string>>;
            bySheet: Record<string, Record<string, any>>;
            byFullId: Map<string, any>;
            worldA: {
                sheets: {};
            };
            worldB: {
                sheets: {};
            };
        } | null | undefined;
    };
};
/**
 * Monterar interaktiva Ark-sliders, Scenario- och Multiversumväljare (Värld A / B) i en Deck-container.
 * Använder endast rena DOM-noder utan HTML-injektion.
 * @param {HTMLElement} hostEl
 * @param {Parameters<typeof createDeckArkLiveController>[0]} options
 */
export declare function mountDeckArkLiveEmbed(hostEl: HTMLElement, options: Parameters<typeof createDeckArkLiveController>[0]): {
    controller: {
        getState: () => {
            sliders: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                unit: any;
                display: string;
                value: any;
                min: any;
                max: any;
                step: any;
                delta: any;
                deltaBadge: any;
            }[];
            toggles: {
                id: any;
                sheetId: any;
                cellKey: string;
                title: string;
                checked: boolean;
            }[];
            kpis: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                display: string;
                numeric: any;
                delta: any;
                deltaBadge: any;
                multiverse: {
                    aDisplay: any;
                    bDisplay: any;
                    deltaDisplay: any;
                    diverges: any;
                } | null;
            }[];
            ready: boolean;
            title: string;
            mode: string;
            canLiveEdit: boolean;
            guest: boolean;
            activeWorld: string;
            hasMultiverse: boolean;
            multiverseInputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            scenarios: {
                id: any;
                name: string;
                isActive: boolean;
                isBase: boolean;
            }[];
            activeScenarioId: any;
            dirtyCount: number;
            evalWorkbook?: {
                sheets: {};
            } | undefined;
            multiverse?: {
                hasMultiverse: boolean;
                inputs: never[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: null;
                worldB: null;
            } | {
                hasMultiverse: boolean;
                inputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: {
                    sheets: {};
                };
                worldB: {
                    sheets: {};
                };
            } | null | undefined;
        };
        setMode: (nextMode: any) => {
            sliders: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                unit: any;
                display: string;
                value: any;
                min: any;
                max: any;
                step: any;
                delta: any;
                deltaBadge: any;
            }[];
            toggles: {
                id: any;
                sheetId: any;
                cellKey: string;
                title: string;
                checked: boolean;
            }[];
            kpis: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                display: string;
                numeric: any;
                delta: any;
                deltaBadge: any;
                multiverse: {
                    aDisplay: any;
                    bDisplay: any;
                    deltaDisplay: any;
                    diverges: any;
                } | null;
            }[];
            ready: boolean;
            title: string;
            mode: string;
            canLiveEdit: boolean;
            guest: boolean;
            activeWorld: string;
            hasMultiverse: boolean;
            multiverseInputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            scenarios: {
                id: any;
                name: string;
                isActive: boolean;
                isBase: boolean;
            }[];
            activeScenarioId: any;
            dirtyCount: number;
            evalWorkbook?: {
                sheets: {};
            } | undefined;
            multiverse?: {
                hasMultiverse: boolean;
                inputs: never[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: null;
                worldB: null;
            } | {
                hasMultiverse: boolean;
                inputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: {
                    sheets: {};
                };
                worldB: {
                    sheets: {};
                };
            } | null | undefined;
        };
        setSliderValue: (cellKey: any, rawValue: any, sheetId?: null) => {
            sliders: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                unit: any;
                display: string;
                value: any;
                min: any;
                max: any;
                step: any;
                delta: any;
                deltaBadge: any;
            }[];
            toggles: {
                id: any;
                sheetId: any;
                cellKey: string;
                title: string;
                checked: boolean;
            }[];
            kpis: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                display: string;
                numeric: any;
                delta: any;
                deltaBadge: any;
                multiverse: {
                    aDisplay: any;
                    bDisplay: any;
                    deltaDisplay: any;
                    diverges: any;
                } | null;
            }[];
            ready: boolean;
            title: string;
            mode: string;
            canLiveEdit: boolean;
            guest: boolean;
            activeWorld: string;
            hasMultiverse: boolean;
            multiverseInputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            scenarios: {
                id: any;
                name: string;
                isActive: boolean;
                isBase: boolean;
            }[];
            activeScenarioId: any;
            dirtyCount: number;
            evalWorkbook?: {
                sheets: {};
            } | undefined;
            multiverse?: {
                hasMultiverse: boolean;
                inputs: never[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: null;
                worldB: null;
            } | {
                hasMultiverse: boolean;
                inputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: {
                    sheets: {};
                };
                worldB: {
                    sheets: {};
                };
            } | null | undefined;
        };
        toggleCell: (cellKey: any, checked: any, sheetId?: null) => {
            sliders: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                unit: any;
                display: string;
                value: any;
                min: any;
                max: any;
                step: any;
                delta: any;
                deltaBadge: any;
            }[];
            toggles: {
                id: any;
                sheetId: any;
                cellKey: string;
                title: string;
                checked: boolean;
            }[];
            kpis: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                display: string;
                numeric: any;
                delta: any;
                deltaBadge: any;
                multiverse: {
                    aDisplay: any;
                    bDisplay: any;
                    deltaDisplay: any;
                    diverges: any;
                } | null;
            }[];
            ready: boolean;
            title: string;
            mode: string;
            canLiveEdit: boolean;
            guest: boolean;
            activeWorld: string;
            hasMultiverse: boolean;
            multiverseInputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            scenarios: {
                id: any;
                name: string;
                isActive: boolean;
                isBase: boolean;
            }[];
            activeScenarioId: any;
            dirtyCount: number;
            evalWorkbook?: {
                sheets: {};
            } | undefined;
            multiverse?: {
                hasMultiverse: boolean;
                inputs: never[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: null;
                worldB: null;
            } | {
                hasMultiverse: boolean;
                inputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: {
                    sheets: {};
                };
                worldB: {
                    sheets: {};
                };
            } | null | undefined;
        };
        selectMultiverseWorld: (branch: any) => {
            sliders: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                unit: any;
                display: string;
                value: any;
                min: any;
                max: any;
                step: any;
                delta: any;
                deltaBadge: any;
            }[];
            toggles: {
                id: any;
                sheetId: any;
                cellKey: string;
                title: string;
                checked: boolean;
            }[];
            kpis: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                display: string;
                numeric: any;
                delta: any;
                deltaBadge: any;
                multiverse: {
                    aDisplay: any;
                    bDisplay: any;
                    deltaDisplay: any;
                    diverges: any;
                } | null;
            }[];
            ready: boolean;
            title: string;
            mode: string;
            canLiveEdit: boolean;
            guest: boolean;
            activeWorld: string;
            hasMultiverse: boolean;
            multiverseInputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            scenarios: {
                id: any;
                name: string;
                isActive: boolean;
                isBase: boolean;
            }[];
            activeScenarioId: any;
            dirtyCount: number;
            evalWorkbook?: {
                sheets: {};
            } | undefined;
            multiverse?: {
                hasMultiverse: boolean;
                inputs: never[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: null;
                worldB: null;
            } | {
                hasMultiverse: boolean;
                inputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: {
                    sheets: {};
                };
                worldB: {
                    sheets: {};
                };
            } | null | undefined;
        };
        selectScenario: (scenarioId: any) => {
            sliders: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                unit: any;
                display: string;
                value: any;
                min: any;
                max: any;
                step: any;
                delta: any;
                deltaBadge: any;
            }[];
            toggles: {
                id: any;
                sheetId: any;
                cellKey: string;
                title: string;
                checked: boolean;
            }[];
            kpis: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                display: string;
                numeric: any;
                delta: any;
                deltaBadge: any;
                multiverse: {
                    aDisplay: any;
                    bDisplay: any;
                    deltaDisplay: any;
                    diverges: any;
                } | null;
            }[];
            ready: boolean;
            title: string;
            mode: string;
            canLiveEdit: boolean;
            guest: boolean;
            activeWorld: string;
            hasMultiverse: boolean;
            multiverseInputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            scenarios: {
                id: any;
                name: string;
                isActive: boolean;
                isBase: boolean;
            }[];
            activeScenarioId: any;
            dirtyCount: number;
            evalWorkbook?: {
                sheets: {};
            } | undefined;
            multiverse?: {
                hasMultiverse: boolean;
                inputs: never[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: null;
                worldB: null;
            } | {
                hasMultiverse: boolean;
                inputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: {
                    sheets: {};
                };
                worldB: {
                    sheets: {};
                };
            } | null | undefined;
        };
        resetSandbox: () => {
            sliders: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                unit: any;
                display: string;
                value: any;
                min: any;
                max: any;
                step: any;
                delta: any;
                deltaBadge: any;
            }[];
            toggles: {
                id: any;
                sheetId: any;
                cellKey: string;
                title: string;
                checked: boolean;
            }[];
            kpis: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                display: string;
                numeric: any;
                delta: any;
                deltaBadge: any;
                multiverse: {
                    aDisplay: any;
                    bDisplay: any;
                    deltaDisplay: any;
                    diverges: any;
                } | null;
            }[];
            ready: boolean;
            title: string;
            mode: string;
            canLiveEdit: boolean;
            guest: boolean;
            activeWorld: string;
            hasMultiverse: boolean;
            multiverseInputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            scenarios: {
                id: any;
                name: string;
                isActive: boolean;
                isBase: boolean;
            }[];
            activeScenarioId: any;
            dirtyCount: number;
            evalWorkbook?: {
                sheets: {};
            } | undefined;
            multiverse?: {
                hasMultiverse: boolean;
                inputs: never[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: null;
                worldB: null;
            } | {
                hasMultiverse: boolean;
                inputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: {
                    sheets: {};
                };
                worldB: {
                    sheets: {};
                };
            } | null | undefined;
        };
        updateSourceDoc: (nextDoc: any, nextActor?: {
            id?: string;
            name?: string;
            role?: string;
            isGuest?: boolean;
            via?: string;
        }) => {
            sliders: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                unit: any;
                display: string;
                value: any;
                min: any;
                max: any;
                step: any;
                delta: any;
                deltaBadge: any;
            }[];
            toggles: {
                id: any;
                sheetId: any;
                cellKey: string;
                title: string;
                checked: boolean;
            }[];
            kpis: {
                id: any;
                sheetId: any;
                cellKey: any;
                title: any;
                display: string;
                numeric: any;
                delta: any;
                deltaBadge: any;
                multiverse: {
                    aDisplay: any;
                    bDisplay: any;
                    deltaDisplay: any;
                    diverges: any;
                } | null;
            }[];
            ready: boolean;
            title: string;
            mode: string;
            canLiveEdit: boolean;
            guest: boolean;
            activeWorld: string;
            hasMultiverse: boolean;
            multiverseInputs: {
                sheetId: string;
                key: string;
                fullId: string;
                spec: import("../../types/ark.mjs").MultiverseSpec;
            }[];
            scenarios: {
                id: any;
                name: string;
                isActive: boolean;
                isBase: boolean;
            }[];
            activeScenarioId: any;
            dirtyCount: number;
            evalWorkbook?: {
                sheets: {};
            } | undefined;
            multiverse?: {
                hasMultiverse: boolean;
                inputs: never[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: null;
                worldB: null;
            } | {
                hasMultiverse: boolean;
                inputs: {
                    sheetId: string;
                    key: string;
                    fullId: string;
                    spec: import("../../types/ark.mjs").MultiverseSpec;
                }[];
                diffKeysBySheet: Record<string, Set<string>>;
                bySheet: Record<string, Record<string, any>>;
                byFullId: Map<string, any>;
                worldA: {
                    sheets: {};
                };
                worldB: {
                    sheets: {};
                };
            } | null | undefined;
        };
    };
    render: () => void;
    updateDoc: (nextDoc: any, nextActor: any) => void;
    destroy: () => void;
} | null;
