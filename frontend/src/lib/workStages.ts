/** Operational work queues for the Orders workspace, derived from status + stage columns. */
import { lifecycleStage } from '@/lib/orderStage';
import { LIFECYCLE_3C_ENABLED } from '@/lib/lifecycleFeature';
import type { CourierListStage } from '@/lib/courierListStage';

export interface StageOrder {
  status: string;
  packing_status?: string | null;
  booking_status?: string | null;
  return_status?: string | null;
  consignment_id?: string | null;
  call_status?: string | null;
  follow_up_at?: string | null;
  courier_stage?: CourierListStage;
}

const stage = (o: StageOrder) => lifecycleStage(o);
const packed = (o: StageOrder) => o.packing_status === 'packed';

/**
 * Work queues are views over the stored status plus work-stage columns; they never change an order's
 * status. With the Phase 3C-A packing step, To pack and To book are disjoint (packed moves an order on).
 */
export function workStages(packingStep: boolean) {
  return [
  { key: 'all', label: 'All', hint: 'Every active order', match: (_o: StageOrder) => true },
  { key: 'new', label: 'New', hint: 'Pending, not yet in follow-up', match: (o: StageOrder) => stage(o) === 'pending' || stage(o) === 'calling' },
  { key: 'follow_up', label: 'Follow-up calls', hint: 'Pending with a scheduled call or needing a decision', match: (o: StageOrder) => stage(o) === 'waiting_for_call' || stage(o) === 'needs_decision' },
  { key: 'to_pack', label: 'To pack', hint: 'Confirmed, not packed, not booked', match: (o: StageOrder) => stage(o) === 'confirmed' && !packed(o) },
  { key: 'to_book', label: 'To book', hint: packingStep ? 'Confirmed and packed, not booked' : 'Confirmed, not booked', match: (o: StageOrder) => stage(o) === 'confirmed' && (!packingStep || packed(o)) },
  { key: 'booking_issues', label: 'Booking issues', hint: 'Booking in progress, failed or unclear', match: (o: StageOrder) => ['booking', 'booking_failed', 'booking_uncertain'].includes(stage(o)) },
  { key: 'awaiting_pickup', label: 'Waiting for Pickup', hint: 'Courier review / waiting for pickup', match: (o: StageOrder) => stage(o) === 'waiting_for_pickup' || (o.status === 'shipped' && o.courier_stage === 'awaiting_pickup') },
  { key: 'in_transit', label: 'In Transit', hint: 'Saved courier progress confirms transit', match: (o: StageOrder) => o.status === 'shipped' && o.courier_stage === 'in_transit' },
  { key: 'delivery_pending', label: 'Delivery Pending', hint: 'Courier delivery awaits approval', match: (o: StageOrder) => o.status === 'shipped' && o.courier_stage === 'delivery_pending' },
  { key: 'returning', label: 'Returning', hint: 'Courier return is in progress; not warehouse receipt', match: (o: StageOrder) => o.status === 'shipped' && o.courier_stage === 'returning' },
  { key: 'courier_unknown', label: 'Update unavailable', hint: 'Current courier update is unavailable', match: (o: StageOrder) => o.status === 'shipped' && (!o.courier_stage || o.courier_stage === 'unknown') },
  { key: 'delivered', label: 'Delivered', hint: 'Status Delivered', match: (o: StageOrder) => o.status === 'delivered' },
  { key: 'partial', label: 'Partial delivered', hint: 'Status Partial Delivered', match: (o: StageOrder) => o.status === 'partial_delivered' },
  { key: 'to_inspect', label: 'Returns to inspect', hint: 'Returned, inspection not done', match: (o: StageOrder) => o.status === 'returned' && o.return_status !== 'inspected' },
  { key: 'cancelled', label: 'Cancelled', hint: 'Status Cancelled', match: (o: StageOrder) => o.status === 'cancelled' },
  ];
}

export const WORK_STAGES = workStages(LIFECYCLE_3C_ENABLED);
