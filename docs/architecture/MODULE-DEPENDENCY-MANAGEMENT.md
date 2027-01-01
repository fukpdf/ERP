# Dependencies
Phase 1, branch `phase-1/erp-core-foundation`. Nothing is deployed.


Ranges: exact, `>=x.y.z`, `^x.y.z`. Activation resolves dependencies first and rejects missing, incompatible or circular ones. A failed dependency stops the dependant; retry is allowed. Deactivation is refused while an enabled module depends on the target. There is no forced cascade.
