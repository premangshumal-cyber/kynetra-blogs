# Studio changes and remaining work

The integration feature starts at 361f60a25eed2bbb62f63597581e2617a9b932b9. Commit 5707d4f0f4af9b76437070c6f6af7a83606c419c isolates login. Commit e813e09fc772dde2f4368306ff29fbe48f2a17a3 adds the wider adjustments and tests. The independent main-based login candidate is 382f2b04dcc74d7c94746ac5e8da6077a1daccb2.

| Changed file | Effect |
|---|---|
| studio-client.js | Shared submit lock, restoration generation, staged loading, retry, Lock feedback, rail history and busy buttons |
| web/management.js | Named-account login joins the same submit path |
| studio.html | Login messages, dashboard retry, extra filters, cancellation and discard controls |
| studio-ui.css | Pressed and busy feedback, keyboard focus, coarse-pointer sizes and reduced-motion handling |
| studio-sw.js | Skip repeat preparation of a complete versioned shell and reload missing shell assets |
| web/notices.js | Abort obsolete list reads, 180 ms search debounce, short-lived terms reuse, precomputed subject scores, local edits, guarded writes, stable new-record UUID for retries, upload cancellation and overview retry |
| api/content.js | Include account scope with authorized summaries for recovery |
| lib/opportunities.js | Accept the existing computed open status and allow deadline order for authenticated lists |
| scripts/studio-{acceptance,recovery,runtime,upgrade}.mjs | Isolated regression checks |

Search continues to use server pagination. Filters remain mounted and the editor saves the list scroll position. Changes update publication readiness immediately, preview after 90 ms and a tab-local checkpoint after 450 ms. Reopen the same record or New notification in that tab to recover edits. Recovery keeps the original revision. Verification must be performed again before publication. Local checkpoints never submit to the server.

## Limits

Closing a tab, clearing site data or losing browser session storage can lose the local copy. Keep important work as a saved server draft. One unfinished new notice is supported per tab and account. A revision conflict requires manual reconciliation. Draft autosave does not extend to every settings form. Rail history does not encode individual record IDs. Filters may occupy extra rows on small screens.

The existing lazy editor, PDF.js worker, transfer hashes, progress, server document checks and database pool remain. Cancellation is for transfer before attachment. Corrupt and encrypted PDF recovery, interruption during extraction, large production collections and every individual control have not been exhaustively exercised. No changes were made to public release generation, database schema, publishing rules, mail or DNS.
