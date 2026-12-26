const fs = require("node:fs");
const path = require("node:path");
const { parseEnvFile } = require("./production-posthog-env");

const APP_CHECK_ENV_FILES = [".env", ".env.local", ".env.production", ".env.production.local"];

/** reCAPTCHA Enterprise website keys start with 6L. */
const APP_CHECK_SITE_KEY_PATTERN = /^6L[A-Za-z0-9_-]{20,}$/;

const MISSING_SITE_KEY_WARNING =
  "App Check site key is missing. Production browsers will not attach App Check tokens " +
  "until VITE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY is set. Leave ENFORCE_APP_CHECK off " +
  "until a Hosting deploy bakes the key and App Check metrics show verified traffic.";

function readEnvFiles(frontendDir) {
  const merged = {};
  for (const name of APP_CHECK_ENV_FILES) {
    const filePath = path.join(frontendDir, name);
    if (!fs.existsSync(filePath)) {
      continue;
    }
    Object.assign(merged, parseEnvFile(fs.readFileSync(filePath, "utf8")));
  }
  return merged;
}

/**
 * Vite production builds let an already-set process env var win over .env files,
 * including an empty string. Mirror that so this check matches what the bundle will contain.
 */
function viteValue(name, fileEnv, processEnv) {
  if (Object.hasOwn(processEnv, name)) {
    return typeof processEnv[name] === "string" ? processEnv[name].trim() : "";
  }
  return typeof fileEnv[name] === "string" ? fileEnv[name].trim() : "";
}

function resolveProductionAppCheckConfig({ env = process.env, frontendDir } = {}) {
  const fileEnv = frontendDir ? readEnvFiles(frontendDir) : {};
  const siteKey = viteValue("VITE_APPCHECK_RECAPTCHA_ENTERPRISE_SITE_KEY", fileEnv, env);
  return {
    siteKey,
    present: APP_CHECK_SITE_KEY_PATTERN.test(siteKey),
  };
}

function warnIfAppCheckSiteKeyMissing(config, { log = console.warn } = {}) {
  if (config?.present) {
    return config;
  }
  log(MISSING_SITE_KEY_WARNING);
  return config;
}

module.exports = {
  APP_CHECK_ENV_FILES,
  APP_CHECK_SITE_KEY_PATTERN,
  MISSING_SITE_KEY_WARNING,
  resolveProductionAppCheckConfig,
  warnIfAppCheckSiteKeyMissing,
};
