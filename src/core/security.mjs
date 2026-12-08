// Granulär ReBAC-säkerhet för Concept Core v2 (fasad med full exportparitet).

export {
 DENY_MODES,
 PRINCIPAL_KINDS,
 SECURITY_ACTIONS,
 addPrincipal,
 createLabelRegistry,
 createPrincipalDirectory,
 evaluateAccess,
 expandPrincipalIds,
 registerLabel
} from './securityAccess.mjs';

export {
 createPartitionStore,
 declassifyNode,
 freezeRefSnapshot,
 inheritSecurityOnClone,
 requiresSecurityPartition
} from './securityPartitions.mjs';
