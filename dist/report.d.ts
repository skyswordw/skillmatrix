import type { CellResult, MatrixReport } from "./types.js";
export declare function buildMatrix(cells: CellResult[]): MatrixReport;
export interface Summary {
    cells: number;
    pass: number;
    fail: number;
}
export declare function summarize(cells: CellResult[]): Summary;
export interface RenderOptions {
    color?: boolean;
    /** Matrix only (test name + per-agent marks), no failure detail. */
    quiet?: boolean;
}
/** Human-readable behavior matrix. */
export declare function renderHuman(cells: CellResult[], opts?: RenderOptions): string;
/** Machine-readable report (slimmed: raw stdout/stderr are trimmed to tails). */
export declare function renderJson(cells: CellResult[]): string;
