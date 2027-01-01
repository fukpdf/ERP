# Dependency matrix
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


```mermaid
flowchart LR
  Identity --> Tenancy --> RBAC --> Org --> Master
  Master --> Accounting --> Finance
  Master --> CRM --> Sales --> Accounting
  Master --> Purchasing --> Accounting
  Master --> Inventory --> Warehouse
  Sales --> Inventory
  Purchasing --> Inventory
  Inventory --> Manufacturing
  Org --> HR --> Payroll --> Accounting
```
Per-module dependencies are in the module index. Phase 2 depends on the password-hashing and Hyperdrive spikes. Sales and purchasing posting depends on accounting (phase 4 first).
