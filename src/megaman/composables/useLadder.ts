import { Bounds, useBounds } from "./useBounds";

const { updateBounds } = useBounds();

const list: Ladder[] = [];

export type Ladder = {
  element: HTMLElement;
  bounds: Bounds;
};

export const useLadders = () => {
  /**
   * Creates a ladder for the element and adds it to the list.
   *
   * @param element - Element to use the bounding client rect.
   */
  const createLadder = (element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    const newLadder: Ladder = {
      element,
      bounds: {
        top: rect.top,
        bottom: rect.bottom,
        left: rect.left,
        right: rect.right,
      },
    };

    list.push(newLadder);
  };

  /**
   * Update position in global context for use with collisions
   *
   * Only to be used during resize event and constructor to prevent constant refresh of the document
   */
  const update = (ladder: Ladder) => {
    updateBounds(ladder.element, ladder.bounds);
  };

  return { list, createLadder, update };
};
