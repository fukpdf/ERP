# Permanent requirement: Cloudflare Free plan (owner, 2027-01-01)
Never upgrade to Workers Paid or any paid plan, resource or third-party service without explicit approval. Never weaken password security, encryption, tenant isolation or authentication to fit a limit. Applies to every phase.

Design consequences:
- A Worker request has 10 ms CPU on Free, so authentication and API work run in a SQLite-backed Durable Object (documented default 30 s CPU).
- Passwords use scrypt N=2^14, r=8, p=5 (OWASP profile, 16 MiB).
- NOT VERIFIED on a real Free account: that the Durable Object receives the 30 s CPU allowance, and the CPU cost of a sign-in. A disposable test deployment (needs approval) must measure this before production.
- Free limits to watch: daily Worker requests, Durable Object duration, Hyperdrive queries.
- Email provider: none chosen; any must have a free tier and be approved.
