// Where orders are kept: the `orders` collection in Firestore, one document for each order, named by its reference.
// The same five actions are given by a store in memory, for the tests and for trying the service on one computer.

const clone = (v) => JSON.parse(JSON.stringify(v));

export function firestoreStore(db, collection = 'orders') {
  const col = db.collection(collection);
  const list = async (query) => (await query.limit(200).get()).docs.map((d) => d.data());
  return {
    /** Saves a new order. Fails if the reference is already used. */
    create: (order) => col.doc(order.ref).create(order),
    get: async (ref) => (await col.doc(ref).get()).data() ?? null,
    update: (ref, patch) => col.doc(ref).update(patch),
    /**
     * Changes an order in one step: change(order) gives the fields to set, or null to leave it.
     * Gives back the order after the change, or null when nothing was changed.
     */
    transition: (ref, change) => db.runTransaction(async (tx) => {
      const doc = col.doc(ref);
      const order = (await tx.get(doc)).data();
      if (!order) return null;
      const patch = change(order);
      if (!patch) return null;
      tx.update(doc, patch);
      return { ...order, ...patch };
    }),
    /** The orders where a field has a value, e.g. every order still 'pending'. */
    where: (field, value) => list(col.where(field, '==', value)),
  };
}

export function memoryStore() {
  const orders = new Map();
  return {
    orders,
    async create(order) {
      if (orders.has(order.ref)) throw new Error('exists');
      orders.set(order.ref, clone(order));
    },
    async get(ref) {
      return orders.has(ref) ? clone(orders.get(ref)) : null;
    },
    async update(ref, patch) {
      if (!orders.has(ref)) throw new Error('missing');
      orders.set(ref, { ...orders.get(ref), ...clone(patch) });
    },
    async transition(ref, change) {
      const order = orders.get(ref);
      if (!order) return null;
      const patch = change(clone(order));
      if (!patch) return null;
      orders.set(ref, { ...order, ...clone(patch) });
      return clone(orders.get(ref));
    },
    async where(field, value) {
      return [...orders.values()].filter((o) => o[field] === value).map(clone);
    },
  };
}
