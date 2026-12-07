# Product requirements

ShadeFlow gives developers and small teams a visual way to automate recurring data movement and decisions. The first release candidate is a local editor for building a deterministic JSON workflow and inspecting each step before adopting persistent automation.

## Phase 1 acceptance criteria

- Create or import a workflow with a manual trigger, configuration and directed edges.
- Edit canvas layout, undo and redo graph changes, and export a reusable v1 workflow.
- Route a condition on either output and preview the steps that ran or were skipped.
- Reject invalid configuration, missing connections and cyclic graphs before execution.
- Use bounded, deterministic JSON operations and a loopback deployment by default.
- Validate real behavior with automated engine, API and browser tests.

Durable execution, team accounts, network integrations, and AI orchestration are planned increments.
