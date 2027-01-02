/** 仅缩短界面文字，定位和查找建筑时保留完整坐标。 */
export function formatCoordinates({ x, y }: { x: number; y: number }) {
  return `${+x.toFixed(2)}, ${+y.toFixed(2)}`;
}
