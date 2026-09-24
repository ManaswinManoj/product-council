# In-progress evaluation view

## Build
- Replace the evaluation placeholder with a live view that loads the evaluation and its council runs.
- Route drafts back to the commission flow, show a simple ready state for completed briefs, and provide an inline failure message with retry.
- Present active work as a document-style masthead, six-stage ledger, council model matrix, duration guidance, and delayed-work notice.

## Live updates
- Subscribe while the page is open to evaluation updates and new council runs scoped to this evaluation.
- Refresh both records every 10 seconds as a fallback, and clean up the subscription and timer when leaving.

## Technical details
- Read `evaluations` and `agent_runs` through the existing signed-in browser client and existing access rules.
- Use existing route navigation and the existing `start-evaluation` invocation for retries.
- Add only presentation and client data-loading code; make no database, policy, function, or storage changes.

## Verification
- Check type safety and preview build health.
- Verify the signed-in page renders without browser errors; where backend rows are unavailable, validate state rendering with controlled browser responses.
