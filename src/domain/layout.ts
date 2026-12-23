import { countDescendants } from './mindMapOps';
import { getFontSizePx, MIND_THEMES } from './themes';
import type {
  BranchSide,
  EdgeGeometry,
  LayoutResult,
  MindMap,
  MindNode,
  PositionedNode,
} from './types';

const HORIZONTAL_GAP = 64;
const VERTICAL_GAP = 18;
const ROOT_EXTRA_GAP = 24;

function estimateTextWidth(text: string, fontSizePx: number): number {
  let units = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    // CJK and full-width characters occupy ~1.05em; Latin occupies ~0.62em
    units += code > 0x2e80 ? 1.05 : 0.62;
  }
  return Math.ceil(units * fontSizePx);
}

export function estimateNodeSize(
  node: MindNode,
  isRoot: boolean,
): { width: number; height: number } {
  const fontPx = getFontSizePx(node.fontSize, isRoot);
  const emojiExtra = node.emoji ? fontPx + 10 : 0;
  const maxTextWidth = isRoot ? 260 : 230;
  const rawTextWidth = estimateTextWidth(node.text || '未命名節點', fontPx);
  const textWidth = Math.min(Math.max(rawTextWidth, 64), maxTextWidth);
  const lines = Math.max(1, Math.ceil(rawTextWidth / maxTextWidth));

  const hasMetaRow =
    node.priority !== 'none' ||
    node.tags.length > 0 ||
    Boolean(node.notes.trim()) ||
    Boolean(node.link);

  const metaWidth = hasMetaRow
    ? Math.min(
        250,
        (node.priority !== 'none' ? 54 : 0) +
          node.tags.length * 56 +
          (node.notes.trim() ? 32 : 0) +
          (node.link ? 30 : 0),
      )
    : 0;

  const horizontalPadding = isRoot ? 44 : 34;
  const width = Math.max(
    isRoot ? 156 : 118,
    Math.min(296, Math.max(textWidth + emojiExtra, metaWidth) + horizontalPadding),
  );

  const lineHeight = Math.round(fontPx * 1.42);
  let height = lines * lineHeight + (isRoot ? 26 : 20);
  if (hasMetaRow) {
    height += 26;
  }
  if (node.imageDataUrl) {
    height += 92;
  }

  return { width, height };
}

function buildCurvePath(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  edgeStyle: 'smooth' | 'sketch' | 'glow' | 'sharp',
): string {
  if (edgeStyle === 'sharp') {
    const midX = Math.round((fromX + toX) / 2);
    return `M ${fromX} ${fromY} L ${midX} ${fromY} L ${midX} ${toY} L ${toX} ${toY}`;
  }
  const dx = Math.abs(toX - fromX);
  const offset = Math.max(30, dx * 0.5);
  const c1x = toX >= fromX ? fromX + offset : fromX - offset;
  const c2x = toX >= fromX ? toX - offset : toX + offset;
  return `M ${fromX} ${fromY} C ${c1x} ${fromY}, ${c2x} ${toY}, ${toX} ${toY}`;
}

interface SubtreeMeasure {
  node: MindNode;
  width: number;
  height: number;
  subtreeHeight: number;
  children: SubtreeMeasure[];
  hiddenDescendantCount: number;
}

export function computeRadialLayout(map: MindMap): LayoutResult {
  const palette = MIND_THEMES[map.theme];
  const root = map.nodes[map.rootId];
  if (!root) {
    return {
      nodes: [],
      nodeMap: {},
      edges: [],
      bounds: { minX: -120, minY: -80, maxX: 120, maxY: 80, width: 240, height: 160 },
    };
  }

  const visited = new Set<string>([root.id]);

  const measure = (nodeId: string): SubtreeMeasure | null => {
    const node = map.nodes[nodeId];
    if (!node || visited.has(nodeId)) return null;
    visited.add(nodeId);
    const { width, height } = estimateNodeSize(node, false);
    if (node.collapsed || node.childrenIds.length === 0) {
      const hidden = node.collapsed ? countDescendants(map.nodes, nodeId) : 0;
      return {
        node,
        width,
        height,
        subtreeHeight: height,
        children: [],
        hiddenDescendantCount: hidden,
      };
    }

    const childMeasures: SubtreeMeasure[] = [];
    for (const childId of node.childrenIds) {
      const childM = measure(childId);
      if (childM) childMeasures.push(childM);
    }

    const childrenTotalHeight =
      childMeasures.reduce((sum, item) => sum + item.subtreeHeight, 0) +
      Math.max(0, childMeasures.length - 1) * VERTICAL_GAP;

    return {
      node,
      width,
      height,
      subtreeHeight: Math.max(height, childrenTotalHeight),
      children: childMeasures,
      hiddenDescendantCount: 0,
    };
  };

  const rootSize = estimateNodeSize(root, true);
  const rootHidden = root.collapsed ? countDescendants(map.nodes, root.id) : 0;
  const rootPos: PositionedNode = {
    id: root.id,
    node: root,
    depth: 0,
    side: 'center',
    x: -rootSize.width / 2,
    y: -rootSize.height / 2,
    width: rootSize.width,
    height: rootSize.height,
    branchColor: palette.rootBg,
    hiddenDescendantCount: rootHidden,
  };

  const positioned: PositionedNode[] = [rootPos];
  const nodeMap: Record<string, PositionedNode> = { [root.id]: rootPos };
  const edges: EdgeGeometry[] = [];

  if (!root.collapsed) {
    const rightRoots: { measure: SubtreeMeasure; color: string }[] = [];
    const leftRoots: { measure: SubtreeMeasure; color: string }[] = [];

    root.childrenIds.forEach((childId, index) => {
      const childNode = map.nodes[childId];
      if (!childNode) return;
      const measured = measure(childId);
      if (!measured) return;
      const color =
        palette.branchColors[index % palette.branchColors.length] ?? '#2563eb';
      const resolvedSide: BranchSide =
        childNode.side ?? (index % 2 === 0 ? 'right' : 'left');
      if (resolvedSide === 'left') {
        leftRoots.push({ measure: measured, color });
      } else {
        rightRoots.push({ measure: measured, color });
      }
    });

    const placeSubtree = (
      item: SubtreeMeasure,
      side: BranchSide,
      depth: number,
      anchorX: number,
      topY: number,
      branchColor: string,
      parentPos: PositionedNode,
    ) => {
      const centerY = topY + item.subtreeHeight / 2;
      const y = centerY - item.height / 2;
      const x = side === 'right' ? anchorX : anchorX - item.width;

      const currentPos: PositionedNode = {
        id: item.node.id,
        node: item.node,
        depth,
        side,
        x,
        y,
        width: item.width,
        height: item.height,
        branchColor,
        hiddenDescendantCount: item.hiddenDescendantCount,
      };
      positioned.push(currentPos);
      nodeMap[item.node.id] = currentPos;

      const fromX =
        side === 'right'
          ? parentPos.x + parentPos.width
          : parentPos.x;
      const fromY = parentPos.y + parentPos.height / 2;
      const toX = side === 'right' ? currentPos.x : currentPos.x + currentPos.width;
      const toY = currentPos.y + currentPos.height / 2;

      edges.push({
        id: `${parentPos.id}->${currentPos.id}`,
        fromId: parentPos.id,
        toId: currentPos.id,
        path: buildCurvePath(fromX, fromY, toX, toY, palette.edgeStyle),
        color: item.node.color ?? branchColor,
        depth,
      });

      if (item.children.length > 0) {
        const totalChildrenHeight =
          item.children.reduce((acc, c) => acc + c.subtreeHeight, 0) +
          Math.max(0, item.children.length - 1) * VERTICAL_GAP;
        let childTop = centerY - totalChildrenHeight / 2;
        const nextAnchorX =
          side === 'right'
            ? currentPos.x + currentPos.width + HORIZONTAL_GAP
            : currentPos.x - HORIZONTAL_GAP;

        for (const child of item.children) {
          placeSubtree(
            child,
            side,
            depth + 1,
            nextAnchorX,
            childTop,
            branchColor,
            currentPos,
          );
          childTop += child.subtreeHeight + VERTICAL_GAP;
        }
      }
    };

    const layoutSide = (
      items: { measure: SubtreeMeasure; color: string }[],
      side: BranchSide,
    ) => {
      if (items.length === 0) return;
      const totalHeight =
        items.reduce((sum, entry) => sum + entry.measure.subtreeHeight, 0) +
        Math.max(0, items.length - 1) * (VERTICAL_GAP + 8);
      let cursorY = -totalHeight / 2;
      const firstAnchorX =
        side === 'right'
          ? rootPos.x + rootPos.width + HORIZONTAL_GAP + ROOT_EXTRA_GAP
          : rootPos.x - HORIZONTAL_GAP - ROOT_EXTRA_GAP;

      for (const entry of items) {
        placeSubtree(
          entry.measure,
          side,
          1,
          firstAnchorX,
          cursorY,
          entry.color,
          rootPos,
        );
        cursorY += entry.measure.subtreeHeight + VERTICAL_GAP + 8;
      }
    };

    layoutSide(rightRoots, 'right');
    layoutSide(leftRoots, 'left');
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const item of positioned) {
    minX = Math.min(minX, item.x);
    minY = Math.min(minY, item.y);
    maxX = Math.max(maxX, item.x + item.width);
    maxY = Math.max(maxY, item.y + item.height);
  }

  return {
    nodes: positioned,
    nodeMap,
    edges,
    bounds: {
      minX,
      minY,
      maxX,
      maxY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    },
  };
}
