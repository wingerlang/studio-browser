export type ArkDoc = import('../types/ark.d.mts').ArkDoc;
export type FacilitateState = import('../types/core.d.mts').FacilitateState;
export type DemoBundleSpec = import('../types/suite.d.mts').DemoBundleSpec;
/** Bygger demo 1: Pulsande Timer & Impuls-fabrik. @returns {DemoBundleSpec} */
export declare function buildTimerImpulseFactoryDemo(): DemoBundleSpec;
/** Bygger demo 2: Lås Vinsten & Kretskort. @returns {DemoBundleSpec} */
export declare function buildLockProfitCircuitDemo(): DemoBundleSpec;
/** Bygger demo 3: Inline Multiversum & Monte Carlo. @returns {DemoBundleSpec} */
export declare function buildMultiverseMonteCarloDemo(): DemoBundleSpec;
