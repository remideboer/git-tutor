import * as vscode from "vscode";
import { allKnown, goalStatus, levelOf, loadProgress, sectionStatus, tasksUntilOpen, type ProgressStore } from "../core/progress.ts";
import { fill, T } from "../core/text.ts";
import type { Course, GoalStatus } from "../core/types.ts";
import { config } from "../subject/config.ts";

interface Node { label: string; description?: string; tooltip?: string; icon: string; command?: vscode.Command; children?: Node[] }

const ICONS: Record<GoalStatus, string> = { notStarted: "circle-outline", practising: "sync", underControl: "pass" };

/** Sidebar with the status of every section and learning goal, always as text and icon. */
export class Overview implements vscode.TreeDataProvider<Node> {
  private readonly changed = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this.changed.event;
  /** Outside the practice window the list is empty, so VS Code shows the text and button from "viewsWelcome". */
  inPractice: boolean;
  private readonly course: Course;
  private readonly store: ProgressStore;

  constructor(course: Course, store: ProgressStore, inPractice: boolean) {
    this.course = course;
    this.store = store;
    this.inPractice = inPractice;
  }

  refresh(): void { this.changed.fire(); }

  getChildren(node?: Node): Node[] { return node ? (node.children ?? []) : this.inPractice ? this.roots() : []; }

  getTreeItem(node: Node): vscode.TreeItem {
    const state = node.children ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.None;
    const item = new vscode.TreeItem(node.label, state);
    item.description = node.description;
    item.tooltip = node.tooltip ?? [node.label, node.description].filter(Boolean).join(": ");
    item.iconPath = new vscode.ThemeIcon(node.icon);
    item.command = node.command;
    item.accessibilityInformation = { label: [node.label, node.description].filter(Boolean).join(", ") };
    return item;
  }

  private roots(): Node[] {
    const progress = loadProgress(this.store);
    const open: vscode.Command = { command: `${config.id}.open`, title: T.tree.continue };
    const sections = this.course.sections.map((entry, index): Node => {
      const label = entry.number ? `${entry.number}. ${entry.title}` : fill(T.tree.preparation, { title: entry.title });
      const { section } = entry;
      if (!section) return { label, description: T.tree.later, icon: "circle-slash" };
      const left = tasksUntilOpen(this.course, index, progress);
      if (left > 0) {
        const title = this.course.sections[index - 1]!.title;
        return { label, description: fill(left === 1 ? T.tree.lockedOne : T.tree.locked, { n: left, title }), icon: "lock" };
      }
      const own = progress.sections[entry.id];
      const status = sectionStatus(section, own);
      const passed = status !== "underControl" && allKnown(section, own);
      return {
        label, icon: passed ? ICONS.underControl : ICONS[status],
        description: `${passed ? T.startPassed : T.status[status]} · ${fill(T.levelLine, { level: levelOf(section, own).level })}`,
        command: { command: `${config.id}.openSection`, title: entry.title, arguments: [entry.id] },
        children: section.learningGoals.map((goal) => {
          const s = goalStatus(section, goal.id, own);
          const known = s !== "underControl" && own?.known?.includes(goal.id);
          return { label: goal.name, description: known ? T.startKnown : T.status[s], tooltip: goal.text, icon: known ? ICONS.underControl : ICONS[s] };
        }),
      };
    });
    const badges = this.course.badges.map((b): Node => ({
      label: b.title, description: progress.badges[b.id] ? T.badgeEarned : T.badgeOpen, tooltip: b.description,
      icon: progress.badges[b.id] ? "verified-filled" : "circle-outline",
    }));
    return [
      { label: progress.current ? T.tree.continue : T.tree.start, icon: "play", command: open },
      ...sections,
      { label: T.badges, icon: "verified", children: badges },
      { label: T.look.title, icon: "symbol-color", command: { command: `${config.id}.look`, title: T.look.title } },
    ];
  }
}
