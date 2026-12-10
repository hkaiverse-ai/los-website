# Compatible website and direct gateway release candidate

This is one complete repository successor based on actual public main `1c532aef0aa632eb08afe88f89a59deeceb57b5c`, the frozen owner-journey assets and the QA-tested direct gateway. It has not been published, built remotely or deployed. No GitHub Pages setting, workflow run, DNS, application, identity or CRM data was changed.

## Hosting layout

All 82 reviewed website assets retain their existing root paths. The final Voice-origin/cache correction below is the only asset-byte change from the frozen compatible parent. `CNAME` remains `leanovaopexsolutions.com`. GitHub Pages can continue building main at `/`; there is no public/ relocation or Pages configuration change. The hash manifest names those root assets.

`scripts/build-public.mjs` copies only the manifest-listed files to ignored `.public-runtime/`, verifies every resulting byte and omits all source, configuration and tests. Extra root files cannot become runtime public files. Changed source bytes and source/output symlinks refuse generation. A failed source check leaves the previous valid generated output intact. Local `npm start` generates then validates that tree. Docker's asset stage generates the same tree from the existing root layout; only generated public assets and explicit gateway runtime files enter the final nonroot image.

The direct gateway business logic and connector remain unchanged from the frozen QA candidate. The only gateway path adjustment is fixed generated `.public-runtime/` instead of checked-in public/. No mutable PUBLIC_ROOT environment override is accepted. Default Dynamics connection remains disabled/unavailable. The original contact.js is unchanged; other public-byte changes are limited to the final Voice origins and cache tokens described below. No marketing restyle or identity capability was added.

## Actual CI integration

The actual main Azure workflow is retained. Test steps now install with lifecycle scripts disabled, generate and verify public assets, run the retained legacy fake-provider identity checks, all website/Inventory/owner tests, the direct gateway suite and the existing Python build/release tests. ACR build explicitly selects Linux AMD64 for the pinned base. Original source-freshness checks, dedicated Azure identity, production environment, production concurrency exclusion, exact image-digest receipt, 100%-traffic/health checks, rollback and daily safe revision reconciliation are preserved. Both release Python scripts and the daily cleanup workflow remain byte-for-byte current main.

The original owner suite passed142/142 before composition. Its old Power Automate trigger adapter tests have been replaced with direct-gateway contract coverage; their validation, replay, uncertainty, origin/body/rate and privacy cases are covered by the frozen direct suite. All other relevant owner and Inventory checks remain. Final results:150 website tests,32 retained legacy identity tests,21 direct gateway tests and29 Python release tests pass. Fake-provider identity tests do not prove actual Google/Microsoft sign-in or connect it to this runtime.

The combined lock preserves every frozen QA dependency version/integrity and explicitly pins Azure Identity4.14.1 plus retained legacy express4.22.3/jose6.3.1. Clean `npm ci --ignore-scripts` succeeded. The isolated repository's local tests use Node26.5.1; the prior frozen QA image proved Node22.24.0. The compatible parent subsequently passed an exact-image Node22.24.0 container smoke test. This final branded-link successor has not been remotely rebuilt, and that earlier image is not relabelled as these new bytes.

## Remaining release gates

This closes the root/public source-layout and coherent CI-code preparation gap. Publication still requires review/approval of this exact changed-file set, not the earlier102-file layout. Actual pipeline execution and a new exact-source container build/smoke remain required before deploying this successor. No cloud workflow was invoked here.

Keeping Pages at the apex/www preserves current static serving, but Pages does not execute `/api/enquiries`. Therefore the form on those hosts remains unavailable until root coordinates same-origin gateway routing or an explicit apex/www cutover. This task neither claims nor performs that routing change. Existing product Container Apps hosts retain their named landing behavior.

Verified company identity/schema/roles/private connection configuration, actual authorized harmless form-to-CRM transaction and same-reference replay/conflict acceptance remain required. No real acknowledgement, follow-up sequence, Ads conversion or production SSO is claimed. Publication/build manifests and preservation evidence are in the parent directory.

Final branded-link correction: the six public Voice origins across five assets now use `https://aireceptionist.leanovaopexsolutions.com`, preserving each original path/trailing slash/query. The four changed cached scripts have coherent version bumps, and the public hash manifest was regenerated. Manifest-wide tests reject generated Azure application and retired Web App hosts and prove that all public-byte differences from the compatible parent consist only of those origin replacements and cache tokens. No styles or product claims changed.

This final link successor has not been remotely rebuilt. The prior compatible QA image is structural packaging evidence, not an image of these new bytes. After exact publication approval, CI must build/test the final source. The Voice provider's backend PUBLIC_URL can still redirect sign-in toward an old generated host; changing public buttons does not repair that separate configuration. No provider redirect repair or working production identity is claimed here.
