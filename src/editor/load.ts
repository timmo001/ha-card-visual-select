/**
 * Home Assistant loads its form parts with its own card editors, so opening
 * ours first asks for one of those.
 *
 * @module
 */
interface CardHelpers {
  createCardElement(config: { type: string; entity: string }): HTMLElement;
}

interface CardClass extends CustomElementConstructor {
  getConfigElement?(): Promise<HTMLElement>;
}

declare global {
  interface Window {
    loadCardHelpers?(): Promise<CardHelpers>;
  }
}

/** Used by the editors. All are in Home Assistant 2025.6 and later. */
const FORM_PARTS = [
  "ha-button",
  "ha-expansion-panel",
  "ha-form",
  "ha-icon-button",
  "ha-sortable",
  "ha-svg-icon",
];

const load = async () => {
  if (FORM_PARTS.every((name) => customElements.get(name))) {
    return;
  }

  // The tile card's editor has a form and a list that can be reordered
  const helpers = await window.loadCardHelpers?.();
  helpers?.createCardElement({ type: "tile", entity: "sun.sun" });
  await customElements.whenDefined("hui-tile-card");

  const tile: CardClass | undefined = customElements.get("hui-tile-card");
  await tile?.getConfigElement?.();
};

let loading: Promise<void> | undefined;

export const loadFormParts = () => (loading ??= load());
