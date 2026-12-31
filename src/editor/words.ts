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
  kind: "What it does",
  kinds: {
    tilt: "Turns the slats",
    slide: "Moves the slats to the side",
  },
  notFound: "Not found",

  list: "List to pick from",
  setting: "Setting",
  settingHint: "Its options are shown as pictures above the covers.",
  removeSetting: "Remove the setting and its pictures",
  selectedTap: "When the picked option is tapped again",

  ways: { grid: "Grid", row: "Row", list: "List", chips: "Chips" },
  showLabels: "Show the names",
  showPictures: "Show the pictures",
  pictureSize: "Size of the pictures",
  pictureSizes: { small: "Small", medium: "Medium", large: "Large" },

  openClose: "Open and close",
  alwaysOpen: "Always open",
  opens: { inline: "Opens in place", dialog: "Opens over the page" },
  expandable: "Can be closed",
  expandableHint: "Closed, it shows only the picked option.",
  closeOnSelect: "Close after picking",
  expanded: "Start open",
  collapsedCount: "Also shown when closed",
  collapsedDefault: "Only the picked one",
  allShown: "Every option is shown when closed, so there's nothing to open.",
  tooLow:
    "The card has a fixed height. If there's no room to open in place, it opens over the page.",
  tileHeight:
    "This needs more than one line: set the tile's height to automatic. With a fixed height, it's shown as one line.",
  tileOpens:
    "This needs more than one line: set the tile's height to automatic. With a fixed height, it's closed to one line and opens over the page.",

  selectName: "Title",
  columns: "Options in a row",
  columnsDefault: "As many as fit",
  pictureCovers: "Covers in the pictures",
  pictureCoversHint:
    "Only for options that move blinds: add the covers, then draw each option below.",

  options: "Options",
  noOptions: "This list has no options.",
  label: "Label",
  gone: "The list no longer has this option",
  removeGone: "Remove the options the list no longer has",
  hide: (option: string) => `Hide ${option}`,
  show: (option: string) => `Show ${option}`,
  icon: "Icon",
  color: "Color",
  image: "Image",
  imageAddress: "Address",
  imageDark: "In dark mode",
  shownFirst: "The drawn picture is shown instead of the icon and the image.",

  picture: "Picture",
  noPicture: "No picture yet. Move a slider to draw one.",
  notInPicture: "not in the picture yet",
  fill: "Use where the blinds are now",
  cantFill: "The covers don't say where they are.",
  cantFillAll: (names: string[]) =>
    names.length === 1
      ? `${names[0]} doesn't say where it is, so it stays as drawn.`
      : `${new Intl.ListFormat("en").format(names)} don't say where they are, so they stay as drawn.`,
  removePicture: "Remove the picture",

  move: (name: string) => `Move ${name}`,
  moveHint: "Drag, or use the up and down arrow keys.",
  moveUp: "Move up",
  moveDown: "Move down",
  moved: (name: string, place: number, count: number) =>
    `${name} is now ${place} of ${count}`,
  remove: (name: string) => `Remove ${name}`,
};
