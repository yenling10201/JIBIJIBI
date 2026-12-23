import { describe, expect, it } from 'vitest';
import {
  addChildNode,
  addSiblingNode,
  createBlankMindMap,
  deleteNode,
  deserializeNodes,
  expandPathToNode,
  indentNode,
  moveNode,
  outdentNode,
  sanitizeUrl,
  searchNodes,
  serializeNodes,
  toggleCollapse,
  updateNode,
} from './mindMapOps';

describe('mindMapOps', () => {
  it('creates a clean blank mind map with central root node', () => {
    const map = createBlankMindMap('未命名心智圖', 'minimal', 1000);
    expect(map.title).toBe('未命名心智圖');
    expect(map.theme).toBe('minimal');
    expect(Object.keys(map.nodes)).toHaveLength(1);
    expect(map.nodes[map.rootId]?.text).toBe('中心主題');
    expect(map.nodes[map.rootId]?.parentId).toBeNull();
  });

  it('auto-balances top-level child nodes across right and left sides', () => {
    let map = createBlankMindMap('讀書筆記');
    const c1 = addChildNode(map, map.rootId, { text: '第一章' });
    map = c1.map;
    const c2 = addChildNode(map, map.rootId, { text: '第二章' });
    map = c2.map;
    const c3 = addChildNode(map, map.rootId, { text: '第三章' });
    map = c3.map;

    expect(map.nodes[c1.newNodeId!]?.side).toBe('right');
    expect(map.nodes[c2.newNodeId!]?.side).toBe('left');
    expect(map.nodes[c3.newNodeId!]?.side).toBe('right');
  });

  it('adds sibling right after the target node and deletes subtrees cleanly', () => {
    let map = createBlankMindMap('靈感發散');
    const first = addChildNode(map, map.rootId, { text: '方向 A' });
    map = first.map;
    const second = addSiblingNode(map, first.newNodeId!, { text: '方向 B' });
    map = second.map;
    const nested = addChildNode(map, first.newNodeId!, { text: '細項 A1' });
    map = nested.map;

    expect(map.nodes[map.rootId]?.childrenIds).toEqual([
      first.newNodeId,
      second.newNodeId,
    ]);

    const afterDelete = deleteNode(map, first.newNodeId!);
    expect(afterDelete.map.nodes[first.newNodeId!]).toBeUndefined();
    expect(afterDelete.map.nodes[nested.newNodeId!]).toBeUndefined();
    expect(afterDelete.fallbackSelectedId).toBe(second.newNodeId);

    // Root cannot be deleted
    const tryRootDelete = deleteNode(afterDelete.map, map.rootId);
    expect(tryRootDelete.map.nodes[map.rootId]).toBeDefined();
  });

  it('prevents cyclic reparenting when moving a node into its own descendant', () => {
    let map = createBlankMindMap('專案拆解');
    const parent = addChildNode(map, map.rootId, { text: '階段一' });
    map = parent.map;
    const child = addChildNode(map, parent.newNodeId!, { text: '子任務' });
    map = child.map;

    const invalidMove = moveNode(map, parent.newNodeId!, child.newNodeId!);
    expect(invalidMove.nodes[parent.newNodeId!]?.parentId).toBe(map.rootId);

    // Valid move to another branch
    const sibling = addChildNode(map, map.rootId, { text: '階段二' });
    map = sibling.map;
    const validMove = moveNode(map, child.newNodeId!, sibling.newNodeId!);
    expect(validMove.nodes[child.newNodeId!]?.parentId).toBe(sibling.newNodeId);
    expect(validMove.nodes[parent.newNodeId!]?.childrenIds).toEqual([]);
    expect(validMove.nodes[sibling.newNodeId!]?.childrenIds).toContain(child.newNodeId);
  });

  it('supports indent, outdent, search, and expanding collapsed ancestors', () => {
    let map = createBlankMindMap('大綱測試');
    const a = addChildNode(map, map.rootId, { text: '章節 A' });
    map = a.map;
    const b = addChildNode(map, map.rootId, { text: '章節 B', tags: ['重點'] });
    map = b.map;

    map = indentNode(map, b.newNodeId!);
    expect(map.nodes[b.newNodeId!]?.parentId).toBe(a.newNodeId);

    map = toggleCollapse(map, a.newNodeId!);
    expect(map.nodes[a.newNodeId!]?.collapsed).toBe(true);

    expect(searchNodes(map, '重點')).toEqual([b.newNodeId]);

    map = expandPathToNode(map, b.newNodeId!);
    expect(map.nodes[a.newNodeId!]?.collapsed).toBe(false);

    map = outdentNode(map, b.newNodeId!);
    expect(map.nodes[b.newNodeId!]?.parentId).toBe(map.rootId);
  });

  it('sanitizes unsafe URLs and preserves valid nodes across serialization', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeUrl('https://example.com/note?id=1')).toBe('https://example.com/note?id=1');

    let map = createBlankMindMap('序列化測試', 'notebook');
    const c = addChildNode(map, map.rootId, { text: '節點一' });
    map = updateNode(c.map, c.newNodeId!, {
      notes: '詳細讀書筆記',
      tags: ['閱讀', '閱讀', '核心'],
      priority: 'high',
      link: 'https://developer.mozilla.org',
      color: '#2563eb',
      fontSize: 'lg',
    });

    const json = serializeNodes(map.nodes);
    const restored = deserializeNodes(json, map.rootId);
    expect(restored).not.toBeNull();
    expect(restored?.[c.newNodeId!]?.tags).toEqual(['閱讀', '核心']);
    expect(restored?.[c.newNodeId!]?.priority).toBe('high');
    expect(restored?.[c.newNodeId!]?.color).toBe('#2563eb');
  });
});
