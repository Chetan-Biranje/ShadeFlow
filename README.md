# ShadeFlow

Connect. Automate. Build.

ShadeFlow is a ShadeX project for visual workflow automation. This Phase 1 preview supports local manual workflows. Start with the included template to see how a condition routes its output.

## Run locally

Requires Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000. Drag a step from the palette or click to add one. Drag from an output handle to a step input. Click a step to edit its JSON configuration, apply it, then select **Run workflow**. Expand a step in the execution preview to inspect its output. The browser saves one draft locally. Export JSON to keep a portable copy.

For a local container build, use `docker compose up --build`. The host port binds to loopback. This preview assumes a trusted local operator. Keep it off public networks. Workflow input, outputs, and draft storage are designed for data without credentials.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

See [product requirements](docs/PRD.md), [architecture and execution](docs/ARCHITECTURE.md), [data model](docs/DATABASE.md), [API specification](docs/openapi.yaml), and [roadmap](docs/ROADMAP.md). ShadeFlow source is Apache 2.0. Third-party components retain their own licenses. See [dependency review](docs/THIRD_PARTY.md).
