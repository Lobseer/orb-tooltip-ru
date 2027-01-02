import Item from "./Item";

type Point = { x: number; y: number };

// An inventory slot is this tall on a 1080-pixel screen, and scales with it
const SLOT = 63 / 1080;
// How far the cursor has to get, in widths of the item, to have left it. Less
// than one, so that going to an identical item right beside it counts
const LEFT_AFTER = 0.75;

// The scanner reads an item again whenever the mouse stops, even if it never
// left that item. This tells those reads from hovering another one like it.
export default class HoverCounter {
  private last: (Point & { id: string; reach: number }) | null = null;
  private left = false;

  // Whether there is still something to learn from where the cursor goes
  get watching(): boolean {
    return !!this.last && !this.left;
  }

  move({ x, y }: Point): void {
    if (this.last && Math.hypot(x - this.last.x, y - this.last.y) > this.last.reach) this.left = true;
  }

  // True when this read is a new hover rather than the same one continued
  read(item: Pick<Item, "id" | "shortSide">, at: Point, screenHeight: number): boolean {
    this.move(at);
    if (this.watching && this.last.id === item.id) return false;
    this.last = { ...at, id: item.id, reach: screenHeight * SLOT * LEFT_AFTER * (item.shortSide || 1) };
    this.left = false;
    return true;
  }
}
