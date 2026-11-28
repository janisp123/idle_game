import {resolve, sep} from "node:path";

const legacyAssetNames = new Set([
  "app.mjs",
  "character-stats.mjs",
  "combat-flow.mjs",
  "login-report-ui.mjs",
  "login-report.mjs",
  "result-readout.mjs",
  "team-view.mjs",
  "iron-ui.css",
  "login-report.css",
  "team-ui.css",
]);

// Keep the historical page's asset URLs in the localhost test harness.
export function browserFixtureFile(siteRoot, requestUrl) {
  const url = new URL(requestUrl, "http://127.0.0.1");
  let pathname = decodeURIComponent(url.pathname);
  if (pathname.endsWith("/")) pathname += "index.html";
  if (pathname === "/play/index.html" && url.searchParams.has("legacy")) {
    return resolve(siteRoot, "../tools/fixtures/legacy-play.html");
  }
  if (pathname.startsWith("/play/")) {
    const name = pathname.slice("/play/".length);
    if (legacyAssetNames.has(name)) {
      return resolve(siteRoot, "../tools/fixtures/legacy-ui", name);
    }
  }
  // Relocated modules import shared engine code through the repository path.
  if (pathname.startsWith("/site/play/")) pathname = pathname.slice("/site".length);
  const file = resolve(siteRoot, "." + pathname);
  if (!file.startsWith(siteRoot + sep)) throw Error("outside site");
  return file;
}
