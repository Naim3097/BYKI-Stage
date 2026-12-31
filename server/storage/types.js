// The storage interface (05-commerce-architecture.md §10.1). JSDoc only.
// server/storage/postgres.js and server/storage/file.js implement it and pass the same
// contract suite (server/test/storage.contract.test.js).
//
// Times are milliseconds since the epoch. Money is integer sen. Every write that must
// branch on current state happens inside one transaction that locks the order row.

/**
 * @typedef {Object} OrderView
 *   The order's columns in camelCase (orderNo, publicId, status, totalSen, expiresAt, ...),
 *   plus `items` (order_items), `payments` (by attempt) and `pioneerNumbers` (active ones).
 *
 * @typedef {Object} NewOrder
 * @property {Object} order        columns for the orders row (no id)
 * @property {Object[]} items      order_items rows
 * @property {{ provider: string, amountSen: number }} payment   attempt 1
 * @property {{ sku: string, quantity: number }|null} reserve    stock to reserve, null when not stocked
 * @property {{ cap: number, rule: string, emailNorm: string, phoneE164: string, quantity: number }|null} cap
 * @property {{ name: string, max: number }|null} counter        live check: one order per code
 *
 * @typedef {Object} Plan  see server/commerce/state-machine.js
 *
 * @typedef {Object} Store
 * @property {'postgres'|'file'} kind
 * @property {() => Promise<{ ok: boolean, schemaVersion: string|null }>} health
 * @property {() => Promise<{ paused: boolean, pausedReason: string|null }>} getSettings
 * @property {(sku: string) => Promise<{ sellLimit: number, reserved: number, sold: number }>} getStock
 * @property {(input: NewOrder, now: number) => Promise<{ view: OrderView, replayed: boolean }>} createOrder
 *   Throws StoreError: idempotency_conflict, customer_limit {remaining}, live_check_used,
 *   sold_out {available}, qty_unavailable {available}, order_no_collision.
 * @property {(id: number) => Promise<OrderView|null>} getOrderById
 * @property {(publicId: string) => Promise<OrderView|null>} getOrderByPublicId
 * @property {(orderNo: string) => Promise<OrderView|null>} getOrderByNo
 * @property {(key: string) => Promise<OrderView|null>} getOrderByIdempotencyKey
 * @property {(providerRef: string) => Promise<{ view: OrderView, payment: Object }|null>} getPaymentByRef
 * @property {(orderId: number, decide: Function, now: number, options?: { actionKey?: string }) => Promise<Object>} transition
 *   Locks the order (and its stock row), calls decide({ order, payments, stock }), applies the
 *   plan atomically. Returns { applied, reason, outcome, view, createdPayment, emailIds, duplicateAction }.
 * @property {(event: Object) => Promise<{ inserted: boolean, id: number|null }>} recordPaymentEvent
 * @property {(id: number, outcome: string) => Promise<void>} setPaymentEventOutcome
 * @property {(paymentId: number, now: number, minIntervalMs: number) => Promise<boolean>} touchPaymentCheck
 * @property {(now: number, limit: number) => Promise<{ orderId: number, paymentId: number }[]>} paymentsToReconcile
 * @property {(now: number, limit: number) => Promise<number[]>} ordersToExpire
 * @property {(row: Object, now: number) => Promise<{ inserted: boolean, id: number|null }>} queueEmail
 * @property {(options: { ids?: number[], now: number, limit: number }) => Promise<Object[]>} claimEmails
 * @property {(id: number, result: Object, now: number) => Promise<void>} finishEmail
 * @property {(bucket: string, windowStart: number) => Promise<number>} hit
 * @property {(bucket: string, windowStart: number) => Promise<number>} peek
 * @property {(bucket: string, windowStart: number) => Promise<number>} unhit
 *   Gives one hit back (a slot taken before a try that turned out not to count), never below 0;
 *   returns the new count, 0 for a window with no hits.
 * @property {(filter: Object, cursor: string|null, limit?: number) => Promise<{ rows: Object[], next: string|null }>} listOrders
 * @property {(orderNo: string) => Promise<Object|null>} getOrderDetail
 * @property {(paymentId: number) => Promise<void>} releasePaymentCheck  after a failed status query, so reconcile checks it first
 * @property {(patch: Object, actor: string, now: number, options?: { actionKey?: string|null }) => Promise<{ duplicate: boolean, before?: Object, after?: Object }>} updateStore
 *   Changes the pause switch and the sell limit in one transaction and records a store_events row
 *   with the state before and after. A repeated action key changes nothing ({ duplicate: true }).
 * @property {(limit?: number) => Promise<Object[]>} storeEvents  the latest store changes, newest first
 * @property {(now: number) => Promise<Object>} applyRetention
 * @property {(name: string, run: Object) => Promise<void>} recordCronRun
 * @property {() => Promise<Object[]>} getCronRuns
 * @property {(now: number) => Promise<Object>} outboxSummary
 * @property {(now: number) => Promise<Object>} digestCounts
 * @property {(filter: { from?: number, to?: number, status?: string, unshippedPaid?: boolean }) => Promise<Object[]>} exportRows
 */

export {};
