import { execFile } from "node:child_process";

export interface RunResult { code: number; stdout: string; stderr: string }

/** Runs a program without a shell. Rejects only when the program cannot start or takes too long. */
export function run(program: string, args: string[], options: { cwd?: string; env?: NodeJS.ProcessEnv } = {}): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    execFile(program, args, { ...options, windowsHide: true, timeout: 20_000 }, (error, stdout, stderr) => {
      if (error && typeof error.code !== "number") return reject(error);
      resolve({ code: error ? Number(error.code) : 0, stdout, stderr });
    });
  });
}
