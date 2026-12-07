# Implementation plan

| Phase | Delivery | Verification |
|---|---|---|
| 1 | React Flow editor, versioned graph format, bounded engine, manual run adapter and starter template | Engine, API and browser tests. Local deployment only |
| 2 | NestJS API, Prisma/PostgreSQL, BullMQ workers, job limits and retries, schedules, webhooks, approvals, revision and execution history, vault, authentication and audit logs | Queue recovery, retry and idempotency tests, tenant isolation, webhook authentication and secret redaction |
| 3 | Permission-scoped official API connectors, templates, expression editor, sub-workflows, bounded loops, parallel scheduling and operational dashboards | Contract tests with fixtures or dedicated test accounts, egress tests, concurrency and capacity tests |
| 4 | AI providers, prompt and usage management, structured outputs, agent orchestration, retrieval, document processing, MCP and deletable memory | Provider conformance, approval and tool permission tests, usage reconciliation and deletion verification |
| 5 | Versioned plugin metadata, community sharing, packaging and stable release | Permission enforcement, sandbox verification, dependency license and notice review, load and recovery tests |

Phase 1 limitations include one local draft, session-only undo and run preview, sequential graph execution, and top-level JSON mapping. The source tree reserves the planned service, SDK and infrastructure locations. Docker Compose starts a local preview and does not provision database or queue services.
