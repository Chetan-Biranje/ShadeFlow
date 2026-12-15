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

## Export and re-import the starter

1. Export any draft you want to keep before loading the starter. Run the unchanged starter as described above and note the output of `ready` and the skipped branch.
2. Select **Export**. Save `shadeflow-workflow.json` without editing the sample inputs.
3. Select **Import**, choose that file and wait for **Workflow imported.**
4. Select **Run workflow** again. Expand `ready` and compare the payload field by field with the first run. Expect the same values, including `status: "ready"`, and the same skipped branch. Compare step outputs separately from run timestamps.
