import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
function mk(assertion, pass, detail) {
    return { assertion, pass, detail };
}
/** Navigate a dot path (e.g. "a.b.0.c") through parsed JSON; array indices are numeric segments. */
function getPath(obj, path) {
    if (path === "" || path === ".")
        return obj;
    let cur = obj;
    for (const seg of path.split(".")) {
        if (cur === null || typeof cur !== "object")
            return undefined;
        cur = cur[seg];
    }
    return cur;
}
/** Evaluate one assertion against the post-run workspace directory. Deterministic, FS-only. */
export function evaluateAssertion(workspace, a) {
    const full = join(workspace, a.file);
    const present = existsSync(full) && statSync(full).isFile();
    if (a.exists === false) {
        return mk(a, !present, present ? `expected "${a.file}" to be absent, but it exists` : `"${a.file}" is absent (ok)`);
    }
    if (!present) {
        return mk(a, false, `expected file "${a.file}" to exist, but it does not`);
    }
    if (a.equals === undefined && a.contains === undefined && a.matches === undefined && a.json === undefined) {
        // exists: true (or implied) and the file is present
        return mk(a, true, `"${a.file}" exists`);
    }
    const content = readFileSync(full, "utf8");
    if (a.json !== undefined) {
        let parsed;
        try {
            parsed = JSON.parse(content);
        }
        catch {
            return mk(a, false, `"${a.file}" is not valid JSON`);
        }
        const got = getPath(parsed, a.json.path);
        const pass = isDeepStrictEqual(got, a.json.equals);
        return mk(a, pass, pass
            ? `"${a.file}" JSON at ${a.json.path} matches`
            : `"${a.file}" JSON at ${a.json.path} = ${JSON.stringify(got)}, expected ${JSON.stringify(a.json.equals)}`);
    }
    if (a.equals !== undefined) {
        const pass = content.trim() === a.equals.trim();
        return mk(a, pass, pass
            ? `"${a.file}" equals expected`
            : `"${a.file}" content mismatch: expected ${JSON.stringify(a.equals.trim())}, got ${JSON.stringify(content.trim().slice(0, 120))}`);
    }
    if (a.contains !== undefined) {
        const pass = content.includes(a.contains);
        return mk(a, pass, pass ? `"${a.file}" contains expected substring` : `"${a.file}" does not contain ${JSON.stringify(a.contains)}`);
    }
    // a.matches !== undefined
    let re;
    try {
        re = new RegExp(a.matches);
    }
    catch {
        return mk(a, false, `invalid regex ${JSON.stringify(a.matches)}`);
    }
    const pass = re.test(content);
    return mk(a, pass, pass ? `"${a.file}" matches /${a.matches}/` : `"${a.file}" does not match /${a.matches}/`);
}
