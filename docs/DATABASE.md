# Proposed PostgreSQL schema

The editor uses browser draft storage. The first Phase 2 increment stores only completed-run metadata in local SQLite. Introduce Prisma migrations when durable workflows and runs are implemented.

| Table | Primary fields | Constraints |
|---|---|---|
| tenants | id, name, created_at | Tenant root |
| users | id, email, created_at | Unique normalized email |
| memberships | tenant_id, user_id, role | Composite primary key |
| projects | tenant_id, id, name | Composite key on tenant and id |
| workflows | tenant_id, id, project_id, name | Tenant-scoped project FK |
| workflow_revisions | tenant_id, workflow_id, revision, graph_json, created_at | Immutable composite key |
| runs | tenant_id, id, workflow_id, revision, status, idempotency_key, created_at | Revision FK and unique idempotency key per tenant when present |
| run_attempts | tenant_id, run_id, node_id, attempt, status, started_at, finished_at | Composite key and tenant-scoped run FK |
| credentials | tenant_id, id, ciphertext, iv, key_version, provider | Store encrypted secrets and public metadata separately |
| triggers | tenant_id, id, workflow_id, kind, configuration, enabled | Tenant-scoped workflow FK |
| outbox | tenant_id, id, topic, payload, published_at | Stable delivery identifier |
| audit_events | tenant_id, id, actor_id, action, target, created_at | Append access with tenant-scoped read policy |
| approvals | tenant_id, id, run_id, node_id, status, decided_by, expires_at | Tenant-scoped run FK and audited transitions |

Apply tenant-aware foreign keys and test row-level isolation against the worker and API roles. Define payload retention before persisting step outputs.
