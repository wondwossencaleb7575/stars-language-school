# Payment Architecture

**Stars Language School's Digital Learning Platform**, developed by Eagle Labs.

> **Phase 1 status.** This is a design. No payment provider is integrated in Phase 1, and no provider credentials
> exist in this repository. The database tables and the integrity rules that make payments safe **are implemented
> and tested** (`payments`, `payment_events`, `refunds`, `webhook_events`, `subscription_periods`; see
> [DATABASE_DESIGN.md](DATABASE_DESIGN.md)). The provider integrations are built in **Phase 4**.

---

## 1. Non-negotiable rules

1. **No paid access from a frontend success message.** A redirect, a "success" page, a query string or a client-side
   callback never grants anything. Access is granted only after **server-to-server verification** with the provider.
2. **The server sets the price.** Checkout amounts are a snapshot of `subscription_plans.price_minor` (or the course
   price) read on the server. The browser sends only *which* plan.
3. **Verify everything that matters**: provider status = success **and** our `tx_ref` **and** the exact amount **and**
   the currency **and** the live/test mode must all match the payment row. Any mismatch goes to manual review and is
   never granted.
4. **Exactly-once fulfilment.** Verification may be triggered several times (return page, callback, webhook,
   reconciliation). Fulfilment is idempotent: a row lock in one transaction, `payments.fulfilled_at`, and the
   database constraint `subscription_periods.payment_id UNIQUE` (tested).
5. **Every state change is recorded** in append-only `payment_events`.
6. **Secrets stay on the server** ([SECURITY_ARCHITECTURE.md §B.1](SECURITY_ARCHITECTURE.md)).

These rules match those proven in Eagle Labs Academy's Chapa integration ([PROJECT_AUDIT.md §3](PROJECT_AUDIT.md)),
which is ported to TypeScript in Phase 4.

## 2. Payment channels

| Channel | What it is | Readiness | Recommendation |
|---|---|---|---|
| **A. Chapa hosted checkout** | Redirect to Chapa. Server-side verify API and signed webhooks. Chapa's checkout offers Ethiopian payment options including **Telebirr** and cards (availability to be confirmed on Stars Language School's merchant account). | Needs a Chapa merchant account for Stars. Test keys are enough to build. | **Primary channel at launch** |
| **B. Telebirr direct merchant API** | Ethio Telecom's merchant payment API (signed requests, server notifications, order query) | Needs **Ethio Telecom merchant onboarding**. The API documentation is issued to onboarded merchants. | Add when Stars has merchant credentials. Not built until then: **no fake integration**. |
| **C. Manual payment with admin review** | Student pays by Telebirr transfer (or bank) to the school's account and submits the transaction ID. An administrator approves. Optionally assisted by reading Ethio Telecom's public receipt page, which works only from Ethiopian networks, so it needs a relay (as in Eagle Labs Academy). | Possible at any time | Fallback, behind a feature flag (`payments.manual_review_enabled`, default off) |

Telebirr is therefore available to students from day one through channel A (subject to confirmation). The
client decides whether B or C is also wanted (decision in [PHASE_1_REPORT.md §15](PHASE_1_REPORT.md)).

## 3. Payment state machine

```mermaid
stateDiagram-v2
  [*] --> initiated: server creates row, tx_ref, amount snapshot
  initiated --> pending: provider checkout created
  initiated --> failed: provider refused checkout
  pending --> succeeded: server verification matches
  pending --> failed: provider reports failure
  pending --> expired: abandoned past expires_at
  pending --> pending: verification says not yet paid
  [*] --> under_review: manual submission (channel C)
  under_review --> succeeded: admin approves after checking evidence
  under_review --> failed: admin rejects
  succeeded --> refunded: full refund
  succeeded --> partially_refunded: partial refund
  partially_refunded --> refunded: remaining refunded
```

`succeeded` requires `verified_at` (database CHECK). A verification **mismatch** (amount, currency, reference or
mode) leaves the payment `pending`, records a `payment.verification_mismatch` event and flags it for the
reconciliation queue. It is never auto-granted.

## 4. Membership purchase (Chapa)

```mermaid
sequenceDiagram
  autonumber
  actor S as Student (browser)
  participant APP as Next.js server
  participant DB as PostgreSQL
  participant CH as Chapa

  S->>APP: Choose plan (plan_id), POST Server Action
  APP->>APP: getUser(), assertCan(membership.purchase), validate input
  APP->>DB: Read plan (active, price_minor, currency)
  APP->>DB: Reuse open checkout for user+plan from the last 30 min, or<br/>INSERT payments(initiated, tx_ref, amount snapshot, expires_at)
  APP->>CH: POST /transaction/initialize (tx_ref, amount, currency,<br/>callback_url, return_url) with secret key
  CH-->>APP: checkout_url
  APP->>APP: Accept only https://*.chapa.co
  APP->>DB: UPDATE payments pending, checkout_url, event checkout.created
  APP-->>S: Redirect to checkout_url
  S->>CH: Pays (Telebirr, card, other method)
  CH-->>S: Redirect to return_url?tx_ref=...
  S->>APP: GET /payments/return?tx_ref=...
  Note over S,APP: The return page grants NOTHING by itself.<br/>It triggers verification and shows the result.
  APP->>CH: GET /transaction/verify/{tx_ref}
  CH-->>APP: status, amount, currency, tx_ref, mode, reference
  APP->>APP: Match status, tx_ref, amount, currency, mode
  APP->>DB: fulfill_payment() in ONE transaction (see section 6)
  APP-->>S: "Membership active until (date)" or "We are confirming your payment"
```

If the student closes the tab after paying, the webhook (§5) or reconciliation (§10) completes the same
fulfilment.

## 5. Webhook processing (Chapa)

```mermaid
sequenceDiagram
  autonumber
  participant CH as Chapa
  participant RH as Route Handler /api/webhooks/chapa
  participant DB as PostgreSQL

  CH->>RH: POST event (raw body, x-chapa-signature / chapa-signature)
  RH->>RH: Verify HMAC-SHA256 with webhook secret (timing-safe)
  RH->>DB: INSERT webhook_events(provider, event_key, signature_valid, payload)<br/>ON CONFLICT: duplicate unless the earlier attempt errored
  alt signature invalid
    RH-->>CH: 401 (stored for investigation, nothing else happens)
  else duplicate event
    RH-->>CH: 200 (already handled, no side effects)
  else new, valid event
    RH->>CH: GET /transaction/verify/{tx_ref} (never trust the webhook body alone)
    CH-->>RH: verified data
    RH->>DB: fulfill_payment() idempotent
    RH->>DB: UPDATE webhook_events processed_at, outcome
    RH-->>CH: 200
  end
  Note over RH,CH: On a transient error, mark outcome = error and return 5xx so<br/>Chapa retries (it retries for a period, per its docs)
```

## 6. Fulfilment and subscription activation (idempotent)

`fulfill_payment(payment_id, provider_reference, verified)` is a Phase 4 database function, called with the secret
key only after §1 rule 3 has passed:

```mermaid
sequenceDiagram
  autonumber
  participant SVC as Payment service
  participant DB as PostgreSQL (one transaction)

  SVC->>DB: SELECT payment FOR UPDATE
  alt fulfilled_at already set
    DB-->>SVC: no-op, return existing result
  else not yet fulfilled
    SVC->>DB: UPDATE payments succeeded, verified_at, provider_reference
    SVC->>DB: Find active subscription for user+plan (lock), or create one
    Note over DB: new period starts at max(now, current_period_end)<br/>and lasts plan.duration_days
    SVC->>DB: INSERT subscription_periods(payment_id UNIQUE, kind initial or renewal)
    SVC->>DB: UPDATE subscriptions current_period_end, status active
    SVC->>DB: INSERT payment_events(payment.fulfilled)
    SVC->>DB: UPDATE payments fulfilled_at = now()
    SVC->>DB: INSERT notifications(membership.activated)
  end
```

Edge cases:

- **User suspended in the meantime**: record the money, activate nothing, flag for an administrator (refund or
  reinstate).
- **Plan deactivated after checkout started**: honour the paid snapshot (the student paid for it), and flag it.
- **Course purchase** (if enabled): the same flow creates or reactivates `course_enrollments` with
  `source = 'purchase'`, `payment_id`, and `access_expires_at` from `purchase_access_days`.

Enrollment after activation: the student then enrolls in the plan's courses through `enroll_in_course()` (Phase 2).
Auto-enrolling into all plan courses is a client option, not the default, because the brief says a subscriber is
not enrolled in every course.

## 7. Renewals and expiration

Automatic recurring charges are **not assumed**. The design uses **manual renewal**, which works with every channel:

```mermaid
sequenceDiagram
  autonumber
  participant CRON as Vercel Cron (daily)
  participant SVC as Membership service
  participant DB as PostgreSQL
  actor S as Student

  CRON->>SVC: GET /api/cron/memberships (Bearer CRON_SECRET)
  SVC->>DB: Subscriptions ending in N days and not yet reminded
  SVC->>S: Reminder (in-app + email): "Renew to keep access"
  SVC->>DB: UPDATE status = expired WHERE status = active AND current_period_end <= now()
  SVC->>S: "Your membership has expired" notice
  S->>SVC: Renew (same checkout flow, purpose subscription)
  SVC->>DB: fulfill_payment(): period extends from max(now, current_period_end)
```

Access stops **exactly** at `current_period_end` because every access check compares timestamps (tested). The cron
job only tidies status and sends notifications, so a missed run can't extend access. Grace periods, if the school
wants one, would be a setting applied in the access function. The default is no grace period.

If a provider later offers tokenised recurring billing that suits the school, it plugs into the same fulfilment
function as an extra trigger. The data model needs no change.

## 8. Failed transactions

| Situation | Handling |
|---|---|
| Provider refuses to create a checkout | Payment `failed`, `failure_reason`, event recorded. Student sees "Payment could not be started, please try again". |
| Student cancels or the payment fails at the provider | Verification returns failed: payment `failed`, nothing granted, student can retry (new `tx_ref`) |
| Not yet paid / pending | Stays `pending`. The return page shows "confirming". Webhook or reconciliation completes it. |
| Abandoned checkout | `expired` by the daily job after `expires_at` |
| Verification mismatch (amount, currency, reference, mode) | Stays `pending` with an event. Admin reconciliation queue. Never granted automatically. |
| Provider unreachable during verification | Retry later (webhook retries, reconciliation job). Nothing granted until verified. |
| Double click or second tab | `idempotency_key` and "reuse open checkout" stop duplicate checkouts. Fulfilment stays exactly-once. |

## 9. Refunds

- Recorded in `refunds` with reason, amount, status and the admin who processed it, and audited.
- **Through the provider where supported**: whether Chapa offers a refund API for the Stars merchant account is
  confirmed against Chapa's current documentation in Phase 4. If not, the refund is made in the provider's dashboard
  or by transfer and recorded as `recorded_manual`.
- Effect on access (decision for the client): the default is that a full refund cancels the subscription period
  that payment created; a partial refund keeps access.
- Payment status becomes `refunded` or `partially_refunded`. The original `payment_events` history is kept.

## 10. Reconciliation

| Job | Frequency | Purpose |
|---|---|---|
| Pending sweep | Hourly (Vercel Pro) or daily | Re-verify `pending` payments younger than N days. Fulfil or fail them. |
| Expiry | Daily | Mark abandoned checkouts `expired` |
| Provider report match | Weekly (P4/P6) | Compare provider settlement reports (export or API) with `payments`: unmatched provider transactions, and succeeded payments missing at the provider |
| Admin queue | Continuous | Mismatches, "paid but user suspended", manual submissions, unknown webhook references |

The admin payments screen (P4) shows each payment with its full `payment_events` timeline.

## 11. Manual payment review (channel C, optional)

```mermaid
sequenceDiagram
  autonumber
  actor S as Student
  participant APP as Next.js server
  participant DB as PostgreSQL
  actor A as Administrator

  S->>APP: Submit Telebirr transaction ID (plus optional screenshot) for plan X
  APP->>DB: INSERT payments(provider telebirr, status under_review, provider_reference)
  Note over DB: unique (provider, upper(provider_reference))<br/>blocks re-using the same receipt
  A->>APP: Open review queue
  APP-->>A: Submission plus receipt check result (if the relay is enabled)
  A->>APP: Approve (amount, receiver and date match) or Reject (reason)
  APP->>DB: fulfill_payment() on approve, payment_events + audit log
  APP->>S: Notification of the outcome
```

## 12. Telebirr direct integration (channel B): plan

Built only after Stars Language School receives merchant credentials and the official documentation. Then:

1. Implement the order-creation and query calls exactly as documented, with request signing using the keys issued
   at onboarding (stored as server secrets).
2. Treat the merchant notification like a Chapa webhook: authenticate the signature, de-duplicate in
   `webhook_events`, **re-query the order status** server-to-server, then run the same `fulfill_payment()`.
3. No change to the data model: `provider = 'telebirr'` already exists.

## 13. Data recorded per payment

`tx_ref` (ours), `provider_reference` (theirs), amount and currency snapshot, status timeline, `verified_at`,
`fulfilled_at`, the provider's reported method, and sanitised metadata. Card numbers, wallet PINs and full provider
payloads containing personal data are never stored.

## 14. Phase 4 test plan (summary)

- Unit: signature verification (valid, invalid, wrong secret), verification matching (each field mismatching),
  money conversion **[the helpers exist and are tested now]**.
- Integration against a local fake Chapa (as in Eagle Labs Academy): full purchase, duplicate webhook, webhook before
  return page, return page before webhook, provider down, mismatch, renewal extending from period end.
- Database: concurrent double fulfilment produces one period (constraint already tested).
- Sandbox: end-to-end with Chapa test keys before any live key is used.
