import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { ALL_AGENTS } from "./types.js";
const AGENT_SET = new Set(ALL_AGENTS);
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "dist-test", "tmp"]);
function parseAssertion(a, specPath, i) {
    if (typeof a !== "object" || a === null)
        throw new Error(`${specPath}: assert[${i}] must be an object`);
    const o = a;
    if (typeof o.file !== "string" || !o.file.trim())
        throw new Error(`${specPath}: assert[${i}].file is required`);
    const out = { file: o.file };
    let matchers = 0;
    if (o.exists !== undefined) {
        if (typeof o.exists !== "boolean")
            throw new Error(`${specPath}: assert[${i}].exists must be a boolean`);
        out.exists = o.exists;
        matchers++;
    }
    for (const key of ["equals", "contains", "matches"]) {
        if (o[key] !== undefined) {
            if (typeof o[key] !== "string")
                throw new Error(`${specPath}: assert[${i}].${key} must be a string`);
            out[key] = o[key];
            matchers++;
        }
    }
    if (o.json !== undefined) {
        const j = o.json;
        if (typeof j !== "object" || j === null || typeof j.path !== "string" || !("equals" in j)) {
            throw new Error(`${specPath}: assert[${i}].json must be { path: string, equals: <value> }`);
        }
        out.json = { path: j.path, equals: j.equals };
        matchers++;
    }
    if (matchers === 0)
        throw new Error(`${specPath}: assert[${i}] needs one of exists/equals/contains/matches/json`);
    return out;
}
export function parseSpec(raw, specPath) {
    if (typeof raw !== "object" || raw === null)
        throw new Error(`${specPath}: spec must be a JSON object`);
    const o = raw;
    if (typeof o.name !== "string" || !o.name.trim())
        throw new Error(`${specPath}: "name" is required`);
    if (typeof o.skill !== "string" || !o.skill.trim())
        throw new Error(`${specPath}: "skill" (path to skill dir) is required`);
    if (typeof o.prompt !== "string" || !o.prompt.trim())
        throw new Error(`${specPath}: "prompt" is required`);
    if (!Array.isArray(o.assert) || o.assert.length === 0)
        throw new Error(`${specPath}: "assert" must be a non-empty array`);
    let agents = [...ALL_AGENTS];
    if (o.agents !== undefined) {
        if (!Array.isArray(o.agents))
            throw new Error(`${specPath}: "agents" must be an array`);
        const resolved = o.agents.map((x) => {
            if (typeof x !== "string" || !AGENT_SET.has(x))
                throw new Error(`${specPath}: unknown agent ${JSON.stringify(x)} (valid: ${[...ALL_AGENTS].join(", ")})`);
            return x;
        });
        if (resolved.length)
            agents = resolved;
    }
    const spec = {
        name: o.name,
        skill: o.skill,
        prompt: o.prompt,
        agents,
        assert: o.assert.map((a, i) => parseAssertion(a, specPath, i)),
        specPath,
        specDir: dirname(specPath),
    };
    if (typeof o.fixture === "string" && o.fixture.trim())
        spec.fixture = o.fixture;
    if (o.files !== undefined) {
        if (typeof o.files !== "object" || o.files === null || Array.isArray(o.files)) {
            throw new Error(`${specPath}: "files" must be an object of path -> contents`);
        }
        const files = {};
        for (const [k, v] of Object.entries(o.files)) {
            if (typeof v !== "string")
                throw new Error(`${specPath}: files[${JSON.stringify(k)}] must be a string`);
            files[k] = v;
        }
        spec.files = files;
    }
    return spec;
}
export function loadSpec(specPath) {
    return parseSpec(JSON.parse(readFileSync(specPath, "utf8")), specPath);
}
function walk(dir, maxDepth, depth = 0) {
    const out = [];
    if (depth > maxDepth)
        return out;
    let entries;
    try {
        entries = readdirSync(dir, { withFileTypes: true });
    }
    catch {
        return out;
    }
    for (const e of entries) {
        if (e.isDirectory()) {
            if (SKIP_DIRS.has(e.name))
                continue;
            out.push(...walk(join(dir, e.name), maxDepth, depth + 1));
        }
        else if (e.isFile()) {
            out.push(join(dir, e.name));
        }
    }
    return out;
}
/** Resolve a path into the list of *.smtest.json spec files to run. */
export function discoverSpecs(root) {
    if (!existsSync(root))
        return [];
    const st = statSync(root);
    if (st.isFile())
        return root.endsWith(".smtest.json") ? [root] : [];
    return walk(root, 6)
        .filter((f) => f.endsWith(".smtest.json"))
        .sort();
}
