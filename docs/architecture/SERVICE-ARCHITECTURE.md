# Services
Phase 1, branch `phase-1/erp-core-foundation`. Nothing is deployed.


ServiceContainer: named lazy singletons with cycle detection. apps/worker/src/index.ts is the composition root; apps/worker/src/app.ts is the testable request handler. Endpoints: GET /health/live, GET /health/ready, GET /api/v1/modules (protected). /health/ready is public and reports only up or down.
