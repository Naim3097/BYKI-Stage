-- 001_commerce.sql: the commerce schema (05-commerce-architecture.md §7.1).
-- Postgres 16 or newer (Neon's default). All money is integer sen; all times timestamptz.
-- Applied by `node server/db/migrate.mjs`, never automatically by a deploy (§10.4).
--
-- Additions to the §7.1 sketch (docs/revamp/05b-backend-notes.md, "Schema"):
--   orders.stock_state         where the order's units are: none, reserved, sold or released
--   orders.pending_since       when the order entered pending_payment (status page copy)
--   orders.pending_notice_at   when the "waiting for your bank" email was queued (once)
--   payments.idempotency_key   the Idempotency-Key of the retry that created the attempt
--   order_events.action_key    the admin page's X-Action-Id, so a double click records once
--   outbox.payload             non-personal render values (a refund amount and date)
--   cron_runs                  last run of each cron job, for the admin health page

create table if not exists schema_migrations (
  version    text primary key,
  applied_at timestamptz not null default now()
);

create table orders (
  id                bigint generated always as identity primary key,
  order_no          text not null unique check (order_no ~ '^BYK-[0-9A-HJKMNP-TV-Z]{6}$'),
  public_id         text not null unique check (public_id ~ '^[A-Za-z0-9_-]{22}$'),
  environment       text not null check (environment in ('test','live')),
  provider          text not null check (provider in ('manual','leanx')),
  status            text not null default 'created' check (status in
                      ('created','pending_payment','paid','failed','expired','cancelled','refunded','needs_review')),
  review_reason     text check (review_reason in ('amount_mismatch','paid_after_expiry','paid_after_cancel',
                      'unknown_status','no_stock','fee_by_customer','staff_check')),
  fulfilment        text not null default 'unfulfilled' check (fulfilment in ('unfulfilled','shipped')),
  locale            text not null check (locale in ('en','ms')),
  config_version    text not null,
  price_rule        text not null,
  subtotal_sen      integer not null check (subtotal_sen > 0),
  delivery_sen      integer not null check (delivery_sen >= 0),
  total_sen         integer not null check (total_sen = subtotal_sen + delivery_sen),
  paid_sen          integer not null default 0 check (paid_sen >= 0),
  refunded_sen      integer not null default 0 check (refunded_sen between 0 and paid_sen),
  delivery_zone     text not null check (delivery_zone in ('west','east')),
  customer_name     text,
  email             text,
  email_norm        text,
  phone_e164        text check (phone_e164 ~ '^\+601\d{8,9}$'),
  address_line1     text,
  address_line2     text,
  postcode          text check (postcode ~ '^\d{5}$'),
  city              text,
  state_code        text check (state_code ~ '^MY-(0[1-9]|1[0-6])$'),
  ip_hash           text,
  personal_data_erased_at timestamptz,
  check (personal_data_erased_at is not null or (customer_name is not null and email is not null
         and phone_e164 is not null and address_line1 is not null and postcode is not null
         and city is not null and state_code is not null)),
  requirements_confirmed boolean not null check (requirements_confirmed),
  terms_version     text not null,
  privacy_version   text not null,
  idempotency_key   uuid not null unique,
  request_hash      text not null,
  device_class      text check (device_class in ('android','ios','desktop','other')),
  stock_state       text not null default 'none' check (stock_state in ('none','reserved','sold','released')),
  created_at        timestamptz not null default now(),
  expires_at        timestamptz not null,
  pending_since     timestamptz,
  pending_notice_at timestamptz,
  paid_at           timestamptz,
  cancelled_at      timestamptz,
  refunded_at       timestamptz,
  shipped_at        timestamptz,
  courier           text,
  tracking_no       text,
  check (fulfilment = 'unfulfilled' or (shipped_at is not null and courier is not null and tracking_no is not null)),
  check (status <> 'needs_review' or review_reason is not null),
  updated_at        timestamptz not null default now()
);
create index orders_open_idx   on orders (expires_at) where status in ('created','pending_payment','failed');
create index orders_status_idx on orders (status, created_at);
create index orders_email_idx  on orders (email_norm) where email_norm is not null;
create index orders_phone_idx  on orders (phone_e164) where phone_e164 is not null;

create table order_items (
  order_id        bigint not null references orders(id),
  line_no         smallint not null check (line_no between 1 and 5),
  sku             text not null,
  name            text not null,
  unit_price_sen  integer not null check (unit_price_sen > 0),
  quantity        smallint not null check (quantity between 1 and 10),
  line_total_sen  integer not null,
  primary key (order_id, line_no),
  check (line_total_sen = unit_price_sen * quantity)
);

create table payments (
  id                  bigint generated always as identity primary key,
  order_id            bigint not null references orders(id),
  attempt             smallint not null check (attempt between 1 and 5),
  provider            text not null check (provider in ('manual','leanx')),
  provider_ref        text not null unique,
  provider_bill_no    text,
  provider_invoice_no text,
  status              text not null default 'initiated' check (status in
                        ('initiated','pending','paid','failed','expired','duplicate','refunded','error')),
  amount_sen          integer not null check (amount_sen > 0),
  paid_amount_sen     integer,
  method              text,
  bank                text,
  bank_ref            text,
  fee_sen             integer,
  fee_by_customer     boolean,
  payment_url         text,
  idempotency_key     uuid unique,
  created_at          timestamptz not null default now(),
  confirmed_at        timestamptz,
  last_checked_at     timestamptz,
  check_count         integer not null default 0,
  unique (order_id, attempt),
  unique (provider, provider_invoice_no)
);
create index payments_order_idx on payments (order_id);
create index payments_open_idx on payments (created_at) where status in ('initiated','pending','error','failed');

create table payment_events (
  id              bigint generated always as identity primary key,
  payment_id      bigint references payments(id),
  order_id        bigint references orders(id),
  source          text not null check (source in ('callback','status_query','reconcile','admin','system')),
  event_key       text not null unique,
  signature_ok    boolean,
  reported_status text,
  mapped_state    text check (mapped_state in ('paid','pending','failed','not_found','unknown')),
  amount_sen      integer,
  outcome         text,
  payload         jsonb,
  raw_body        text,
  received_at     timestamptz not null default now()
);
create index payment_events_payment_idx on payment_events (payment_id, received_at);
create index payment_events_order_idx on payment_events (order_id, received_at);

create table inventory (
  sku         text primary key,
  sell_limit  integer not null default 0 check (sell_limit >= 0),
  reserved    integer not null default 0 check (reserved >= 0),
  sold        integer not null default 0 check (sold >= 0),
  check (reserved + sold <= sell_limit),
  updated_at  timestamptz not null default now(),
  updated_by  text
);

create table counters (
  name   text primary key,
  value  integer not null default 0 check (value >= 0)
);

create table pioneer_numbers (
  number          integer primary key check (number >= 1),
  order_id        bigint not null references orders(id),
  unit            smallint not null default 1,
  assigned_at     timestamptz not null default now(),
  retired_at      timestamptz,
  retired_reason  text,
  unique (order_id, unit)
);

create table outbox (
  id                  bigint generated always as identity primary key,
  kind                text not null,
  order_id            bigint references orders(id),
  locale              text not null check (locale in ('en','ms')),
  to_role             text not null check (to_role in ('customer','fulfilment','owner')),
  dedupe_key          text not null unique,
  status              text not null default 'queued' check (status in ('queued','sending','sent','failed','cancelled')),
  attempts            smallint not null default 0,
  next_attempt_at     timestamptz not null default now(),
  last_error          text,
  provider_message_id text,
  payload             jsonb,
  created_at          timestamptz not null default now(),
  sent_at             timestamptz,
  updated_at          timestamptz not null default now()
);
create index outbox_due_idx on outbox (next_attempt_at) where status in ('queued','failed','sending');
create index outbox_order_idx on outbox (order_id);

create table order_events (
  id          bigint generated always as identity primary key,
  order_id    bigint not null references orders(id),
  at          timestamptz not null default now(),
  actor       text not null,
  action      text not null,
  from_status text,
  to_status   text,
  detail      jsonb,
  action_key  text unique
);
create index order_events_order_idx on order_events (order_id, at);

create table store_settings (
  id             boolean primary key default true check (id),
  paused         boolean not null default false,
  paused_reason  text,
  updated_at     timestamptz not null default now(),
  updated_by     text
);

-- Addition to 05 §7.1: the audit trail of store settings changed in the admin page
-- (pause, sell limit), with the state before and after (05 §11.5, "Every admin action is audited").
create table store_events (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  actor       text not null,
  action      text not null,
  detail      jsonb,
  action_key  text unique
);

create table rate_limits (
  bucket        text not null,
  window_start  timestamptz not null,
  count         integer not null default 0,
  primary key (bucket, window_start)
);

create table cron_runs (
  name         text primary key,
  started_at   timestamptz,
  finished_at  timestamptz,
  ok           boolean,
  detail       jsonb
);

insert into counters (name) values ('pioneer'), ('live_check') on conflict do nothing;
insert into store_settings default values on conflict do nothing;
insert into inventory (sku) values ('byki-obd') on conflict do nothing;   -- sell_limit 0: closed until the owner sets it
