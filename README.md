# ShadeFlow

Connect. Automate. Build.

ShadeFlow is a ShadeX project for visual workflow automation. This Phase 1 preview supports local manual workflows. Start with the included template to see how a condition routes its output.

## Features

- Visual editor with JSON import and export.
- Manual Trigger, Set Variables, Condition, Merge, and Transform JSON nodes.
- Graph validation and step-by-step execution previews.

## Quick start

Requires Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000. Drag a step from the palette or click to add one. Drag from an output handle to a step input. Click a step to edit its JSON configuration, apply it, then select **Run workflow**. Expand a step in the execution preview to inspect its output. The browser saves one draft locally. Export JSON to keep a portable copy.

For a local container build, use `docker compose up --build`. The host port binds to loopback. This preview assumes a trusted local operator. Keep it off public networks. Workflow input, outputs, and draft storage are designed for data without credentials.

## Verify locally

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

See [product requirements](docs/PRD.md), [architecture and execution](docs/ARCHITECTURE.md), [data model](docs/DATABASE.md), [API specification](docs/openapi.yaml), and [roadmap](docs/ROADMAP.md). ShadeFlow source is Apache 2.0. Third-party components retain their own licenses. See [dependency review](docs/THIRD_PARTY.md).

## Example

See the [starter workflow](docs/starter.md) for an example and sample test.

## Screenshots

Start the app locally to view the workflow canvas and execution preview.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md).
Report security issues using [SECURITY.md](SECURITY.md).

## License

[Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for the copyright.

## First contribution

See [CONTRIBUTING.md](CONTRIBUTING.md) for the contribution workflow. Start with [this documentation issue](https://github.com/Chetan-Biranje/ShadeFlow/issues/2).

## Run history

ShadeFlow saves summaries of the latest 100 completed manual runs. A summary
contains a generated run ID, completion time, and step counts. Workflow inputs,
node configurations, and outputs are excluded from history.

SQLite stores the history under `.shadeflow/` in the server working directory.
Set `SHADEFLOW_HISTORY_PATH` to choose a database file. Docker Compose uses a
named volume so run summaries survive container restarts. Use one local
instance. PostgreSQL and background execution are later Phase 2 work.

## AI assistance

AI tools may assist with work in this repository. Contributors should review and verify AI-assisted changes before submitting them.
