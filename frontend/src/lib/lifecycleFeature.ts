/**
 * Phase 3C-A order lifecycle (calling workflow, durable courier booking, Waiting for Pickup).
 * Stays false until the Phase 3C-A database migration and courier function are promoted together;
 * while false every screen keeps the existing behaviour.
 */
export const LIFECYCLE_3C_ENABLED = false;

/**
 * Phase 3C-A Extended courier operations (parcel tracking, rider, COD history, return receipt).
 * Needs LIFECYCLE_3C_ENABLED plus its own migration and the updated courier-webhook / sync functions.
 */
export const COURIER_OPS_ENABLED = false;
export const courierOpsActive = () => LIFECYCLE_3C_ENABLED && COURIER_OPS_ENABLED;
