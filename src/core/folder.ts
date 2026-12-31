import * as fs from "node:fs/promises";
import * as path from "node:path";
import type { BaseState, Picture } from "./types.ts";

/** Reads every file and folder below `root`, except the ignored names. A missing folder is empty. */
export async function readFolder(root: string, ignored: string[] = []): Promise<BaseState> {
  const state: BaseState = { workingFiles: {}, folders: [] };
  const read = async (sub: string): Promise<void> => {
    for (const entry of await fs.readdir(path.join(root, sub), { withFileTypes: true })) {
      if (ignored.includes(entry.name)) continue;
      const relative = sub ? `${sub}/${entry.name}` : entry.name;
      if (entry.isDirectory()) { state.folders.push(relative); await read(relative); }
      else if (entry.isFile()) state.workingFiles[relative] = await fs.readFile(path.join(root, relative), "utf8").catch(() => "");
    }
  };
  if (await fs.access(root).then(() => true, () => false)) await read("");
  state.folders.sort();
  return state;
}

/** The folder tree. Every folder comes directly before its own content. */
export function toTree(state: BaseState, here?: string): Picture {
  const key = (item: string) => item.replaceAll("/", "\0");
  const tree = [...state.folders.map((f) => `${f}/`), ...Object.keys(state.workingFiles)].sort((a, b) => (key(a) < key(b) ? -1 : 1));
  return { tree, ...(here === undefined ? {} : { here }) };
}
