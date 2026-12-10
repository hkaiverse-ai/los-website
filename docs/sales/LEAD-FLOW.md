# Leanova: first visit to paid pilot

Start with **multi-location materials distributors**, as a sales hypothesis, not a validated buyer segment. Offer a walkthrough of one stock or quote handoff across two locations. First agree the problem, owner, baseline and what would make a pilot worthwhile. Keep Lean consulting and the receptionist discoverable as separate service paths. Do not market billing, checkout, calling, WhatsApp or inventory integration as enabled by a demo.

## The ten release and operating checks

| # | Improvement | Implementation or acceptance |
|---|---|---|
| 1 | Walkthrough CTA | Live homepage from PR #44: one plain action to the existing enquiry page. Check signed out on narrow phone and desktop. |
| 2 | Guided example | Live main-host Sales example from PR #44: select an owner, save a sample next action. No real customer, message, order or booking. |
| 3 | Reliable intake | Email draft or direct published contact until the online path earns a go. A draft is not received until the inbox gets it. CRM requires the native checks below. |
| 4 | First offer | Distributor walkthrough, one handoff, two locations. Owner can see which approval, quote or transfer is stuck. No unverified ROI or turnaround promise. |
| 5 | Landing match | For stock campaigns send directly to `/inventory-for-distributors.html?utm_source=linkedin` (channel as appropriate), not the generic homepage. Service/clinic campaigns go to their relevant page after equivalent QA. No ad settings changed. |
| 6 | Qualify | Ask the visitor for the problem and useful outcome; locations and timeline are optional. A qualified record requires a plausible buyer/contact, concrete problem and agreed next step. No confidential or patient data. |
| 7 | Ownership | Designate one Sales intake owner and one backup for absence before enabling automatic intake. Primary acknowledges or reassigns within one business day (target, not a public promise). Every qualified record has one person, action and due date. |
| 8 | Proof | Use the stock example labelled sample: 48 shown while eight are pending, 56 after approval with no other movements. Publish real client names/results only with evidence and permission. |
| 9 | Attribution | Recognised source label survives homepage → distributor → contact and flows into draft and online payload. Preserve offer scope separately. It's a self-reported channel hint, not ad conversion attribution; discard arbitrary query strings and do not add tags. |
| 10 | Outcomes | Weekly receipt-date cohorts. Count unique qualified enquiries, walkthroughs actually held and paid pilots backed by a verifiable agreement/payment record; do not count drafts, clicks, test records or scheduled meetings. |

## Intake and rollout gate

`Visitor → offer → optional qualification → manual inbox OR verified online receipt → one Sales owner → qualified → walkthrough held → paid pilot`

1. **Manual path (current):** team assigns a single reference to each actual inbound message, preserving the received timestamp and source hint. If the same enquiry appears after an online retry or email, match the existing reference and assign once. Do not send an email merely because a draft was generated. Don't include lead details in public analytics.
2. **Private online acceptance (before enabling):** verify the exact org and website app identity, reviewed table/app/form and narrow permissions using [the existing CRM receipt design](../dynamics/ENQUIRY-V2.md). Run an approved fictional record through the actual native route in a private environment. Verify the full receipt and contextual fields, salesperson access, due date, reassignment, and that the same request ID creates exactly one receipt, one lead and one follow-up task. Test a missing role and a timeout without a duplicate or false success. Do not count mock HTTP tests as proof of private access. Agree one production owner and backup; require a named release decision for any route/identity changes.
3. **Public release (after that gate):** verify readiness at the main hostname and product hostnames, compare the approved static assets, test public navigation without a submission, and run a production smoke with a distinguishable test record only if explicitly approved. If readiness fails, keep the email/direct path and stop writes. Don't add a second intake destination.
4. **Scorecard:** use the minimum export of pseudonymous record ID, receipt time, source hint, qualification/held/paid milestones and test indicator. One row per canonical enquiry. No names, addresses, conversation text or tokens. Run `node scripts/lead-funnel-report.mjs START_DATE END_DATE < export.json` for a UTC half-open receipt cohort and exclusive end-date snapshot. Report numerator/denominator and unknown sources. No export or baseline means **not measured**, not zero. On the first weekly review fix the earliest verified funnel drop-off before adding traffic. Do not change spend from a small cohort.
