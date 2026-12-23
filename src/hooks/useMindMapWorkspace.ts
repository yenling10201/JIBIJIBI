import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  addChildNode,
  addSiblingNode,
  createBlankMindMap,
  deleteNode,
  expandPathToNode,
  indentNode,
  moveNode,
  outdentNode,
  reorderSibling,
  toggleCollapse,
  updateNode,
  type NodePatch,
} from '../domain/mindMapOps';
import type {
  AiSuggestion,
  BranchSide,
  MindMap,
  MindTheme,
} from '../domain/types';
import {
  deleteMindMapFromCloud,
  saveMindMapToCloud,
  subscribeUserMindMaps,
} from '../storage/firestoreMindMapRepository';

const MAX_HISTORY = 40;

export type SyncStatus = 'guest' | 'syncing' | 'synced' | 'error';

export interface WorkspaceController {
  maps: MindMap[];
  activeMap: MindMap;
  selectedNodeId: string;
  canUndo: boolean;
  canRedo: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  selectNode: (nodeId: string) => void;
  selectMap: (mapId: string) => void;
  createMap: (title?: string) => void;
  renameMap: (mapId: string, title: string) => void;
  deleteMap: (mapId: string) => void;
  setTheme: (theme: MindTheme) => void;
  addChild: (parentId: string, initial?: Partial<{ text: string; emoji: string; side: BranchSide }>) => string | null;
  addChildrenBatch: (parentId: string, suggestions: AiSuggestion[]) => string[];
  addSibling: (nodeId: string) => string | null;
  patchNode: (nodeId: string, patch: NodePatch) => void;
  removeNode: (nodeId: string) => void;
  toggleNodeCollapse: (nodeId: string) => void;
  focusNodeWithExpand: (nodeId: string) => void;
  reparentNode: (nodeId: string, newParentId: string, targetSide?: BranchSide) => void;
  moveSiblingOrder: (nodeId: string, direction: 'up' | 'down') => void;
  indentSelectedNode: (nodeId: string) => void;
  outdentSelectedNode: (nodeId: string) => void;
  undo: () => void;
  redo: () => void;
  syncCurrentSessionToCloud: (signedInUser: User) => Promise<void>;
}

export function useMindMapWorkspace(user: User | null): WorkspaceController {
  const initialMap = useMemo(() => createBlankMindMap('未命名心智圖', 'minimal'), []);

  const [maps, setMaps] = useState<MindMap[]>([initialMap]);
  const [activeMapId, setActiveMapId] = useState<string>(initialMap.id);
  const [selectedNodeId, setSelectedNodeId] = useState<string>(initialMap.rootId);
  const [undoStack, setUndoStack] = useState<MindMap[]>([]);
  const [redoStack, setRedoStack] = useState<MindMap[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('guest');
  const [syncError, setSyncError] = useState<string | null>(null);

  const userRef = useRef<User | null>(user);
  userRef.current = user;
  const mapsRef = useRef<MindMap[]>(maps);
  mapsRef.current = maps;
  const activeMapIdRef = useRef<string>(activeMapId);
  activeMapIdRef.current = activeMapId;
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasBootstrappedCloudRef = useRef<string | null>(null);

  const activeMap = useMemo(() => {
    return maps.find((item) => item.id === activeMapId) ?? maps[0] ?? initialMap;
  }, [maps, activeMapId, initialMap]);

  const scheduleCloudSave = useCallback((updatedMap: MindMap) => {
    const currentUser = userRef.current;
    if (!currentUser) return;
    setSyncStatus('syncing');
    setSyncError(null);
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      saveMindMapToCloud(updatedMap, currentUser.uid)
        .then(() => {
          setSyncStatus('synced');
        })
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : '雲端儲存失敗');
        });
    }, 320);
  }, []);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!user) {
      hasBootstrappedCloudRef.current = null;
      setSyncStatus('guest');
      setSyncError(null);
      return;
    }

    setSyncStatus('syncing');
    setSyncError(null);

    const unsubscribe = subscribeUserMindMaps(
      user.uid,
      (cloudMaps) => {
        if (cloudMaps.length === 0) {
          if (hasBootstrappedCloudRef.current !== user.uid) {
            hasBootstrappedCloudRef.current = user.uid;
            const localToUpload = mapsRef.current[0] ?? createBlankMindMap('未命名心智圖', 'minimal');
            saveMindMapToCloud(localToUpload, user.uid)
              .then(() => setSyncStatus('synced'))
              .catch((err) => {
                setSyncStatus('error');
                setSyncError(err instanceof Error ? err.message : '初次同步失敗');
              });
          }
          return;
        }

        hasBootstrappedCloudRef.current = user.uid;
        setMaps(cloudMaps);
        const currentActive = cloudMaps.find((m) => m.id === activeMapIdRef.current);
        const nextActive = currentActive ?? cloudMaps[0];
        if (nextActive) {
          setActiveMapId(nextActive.id);
          setSelectedNodeId((prev) =>
            nextActive.nodes[prev] ? prev : nextActive.rootId,
          );
        }
        setSyncStatus('synced');
      },
      (message) => {
        setSyncStatus('error');
        setSyncError(message);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [user]);

  const commitActiveMapMutation = useCallback(
    (updater: (current: MindMap) => MindMap, recordHistory = true) => {
      let nextMapResult: MindMap | null = null;
      setMaps((prevMaps) => {
        const idx = prevMaps.findIndex((m) => m.id === activeMapIdRef.current);
        const target = idx >= 0 ? prevMaps[idx] : prevMaps[0];
        if (!target) return prevMaps;
        const rawMutated = updater(target);
        if (rawMutated === target) return prevMaps;
        const mutated: MindMap = {
          ...rawMutated,
          updatedAt: Math.max(Date.now(), target.updatedAt, rawMutated.updatedAt),
        };
        nextMapResult = mutated;

        if (recordHistory) {
          setUndoStack((hist) => [...hist.slice(-(MAX_HISTORY - 1)), target]);
          setRedoStack([]);
        }

        const copy = [...prevMaps];
        copy[idx >= 0 ? idx : 0] = mutated;
        return copy;
      });

      if (nextMapResult) {
        scheduleCloudSave(nextMapResult);
      }
    },
    [scheduleCloudSave],
  );

  const selectMap = useCallback((mapId: string) => {
    const found = mapsRef.current.find((m) => m.id === mapId);
    if (!found) return;
    setActiveMapId(found.id);
    setSelectedNodeId(found.rootId);
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  const createMap = useCallback((title?: string) => {
    const currentTheme =
      mapsRef.current.find((m) => m.id === activeMapIdRef.current)?.theme ?? 'minimal';
    const nextMap = createBlankMindMap(title || '未命名心智圖', currentTheme);
    setMaps((prev) => [nextMap, ...prev]);
    setActiveMapId(nextMap.id);
    setSelectedNodeId(nextMap.rootId);
    setUndoStack([]);
    setRedoStack([]);
    if (userRef.current) {
      setSyncStatus('syncing');
      saveMindMapToCloud(nextMap, userRef.current.uid)
        .then(() => setSyncStatus('synced'))
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : '建立心智圖失敗');
        });
    }
  }, []);

  const renameMap = useCallback((mapId: string, title: string) => {
    const clean = title.trim().slice(0, 120);
    if (!clean) return;
    let updated: MindMap | null = null;
    setMaps((prev) =>
      prev.map((item) => {
        if (item.id !== mapId) return item;
        updated = {
          ...item,
          title: clean,
          updatedAt: Math.max(Date.now(), item.updatedAt),
        };
        return updated;
      }),
    );
    if (updated && userRef.current) {
      scheduleCloudSave(updated);
    }
  }, [scheduleCloudSave]);

  const deleteMap = useCallback((mapId: string) => {
    const prevList = mapsRef.current;
    const remaining = prevList.filter((item) => item.id !== mapId);
    let createdFallback: MindMap | null = null;
    const nextList =
      remaining.length > 0
        ? remaining
        : [(createdFallback = createBlankMindMap('未命名心智圖', 'minimal'))];

    setMaps(nextList);
    if (activeMapIdRef.current === mapId) {
      const nextActive = nextList[0];
      if (nextActive) {
        setActiveMapId(nextActive.id);
        setSelectedNodeId(nextActive.rootId);
      }
      setUndoStack([]);
      setRedoStack([]);
    }

    if (userRef.current) {
      const uid = userRef.current.uid;
      setSyncStatus('syncing');
      deleteMindMapFromCloud(mapId)
        .then(async () => {
          if (createdFallback) {
            await saveMindMapToCloud(createdFallback, uid);
          }
          setSyncStatus('synced');
        })
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(err instanceof Error ? err.message : '刪除心智圖失敗');
        });
    }
  }, []);

  const setTheme = useCallback(
    (theme: MindTheme) => {
      commitActiveMapMutation(
        (current) =>
          current.theme === theme
            ? current
            : { ...current, theme, updatedAt: Date.now() },
        false,
      );
    },
    [commitActiveMapMutation],
  );

  const addChild = useCallback(
    (
      parentId: string,
      initial?: Partial<{ text: string; emoji: string; side: BranchSide }>,
    ): string | null => {
      let createdId: string | null = null;
      commitActiveMapMutation((current) => {
        const res = addChildNode(current, parentId, initial);
        createdId = res.newNodeId;
        return res.map;
      });
      if (createdId) {
        setSelectedNodeId(createdId);
      }
      return createdId;
    },
    [commitActiveMapMutation],
  );

  const addChildrenBatch = useCallback(
    (parentId: string, suggestions: AiSuggestion[]): string[] => {
      const createdIds: string[] = [];
      commitActiveMapMutation((current) => {
        let working = current;
        for (const item of suggestions) {
          const res = addChildNode(working, parentId, {
            text: item.text,
            emoji: item.emoji,
          });
          working = res.map;
          if (res.newNodeId) createdIds.push(res.newNodeId);
        }
        return working;
      });
      if (createdIds[0]) {
        setSelectedNodeId(createdIds[0]);
      }
      return createdIds;
    },
    [commitActiveMapMutation],
  );

  const addSibling = useCallback(
    (nodeId: string): string | null => {
      let createdId: string | null = null;
      commitActiveMapMutation((current) => {
        const res = addSiblingNode(current, nodeId);
        createdId = res.newNodeId;
        return res.map;
      });
      if (createdId) {
        setSelectedNodeId(createdId);
      }
      return createdId;
    },
    [commitActiveMapMutation],
  );

  const patchNode = useCallback(
    (nodeId: string, patch: NodePatch) => {
      commitActiveMapMutation((current) => updateNode(current, nodeId, patch));
    },
    [commitActiveMapMutation],
  );

  const removeNode = useCallback(
    (nodeId: string) => {
      let fallback = selectedNodeId;
      commitActiveMapMutation((current) => {
        const res = deleteNode(current, nodeId);
        fallback = res.fallbackSelectedId;
        return res.map;
      });
      setSelectedNodeId(fallback);
    },
    [commitActiveMapMutation, selectedNodeId],
  );

  const toggleNodeCollapse = useCallback(
    (nodeId: string) => {
      commitActiveMapMutation((current) => toggleCollapse(current, nodeId), false);
    },
    [commitActiveMapMutation],
  );

  const focusNodeWithExpand = useCallback(
    (nodeId: string) => {
      commitActiveMapMutation((current) => expandPathToNode(current, nodeId), false);
      setSelectedNodeId(nodeId);
    },
    [commitActiveMapMutation],
  );

  const reparentNode = useCallback(
    (nodeId: string, newParentId: string, targetSide?: BranchSide) => {
      commitActiveMapMutation((current) =>
        moveNode(current, nodeId, newParentId, targetSide),
      );
    },
    [commitActiveMapMutation],
  );

  const moveSiblingOrder = useCallback(
    (nodeId: string, direction: 'up' | 'down') => {
      commitActiveMapMutation((current) =>
        reorderSibling(current, nodeId, direction),
      );
    },
    [commitActiveMapMutation],
  );

  const indentSelectedNode = useCallback(
    (nodeId: string) => {
      commitActiveMapMutation((current) => indentNode(current, nodeId));
    },
    [commitActiveMapMutation],
  );

  const outdentSelectedNode = useCallback(
    (nodeId: string) => {
      commitActiveMapMutation((current) => outdentNode(current, nodeId));
    },
    [commitActiveMapMutation],
  );

  const undo = useCallback(() => {
    setUndoStack((prevUndo) => {
      const previous = prevUndo[prevUndo.length - 1];
      if (!previous) return prevUndo;
      const current = mapsRef.current.find((m) => m.id === activeMapIdRef.current);
      if (current) {
        setRedoStack((prevRedo) => [...prevRedo.slice(-(MAX_HISTORY - 1)), current]);
      }
      const nextUpdatedAt = Math.max(
        Date.now(),
        current?.updatedAt ?? 0,
        previous.updatedAt,
      );
      const restored: MindMap = { ...previous, updatedAt: nextUpdatedAt };
      setMaps((prevMaps) =>
        prevMaps.map((m) => (m.id === restored.id ? restored : m)),
      );
      setSelectedNodeId((sel) => (restored.nodes[sel] ? sel : restored.rootId));
      scheduleCloudSave(restored);
      return prevUndo.slice(0, -1);
    });
  }, [scheduleCloudSave]);

  const redo = useCallback(() => {
    setRedoStack((prevRedo) => {
      const next = prevRedo[prevRedo.length - 1];
      if (!next) return prevRedo;
      const current = mapsRef.current.find((m) => m.id === activeMapIdRef.current);
      if (current) {
        setUndoStack((prevUndo) => [...prevUndo.slice(-(MAX_HISTORY - 1)), current]);
      }
      const nextUpdatedAt = Math.max(
        Date.now(),
        current?.updatedAt ?? 0,
        next.updatedAt,
      );
      const restored: MindMap = { ...next, updatedAt: nextUpdatedAt };
      setMaps((prevMaps) =>
        prevMaps.map((m) => (m.id === restored.id ? restored : m)),
      );
      setSelectedNodeId((sel) => (restored.nodes[sel] ? sel : restored.rootId));
      scheduleCloudSave(restored);
      return prevRedo.slice(0, -1);
    });
  }, [scheduleCloudSave]);

  const syncCurrentSessionToCloud = useCallback(async (signedInUser: User) => {
    setSyncStatus('syncing');
    setSyncError(null);
    try {
      const currentMaps = mapsRef.current;
      await Promise.all(
        currentMaps.map((m) => saveMindMapToCloud(m, signedInUser.uid)),
      );
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err instanceof Error ? err.message : '雲端同步失敗');
    }
  }, []);

  return {
    maps,
    activeMap,
    selectedNodeId: activeMap.nodes[selectedNodeId]
      ? selectedNodeId
      : activeMap.rootId,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    syncStatus,
    syncError,
    selectNode: setSelectedNodeId,
    selectMap,
    createMap,
    renameMap,
    deleteMap,
    setTheme,
    addChild,
    addChildrenBatch,
    addSibling,
    patchNode,
    removeNode,
    toggleNodeCollapse,
    focusNodeWithExpand,
    reparentNode,
    moveSiblingOrder,
    indentSelectedNode,
    outdentSelectedNode,
    undo,
    redo,
    syncCurrentSessionToCloud,
  };
}
