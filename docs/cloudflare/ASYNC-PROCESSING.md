# Asynchronous processing
Phase 1, branch `phase-1/erp-core-foundation`. Nothing is deployed.


Outbox rows are written in the business transaction. relayOutbox() sends one tenant's rows to a queue sender and marks them published only after the send resolves; delivery is at least once, so consumers use idempotent() with a durable inbox (the inbox store is not yet implemented).
NOT IMPLEMENTED: Queue binding, relay schedule, consumer Worker, dead-letter handling. R2 has only the tenant key rule (tenantObjectKey). KV, Durable Objects and Workflows have no use yet, so no code.
