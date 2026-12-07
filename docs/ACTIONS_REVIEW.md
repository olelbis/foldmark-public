# Actions reactivation review — 7 December 2026

**Integrated in [PR #109](https://github.com/olelbis/foldmark/pull/109) as `9e5cb64` on 7 December 2026.** Actions was explicitly re-enabled after PR creation, with read-default workflow token and PR approval permission disabled; no agent dispatch/rerun. The native runner correction is now integrated, but has no new native CI result. [Merge-site CI](https://github.com/olelbis/foldmark/actions/runs/47816369887) passes 42 tool tests, 97.3% site-tool executable-line coverage and static-site smoke. Private billing protection remains unverified. Earlier review/authorization sequence below retains its historical scope.

The owner explicitly requested a workflow review and reactivation **if everything is OK**. This supersedes relying on the calendar alone; it does not authorize paid overage, a test dispatch, publication, workflow-code commits/pushes/PRs or waiving failed review conditions. Earlier freeze records retain their historical scope.

**Initial review result:** reactivation was withheld because the native-runner correction was local and the private zero-paid-usage cap could not be verified. **Subsequent explicit owner instruction,7 December:** commit/push/open one PR with duckbreast review and enable Actions; CI and merge remain owner-controlled. This new instruction supersedes the blanket freeze and earlier conditional hold. Perform this push/PR while Actions is still disabled, then enable the repository switch without dispatching/rerunning workflows. The budget remains unverified, not approved for paid usage; no CI result is claimed.

## Initial findings and integrated correction

| Priority | Finding | Action / evidence |
| --- | --- | --- |
| P1 | Native CI runs on macos-15 with 13.0 test flags, while Makefile/plist build a minimum 26.7.1 app and the job launches that app. | Static source/host mismatch; no paid run needed to establish that macOS 15 is below the built app minimum. The patch integrated in PR #109 selects standard macos-26 and aligns test CGo flags with 26.7.1/UniformTypeIdentifiers. No larger/self-hosted runner, product-version change or support expansion. The source/host mismatch is corrected in main; this is source verification, not a new successful native CI run. |
| P1 | Zero paid usage cannot be verified through current access. | Personal billing usage/actions endpoints return 404 with missing user-scope indication; no auth refresh/scope expansion. Budgets endpoint unavailable; IAB billing page is signed out. No balance, free-minute reset or hard cap is inferred from the month/date. No billing setting/payment changed. The later explicit owner instruction authorized reactivation despite this unverified condition; no paid overage is authorized or verified cap inferred. |
| Activation | No github-pages environment/protection exists in the private repository. | Deploy workflow is workflow_dispatch-only and main-only, not an automatic release. Configure/verify owner review on the **public destination’s** github-pages environment before any separately approved deployment. The title “manual approval” alone is not an environment approval rule. No Pages/site/release is enabled by CI authorization. |

The official macos-26 arm64 image record checked 7 December lists macOS 26.7.2 (20261130.0538.1), above the app’s technical minimum but below the 26.7.3 reference. Hosted build/smoke remains distinct from downloaded-candidate acceptance on the supported Mac. Do not relabel an image alias as exact 26.7.3 acceptance. [Image inventory](https://github.com/actions/runner-images/blob/main/images/macos/macos-26-arm64-Readme.md).

## Reviewed safeguards

- Four tracked workflows: editor checks, desktop checks, site checks and manual site deploy. GitHub also lists the managed Dependency Graph workflow; it is not one of the source YAML files. No scheduled jobs, pull_request_target, automatic binary release or signing-key/secret reference in those four files.
- Source workflow actions are SHA-pinned; all referenced commits were checked against their official action repositories. This is provenance consistency, not a complete audit of every action implementation or vulnerability.
- Repository default token permission is read; Actions cannot approve PRs. Checkout persist-credentials=false. Workflow-wide contents=read; pages:write/id-token:write exists only on the deploy job. The repository does not globally require SHA pinning, so new workflow changes still need review.
- PR checks run hosted untrusted code with the declared read permission; no maintainer secret or write-token path is intentionally exposed. Native/editor concurrency cancels superseded checks. Job timeouts 5/15/20 minutes and evidence retention 7 days bound execution/storage but do not prevent charges.
- At initial review, latest completed runs were 25 November successes. The later merge-site run is recorded above; it does not supply an app/native result. Re-enabling is not a request to dispatch/rerun old work.
- Existing Pages workflow stages an explicit public allowlist. Publication still needs owner approval and the actual public destination/environment. Branch-source Pages also uses an Actions deployment; .nojekyll does not bypass this.

## Safe continuation

The later explicit owner instruction authorizes repository reactivation after this preparation push/PR. Do not trigger a workflow to test the setting; owner-controlled CI must use the reviewed branch and retain the zero-paid-usage constraint. The patch is now merged; no budget protection is inferred from enabling the switch. Do not broaden CLI scopes or request access to personal financial details merely to infer a budget. A budget alert without enforced stop is insufficient.

For the proposed public repository, standard hosted-runner billing rules must be verified for that actual public context before enabling; a private repository is not made free by intending to publish it. Do not select paid/larger runners, add storage or activate Pages/release as a side effect. Main protection and contributing guidance remain part of the publication plan.

Sources: [workflow enable/disable](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows), [billing usage API](https://docs.github.com/en/rest/billing/usage), [spending budgets](https://docs.github.com/en/billing/how-tos/set-up-budgets), [Pages workflow boundary](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
