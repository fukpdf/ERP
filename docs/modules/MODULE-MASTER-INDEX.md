# Module master index (single tracker)
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.

Standard rules applied to every module (not repeated per row): API under /v1/<key> (none exist yet); permissions <key>.read, .write, .approve, .admin; UI uses design-system list, form and detail screens with only the standard motion tokens; security requires session tenant, RLS, audit on writes; tests require unit, API, permission-denied and cross-tenant cases; acceptance requires those tests green in CI, migration reviewed and specification approved (templates/). Module-specific detail is written in the module's specification when its phase starts.

| ID | Module | Purpose | Evidence | Status | Depends on | Entities | Key | Phase |
|---|---|---|---|---|---|---|---|---|
| CORE-01 | Authentication | sign users in | packages/auth, security/password.ts | PARTIALLY IMPLEMENTED | - | Identity, Session | auth | 2 |
| CORE-02 | Authorization and RBAC | control actions | packages/auth, migrations | PARTIALLY IMPLEMENTED | CORE-01 | Role, Permission, RolePermission | rbac | 2 |
| CORE-03 | Tenants and users | customer isolation | packages/core context | PARTIALLY IMPLEMENTED | CORE-01 | Tenant, TenantIdentity | tenant | 2 |
| CORE-04 | Organizations, companies, branches | structure | schema only | DISCOVERY | CORE-03 | Organization, BusinessUnit | org | 3 |
| CORE-05 | Audit log | traceability | packages/core stores, 0017 | TESTING | CORE-03 | AuditEvent | audit | 1 |
| CORE-06 | Notifications | inform users | none | NOT STARTED | CORE-03 | new | notify | 3 |
| CORE-07 | Workflow and approvals | business processes | packages/workflow, automation | PARTIALLY IMPLEMENTED | CORE-02 | Workflow*, Automation* | workflow | 3 |
| CORE-08 | Documents | files | none | NOT STARTED | CORE-02 | new | document | 3 |
| CORE-09 | Module registry and entitlements | enable modules | packages/core registry | PARTIALLY IMPLEMENTED | CORE-03 | Entitlement, new | module | 1 |
| CORE-10 | Configuration | settings | packages/core config, 0017 | TESTING | CORE-04 | new | config | 3 |
| CORE-11 | Integrations | external systems | packages/core events, relay | PARTIALLY IMPLEMENTED | CORE-05 | OutboxEvent, QueueJob | integration | 3 |
| CORE-12 | Master data | shared records | schema only | NOT STARTED | CORE-04 | Product, ProductCategory, Currency, UnitOfMeasure, Customer, Vendor | masterdata | 3 |
| BIZ-01 | Accounting | books | packages/domains or schema only | NOT STARTED | CORE-12 | Account, FiscalPeriod, JournalEntry, JournalLine, TaxCode | accounting | 4 |
| BIZ-02 | Finance | cash, AR, AP, budgets | none | NOT STARTED | BIZ-01 | new | finance | 4 |
| BIZ-03 | CRM | pipeline | packages/domains or schema only | NOT STARTED | CORE-12 | Lead, Opportunity, Customer | crm | 5 |
| BIZ-04 | Sales | orders | packages/domains or schema only | NOT STARTED | BIZ-03, BIZ-01 | SalesOrder, SalesLine | sales | 5 |
| BIZ-05 | Purchasing | procurement | packages/domains or schema only | NOT STARTED | CORE-12, BIZ-01 | Vendor, PurchaseOrder, PurchaseLine | purchasing | 6 |
| BIZ-06 | Inventory | stock | packages/domains or schema only | NOT STARTED | CORE-12 | InventoryStock, Product | inventory | 7 |
| BIZ-07 | Warehouse | locations and movements | packages/domains or schema only | NOT STARTED | BIZ-06 | Warehouse, new | warehouse | 7 |
| BIZ-08 | HR | employees | packages/domains or schema only | NOT STARTED | CORE-04 | Employee | hr | 8 |
| BIZ-09 | Payroll | pay | packages/domains or schema only | NOT STARTED | BIZ-08, BIZ-01 | PayrollRun, PayrollEntry | payroll | 8 |
| BIZ-10 | Manufacturing | production | packages/domains or schema only | NOT STARTED | BIZ-06 | BillOfMaterials, ManufacturingOrder | manufacturing | 9 |
| BIZ-11 | Projects | delivery | packages/domains or schema only | NOT STARTED | CORE-12 | Project, ProjectTask | projects | 10 |
| BIZ-12 | Reporting | reports | packages/domains or schema only | NOT STARTED | BIZ-01 | ReportDefinition | reporting | 11 |
| BIZ-13 | Business intelligence | analytics | none | NOT STARTED | BIZ-12 | new | business | 11 |
| BIZ-14 | POS | counter sales | none | NOT STARTED | BIZ-04, BIZ-06 | new | pos | 13 |
| BIZ-15 | E-commerce | online sales | none | NOT STARTED | BIZ-04, BIZ-06 | new | e-commerce | 13 |
| BIZ-16 | Supply chain | planning | none | NOT STARTED | BIZ-05, BIZ-06 | new | supply | 13 |
| BIZ-17 | Fleet | vehicles | none | NOT STARTED | CORE-12 | new | fleet | 13 |
| BIZ-18 | Maintenance | assets upkeep | none | NOT STARTED | BIZ-06 | new | maintenance | 13 |
| BIZ-19 | Quality | inspections | none | NOT STARTED | BIZ-10 | new | quality | 13 |
| IND-01 | Retail | store operations | none | NOT STARTED | BIZ-14 | new | ind1 | 13 |
| IND-02 | Wholesale | bulk trade | none | NOT STARTED | BIZ-04 | new | ind2 | 13 |
| IND-03 | Manufacturing industry | plant workflows | none | NOT STARTED | BIZ-10 | new | ind3 | 13 |
| IND-04 | Healthcare | care operations | Sisoft offline fragments | NOT STARTED | CORE-07 | new | ind4 | 13 |
| IND-05 | Hospital Information System | patients and clinics | Sisoft offline fragments | NOT STARTED | Healthcare | new | ind5 | 13 |
| IND-06 | Education | students and fees | none | NOT STARTED | BIZ-02 | new | ind6 | 13 |
| IND-07 | Construction | sites and contracts | none | NOT STARTED | BIZ-11 | new | ind7 | 13 |
| IND-08 | Logistics | shipments | none | NOT STARTED | BIZ-16 | new | ind8 | 13 |
| IND-09 | Service business | jobs and billing | none | NOT STARTED | BIZ-11 | new | ind9 | 13 |
