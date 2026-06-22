// ─── Order Status FSM ───────────────────────────────────────────────────────

export enum OrderStatus {
  CREATED = 'CREATED',
  PLANNED = 'PLANNED',
  SCHEDULED = 'SCHEDULED',
  IN_TRANSPORT = 'IN_TRANSPORT',
  DELIVERED = 'DELIVERED',
}

/**
 * Valid transitions: CREATED→PLANNED→SCHEDULED→IN_TRANSPORT→DELIVERED
 * Any other transition is illegal and must be rejected.
 */
export const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.CREATED]:     [OrderStatus.PLANNED],
  [OrderStatus.PLANNED]:     [OrderStatus.SCHEDULED],
  [OrderStatus.SCHEDULED]:   [OrderStatus.IN_TRANSPORT],
  [OrderStatus.IN_TRANSPORT]:[OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]:   [],
};

export function isValidTransition(from: OrderStatus, to: OrderStatus): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

// ─── NATS Subject Constants ──────────────────────────────────────────────────

export const NATS_SUBJECTS = {
  // Commands (API → Service)
  CUSTOMER_CREATE:   'shipping.customer.create',
  CUSTOMER_UPDATE:   'shipping.customer.update',
  CUSTOMER_FIND_ALL: 'shipping.customer.findAll',
  CUSTOMER_FIND_ONE: 'shipping.customer.findOne',

  TRANSPORT_CREATE:   'shipping.transport.create',
  TRANSPORT_UPDATE:   'shipping.transport.update',
  TRANSPORT_FIND_ALL: 'shipping.transport.findAll',
  TRANSPORT_FIND_ONE: 'shipping.transport.findOne',

  ITEM_CREATE:   'shipping.item.create',
  ITEM_UPDATE:   'shipping.item.update',
  ITEM_FIND_ALL: 'shipping.item.findAll',

  ORDER_CREATE:      'shipping.order.create',
  ORDER_UPDATE_STATUS: 'shipping.order.updateStatus',
  ORDER_SCHEDULE:    'shipping.order.schedule',
  ORDER_RESCHEDULE:  'shipping.order.reschedule',
  ORDER_FIND_ALL:    'shipping.order.findAll',
  ORDER_FIND_ONE:    'shipping.order.findOne',

  // Events (Service → Audit — JetStream)
  AUDIT_ORDER_CREATED:             'audit.order.created',
  AUDIT_ORDER_STATUS_CHANGED:      'audit.order.statusChanged',
  AUDIT_ORDER_SCHEDULED:           'audit.order.scheduled',
  AUDIT_ORDER_TRANSPORT_CHANGED:   'audit.order.transportChanged',
} as const;

// ─── Audit Event Types ───────────────────────────────────────────────────────

export enum AuditActionType {
  ORDER_CREATED            = 'ORDER_CREATED',
  ORDER_STATUS_CHANGED     = 'ORDER_STATUS_CHANGED',
  ORDER_SCHEDULED          = 'ORDER_SCHEDULED',
  ORDER_RESCHEDULED        = 'ORDER_RESCHEDULED',
  ORDER_TRANSPORT_CHANGED  = 'ORDER_TRANSPORT_CHANGED',
}

export interface AuditEventPayload {
  id?: string;
  occurredAt: string;         // ISO-8601
  actionType: AuditActionType;
  affectedEntity: string;     // e.g. 'ShippingOrder'
  affectedEntityId: string;
  previousState?: Record<string, unknown>;
  newState?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}
