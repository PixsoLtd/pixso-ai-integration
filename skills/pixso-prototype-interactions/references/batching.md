# Prototype Interaction Batching

Use only for broad additions, page-wide deletion, or a complete plan exceeding the single-write `write_contract.max_items`. Do not automatically split ordinary bounded operations or attach `batch` to an existing single-write context.

## Complete Discovery First

1. For an authorized whole-page task without a local selection, call `get_prototype_context` with `scope="CURRENT_PAGE"` and `operation_mode="AUTO_ADD"` for broad additions, or `"BATCH_DELETE"` for page-wide deletion. Remote calls retain the same `file_key`. Verify the returned `current_page_id` matches the intended page; this call uses the session's active page and does not locate a page from the user's link.
2. If inventory returns `batch_discovery.context_batches`, read each entry's actual source roots. Inventory does not replace detailed context. Do not write if unsupported, empty, or if any discovery read fails. A successful usable inventory does not require asking the user to select layers.
3. For an oversized explicit source scope, arrange authorized roots into explicit `RELATED_NODES` discovery batches within the tool's limits; do not expand to the whole page. Remote reads align the page from source roots, but every discovery batch in one run must belong to the same page. Finish a page's full discovery and writes before starting another page with an independent run and fresh contexts. Never interleave page discovery or merge cross-page `context_ids`. If a source subtree is too large and cannot be safely divided, report the limit instead of truncating it.
4. Generate one `run_id` for the operation. Discovery uses consecutive `batch_index` values starting at 1 and the complete discovery count in `total_batches`. Use at most 10 source roots per discovery batch and at most 10 batches, subject to stricter returned limits. Retain `operation_mode="BATCH_DELETE"` on every page-deletion discovery call.
5. Complete all discovery and destination confirmation, collecting every successful `context_id`. If confirmation or creation requires refreshing context, refresh the complete discovery set before the first write. Never combine snapshots from different files, pages, selections, or runs.

`get_prototype_context` example: inventory actually declared two discovery batches. This is the first; finish the second before writing.

```json
{
  "file_key": "verified-file-key",
  "scope": "RELATED_NODES",
  "operation_mode": "BATCH_DELETE",
  "node_ids": ["verified-root-id-in-first-inventory-batch"],
  "response_language": "en-US",
  "batch": {
    "run_id": "unique-batch-run-id",
    "batch_index": 1,
    "total_batches": 2
  }
}
```

## Write Sequentially

- Every `apply_prototype_interactions` call includes all discovery batches' `context_ids` and the same `run_id`, not just the current batch's context.
- Group the complete addition/update plan by semantic flow, with at most 10 combined `interactions` / `mutations` per write and at most 10 write batches, subject to actual limits. The full plan determines the write count, which need not match the discovery count. Freeze it after the first write; do not discover more context or change the total.
- Page-wide deletion maps one write to each discovery batch: use `delete_scope="RELATED_NODES"`, with matching `batch_index` and `total_batches`, and no enumerated delete mutations, `interactions`, or `mutations`. The tool restricts each write to its matching discovery batch. Retain the user's `delete_filter` consistently across batches when filtering by action.
- Give each batch a distinct `request_id`. Write-side `batch` also requires `flow_name`. Call consecutive batches starting at 1 and await each result; never write in parallel.

`apply_prototype_interactions` example: both discovery reads above have finished, and the user requested deletion of all interactions. This is the first write.

```json
{
  "file_key": "verified-file-key",
  "request_id": "unique-first-batch-request-id",
  "context_ids": ["context-id-from-first-read", "context-id-from-second-read"],
  "delete_scope": "RELATED_NODES",
  "batch": {
    "run_id": "unique-batch-run-id",
    "batch_index": 1,
    "total_batches": 2,
    "flow_name": "Clear interactions on the first source batch"
  }
}
```

Continue to the next declared batch when the first has `success=true` and status `applied` or `noop`. A noop only means that batch required no changes. Stop remaining batches on failure, partial application, rejection, cancellation, or uncertainty. Never replay under new request IDs. To address remaining work, first establish the actual remaining scope and read fresh contexts.

Report the last cumulative `run_summary`, along with batches not executed and any uncertainty. Partial success is not whole-page completion.
