import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  deserializeNodes,
  serializeNodes,
} from '../domain/mindMapOps';
import { isValidTheme } from '../domain/themes';
import {
  MAX_TITLE_LENGTH,
  type MindMap,
  type MindMapRecord,
} from '../domain/types';
import {
  getFirebaseDb,
  handleFirestoreError,
  OperationType,
} from '../firebase/client';

const COLLECTION_NAME = 'mindmaps';

function toFirestoreRecord(map: MindMap, ownerId: string): MindMapRecord {
  const nodeCount = Object.keys(map.nodes).length;
  const nodesJson = serializeNodes(map.nodes);
  const createdAt = Math.max(1, Math.floor(map.createdAt));
  const updatedAt = Math.max(createdAt, Math.floor(map.updatedAt));
  return {
    ownerId,
    title: map.title.trim().slice(0, MAX_TITLE_LENGTH) || '未命名心智圖',
    theme: isValidTheme(map.theme) ? map.theme : 'minimal',
    rootId: map.rootId.slice(0, 64),
    nodeCount,
    nodesJson,
    createdAt,
    updatedAt,
  };
}

function fromFirestoreRecord(id: string, data: Record<string, unknown>): MindMap | null {
  const rootId = typeof data.rootId === 'string' ? data.rootId : '';
  const nodesJson = typeof data.nodesJson === 'string' ? data.nodesJson : '';
  if (!rootId || !nodesJson) return null;

  const nodes = deserializeNodes(nodesJson, rootId);
  if (!nodes) return null;

  const createdAt =
    typeof data.createdAt === 'number' && Number.isFinite(data.createdAt)
      ? data.createdAt
      : Date.now();
  const updatedAt =
    typeof data.updatedAt === 'number' && Number.isFinite(data.updatedAt)
      ? Math.max(createdAt, data.updatedAt)
      : createdAt;

  return {
    id,
    title:
      typeof data.title === 'string' && data.title.trim()
        ? data.title.trim().slice(0, MAX_TITLE_LENGTH)
        : '未命名心智圖',
    theme: isValidTheme(data.theme) ? data.theme : 'minimal',
    rootId,
    nodes,
    createdAt,
    updatedAt,
  };
}

export function subscribeUserMindMaps(
  uid: string,
  onData: (maps: MindMap[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(collection(db, COLLECTION_NAME), where('ownerId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const maps: MindMap[] = [];
      snapshot.forEach((snap) => {
        const parsed = fromFirestoreRecord(
          snap.id,
          snap.data() as Record<string, unknown>,
        );
        if (parsed) maps.push(parsed);
      });
      maps.sort((a, b) => b.updatedAt - a.updatedAt);
      onData(maps);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
      } catch (wrapped) {
        onError(
          wrapped instanceof Error
            ? wrapped.message
            : '雲端同步讀取失敗，請稍後再試。',
        );
      }
    },
  );
}

export async function saveMindMapToCloud(
  map: MindMap,
  ownerId: string,
): Promise<void> {
  const db = getFirebaseDb();
  const path = `${COLLECTION_NAME}/${map.id}`;
  const record = toFirestoreRecord(map, ownerId);
  try {
    await setDoc(doc(db, COLLECTION_NAME, map.id), record);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMindMapFromCloud(mapId: string): Promise<void> {
  const db = getFirebaseDb();
  const path = `${COLLECTION_NAME}/${mapId}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, mapId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
