#!/usr/bin/env node
/**
 * Maintainer helper: launch mobile surface, doctor, sign in, capture core tab screenshots.
 * Evidence lands under /tmp/lost-tales-verify/artifacts/mobile/ (not removed by cleanup).
 */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const verifyScript = path.join(here, "verify-lost-tales.mjs");
const artifacts = "/tmp/lost-tales-verify/artifacts/mobile";

function run(args) {
  execFileSync(process.execPath, [verifyScript, ...args], { stdio: "inherit" });
}

function drive(args) {
  run(["drive", ...args]);
}

run(["launch", "--surface", "mobile"]);
run(["doctor"]);
drive(["login", "--email", "collector.one@example.com", "--password", "replace-me-local-only"]);
drive(["click", "--role", "tab", "--name", "Browse", "--scope", "tab"]);
drive(["screenshot", "--path", `${artifacts}/capture-browse.png`, "--full-page"]);
drive(["click", "--role", "tab", "--name", "Stash", "--scope", "tab"]);
drive(["screenshot", "--path", `${artifacts}/capture-stash.png`, "--full-page"]);
drive(["goto", "--path", "/t/mobilescreens"]);
drive(["screenshot", "--path", `${artifacts}/capture-public-trade-list.png`, "--full-page"]);
run(["cleanup"]);
process.stdout.write(`capture-mobile-signed-in: artifacts in ${artifacts}\n`);
