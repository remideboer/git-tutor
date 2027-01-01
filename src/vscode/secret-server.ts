// Lets a program in the practice terminal ask this extension for the secret, without writing the secret to a file, setting or variable.
import * as fs from "node:fs/promises";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";

/**
 * Runs with the Node of VS Code. It sends the question of the program to the extension and prints the answer.
 * The question ends with a sign, because closing one direction of a pipe closes the other one too on Windows.
 */
const HELPER = `if (process.argv[2] !== "get") process.exit(0);
let question = "";
process.stdin.setEncoding("utf8").on("data", (part) => { question += part; }).on("end", () => {
  const socket = require("net").connect(process.env.TUTOR_PIPE || "-", () => socket.write(question + "\\0"));
  socket.on("error", () => process.exit(0)).pipe(process.stdout);
});
`;
const MAX_REQUEST = 4000;

/** `name` is random, so only programs that get the variables of the practice terminal can find the place to ask. */
export async function listen(root: string, name: string, answer: (request: string) => Promise<string>): Promise<{ variables: Record<string, string>; stop(): void }> {
  const helper = path.join(root, "secret-helper.cjs");
  await fs.writeFile(helper, HELPER);
  // The path of a socket must be short, so it is not in the folder of the extension. Only this user can open the new folder.
  const folder = process.platform === "win32" ? undefined : await fs.mkdtemp(path.join(os.tmpdir(), "tutor-"));
  const pipe = folder ? path.join(folder, name.slice(0, 16)) : `\\\\.\\pipe\\tutor-${name}`;
  const server = net.createServer((socket) => {
    let request = "";
    socket.setEncoding("utf8");
    socket.on("error", () => socket.destroy());
    socket.on("data", (part: string) => {
      request += part;
      if (request.length > MAX_REQUEST) socket.destroy();
      else if (request.endsWith("\0")) void answer(request.slice(0, -1)).then((text) => socket.end(text), () => socket.end());
    });
  });
  await new Promise<void>((resolve, reject) => server.once("error", reject).listen(pipe, resolve));
  server.unref();
  return {
    variables: { TUTOR_NODE: process.execPath, TUTOR_HELPER: helper, TUTOR_PIPE: pipe },
    stop() { server.close(); if (folder) void fs.rm(folder, { recursive: true, force: true }).catch(() => {}); },
  };
}
