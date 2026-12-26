const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  APP_CHECK_SITE_KEY_PATTERN,
  MISSING_SITE_KEY_WARNING,
  resolveProductionAppCheckConfig,
  warnIfAppCheckSiteKeyMissing,
} = require("./production-appcheck-env");

const SAMPLE_KEY = "6Lxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";

test("resolveProductionAppCheckConfig reads the site key from frontend env files", () => {
  const frontendDir = fs.mkdtempSync(path.join(os.tmpdir(), "appcheck-env-"));
  fs.writeFileSync(
    path.join(frontendDir, ".env"),
    `VITE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY=${SAMPLE_KEY}\n`,
  );

  const config = resolveProductionAppCheckConfig({ env: {}, frontendDir });
  assert.equal(config.siteKey, SAMPLE_KEY);
  assert.equal(config.present, true);
  assert.equal(APP_CHECK_SITE_KEY_PATTERN.test(SAMPLE_KEY), true);
});

test("an empty shell site key overrides a frontend env file", () => {
  const frontendDir = fs.mkdtempSync(path.join(os.tmpdir(), "appcheck-env-"));
  fs.writeFileSync(
    path.join(frontendDir, ".env"),
    `VITE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY=${SAMPLE_KEY}\n`,
  );

  const config = resolveProductionAppCheckConfig({
    env: { VITE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY: "" },
    frontendDir,
  });
  assert.equal(config.present, false);
});

test("warnIfAppCheckSiteKeyMissing logs and does not throw", () => {
  const warnings = [];
  const config = warnIfAppCheckSiteKeyMissing(
    { siteKey: "", present: false },
    { log: (message) => warnings.push(message) },
  );
  assert.equal(config.present, false);
  assert.deepEqual(warnings, [MISSING_SITE_KEY_WARNING]);
});
