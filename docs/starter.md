# Starter workflow

The starter passes a JSON payload through a condition. The active branch adds
`status: "ready"`. The inactive branch is skipped.

The [sample](../src/starter.ts) calls the same engine that powers the editor.

Run the sample test from the repository root.

```sh
npm ci
npm test -- tests/starter.test.ts
```

To view the output in the editor, run `npm run dev`, open
http://127.0.0.1:3000, choose **Load starter template**, then choose
**Run workflow**. Expand `ready` in the execution preview.
