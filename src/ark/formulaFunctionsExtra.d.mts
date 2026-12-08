import { evalOrgFormula } from './orgFormulas.mjs';
import { evalGoalFormula } from './goalFormulas.mjs';
import { evalSuiteFormulaFunction } from './suiteFormulas.mjs';
export { evalGoalFormula, evalOrgFormula, evalSuiteFormulaFunction };
/** Expandera en SERIE/SEQUENCE-specifikation till en 2D-matris av tal. */
export declare function expandSequenceArgs(count?: number, cols?: number, start?: number, step?: number): number[][];
/** Räknar röster, gillanden eller kommentarer från `itemMeta` över celler/intervall. */
export declare function evalMetaCountFunction(name: any, evalArgNodes: any, ctx: any): number;
export declare function callExtraFunction(name: any, args: any, evalArgNodes: any, ctx: any): any;
