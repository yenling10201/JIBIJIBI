import { describe, expect, it } from 'vitest';
import { addChildNode, createBlankMindMap } from '../domain/mindMapOps';
import { buildMindMapSvgString } from './exportMindMap';

describe('buildMindMapSvgString', () => {
  it('generates valid SVG markup containing theme background, edges, and node labels', () => {
    let map = createBlankMindMap('期末複習', 'tech');
    const c1 = addChildNode(map, map.rootId, {
      text: '演算法重點',
      emoji: '🧠',
      priority: 'high',
      tags: ['必考'],
    });
    map = c1.map;

    const svg = buildMindMapSvgString(map);
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg).toContain('#0b1120');
    expect(svg).toContain('期末複習');
    expect(svg).toContain('演算法重點');
    expect(svg).toContain('#必考');
    expect(svg).toContain('高優先');
  });
});
