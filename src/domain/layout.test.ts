import { describe, expect, it } from 'vitest';
import { computeRadialLayout } from './layout';
import { addChildNode, createBlankMindMap, toggleCollapse } from './mindMapOps';

describe('computeRadialLayout', () => {
  it('places root centered at origin and fans children left and right without overlap', () => {
    let map = createBlankMindMap('設計系統');
    const r1 = addChildNode(map, map.rootId, { text: '色彩系統', side: 'right' });
    map = r1.map;
    const r2 = addChildNode(map, map.rootId, { text: '字體排版', side: 'right' });
    map = r2.map;
    const l1 = addChildNode(map, map.rootId, { text: '元件規範', side: 'left' });
    map = l1.map;

    const layout = computeRadialLayout(map);
    const rootPos = layout.nodeMap[map.rootId]!;
    const rightPos1 = layout.nodeMap[r1.newNodeId!]!;
    const rightPos2 = layout.nodeMap[r2.newNodeId!]!;
    const leftPos = layout.nodeMap[l1.newNodeId!]!;

    expect(rootPos.x + rootPos.width / 2).toBeCloseTo(0, 1);
    expect(rightPos1.x).toBeGreaterThan(rootPos.x + rootPos.width);
    expect(leftPos.x + leftPos.width).toBeLessThan(rootPos.x);
    expect(rightPos2.y).toBeGreaterThanOrEqual(rightPos1.y + rightPos1.height);
    expect(layout.edges).toHaveLength(3);
  });

  it('hides descendants and reports hiddenDescendantCount when a branch is collapsed', () => {
    let map = createBlankMindMap('收合測試');
    const branch = addChildNode(map, map.rootId, { text: '主分支' });
    map = branch.map;
    const sub1 = addChildNode(map, branch.newNodeId!, { text: '子項一' });
    map = sub1.map;
    const sub2 = addChildNode(map, sub1.newNodeId!, { text: '孫項一' });
    map = sub2.map;

    map = toggleCollapse(map, branch.newNodeId!);
    const layout = computeRadialLayout(map);

    expect(layout.nodeMap[sub1.newNodeId!]).toBeUndefined();
    expect(layout.nodeMap[sub2.newNodeId!]).toBeUndefined();
    expect(layout.nodeMap[branch.newNodeId!]?.hiddenDescendantCount).toBe(2);
  });
});
