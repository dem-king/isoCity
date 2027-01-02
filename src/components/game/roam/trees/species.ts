import type { DecorBuildingType } from '@/games/isocity/types/decorations';
import type { LeafKind } from './leaves';
import { makeBuilder } from './builder';
import { broadleaf } from './broadleaf';
import { conifer } from './conifers';
import { tropical } from './tropical';

export type Species = Extract<DecorBuildingType, `tree_${string}`>;

function tree(draw: typeof broadleaf, leaf: LeafKind, heightM: number, crownM: number, color: number) {
  return { draw, leaf, heightM, crownM, color };
}

// 城市栽植的代表尺寸（米）。冠幅取较宽的水平轴，竹林和树丛按整丛计。
export const speciesTable = {
  tree_oak:        tree(broadleaf, 'broadleaf', 14, 13, 0x4c7739),
  tree_birch:      tree(broadleaf, 'smallleaf', 12, 5, 0x82a445),
  tree_elm:        tree(broadleaf, 'smallleaf', 14, 11, 0x537e3c),
  tree_willow:     tree(broadleaf, 'willow', 11, 11.5, 0x86a944),
  tree_linden:     tree(broadleaf, 'broadleaf', 12, 8, 0x568139),
  tree_camphor:    tree(broadleaf, 'smallleaf', 11, 9, 0x699641),
  tree_cluster:    tree(broadleaf, 'broadleaf', 5.2, 4.6, 0x6a913b),
  tree_fruit:      tree(broadleaf, 'smallleaf', 4.5, 4.2, 0x68953c),
  tree_cherry:     tree(broadleaf, 'blossom', 7.5, 7.6, 0xe6a8b0),
  // These two cutouts contain both white flowers and green leaves.
  tree_magnolia:   tree(broadleaf, 'magnolia', 8.3, 6, 0xffffff),
  tree_dogwood:    tree(broadleaf, 'dogwood', 5.7, 5.6, 0xffffff),
  tree_jacaranda:  tree(broadleaf, 'blossom', 10.5, 9.7, 0x9b7ede),
  tree_wisteria:   tree(broadleaf, 'broadleaf', 4.2, 4.6, 0x769546),
  tree_frangipani: tree(broadleaf, 'broadleaf', 5, 4.5, 0x597b36),
  tree_pine:       tree(conifer, 'conifer', 14, 7.2, 0x4b703f),
  tree_spruce:     tree(conifer, 'conifer', 12, 6.3, 0x5c848c),
  tree_fir:        tree(conifer, 'conifer', 13, 6.2, 0x56823d),
  tree_cedar:      tree(conifer, 'conifer', 16, 10, 0x436747),
  tree_redwood:    tree(conifer, 'conifer', 37, 12.6, 0x3e6134),
  tree_palm:       tree(tropical, 'palm', 11, 6.2, 0x50813d),
  tree_coconut:    tree(tropical, 'palm', 13.5, 7.6, 0x619137),
  tree_banana:     tree(tropical, 'banana', 4.4, 4, 0x699630),
  tree_bamboo:     tree(tropical, 'bamboo', 8, 5.5, 0x598835),
} satisfies Record<Species, ReturnType<typeof tree>>;

export function treeGeometry(species: Species, close: boolean) {
  const { draw, leaf } = speciesTable[species];
  const b = makeBuilder(close, leaf === 'conifer');
  draw(b, species);
  // 近景小枝和远景叶簇的边界不同。以地表为原点分别归一化，
  // 两档共用实例矩阵，埋在地下的树根不计入树高。
  const geometry = b.finish();
  const { min, max } = geometry.boundingBox!;
  const width = Math.max(max.x - min.x, max.z - min.z);
  return geometry.scale(1 / width, 1 / max.y, 1 / width);
}
