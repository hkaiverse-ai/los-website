# Enquiry preservation and bounded Dynamics projections

This is a local source correction. The proposed `lnv` table is not deployed;
no application user, role, team, database, identity or connection was created.
The unrelated existing client-enquiry table must not be overwritten or reused.

New submissions require `storageSchema: leanova.receipt.v2`, explicit verified
logical names/entity sets/primary IDs and the 13 receipt column mappings in the
proposed schema. Runtime preflight authenticates the expected organization/app
user, then reads only three table identities and seven typed attribute lists.
It verifies actual String/Memo limits, create flags, required-level values,
integer range and UTC-capable DateTime metadata. At most four metadata requests
run concurrently, each clipped to one shared ten-second deadline. A failed batch
retains its singleflight slot until all workers settle or honor cancellation,
then returns the first failure. A separate private admission set tracks the actual
auth/transport work promises, not just their timeout wrappers. While aborted
metadata work is still draining, another verification fails closed without
starting more reads; a never-settling transport keeps this gate closed. Requests
still return on their original timeout, and only actual settlement releases
metadata admission. Normal auth/write request behavior is unchanged; successful
proof expires after60seconds. Public readiness uses its existing singleflight
and positive/negative cache. Routine readiness never creates or reads customer
rows. Native plugins, extra required columns, ownership and privileges still
need real synthetic acceptance; metadata alone is not a full delivery signoff.

Every new atomic changeset contains the complete accepted normalized enquiry in
a plain-text JSON memo, its SHA256/UTF-16 length/storage version, a lead and a
follow-up task. The complete memo is limited to65536UTF-16 code units and65536
UTF-8 bytes before any write. Existing gateway normalization trims whitespace
and sorts/deduplicates services; this is not a raw HTTP archive. All accepted
contact fields and the original message are retained after that normalization.
The name, company and message shown on the lead are explicitly labelled display
summaries with a full-enquiry reference. Prefixing preserves Unicode characters.
An email is never shortened: the visible form and gateway require100characters
or fewer and return a field-specific error with the form contents retained.

Receipt reconciliation selects only small proof fields, never the full memo.
V2 configuration always requires matching storage version, projection policy and
payload length, including the first post-write reconciliation. Missing or null
proof is an invalid v2 receipt, never inferred legacy provenance. Only explicit
legacy configuration permits exact direct-connector legacy receipt replay before
v2/new-email
write checks, with no stock/lead/task updates and no invented full-payload proof.
Legacy-only configuration cannot accept new writes. Its public form readiness
stays false; no new public legacy-replay bypass was added because no existing
receipt table was observed. Actual legacy migration would need separate review.

The server generates a same-organization model-driven record URL. Adding a link
does not grant access: the intended salesperson must be able to open a read-only
receipt form that shows the full contact/enquiry content. Runtime own-receipt
Create/Read and human receipt visibility are separate role decisions. Current
lead/task owner assignment also needs the documented Read/Write/Assign and
Append/AppendTo dependencies; actual team/BU scope remains unresolved and no
privilege was granted here. Keep the public connection disabled until reviewed.

Admin schema specification: `lnv-receipt-v2.proposed.json`. Microsoft primary
references: [memo limits](https://learn.microsoft.com/en-us/dotnet/api/microsoft.xrm.sdk.metadata.memoattributemetadata.maxlength?view=dataverse-sdk-latest),
[transactional changesets](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/webapi/execute-batch-operations-using-web-api),
[assignment and association privilege dependencies](https://learn.microsoft.com/en-us/power-apps/developer/data-platform/security-access-rights).

A narrower proposed initial intake option is to configure the intended owner as
the verified website application user itself, for lead and task as well as the
default-owned receipt. This avoids cross-owner assignment and team/BU grants.
The proposed runtime role is Basic own-row Create/Read, with only the required
Read/Write/Append/AppendTo on lead/task; no Assign/Delete/Share/organization read.
An already authorized administrator may triage in Dynamics and assign to a human
as a separate native Sales action. This option does not create a human task
owner, send notifications or grant regular Sales users receipt access. It is a
specification option only: no owner behavior, role or identity was changed. Any
non-app owner still requires separate effective-access review before enabling.

### Explicit receipt app and form target — operator binding required

Trusted server configuration may include `receipt.appId` and `receipt.formId`
**together**. Both must be nonzero canonical hexadecimal Dataverse GUIDs; a partial
pair, braces, malformed values or URL/query text is rejected before transport.
They are normalized to lowercase. Enquiry input cannot supply these settings.

New lead/task descriptions share the same same-organization receipt URL with
`appid` and the documented nested `extraqs=formid%3D<formId>` parameter. The app ID
is the observed **AppModuleId**, not an Entra application/client ID. These routing
settings change neither the canonical receipt/hash nor deterministic row IDs.
Exact replay keeps the original lead/task/receipt rows and historical links.
Absent settings preserve generic-link compatibility; this is **not** evidence
that the human-readable receipt workflow is activation-ready. Runtime metadata
readiness alone does not verify the chosen app, form, user access or native UI.

Before operator activation, independently verify and record the published Sales
Hub app ID, new receipt form ID, and inclusion of this NEW receipt table/form/view
in that app. Select its intended form/view explicitly; add its table page with
Show in navigation cleared to preserve existing navigation. Do not change
unrelated app pages, existing lead/task forms, roles or record permissions.
A URL cannot grant access; ordinary Sales-user access remains separately approved.

Native acceptance must open the actual synthetic lead AND task links after
choosing a different last-used app/form. Prove actual app/form/receipt identity,
read-only fields, visible JSON fallback and first hidden-resource initialization
on desktop/375px. The platform can fall back if the requested form is unavailable;
a fallback is not success. Withhold activation on mismatch. No form-order-only or
personalized-cache assumption satisfies this gate. Existing old links require a
separately reviewed migration or admin replacement link; no automatic rewrite.

Primary references: [URL parameters and nested form selection](https://learn.microsoft.com/en-us/power-apps/developer/model-driven-apps/open-forms-views-dialogs-reports-url),
[form availability and remembered selection](https://learn.microsoft.com/en-us/power-apps/developer/model-driven-apps/troubleshoot-forms),
[select specific app forms/views](https://learn.microsoft.com/en-us/power-apps/maker/model-driven-apps/create-add-remove-forms-views-dashboards),
[hide a new page from navigation](https://learn.microsoft.com/en-us/power-apps/maker/model-driven-apps/create-remove-pages).
