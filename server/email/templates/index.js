// Every email kind and its templates. Customer kinds have { en, ms }; staff kinds { en }.
import * as order_received_transfer from './order_received_transfer.js';
import * as payment_received from './payment_received.js';
import * as payment_pending from './payment_pending.js';
import * as review_started from './review_started.js';
import * as order_expired from './order_expired.js';
import * as order_cancelled from './order_cancelled.js';
import * as order_shipped from './order_shipped.js';
import * as refund_recorded from './refund_recorded.js';
import * as fulfilment_new_order from './fulfilment_new_order.js';
import * as daily_digest from './daily_digest.js';
import * as alert from './alert.js';

export const TEMPLATES = {
  order_received_transfer,
  payment_received,
  payment_pending,
  review_started,
  order_expired,
  order_cancelled,
  order_shipped,
  refund_recorded,
  fulfilment_new_order,
  daily_digest,
  alert,
};

export const STAFF_KINDS = ['fulfilment_new_order', 'daily_digest', 'alert'];
