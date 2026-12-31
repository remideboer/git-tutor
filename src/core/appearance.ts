import { config } from "../subject/config.ts";
import { subject } from "../subject/index.ts";
import { COLOUR_NAMES, type Look, type Theme } from "./colours.ts";
import { escapeHtml as e, renderPicture } from "./picture.ts";
import { T } from "./text.ts";

const button = (label: string, action: object, id: string, kind = "secondary", extra = "") =>
  `<button type="button" class="${kind}" id="${id}" data-action="${e(JSON.stringify(action))}"${extra}>${e(label)}</button>`;

/** The screen where the student chooses a theme and colours. The panel fills in the colour fields and the notes. */
export function renderAppearance(themes: Theme[], { theme, own }: Look): string {
  const choices = themes.map((t) => {
    const chosen = t.id === theme.id;
    return `<li><button type="button" class="option" id="theme-${e(t.id)}" aria-pressed="${chosen}" data-action="${e(JSON.stringify({ type: "theme", id: t.id }))}">` +
      `<strong>${chosen ? "✓ " : ""}${e(t.title)}</strong>${chosen ? ` (${T.look.chosen})` : ""}<br>${e(t.description)}</button></li>`;
  }).join("");
  const colours = COLOUR_NAMES.map((name) =>
    `<li><label for="colour-${name}">${config.zones.find((z) => z.id === name)?.label ?? T.look.done}</label> <input type="color" id="colour-${name}" data-colour="${name}">` +
    `<span class="term ${name}">${T.look.example}</span><p class="quiet" data-adjusted="${name}" hidden>${T.look.adjusted}</p></li>`).join("");
  const example = renderPicture(subject.picture.intro(undefined).picture);
  return `<div data-screen="look"><h1 id="title" tabindex="-1">${T.look.title}</h1><p>${T.look.intro}</p>` +
    `<h2>${T.look.themes}</h2><ul class="options">${choices}</ul>` +
    `<h2>${T.look.colours}</h2><p>${T.look.coloursText}</p><ul class="plain colours">${colours}</ul>` +
    (Object.keys(own).length ? `<p class="row">${button(T.look.reset, { type: "resetColours" }, "reset-colours")}</p>` : "") +
    `<h2>${T.look.preview}</h2>${example}</div>` +
    `<nav>${button(T.look.back, { type: "closeLook" }, "close-look", "primary")}</nav>`;
}
