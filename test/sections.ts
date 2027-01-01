import { course, Student as AnyStudent } from "./helpers.ts";

const find = (id: string) => course.sections.find((s) => s.id === id)!.section!;
export const section = find("basis"), history = find("geschiedenis"), remote = find("remote"), messages = find("berichten"), branches = find("branches"), merging = find("mergen"), conflicts = find("conflicten"), undoing = find("herstellen"), gitlab = find("gitlab"), strategy = find("strategie");

/** Starts in Basis, unless the test names another section. */
export class Student extends AnyStudent {
  constructor(options: ConstructorParameters<typeof AnyStudent>[0] = {}) { super({ sectionId: "basis", ...options }); }
}
