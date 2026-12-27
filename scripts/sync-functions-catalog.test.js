const test = require("node:test");
const assert = require("node:assert/strict");
const { existsSync } = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const root = path.join(__dirname, "..");
const catalogDir = path.join(root, "functions", "data");

test("sync-functions-catalog copies frontend catalogs into functions/data", () => {
  const result = spawnSync(process.execPath, [path.join(__dirname, "sync-functions-catalog.js")], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.ok(existsSync(path.join(catalogDir, "pins-catalog.json")));
  assert.ok(existsSync(path.join(catalogDir, "storydeck-lt24-with-skus.json")));
});
