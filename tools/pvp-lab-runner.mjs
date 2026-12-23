import {freezeCasualRoster, resolveFrozenCasualMatch, resolveRankedMatch, resolveClanWar} from "./pvp-casual.mjs";
import {newArenaManager} from "../site/play/manager-lanes.mjs";

try {
  let total = 0, chunks = [];
  for await (const chunk of process.stdin) {
    total += chunk.byteLength;
    if (total > 8 * 1024 * 1024) throw Error("Input exceeds the disposable runner limit");
    chunks.push(chunk);
  }
  const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  if (input.operation !== "war" && total > 512 * 1024) throw Error("Input exceeds the solo runner limit");
  let out;
  if (input.operation === "freeze") out = freezeCasualRoster(input.snapshot);
  else if (input.operation === "resolve") out = resolveFrozenCasualMatch(input.first, input.second, input.seed);
  else if (input.operation === "ranked") {
    if (Object.keys(input).length !== 4) throw Error("Unexpected ranked fields");
    out = resolveRankedMatch(input.first, input.second, input.seed);
  }
  else if (input.operation === "war") {
    if (Object.keys(input).length !== 4) throw Error("Unexpected clan fields");
    out = resolveClanWar(input.first, input.second, input.seed);
  }
  else if (input.operation === "fixture") out = newArenaManager(1770000000000, true);
  else throw Error("Unknown synthetic operation");
  process.stdout.write(JSON.stringify(out));
} catch {
  process.exitCode = 1;
}
