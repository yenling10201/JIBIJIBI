export type MindTheme = 'minimal' | 'notebook' | 'tech' | 'business';

export type NodePriority = 'none' | 'low' | 'medium' | 'high';

export type NodeFontSize = 'sm' | 'md' | 'lg' | 'xl';

export type BranchSide = 'left' | 'right';

export type ViewMode = 'mindmap' | 'outline';

export const MAX_NODES_PER_MAP = 300;
export const MAX_TITLE_LENGTH = 120;
export const MAX_NODE_TEXT_LENGTH = 200;
export const MAX_NOTES_LENGTH = 2000;
export const MAX_TAGS_PER_NODE = 10;
export const MAX_TAG_LENGTH = 24;
export const MAX_NODES_JSON_LENGTH = 700000;

export interface MindNode {
  id: string;
  parentId: string | null;
  childrenIds: string[];
  side?: BranchSide;
  text: string;
  notes: string;
  tags: string[];
  priority: NodePriority;
  emoji: string;
  link: string;
  imageDataUrl: string;
  color: string | null;
  fontSize: NodeFontSize;
  collapsed: boolean;
}

export interface MindMap {
  id: string;
  title: string;
  theme: MindTheme;
  rootId: string;
  nodes: Record<string, MindNode>;
  createdAt: number;
  updatedAt: number;
}

export interface MindMapRecord {
  ownerId: string;
  title: string;
  theme: MindTheme;
  rootId: string;
  nodeCount: number;
  nodesJson: string;
  createdAt: number;
  updatedAt: number;
}

export interface PositionedNode {
  id: string;
  node: MindNode;
  depth: number;
  side: BranchSide | 'center';
  x: number;
  y: number;
  width: number;
  height: number;
  branchColor: string;
  hiddenDescendantCount: number;
}

export interface EdgeGeometry {
  id: string;
  fromId: string;
  toId: string;
  path: string;
  color: string;
  depth: number;
}

export interface LayoutBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface LayoutResult {
  nodes: PositionedNode[];
  nodeMap: Record<string, PositionedNode>;
  edges: EdgeGeometry[];
  bounds: LayoutBounds;
}

export interface AiSuggestion {
  text: string;
  emoji: string;
}
