/**
 * The edges a list portalled into `container` must stay inside: that element, such as a modal
 * `<dialog>`, rather than the window. Left to the window, a list near the foot of a dialog that
 * ends above it runs out of the dialog, which then scrolls to show it, though it doesn't scroll.
 */
export function insideContainer(container: unknown) {
  return container instanceof HTMLElement ? container : undefined;
}
