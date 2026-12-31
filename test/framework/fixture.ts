// A course for the tests of the framework itself. It does not depend on the sections of the subject:
// the preparation about the terminal, and the same tasks again as section 1 ("les").
import * as fs from "node:fs";
import * as path from "node:path";
import { loadCourse } from "../../src/core/loader.ts";
import type { Section } from "../../src/core/types.ts";
import { lessons, Student as RealStudent, temporaryFolder } from "../helpers.ts";

export const files = path.join(temporaryFolder(), "lessons");
for (const folder of ["00-terminal", "gedeeld"]) fs.cpSync(path.join(lessons, folder), path.join(files, folder), { recursive: true });
fs.writeFileSync(path.join(files, "onderdelen.yaml"), "sections:\n  - { id: terminal, title: De terminal, folder: 00-terminal, preparation: true }\n  - { id: later, title: Later }\n");
fs.writeFileSync(path.join(files, "gedeeld", "badges.yaml"),
  'badges:\n  - { id: eerste-map, title: Eerste map, description: "Je eerste map.", icon: open-folder, author: Delapouite, tasks: [uitleg-mkdir, start-map] }\n');
const loaded = loadCourse(files);

export const { problems, course: filesCourse } = loaded;
export const terminal: Section = loaded.course.sections[0]!.section!;
const { startCheck: _, ...rest } = terminal;
export const les: Section = { ...rest, id: "les", number: 1, title: "Les" };
export const course = { ...loaded.course, sections: [loaded.course.sections[0]!, { id: "les", number: 1, title: "Les", section: les }] };

/** A student in section 1 of this course. */
export class Student extends RealStudent {
  constructor(options: ConstructorParameters<typeof RealStudent>[0] = {}) { super({ course, sectionId: "les", ...options }); }
}
