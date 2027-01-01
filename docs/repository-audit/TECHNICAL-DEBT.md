# Technical debt and defects
Status: Phase 0, 2027-01-01, branch `phase-0/reconciliation`. PROPOSED items are not approved.


| Sev | Item | Path |
|---|---|---|
| High | erp_app has DML on global Identity and Permission | tools/phase-7/bootstrap-app-role.sh |
| High | scrypt N=131072, r=8 needs 128 MiB: equals the Workers memory limit | packages/security/src/password.ts |
| High | Backup/restore script quoting breaks CI (fixed in PR #4, unmerged) | tools/phase-7/backup-restore.sh |
| Medium | No lockfile | root |
| Medium | Node-specific outbound client (custom DNS lookup) needs a Workers replacement or spike | packages/security/src/ssrf.ts |
| Medium | Minified one-line source files hinder review | packages/*/src |
| Medium | Many historical root documents | root |
| Low | Skipped placeholder specs in root | *.spec.ts |
