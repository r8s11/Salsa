# Instructor future revenue design

Design only. Nothing is scheduled or authorized for commercial implementation. This phase is not a release prerequisite.

## Existing infrastructure

| Existing capability | Reuse and gap |
| --- | --- |
| `instructors`, `public_instructors` | Stable instructor identity and public projection. A commercial reference may point to an instructor ID; it conveys no visibility or ownership. |
| `schools`, `school_classes`, `school_private_offers` | Reuse school and relevant class or offer IDs. Existing class and offer presentation does not establish membership, collection, or fulfillment. |
| Session 102 instructor offers | Reuse offer IDs and display terms. Prices are informational; the offers establish no booking, payment, credits, or entitlements. |
| `events`, `event_credits`, `djs` | Reuse event or DJ identity for attribution where relevant. A credit is attribution, not a sale, verified attendance, or a commercial entitlement. |
| Shopify catalog, cart and checkout | Reuse product and variant IDs only when the merchant confirms a relationship. The Storefront client uses the Shopify catalog, persists a cart ID, and follows the returned checkout URL. Shipping, tax, inventory, and merchant readiness remain Shopify responsibilities. The [storefront runbook](../operations/shopify-storefront.md) distinguishes current blockers from historical reports. No existing product-to-instructor relationship is assumed. |

## Entry gate

Useful connections are **not demonstrated**. [Session 118](sessions/completed/118-verified-usefulness-gate.md) records no real exchange, instructor usefulness feedback, or student continuation. Disposable delegation proof does not substitute for a real useful connection. Session 133's Phase 12 report has technical tests but no observed production baseline; its counters were not armed. The session 110 release report was unavailable. Before proposing any item, require documented 118 useful-connection evidence and an observed 133 baseline, written product-owner approval of that item, and a fresh session plan. Never start commerce from the current record.

For each item below, every reference is optional and one-way: commercial record → existing ID. No item may change eligibility, organic ranking, listing ownership, inbox authorization, or public profile visibility. Those protections apply to all ten items without exception.

### 1. Optional instructor subscriptions

Platform owns an optional recurring service record referencing an instructor ID. Require evidence of repeat demand for a benefit outside discovery, plus legal and finance review of renewal and cancellation. Product owner must choose worthwhile benefits before any proposal; Finance must approve recurring economics before build.

### 2. Clearly labeled featured profiles

Platform owns a sponsored placement record referencing an instructor ID. Require evidence that readers recognize the label and that organic ordering remains identical; product and legal must approve separation and disclosure. Product owner must choose a separate placement before proposal. No paid placement in the initial release.

### 3. Online lesson payments

Instructor owns the proposed lesson sale record referencing instructor and offer IDs. Require verified booking and fulfillment evidence, plus legal and finance review of seller obligations, tax, refunds, and chargebacks. Product owner must choose booking and cancellation rules; Finance must approve settlement before build.

### 4. Commissions

Platform owns a proposed commission record referencing instructor or school and the applicable offer ID. Require evidence of completed, reconciled transactions and transparent fees; legal and finance must approve fee disclosure, refunds, and chargebacks. Finance must choose fee basis and reversal rules before build; product owner must approve the fee policy before proposal.

### 5. Lesson packages

Instructor owns the proposed bundle record referencing instructor and offer IDs. Require evidence of repeat lessons and reliable redemption, plus legal and finance review of expiry, refunds, and balances. Product owner must decide portability and rescheduling; Finance must specify liability before build.

### 6. Gift certificates

Instructor or school owns the proposed certificate record, referencing its ID and an eligible offer ID if applicable. Require evidence of purchase and redemption demand and an auditable liability model. Legal must determine expiry and jurisdiction rules; Finance must approve accounting and refunds before build. Product owner must choose an issuer before proposal.

### 7. School memberships

School owns an optional membership record referencing its school ID and eligible class or offer IDs. Require evidence that the school can honor access and cancellations, plus legal and finance approval of renewal, consumer rights, and reconciliation. School owner must define included services; product owner must approve independent membership terms before proposal.

### 8. Paid instructional content

Instructor owns the proposed content sale record referencing instructor ID, with an optional related event or offer ID. Require evidence that buyers value the instructional material and that the instructor controls the rights. Instructor must clear recording and participant permissions; legal and Finance must approve licensing, access terms, and refunds before build.

### 9. Corporate leads

Platform owns a lead record referencing the intended instructor, school, or DJ ID. Require evidence of demand and explicit, purpose-specific consent to share contact details with the named recipient. Product owner must choose routing and retention before proposal; legal must approve disclosures before any collection or sharing.

### 10. Shop merchandise

The Shopify merchant store owns merchandise, referencing its existing product or variant IDs. A future instructor, school, or offer link may point to those IDs but must send no instructor or inquiry data to the shop. Require evidence of product demand and a review of merchant readiness. Merchant owner must confirm catalog fit, fulfillment and returns; legal and Finance must approve merchant obligations before expansion.

## Cross-cutting acceptance rules

- Compare organic results before and after any commercial record. Ordering under session 117's contract, tested by session 109, and eligibility must be identical. Verify no mandatory fee and no paid placement at initial release.
- Verify any later sponsored result renders separately with an explicit label. Verify ownership, inbox authorization and public visibility do not change under any proposed commercial state.
- Verify that private inquiries, messages, emails and analytics are never sold, shared with a seller, or used to target an offer. Corporate lead contact sharing is a separate, expressly consented handoff to the named recipient.
- Verify displayed offer prices cannot initiate payment without a separately approved feature. Unknown prices must not appear as free.
- Verify verified Shopify IDs are outbound references only. Keep existing catalog, cart, checkout and readiness boundaries; send no instructor or inquiry data.
- Require recorded legal and finance review before building anything involving payments, refunds, tax, chargebacks, gift liability, memberships or subscription cancellation. Review is a gate, not a decision made here.

## Phase 11 report

1. **Infrastructure audit:** See the reuse and gap table above; no payment or entitlement mechanism is inferred.
2. **Implementation:** Design only; ten options described, none scheduled or approved.
3. **Files changed:** This design document only.
4. **Database changes:** None.
5. **Security:** One-way ID references, unchanged access and ranking, private-data protections, and separately consented lead contact sharing.
6. **Tests:** Runtime tests not run; no runtime changes. Documentation and scope checks apply.
7. **Open issues:** Useful connections and observed baseline are missing. Product owner, merchant or school owner where named, legal and Finance own the decisions above.
8. **Acceptance:** Ten option headings with record owners, ID references, guardrails, evidence gates and blocking decisions. No integration or schema plan.
9. **Next phase:** Phase 14 pilot migration remains independent. Revisit revenue only after the entry gate; Phase 11 is not a release prerequisite.

## Handoff

- `docs/plans/instructor-future-revenue-design.md` — useful-connection gate not met; design only, not a release prerequisite.
- Product owner owns feature approval and pilot evidence. Finance and legal own the corresponding pre-build reviews; named operators own product, service and fulfillment decisions.
- Verification: 10 option headings; no integration-pattern matches; only the design artifact added before closeout; documentation and evidence checks passed.
