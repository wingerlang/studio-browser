// Fasad för säker, beroendefri formel- och formateringsmotor i Concept | Ark.
// ZERO eval / new Function. Stöder svenska och engelska funktionsnamn, bladreferenser och cykelskydd.

export {ARK_FUNCTION_CATALOG, matchFormulaAutocomplete} from './formulaCatalog.mjs';
export {buildQuickCalcFormula, evaluateSheet, evaluateWorkbook, previewFormulaResult, resolveSmartRangeForQuickCalc} from './formulaEval.mjs';
export {formatCellValue, parseNumericInput} from './formulaFormat.mjs';
export {expandSequenceArgs} from './formulaFunctionsExtra.mjs';
export {
 ARK_ERRORS,
 ArkFormulaError,
 cellKey,
 colIndexToLabel,
 colLabelToIndex,
 expandRange,
 isArkError,
 parseCellKey,
 parseColumnOnlyRef,
 parseColumnRangeRef,
 parseRangeRef
} from './formulaRanges.mjs';
export {cycleRefLockAtCursor, extractFormulaRefTokens, rewriteFormulaSheetRename, shiftFormulaReferences} from './formulaRefs.mjs';
export {tokenizeFormula} from './formulaTokens.mjs';
export {solveGoalSeek} from './goalSeek.mjs';
