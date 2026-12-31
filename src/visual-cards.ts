/**
 * The bundle's entry point: registers both cards and the tile feature, and
 * lists them where Home Assistant offers them.
 *
 * @packageDocumentation
 */
import "./cards/blinds-card";
import "./cards/visual-select-card";
import { isSupported } from "./features/visual-select-feature";
import { watchBack } from "./controls/back";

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

window.customCardFeatures ??= [];

window.customCardFeatures.push({
  type: "visual-select-feature",
  name: "Visual select",
  configurable: true,
  isSupported,
});

console.info(`VISUAL-CARDS ${__VERSION__}`);

watchBack();
