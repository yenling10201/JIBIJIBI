import {
  MAX_NODES_JSON_LENGTH,
  MAX_NODES_PER_MAP,
  MAX_NODE_TEXT_LENGTH,
  MAX_NOTES_LENGTH,
  MAX_TAGS_PER_NODE,
  MAX_TAG_LENGTH,
  MAX_TITLE_LENGTH,
  type BranchSide,
  type MindMap,
  type MindNode,
  type MindTheme,
  type NodeFontSize,
  type NodePriority,
} from './types';
import { isValidTheme } from './themes';

let fallbackCounter = 0;

export function createId(prefix = 'n'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  fallbackCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${fallbackCounter.toString(36)}`;
}

export function sanitizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const clean = raw.trim().slice(0, MAX_TAG_LENGTH);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
    if (result.length >= MAX_TAGS_PER_NODE) break;
  }
  return result;
}

export function sanitizeColor(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : null;
}

export function isValidFontSize(value: unknown): value is NodeFontSize {
  return value === 'sm' || value === 'md' || value === 'lg' || value === 'xl';
}

export function isValidPriority(value: unknown): value is NodePriority {
  return value === 'none' || value === 'low' || value === 'medium' || value === 'high';
}

export function createNode(params: {
  id?: string;
  parentId: string | null;
  text: string;
  side?: BranchSide;
  emoji?: string;
  notes?: string;
  tags?: string[];
  priority?: NodePriority;
  link?: string;
  imageDataUrl?: string;
  color?: string | null;
  fontSize?: NodeFontSize;
}): MindNode {
  return {
    id: params.id ?? createId('node'),
    parentId: params.parentId,
    childrenIds: [],
    side: params.side,
    text: params.text.trim().slice(0, MAX_NODE_TEXT_LENGTH) || '未命名節點',
    notes: (params.notes ?? '').slice(0, MAX_NOTES_LENGTH),
    tags: sanitizeTags(params.tags ?? []),
    priority: params.priority ?? 'none',
    emoji: (params.emoji ?? '').trim().slice(0, 8),
    link: sanitizeUrl(params.link ?? ''),
    imageDataUrl: params.imageDataUrl ?? '',
    color: sanitizeColor(params.color),
    fontSize: params.fontSize ?? 'md',
    collapsed: false,
  };
}

export function createBlankMindMap(
  title = '未命名心智圖',
  theme: MindTheme = 'minimal',
  now = Date.now(),
): MindMap {
  const cleanTitle = title.trim().slice(0, MAX_TITLE_LENGTH) || '未命名心智圖';
  const rootId = createId('root');
  const rootNode = createNode({
    id: rootId,
    parentId: null,
    text: cleanTitle === '未命名心智圖' ? '中心主題' : cleanTitle,
    fontSize: 'lg',
  });

  return {
    id: createId('map'),
    title: cleanTitle,
    theme: isValidTheme(theme) ? theme : 'minimal',
    rootId,
    nodes: { [rootId]: rootNode },
    createdAt: now,
    updatedAt: now,
  };
}

export function countDescendants(
  nodes: Record<string, MindNode>,
  nodeId: string,
): number {
  const node = nodes[nodeId];
  if (!node) return 0;
  let total = 0;
  const stack = [...node.childrenIds];
  const visited = new Set<string>([nodeId]);
  while (stack.length > 0) {
    const currentId = stack.pop();
    if (!currentId || visited.has(currentId)) continue;
    visited.add(currentId);
    const current = nodes[currentId];
    if (!current) continue;
    total += 1;
    for (const childId of current.childrenIds) {
      stack.push(childId);
    }
  }
  return total;
}

export function getAncestorIds(
  nodes: Record<string, MindNode>,
  nodeId: string,
): string[] {
  const ancestors: string[] = [];
  const visited = new Set<string>([nodeId]);
  let current = nodes[nodeId];
  while (current?.parentId) {
    if (visited.has(current.parentId)) break;
    visited.add(current.parentId);
    ancestors.unshift(current.parentId);
    current = nodes[current.parentId];
  }
  return ancestors;
}

export function getNodePath(
  nodes: Record<string, MindNode>,
  nodeId: string,
): string[] {
  const ancestorIds = getAncestorIds(nodes, nodeId);
  const path = ancestorIds
    .map((id) => nodes[id]?.text ?? '')
    .filter(Boolean);
  const target = nodes[nodeId];
  if (target?.text) {
    path.push(target.text);
  }
  return path;
}

export function isDescendant(
  nodes: Record<string, MindNode>,
  ancestorId: string,
  candidateId: string,
): boolean {
  if (ancestorId === candidateId) return true;
  const visited = new Set<string>();
  let current = nodes[candidateId];
  while (current?.parentId) {
    if (current.parentId === ancestorId) return true;
    if (visited.has(current.parentId)) return false;
    visited.add(current.parentId);
    current = nodes[current.parentId];
  }
  return false;
}

export function chooseBalancedSide(map: MindMap): BranchSide {
  const root = map.nodes[map.rootId];
  if (!root) return 'right';
  let leftWeight = 0;
  let rightWeight = 0;
  for (const childId of root.childrenIds) {
    const child = map.nodes[childId];
    if (!child) continue;
    const weight = 1 + countDescendants(map.nodes, childId);
    if (child.side === 'left') {
      leftWeight += weight;
    } else {
      rightWeight += weight;
    }
  }
  return rightWeight <= leftWeight ? 'right' : 'left';
}

export function addChildNode(
  map: MindMap,
  parentId: string,
  partial: Partial<Omit<MindNode, 'id' | 'parentId' | 'childrenIds'>> = {},
  now = Date.now(),
): { map: MindMap; newNodeId: string | null } {
  const parent = map.nodes[parentId];
  if (!parent) return { map, newNodeId: null };
  if (Object.keys(map.nodes).length >= MAX_NODES_PER_MAP) {
    return { map, newNodeId: null };
  }

  const side =
    parentId === map.rootId
      ? partial.side ?? chooseBalancedSide(map)
      : parent.side;

  const newNode = createNode({
    parentId,
    text: partial.text ?? '新節點',
    side,
    emoji: partial.emoji,
    notes: partial.notes,
    tags: partial.tags,
    priority: partial.priority,
    link: partial.link,
    imageDataUrl: partial.imageDataUrl,
    color: partial.color,
    fontSize: partial.fontSize,
  });

  const nextNodes: Record<string, MindNode> = {
    ...map.nodes,
    [parentId]: {
      ...parent,
      collapsed: false,
      childrenIds: [...parent.childrenIds, newNode.id],
    },
    [newNode.id]: newNode,
  };

  return {
    map: {
      ...map,
      nodes: nextNodes,
      updatedAt: now,
    },
    newNodeId: newNode.id,
  };
}

export function addSiblingNode(
  map: MindMap,
  nodeId: string,
  partial: Partial<Omit<MindNode, 'id' | 'parentId' | 'childrenIds'>> = {},
  now = Date.now(),
): { map: MindMap; newNodeId: string | null } {
  const target = map.nodes[nodeId];
  if (!target) return { map, newNodeId: null };
  if (!target.parentId) {
    return addChildNode(map, nodeId, partial, now);
  }
  if (Object.keys(map.nodes).length >= MAX_NODES_PER_MAP) {
    return { map, newNodeId: null };
  }

  const parent = map.nodes[target.parentId];
  if (!parent) return { map, newNodeId: null };

  const side =
    target.parentId === map.rootId
      ? partial.side ?? target.side ?? chooseBalancedSide(map)
      : parent.side;

  const newNode = createNode({
    parentId: target.parentId,
    text: partial.text ?? '新節點',
    side,
    emoji: partial.emoji,
    notes: partial.notes,
    tags: partial.tags,
    priority: partial.priority,
    link: partial.link,
    imageDataUrl: partial.imageDataUrl,
    color: partial.color,
    fontSize: partial.fontSize,
  });

  const idx = parent.childrenIds.indexOf(nodeId);
  const nextChildren = [...parent.childrenIds];
  if (idx >= 0) {
    nextChildren.splice(idx + 1, 0, newNode.id);
  } else {
    nextChildren.push(newNode.id);
  }

  return {
    map: {
      ...map,
      nodes: {
        ...map.nodes,
        [parent.id]: {
          ...parent,
          childrenIds: nextChildren,
        },
        [newNode.id]: newNode,
      },
      updatedAt: now,
    },
    newNodeId: newNode.id,
  };
}

export type NodePatch = Partial<
  Pick<
    MindNode,
    | 'text'
    | 'notes'
    | 'tags'
    | 'priority'
    | 'emoji'
    | 'link'
    | 'imageDataUrl'
    | 'color'
    | 'fontSize'
    | 'collapsed'
    | 'side'
  >
>;

export function updateNode(
  map: MindMap,
  nodeId: string,
  patch: NodePatch,
  now = Date.now(),
): MindMap {
  const current = map.nodes[nodeId];
  if (!current) return map;

  const updated: MindNode = {
    ...current,
    text:
      patch.text !== undefined
        ? patch.text.slice(0, MAX_NODE_TEXT_LENGTH)
        : current.text,
    notes:
      patch.notes !== undefined
        ? patch.notes.slice(0, MAX_NOTES_LENGTH)
        : current.notes,
    tags: patch.tags !== undefined ? sanitizeTags(patch.tags) : current.tags,
    priority:
      patch.priority !== undefined && isValidPriority(patch.priority)
        ? patch.priority
        : current.priority,
    emoji:
      patch.emoji !== undefined ? patch.emoji.trim().slice(0, 8) : current.emoji,
    link: patch.link !== undefined ? sanitizeUrl(patch.link) : current.link,
    imageDataUrl:
      patch.imageDataUrl !== undefined
        ? patch.imageDataUrl
        : current.imageDataUrl,
    color:
      patch.color !== undefined ? sanitizeColor(patch.color) : current.color,
    fontSize:
      patch.fontSize !== undefined && isValidFontSize(patch.fontSize)
        ? patch.fontSize
        : current.fontSize,
    collapsed:
      patch.collapsed !== undefined ? patch.collapsed : current.collapsed,
    side: patch.side !== undefined ? patch.side : current.side,
  };

  return {
    ...map,
    nodes: {
      ...map.nodes,
      [nodeId]: updated,
    },
    updatedAt: now,
  };
}

export function deleteNode(
  map: MindMap,
  nodeId: string,
  now = Date.now(),
): { map: MindMap; fallbackSelectedId: string } {
  if (nodeId === map.rootId) {
    return { map, fallbackSelectedId: map.rootId };
  }
  const target = map.nodes[nodeId];
  if (!target || !target.parentId) {
    return { map, fallbackSelectedId: map.rootId };
  }

  const parent = map.nodes[target.parentId];
  if (!parent) {
    return { map, fallbackSelectedId: map.rootId };
  }

  const toRemove = new Set<string>();
  const stack = [nodeId];
  while (stack.length > 0) {
    const id = stack.pop();
    if (!id || toRemove.has(id)) continue;
    toRemove.add(id);
    const node = map.nodes[id];
    if (node) {
      for (const childId of node.childrenIds) {
        stack.push(childId);
      }
    }
  }

  const idx = parent.childrenIds.indexOf(nodeId);
  const remainingChildren = parent.childrenIds.filter((id) => id !== nodeId);
  const fallbackSelectedId =
    remainingChildren[idx] ?? remainingChildren[idx - 1] ?? parent.id;

  const nextNodes: Record<string, MindNode> = {};
  for (const [id, node] of Object.entries(map.nodes)) {
    if (toRemove.has(id)) continue;
    if (id === parent.id) {
      nextNodes[id] = {
        ...node,
        childrenIds: remainingChildren,
      };
    } else {
      nextNodes[id] = node;
    }
  }

  return {
    map: {
      ...map,
      nodes: nextNodes,
      updatedAt: now,
    },
    fallbackSelectedId,
  };
}

export function toggleCollapse(
  map: MindMap,
  nodeId: string,
  now = Date.now(),
): MindMap {
  const node = map.nodes[nodeId];
  if (!node || node.childrenIds.length === 0) return map;
  return updateNode(map, nodeId, { collapsed: !node.collapsed }, now);
}

export function expandPathToNode(
  map: MindMap,
  nodeId: string,
  now = Date.now(),
): MindMap {
  const ancestors = getAncestorIds(map.nodes, nodeId);
  let changed = false;
  const nextNodes: Record<string, MindNode> = { ...map.nodes };
  for (const ancestorId of ancestors) {
    const ancestor = nextNodes[ancestorId];
    if (ancestor?.collapsed) {
      nextNodes[ancestorId] = { ...ancestor, collapsed: false };
      changed = true;
    }
  }
  if (!changed) return map;
  return { ...map, nodes: nextNodes, updatedAt: now };
}

export function moveNode(
  map: MindMap,
  nodeId: string,
  newParentId: string,
  targetSide?: BranchSide,
  now = Date.now(),
): MindMap {
  if (nodeId === map.rootId || nodeId === newParentId) return map;
  const node = map.nodes[nodeId];
  const newParent = map.nodes[newParentId];
  if (!node || !node.parentId || !newParent) return map;
  if (isDescendant(map.nodes, nodeId, newParentId)) return map;

  const oldParent = map.nodes[node.parentId];
  if (!oldParent) return map;

  const nextSide =
    newParentId === map.rootId
      ? targetSide ?? node.side ?? chooseBalancedSide(map)
      : newParent.side;

  const nextNodes: Record<string, MindNode> = { ...map.nodes };

  if (oldParent.id === newParent.id) {
    if (newParentId === map.rootId && targetSide && node.side !== targetSide) {
      nextNodes[nodeId] = { ...node, side: targetSide };
      return { ...map, nodes: nextNodes, updatedAt: now };
    }
    return map;
  }

  nextNodes[oldParent.id] = {
    ...oldParent,
    childrenIds: oldParent.childrenIds.filter((id) => id !== nodeId),
  };
  nextNodes[newParent.id] = {
    ...newParent,
    collapsed: false,
    childrenIds: [...newParent.childrenIds, nodeId],
  };
  nextNodes[nodeId] = {
    ...node,
    parentId: newParent.id,
    side: nextSide,
  };

  return {
    ...map,
    nodes: nextNodes,
    updatedAt: now,
  };
}

export function reorderSibling(
  map: MindMap,
  nodeId: string,
  direction: 'up' | 'down',
  now = Date.now(),
): MindMap {
  const node = map.nodes[nodeId];
  if (!node || !node.parentId) return map;
  const parent = map.nodes[node.parentId];
  if (!parent) return map;

  const index = parent.childrenIds.indexOf(nodeId);
  if (index < 0) return map;
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= parent.childrenIds.length) return map;

  const nextChildren = [...parent.childrenIds];
  const swapTarget = nextChildren[targetIndex];
  if (!swapTarget) return map;
  nextChildren[targetIndex] = nodeId;
  nextChildren[index] = swapTarget;

  return {
    ...map,
    nodes: {
      ...map.nodes,
      [parent.id]: { ...parent, childrenIds: nextChildren },
    },
    updatedAt: now,
  };
}

export function indentNode(
  map: MindMap,
  nodeId: string,
  now = Date.now(),
): MindMap {
  const node = map.nodes[nodeId];
  if (!node || !node.parentId) return map;
  const parent = map.nodes[node.parentId];
  if (!parent) return map;
  const index = parent.childrenIds.indexOf(nodeId);
  if (index <= 0) return map;
  const prevSiblingId = parent.childrenIds[index - 1];
  if (!prevSiblingId) return map;
  return moveNode(map, nodeId, prevSiblingId, undefined, now);
}

export function outdentNode(
  map: MindMap,
  nodeId: string,
  now = Date.now(),
): MindMap {
  const node = map.nodes[nodeId];
  if (!node || !node.parentId) return map;
  const parent = map.nodes[node.parentId];
  if (!parent || !parent.parentId) return map;
  return moveNode(map, nodeId, parent.parentId, parent.side, now);
}

export function searchNodes(map: MindMap, rawQuery: string): string[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];

  const matches: string[] = [];
  const visited = new Set<string>();
  const traverse = (nodeId: string) => {
    if (visited.has(nodeId)) return;
    visited.add(nodeId);
    const node = map.nodes[nodeId];
    if (!node) return;
    const haystack = [node.text, node.notes, node.tags.join(' '), node.emoji]
      .join(' ')
      .toLowerCase();
    if (haystack.includes(query)) {
      matches.push(node.id);
    }
    for (const childId of node.childrenIds) {
      traverse(childId);
    }
  };
  traverse(map.rootId);
  return matches;
}

export function serializeNodes(nodes: Record<string, MindNode>): string {
  const json = JSON.stringify(nodes);
  if (json.length > MAX_NODES_JSON_LENGTH) {
    throw new Error('心智圖資料量超過雲端儲存上限，請減少圖片或文字長度。');
  }
  return json;
}

export function deserializeNodes(
  nodesJson: string,
  rootId: string,
): Record<string, MindNode> | null {
  try {
    const raw = JSON.parse(nodesJson) as unknown;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const entries = Object.entries(raw as Record<string, unknown>);
    if (entries.length === 0 || entries.length > MAX_NODES_PER_MAP) return null;

    const result: Record<string, MindNode> = {};
    for (const [id, value] of entries) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
      const item = value as Record<string, unknown>;
      result[id] = {
        id,
        parentId: typeof item.parentId === 'string' ? item.parentId : null,
        childrenIds: Array.isArray(item.childrenIds)
          ? item.childrenIds.filter((c): c is string => typeof c === 'string')
          : [],
        side:
          item.side === 'left' || item.side === 'right' ? item.side : undefined,
        text:
          typeof item.text === 'string'
            ? item.text.slice(0, MAX_NODE_TEXT_LENGTH)
            : '未命名節點',
        notes:
          typeof item.notes === 'string'
            ? item.notes.slice(0, MAX_NOTES_LENGTH)
            : '',
        tags: Array.isArray(item.tags)
          ? sanitizeTags(item.tags.filter((t): t is string => typeof t === 'string'))
          : [],
        priority: isValidPriority(item.priority) ? item.priority : 'none',
        emoji: typeof item.emoji === 'string' ? item.emoji.slice(0, 8) : '',
        link: typeof item.link === 'string' ? sanitizeUrl(item.link) : '',
        imageDataUrl:
          typeof item.imageDataUrl === 'string' &&
          item.imageDataUrl.startsWith('data:image/')
            ? item.imageDataUrl
            : '',
        color:
          typeof item.color === 'string' ? sanitizeColor(item.color) : null,
        fontSize: isValidFontSize(item.fontSize) ? item.fontSize : 'md',
        collapsed: Boolean(item.collapsed),
      };
    }

    if (!result[rootId]) return null;
    // Strip dangling childrenIds references to keep tree consistent
    for (const node of Object.values(result)) {
      node.childrenIds = node.childrenIds.filter(
        (childId) => Boolean(result[childId]) && childId !== node.id,
      );
    }
    return result;
  } catch {
    return null;
  }
}
