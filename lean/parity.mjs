import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(resolve(here, "../src/cli/banner.ts"), "utf8");
function predicate(name) {
  const body = src.match(new RegExp("const " + name + " = \\(argv: string\\[\\]\\) =>\\s+([^;]+);"))?.[1];
  assert.ok(body, name + " changed; review the parity oracle");
  return vm.runInNewContext("argv => " + body, Object.create(null));
}
const json = predicate("hasJsonFlag");
const version = predicate("hasVersionFlag");
const guards = src.match(/if \(bannerEmitted\) return;[\s\S]*?if \(hasVersionFlag\(argv\)\) return;/)?.[0];
assert.ok(guards);
const runtimeGuards = guards.replace("const argv = options.argv ?? process.argv;", "");
const decide = vm.runInNewContext(`(bannerEmitted, isTTY, argv, hasJsonFlag, hasVersionFlag) => {
  const process = {stdout: {isTTY}};
  ${runtimeGuards}
  return true;
}`);
const vectors = [[], ["--json"], ["--json=true"], ["--json="], ["--jsonx"], ["--version"], ["-v"], ["-V"], ["-vv"], ["--"], ["status","--json=false"], ["status","-v"], ["é"], ["","--json=😀"], ["agent"], ["--version=1"]];
let n = 0;
for (const seen of [false,true]) for (const tty of [false,true]) for (const args of vectors) {
  const actual = execFileSync(resolve(here,".lake/build/bin/clawdbotBanner"),[String(+seen),String(+tty),...args],{encoding:"utf8"}).trim();
  assert.equal(actual, String(!!decide(seen,tty,args,json,version)), JSON.stringify({seen,tty,args}));
  n++;
}
console.log(n + " TypeScript/Lean banner cases passed");
