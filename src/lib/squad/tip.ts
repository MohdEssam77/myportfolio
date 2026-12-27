/**
 * Where a player's tooltip opens on the landscape pitch: into the space
 * between the lines, so it never covers the players it is linked to.
 */
export const tipPlace = ({ x, y }: { x: number; y: number }) => ({
  side: y > 40 ? "right" : "left",
  align: x < 35 ? "top" : x > 65 ? "bottom" : "middle",
});
