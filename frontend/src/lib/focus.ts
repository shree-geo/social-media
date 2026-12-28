/** `ref` for something that takes the place of a form: the keyboard and the screen reader go on from there. Needs `tabIndex={-1}`. */
export const focusOnShow = (element: HTMLElement | null) => element?.focus();
