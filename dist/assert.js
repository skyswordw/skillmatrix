import { existsSync, readFileSync, statSync, readdirSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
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
/** Resolve a workspace-relative path, or null if it is absolute / escapes the workspace. */
function contain(workspace, rel) {
    const root = resolve(workspace);
    const full = resolve(root, rel);
    return full === root || full.startsWith(root + sep) ? full : null;
}
/** Parse agent stdout as a single JSON object, or as an array of JSONL events. */
function parseTrace(stdout) {
    const s = stdout.trim();
    if (!s)
        return null;
    try {
        return JSON.parse(s);
    }
    catch {
        /* not a single object — try JSONL */
    }
    const events = [];
    for (const line of s.split("\n")) {
        const t = line.trim();
        if (!t)
            continue;
        try {
            events.push(JSON.parse(t));
        }
        catch {
            /* skip non-JSON lines */
        }
    }
    return events.length ? events : null;
}
function listFiles(root) {
    const out = [];
    const walk = (dir) => {
        let entries;
        try {
            entries = readdirSync(dir, { withFileTypes: true });
        }
        catch {
            return;
        }
        for (const e of entries) {
            const full = join(dir, e.name);
            if (e.isDirectory())
                walk(full);
            else if (e.isFile())
                out.push(relative(root, full).split(sep).join("/"));
        }
    };
    walk(root);
    return out;
}
function globToRegExp(glob) {
    let re = "";
    for (let i = 0; i < glob.length; i++) {
        const c = glob[i];
        if (c === "*") {
            if (glob[i + 1] === "*") {
                re += ".*";
                i++;
                if (glob[i + 1] === "/")
                    i++;
            }
            else {
                re += "[^/]*";
            }
        }
        else if (c === "?") {
            re += "[^/]";
        }
        else {
            re += c.replace(/[.+^${}()|[\]\\]/g, "\\$&");
        }
    }
    return new RegExp(`^${re}$`);
}
/** Evaluate one assertion against the post-run workspace (and optional agent stdout). */
export function evaluateAssertion(workspace, a, ctx = {}) {
    // trace — checks the agent's JSON stdout, not the filesystem
    if (a.trace) {
        const data = parseTrace(ctx.stdout ?? "");
        if (data === null)
            return mk(a, false, "no parseable JSON trace in the agent output");
        const got = getPath(data, a.trace.path);
        if (a.trace.contains !== undefined) {
            const pass = JSON.stringify(got ?? null).includes(a.trace.contains);
            return mk(a, pass, pass ? `trace ${a.trace.path} contains expected` : `trace ${a.trace.path} = ${JSON.stringify(got)} does not contain ${JSON.stringify(a.trace.contains)}`);
        }
        const pass = isDeepStrictEqual(got, a.trace.equals);
        return mk(a, pass, pass ? `trace ${a.trace.path} matches` : `trace ${a.trace.path} = ${JSON.stringify(got)}, expected ${JSON.stringify(a.trace.equals)}`);
    }
    // glob — count files matching a pattern, confined to the workspace
    if (a.glob !== undefined) {
        if (a.glob.split(/[\\/]/).includes(".."))
            return mk(a, false, `glob "${a.glob}" must not contain ".."`);
        const re = globToRegExp(a.glob);
        const n = listFiles(resolve(workspace)).filter((f) => re.test(f)).length;
        if (a.count !== undefined) {
            return mk(a, n === a.count, n === a.count ? `glob "${a.glob}" matched ${n}` : `glob "${a.glob}" matched ${n}, expected ${a.count}`);
        }
        return mk(a, n >= 1, n >= 1 ? `glob "${a.glob}" matched ${n}` : `glob "${a.glob}" matched nothing`);
    }
    // file-based matchers
    const file = a.file ?? "";
    const full = contain(workspace, file);
    if (full === null) {
        return mk(a, false, `path "${file}" is absolute or escapes the workspace and was not read`);
    }
    const present = existsSync(full);
    if (a.directory) {
        const ok = present && statSync(full).isDirectory();
        return mk(a, ok, ok ? `"${file}" is a directory` : `expected "${file}" to be a directory`);
    }
    if (a.exists === false) {
        return mk(a, !present, present ? `expected "${file}" to be absent, but it exists` : `"${file}" is absent (ok)`);
    }
    const isFile = present && statSync(full).isFile();
    if (!isFile) {
        return mk(a, false, `expected file "${file}" to exist, but it does not`);
    }
    if (a.equals === undefined && a.contains === undefined && a.matches === undefined && a.json === undefined) {
        return mk(a, true, `"${file}" exists`);
    }
    const content = readFileSync(full, "utf8").replace(/\r\n/g, "\n");
    if (a.json !== undefined) {
        let parsed;
        try {
            parsed = JSON.parse(content);
        }
        catch {
            return mk(a, false, `"${file}" is not valid JSON`);
        }
        const got = getPath(parsed, a.json.path);
        const pass = isDeepStrictEqual(got, a.json.equals);
        return mk(a, pass, pass ? `"${file}" JSON at ${a.json.path} matches` : `"${file}" JSON at ${a.json.path} = ${JSON.stringify(got)}, expected ${JSON.stringify(a.json.equals)}`);
    }
    if (a.equals !== undefined) {
        const pass = content.trim() === a.equals.trim();
        return mk(a, pass, pass ? `"${file}" equals expected` : `"${file}" content mismatch: expected ${JSON.stringify(a.equals.trim())}, got ${JSON.stringify(content.trim().slice(0, 120))}`);
    }
    if (a.contains !== undefined) {
        const pass = content.includes(a.contains);
        return mk(a, pass, pass ? `"${file}" contains expected substring` : `"${file}" does not contain ${JSON.stringify(a.contains)}`);
    }
    let re;
    try {
        re = new RegExp(a.matches);
    }
    catch {
        return mk(a, false, `invalid regex ${JSON.stringify(a.matches)}`);
    }
    const pass = re.test(content);
    return mk(a, pass, pass ? `"${file}" matches /${a.matches}/` : `"${file}" does not match /${a.matches}/`);
}
