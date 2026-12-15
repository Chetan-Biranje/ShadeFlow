# Architecture and execution model

## Phase 1

The Next.js web app hosts the React Flow editor and a same-origin manual-run adapter. The shared TypeScript node SDK defines the versioned graph and each node configuration. The execution engine has no dependency on the web app or external systems. The browser keeps one draft in local storage and holds run previews and undo history for the session.

The engine validates the graph, including unique identifiers, port compatibility, one trigger, input cardinality and acyclicity. It schedules ready nodes in deterministic topological order. A node is skipped when no incoming edge carries active data. Merge consumes active predecessors in workflow edge order, with later input keys winning. Conditions compare one own top-level field using strict equality against a scalar. Transform copies own top-level fields into a new object, omitting missing source fields.

The run endpoint limits JSON bodies to 64 KiB and the schema limits graphs to 50 nodes and 150 edges. The five nodes perform pure JSON operations. The deployment has no authentication and should be used only on loopback. Run summaries live in a local SQLite database. The application sends no remote telemetry.

## Service boundaries for the next phases

Move the run adapter to NestJS when durable orchestration arrives. The API creates immutable run records against workflow revisions. A transactional outbox publishes work to BullMQ. Redis schedules delivery, while PostgreSQL remains the source of truth. Workers claim work with bounded concurrency and a lease, record attempts, and acknowledge delivery after checkpointing. Use an idempotency key with a tenant-scoped uniqueness constraint. External connector actions need their own deduplication strategy. SSE should stream authorized run events only after database commit.

Use scoped connector credentials from an encrypted vault and constrain worker egress with network policy. Require approvals before configured sensitive operations. Give AI workers bounded tool grants, scoped data access and explicit deletion controls. Defer plugin loading until the permission enforcement and isolation model have been tested.
