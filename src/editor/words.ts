/**
 * Every word the card editors show, in one place, so they can be translated.
 *
 * @module
 */
export const words = {
  layout: "Look",
  layouts: { drawing: "Drawing", sliders: "Sliders", compact: "Compact" },
  slats: "Direction of the slats",
  slatsOptions: {
    horizontal: "Across",
    vertical: "Upright",
  },

  covers: "Covers",
  coversHint: "Every motor of the blind, in the order they're shown.",
  noCovers: "Add a cover to start.",
  addCover: "Add a cover",
  cover: "Cover",
  coverName: "Name",
  coverNameHint: "Leave empty to use the cover's own name.",
  kind: "What it does",
  kinds: {
    tilt: "Turns the slats",
    slide: "Moves the slats to the side",
  },
  notFound: "Not found",

  setting: "Setting",
  settingHint:
    "A list you pick from, like Open or Closed. The card shows its options as pictures above the covers.",
  settingEntity: "List to pick from",
  removeSetting: "Remove the setting and its pictures",
  selectedTap: "When the picked option is tapped again",

  selectEntity: "List to pick from",
  selectName: "Title",
  selectNameHint: "Leave empty to use the list's own name.",
  columns: "Options in a row",
  columnsHint: "Leave empty for as many as fit.",
  pictureCovers: "Covers in the pictures",
  pictureCoversHint:
    "Only for options that move blinds: add the covers, then draw each option below.",

  options: "Options",
  noOptions: "This list has no options.",
  label: "Label",
  labelHint: (option: string) => `Leave empty to show “${option}”.`,
  gone: "The list no longer has this option",
  removeGone: "Remove the options the list no longer has",
  hide: (option: string) => `Hide ${option}`,
  show: (option: string) => `Show ${option}`,
  icon: "Icon",
  color: "Color",
  image: "Image",
  imageAddress: "Address of the image",
  imageDark: "Image in dark mode",
  imageDarkAddress: "Address of the image in dark mode",
  shownFirst: "The drawn picture is shown instead of the icon and the image.",

  picture: "Picture",
  noPicture: "No picture yet. Move a slider to draw one.",
  notInPicture: "not in the picture yet",
  fill: "Use where the blinds are now",
  cantFill: "The covers don't say where they are.",
  removePicture: "Remove the picture",

  move: (name: string) => `Move ${name}`,
  moveHint: "Drag, or use the up and down arrow keys.",
  moveUp: "Move up",
  moveDown: "Move down",
  moved: (name: string, place: number, count: number) =>
    `${name} is now ${place} of ${count}`,
  remove: (name: string) => `Remove ${name}`,
};
