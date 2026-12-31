/**
 * The bundle's entry point: registers both cards and lists them in the card
 * picker.
 *
 * @packageDocumentation
 */
import "./cards/blinds-card";
import "./cards/visual-select-card";

window.customCards ??= [];

window.customCards.push(
  {
    type: "visual-select-card",
    name: "Visual select",
    description: "Pick an option of a list by its picture",
    preview: true,
  },
  {
    type: "blinds-card",
    name: "Blinds",
    description: "One card for a whole blind, however many motors it has",
    preview: true,
  }
);

console.info(`VISUAL-CARDS ${__VERSION__}`);
