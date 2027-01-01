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
  invert: "The motor is fitted the other way round",
  invertHint:
    "Open and closed are swapped, on the card and in what's sent to the cover.",
  inverted: "the other way round",
  notFound: "Not found",
  stackSide: "Where open slats gather",
  stackSides: { left: "Left", right: "Right" },

  list: "List to pick from",
  setting: "Setting",
  settingHint: "Its options are shown as pictures above or below the covers.",
  settingPosition: "Where the setting is shown",
  settingPositions: { top: "Above the covers", bottom: "Below the covers" },
  removeSetting: "Remove the setting and its pictures",
  selectedTap: "When the picked option is tapped again",

  shown: "Show",
  everything: "Everything",
  coverNames: "Show the covers' names",
  positions: "Show the positions",
  stops: "Show the Stop buttons",
  stopsHint: "Off, a moving blind can only be stopped from its own page.",
  stopsStay:
    "Always on while the names are hidden: only a name opens a blind's own page.",
  ticks: "Show the slats along the sliders",
  hidden: {
    show_name: "No names",
    show_position: "No positions",
    show_stop: "No Stop buttons",
    show_ticks: "No slats along the sliders",
  },

  ways: { grid: "Grid", row: "Row", list: "List", chips: "Chips" },
  showLabels: "Show the names",
  showPictures: "Show the pictures",
  pictureSize: "Size of the pictures",
  pictureSizes: { small: "Small", medium: "Medium", large: "Large" },

  openClose: "Open and close",
  alwaysOpen: "Always open",
  opens: { inline: "Opens in place", dialog: "Opens in a popover" },
  overHint: "On a small screen it opens as a bottom sheet instead.",
  expandable: "Can be closed",
  expandableHint: "Closed, it shows only the picked option.",
  closeOnSelect: "Close after picking",
  lockScroll: "Lock the page",
  lockScrollHint: "The page can't be scrolled while the popover is open.",
  expanded: "Start open",
  collapsedCount: "Also shown when closed",
  collapsedDefault: "Only the picked one",
  allShown: "Every option is shown when closed, so there's nothing to open.",
  tooLow:
    "The card has a fixed height. If there's no room to open in place, it opens in a popover, or a bottom sheet on a small screen.",
  tileHeight:
    "This needs more than one line: set the tile's height to automatic. With a fixed height, it's shown as one line.",
  tileOpens:
    "This needs more than one line: set the tile's height to automatic. With a fixed height, it's closed to one line and opens in a popover, or a bottom sheet on a small screen.",

  order: "Order",
  sort: "Put in order by",
  sorts: (days: number) => ({
    custom: "As listed below",
    entity: "As in Home Assistant",
    name: "Name",
    last_used: "Last used",
    most_used: `Most used in the last ${days === 1 ? "day" : `${days} days`}`,
  }),
  sortHint:
    "From Home Assistant's history. A new order shows the next time the card is drawn or opened, never while the options are on screen.",
  historyDays: "Days of history to look at",
  noHistory: "No history for this list yet",
  selectedFirst: "Picked option first",
  selectedFirstHint: "From the next time the card is drawn or opened.",

  tapHold: "Tap and hold",
  nothingExtra: "Nothing extra",
  asksSummary: "Asks first",
  tapSummary: "Tap",
  holdSummary: "Hold",
  doubleTapSummary: "Double tap",
  optionHold: "When an option is held",
  optionDoubleTap: "When an option is double tapped",
  optionDoubleTapHint:
    "A single tap then picks a moment later, as it waits for a second one.",
  asks: "Ask before picking",
  question: "Text with the question",
  questionHint: "Below “Change … to …?”. It can stay empty.",
  title: "The title",
  titleTap: "When it's tapped",
  titleHold: "When it's held",
  titleDoubleTap: "When it's double tapped",

  card: "Card",
  asTheme: "As the theme",
  showTitle: "Show the title",
  showIcon: "Show an icon",
  noTitle: "No title",
  withIcon: "Icon",
  background: "Background",
  backgrounds: { card: "As the theme", none: "No background" },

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
  showUnlisted: "Show options not listed here",
  showUnlistedHint:
    "Off, the options with a crossed-out eye and new ones stay out.",
  notListed: "Not listed",

  visibility: "Only show when",
  always: "Always shown",
  sometimes: "Only shown at times",
  visibilityEntity: "Entity",
  visibilityStates: "Is one of",
  visibilityYaml: "Conditions",
  visibilityHint:
    "The picked option always shows. What changes takes effect the next time the card is drawn or opened.",
  visibilityUnfinished: "Until there's a state to check, the option shows.",
  cantCheck: (names: string[]) =>
    `The card can't check ${new Intl.ListFormat("en").format(names.map((name) => `“${name}”`))} as written here, so that doesn't hide the option.`,
  asYaml: "Edit as YAML",
  asFields: "Edit with fields",

  icon: "Icon",
  color: "Color",
  colorUnselected: "Color the others too",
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
