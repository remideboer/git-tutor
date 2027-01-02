// How the lessons reach GitLab: pages to open, problems with the token, and the answer to Git.
import type { Service } from "../core/subject.ts";
import { fill } from "../core/text.ts";
import type { State } from "../core/types.ts";
import { answerGit, toAddress, tokenProblem } from "./gitlab.ts";
import { G } from "./text.ts";

const { pages, problems, refused, ...texts } = G.service;
/** A page of the project, or the page for a new project as long as there is none. */
const inProject = (rest: (state: State) => string) => (address: string, state: State | undefined) => {
  const project = state?.gitlab?.project?.url;
  return project ? project + rest(state!) : `${address}/projects/new#blank_project`;
};
const newest = ({ gitlab }: State) => gitlab!.requests.find((r) => r.state !== "closed" && r.branch === gitlab!.current) ?? gitlab!.requests.find((r) => r.state === "open");

export const service: Service = {
  setting: "gitlab.address",
  // A server can stand in a folder of a website. A student copies the address of some page, so there only the server counts.
  address: (text, fromSetting) => toAddress(text, fromSetting),
  pages: {
    tokens: { button: pages.tokens, url: (address) => `${address}/-/user_settings/personal_access_tokens` },
    newProject: { button: pages.newProject, url: (address) => `${address}/projects/new#blank_project` },
    project: { button: pages.project, url: inProject(() => "") },
    newIssue: { button: pages.newIssue, url: inProject(() => "/-/issues/new") },
    issues: { button: pages.issues, url: inProject(() => "/-/issues") },
    newRequest: {
      button: pages.newRequest,
      url: inProject(({ gitlab }) => `/-/merge_requests/new${gitlab!.current && gitlab!.branches.some((b) => b.name === gitlab!.current) ? `?merge_request%5Bsource_branch%5D=${encodeURIComponent(gitlab!.current)}` : ""}`),
    },
    request: { button: pages.request, url: inProject((state) => `/-/merge_requests${newest(state) ? `/${newest(state)!.number}` : ""}`) },
  },
  current: (state) => state.gitlab?.address,
  problem: (state) => (state.gitlab?.problem ? problems[state.gitlab.problem] : undefined),
  unreachable: async (address) => (await tokenProblem({ address, secret: "-" }))?.kind === "offline",
  async refuse(connection) {
    const problem = await tokenProblem(connection);
    return problem && fill(refused[problem.kind], { scopes: problem.scopes.map((s) => `\`${s}\``).join(", ") });
  },
  answer: answerGit,
  texts,
};
