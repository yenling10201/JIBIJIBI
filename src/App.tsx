import { useCallback, useEffect, useMemo, useState } from 'react';
import { requestAiBrainstorm, requestAiNotes } from './ai/aiClient';
import { AiSettingsModal } from './components/AiSettingsModal';
import { MapSidebar } from './components/MapSidebar';
import { MindMapCanvas } from './components/MindMapCanvas';
import { NodeActionBar } from './components/NodeActionBar';
import { NodeInspectorModal } from './components/NodeInspectorModal';
import { OutlineView } from './components/OutlineView';
import { TopBar } from './components/TopBar';
import { getNodePath, searchNodes } from './domain/mindMapOps';
import { MIND_THEMES } from './domain/themes';
import type { ViewMode } from './domain/types';
import { downloadMindMapPng, downloadMindMapSvg } from './export/exportMindMap';
import { useAuth } from './hooks/useAuth';
import { useMindMapWorkspace } from './hooks/useMindMapWorkspace';

export default function App() {
  const auth = useAuth();
  const workspace = useMindMapWorkspace(auth.user);
  const { activeMap, selectedNodeId } = workspace;
  const palette = MIND_THEMES[activeMap.theme];

  const [viewMode, setViewMode] = useState<ViewMode>('mindmap');
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [sessionGeminiKey, setSessionGeminiKey] = useState('');
  const [aiLoadingNodeId, setAiLoadingNodeId] = useState<string | null>(null);
  const [aiNotesLoading, setAiNotesLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchIndex, setActiveSearchIndex] = useState(0);
  const [focusRequest, setFocusRequest] = useState<{
    nodeId: string;
    nonce: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  // Sync CSS custom properties and root color-scheme with active theme
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-color-scheme', palette.colorScheme);
    root.style.setProperty('--mf-surface', palette.surfaceBg);
    root.style.setProperty('--mf-surface-muted', palette.surfaceMutedBg);
    root.style.setProperty('--mf-border', palette.surfaceBorder);
    root.style.setProperty('--mf-text', palette.textPrimary);
    root.style.setProperty('--mf-text-muted', palette.textSecondary);
    root.style.setProperty('--mf-accent', palette.accentBg);
    root.style.setProperty('--mf-accent-text', palette.accentText);
    root.style.setProperty('--mf-canvas-bg', palette.canvasBg);
    root.style.setProperty('--mf-pattern-color', palette.patternColor);
    root.style.setProperty('--mf-font-family', palette.fontFamily);
  }, [palette]);

  const searchMatches = useMemo(
    () => searchNodes(activeMap, searchQuery),
    [activeMap, searchQuery],
  );
  const searchMatchSet = useMemo(() => new Set(searchMatches), [searchMatches]);

  useEffect(() => {
    setActiveSearchIndex(0);
    const firstMatch = searchMatches[0];
    if (firstMatch) {
      workspace.focusNodeWithExpand(firstMatch);
      setFocusRequest({ nodeId: firstMatch, nonce: Date.now() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  const handleSearchStep = useCallback(
    (dir: 1 | -1) => {
      if (searchMatches.length === 0) return;
      const nextIdx =
        (activeSearchIndex + dir + searchMatches.length) % searchMatches.length;
      setActiveSearchIndex(nextIdx);
      const targetId = searchMatches[nextIdx];
      if (targetId) {
        workspace.focusNodeWithExpand(targetId);
        setFocusRequest({ nodeId: targetId, nonce: Date.now() });
      }
    },
    [activeSearchIndex, searchMatches, workspace],
  );

  const selectedNode =
    activeMap.nodes[selectedNodeId] ?? activeMap.nodes[activeMap.rootId]!;

  // Standard mind-map keyboard shortcuts on desktop
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inEditable =
        Boolean(target?.closest('input, textarea, select, [contenteditable="true"]')) ||
        inspectorOpen ||
        aiSettingsOpen ||
        editingNodeId !== null;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (inEditable) return;
        e.preventDefault();
        if (e.shiftKey) workspace.redo();
        else workspace.undo();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        if (inEditable) return;
        e.preventDefault();
        workspace.redo();
        return;
      }

      if (inEditable || viewMode !== 'mindmap') return;

      if (e.key === 'Tab') {
        e.preventDefault();
        const newId = workspace.addChild(selectedNode.id);
        if (newId) setEditingNodeId(newId);
      } else if (e.key === 'Enter') {
        if (e.isComposing || e.keyCode === 229) return;
        e.preventDefault();
        const newId = workspace.addSibling(selectedNode.id);
        if (newId) setEditingNodeId(newId);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNode.id !== activeMap.rootId) {
          e.preventDefault();
          workspace.removeNode(selectedNode.id);
        }
      } else if (e.key === 'F2') {
        e.preventDefault();
        setEditingNodeId(selectedNode.id);
      } else if (e.key === ' ') {
        if (selectedNode.childrenIds.length > 0) {
          e.preventDefault();
          workspace.toggleNodeCollapse(selectedNode.id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeMap.rootId,
    aiSettingsOpen,
    editingNodeId,
    inspectorOpen,
    selectedNode,
    viewMode,
    workspace,
  ]);

  const handleToggleSidebar = () => {
    if (window.innerWidth >= 1024) {
      setDesktopSidebarOpen((prev) => !prev);
    } else {
      setMobileDrawerOpen((prev) => !prev);
    }
  };

  const handleSignInAndSync = async () => {
    const signedInUser = await auth.signInWithGoogle();
    if (signedInUser) {
      await workspace.syncCurrentSessionToCloud(signedInUser);
      showToast('已登入並開啟跨裝置雲端同步');
    }
  };

  const handleAiBrainstorm = async (nodeId: string) => {
    const target = activeMap.nodes[nodeId];
    if (!target || aiLoadingNodeId) return;
    setAiLoadingNodeId(nodeId);
    try {
      const rootText = activeMap.nodes[activeMap.rootId]?.text ?? activeMap.title;
      const path = getNodePath(activeMap.nodes, nodeId);
      const existingChildren = target.childrenIds
        .map((id) => activeMap.nodes[id]?.text ?? '')
        .filter(Boolean);

      const res = await requestAiBrainstorm({
        rootText,
        nodeText: target.text,
        path,
        existingChildren,
        apiKey: sessionGeminiKey,
      });

      const created = workspace.addChildrenBatch(nodeId, res.suggestions);
      if (created.length > 0) {
        showToast(
          res.mode === 'gemini'
            ? `已透過 Gemini 延伸 ${created.length} 個靈感節點`
            : `已為「${target.text}」延伸 ${created.length} 個靈感節點`,
        );
      }
    } finally {
      setAiLoadingNodeId(null);
    }
  };

  const handleGenerateAiNotes = async (nodeId: string) => {
    const target = activeMap.nodes[nodeId];
    if (!target || aiNotesLoading) return;
    setAiNotesLoading(true);
    try {
      const rootText = activeMap.nodes[activeMap.rootId]?.text ?? activeMap.title;
      const path = getNodePath(activeMap.nodes, nodeId);
      const existingChildren = target.childrenIds
        .map((id) => activeMap.nodes[id]?.text ?? '')
        .filter(Boolean);

      const res = await requestAiNotes({
        rootText,
        nodeText: target.text,
        path,
        existingChildren,
        apiKey: sessionGeminiKey,
      });
      workspace.patchNode(nodeId, { notes: res.notes });
      showToast(
        res.mode === 'gemini' ? '已由 Gemini 生成重點備註' : '已生成結構化重點備註',
      );
    } finally {
      setAiNotesLoading(false);
    }
  };

  const handleExportSvg = () => {
    downloadMindMapSvg(activeMap);
    showToast('已下載無損 SVG 向量圖');
  };

  const handleExportPng = async () => {
    try {
      await downloadMindMapPng(activeMap, 2.5);
      showToast('已匯出 2.5 倍高清 PNG 圖片');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PNG 匯出失敗');
    }
  };

  return (
    <div
      className="flex h-dvh w-screen flex-col overflow-hidden"
      style={{
        backgroundColor: palette.canvasBg,
        color: palette.textPrimary,
      }}
    >
      <TopBar
        mapTitle={activeMap.title}
        theme={activeMap.theme}
        viewMode={viewMode}
        canUndo={workspace.canUndo}
        canRedo={workspace.canRedo}
        searchQuery={searchQuery}
        searchMatchCount={searchMatches.length}
        activeSearchIndex={activeSearchIndex}
        user={auth.user}
        authLoading={auth.loading}
        syncStatus={workspace.syncStatus}
        showOpenInBrowserHint={auth.showOpenInBrowserHint}
        standaloneUrl={auth.standaloneUrl}
        hasCustomGeminiKey={Boolean(sessionGeminiKey)}
        onToggleSidebar={handleToggleSidebar}
        onRenameActiveMap={(title) => workspace.renameMap(activeMap.id, title)}
        onChangeViewMode={setViewMode}
        onChangeTheme={workspace.setTheme}
        onUndo={workspace.undo}
        onRedo={workspace.redo}
        onSearchChange={setSearchQuery}
        onSearchStep={handleSearchStep}
        onExportSvg={handleExportSvg}
        onExportPng={handleExportPng}
        onOpenAiSettings={() => setAiSettingsOpen(true)}
        onSignInAndSync={handleSignInAndSync}
        onLogout={auth.logout}
      />

      {/* Non-blocking status banner for auth or sync issues */}
      {(auth.error || workspace.syncError) && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 border-b bg-red-600/10 px-4 py-1.5 text-xs text-red-600"
          style={{ borderColor: palette.surfaceBorder }}
        >
          <span className="truncate">{auth.error || workspace.syncError}</span>
          <button
            type="button"
            onClick={auth.clearError}
            className="shrink-0 font-semibold underline"
          >
            關閉
          </button>
        </div>
      )}

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <MapSidebar
          maps={workspace.maps}
          activeMapId={activeMap.id}
          theme={activeMap.theme}
          desktopOpen={desktopSidebarOpen}
          mobileDrawerOpen={mobileDrawerOpen}
          onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
          onSelectMap={(mapId) => {
            setEditingNodeId(null);
            workspace.selectMap(mapId);
          }}
          onCreateMap={() => {
            setEditingNodeId(null);
            workspace.createMap();
            showToast('已建立空白心智圖');
          }}
          onRenameMap={workspace.renameMap}
          onDeleteMap={(mapId) => {
            workspace.deleteMap(mapId);
            showToast('已刪除心智圖');
          }}
        />

        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          {viewMode === 'mindmap' ? (
            <MindMapCanvas
              map={activeMap}
              selectedNodeId={selectedNode.id}
              editingNodeId={editingNodeId}
              searchMatchIds={searchMatchSet}
              focusRequest={focusRequest}
              onSelectNode={workspace.selectNode}
              onStartEditNode={(id) => setEditingNodeId(id)}
              onFinishEditNode={(id, text) => {
                workspace.patchNode(id, { text: text.trim() || '未命名節點' });
                setEditingNodeId(null);
              }}
              onCancelEditNode={() => setEditingNodeId(null)}
              onToggleCollapse={workspace.toggleNodeCollapse}
              onReparentNode={(nodeId, newParentId) => {
                workspace.reparentNode(nodeId, newParentId);
                showToast('已調整節點階層');
              }}
              onOpenInspector={(id) => {
                workspace.selectNode(id);
                setInspectorOpen(true);
              }}
            />
          ) : (
            <OutlineView
              map={activeMap}
              selectedNodeId={selectedNode.id}
              searchMatchIds={searchMatchSet}
              aiLoadingNodeId={aiLoadingNodeId}
              onSelectNode={workspace.selectNode}
              onUpdateNodeText={(id, text) => workspace.patchNode(id, { text })}
              onAddChild={(parentId) => workspace.addChild(parentId)}
              onAddSibling={(id) => workspace.addSibling(id)}
              onToggleCollapse={workspace.toggleNodeCollapse}
              onIndent={workspace.indentSelectedNode}
              onOutdent={workspace.outdentSelectedNode}
              onMoveSibling={workspace.moveSiblingOrder}
              onRemoveNode={workspace.removeNode}
              onOpenInspector={(id) => {
                workspace.selectNode(id);
                setInspectorOpen(true);
              }}
              onAiBrainstorm={handleAiBrainstorm}
            />
          )}
        </main>
      </div>

      {/* Bottom contextual action bar for phone, tablet, and desktop */}
      <NodeActionBar
        node={selectedNode}
        isRoot={selectedNode.id === activeMap.rootId}
        theme={activeMap.theme}
        aiLoading={aiLoadingNodeId === selectedNode.id}
        onAddChild={() => {
          const newId = workspace.addChild(selectedNode.id);
          if (newId && viewMode === 'mindmap') {
            setEditingNodeId(newId);
          }
        }}
        onAddSibling={() => {
          const newId = workspace.addSibling(selectedNode.id);
          if (newId && viewMode === 'mindmap') {
            setEditingNodeId(newId);
          }
        }}
        onAiBrainstorm={() => handleAiBrainstorm(selectedNode.id)}
        onChangeColor={(color) => workspace.patchNode(selectedNode.id, { color })}
        onChangeFontSize={(fontSize) =>
          workspace.patchNode(selectedNode.id, { fontSize })
        }
        onToggleCollapse={() => workspace.toggleNodeCollapse(selectedNode.id)}
        onOpenInspector={() => setInspectorOpen(true)}
        onDelete={() => workspace.removeNode(selectedNode.id)}
      />

      <NodeInspectorModal
        node={selectedNode}
        theme={activeMap.theme}
        open={inspectorOpen}
        aiNotesLoading={aiNotesLoading}
        onClose={() => setInspectorOpen(false)}
        onPatchNode={workspace.patchNode}
        onGenerateAiNotes={handleGenerateAiNotes}
      />

      <AiSettingsModal
        open={aiSettingsOpen}
        theme={activeMap.theme}
        apiKey={sessionGeminiKey}
        onSaveApiKey={(key) => {
          setSessionGeminiKey(key);
          showToast(key ? '已套用本次工作階段的 Gemini 金鑰' : '已切換回內建靈感框架');
        }}
        onClose={() => setAiSettingsOpen(false)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-semibold shadow-lg"
          style={{
            backgroundColor: palette.rootBg,
            color: palette.rootText,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
