import { useEffect, useMemo, useState } from 'react';
import { DebugReportView } from './components/DebugReportView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ErrorExplorerView } from './components/ErrorExplorerView';
import { LogAnalyzerView } from './components/LogAnalyzerView';
import { OverviewView } from './components/OverviewView';
import { Sidebar } from './components/Sidebar';
import { TimelineView } from './components/TimelineView';
import { TopNav } from './components/TopNav';
import { analyzeLogs } from './engine/analyzer';
import { computeFingerprint } from './engine/normalizer';
import {
  DebugFlowStorageState,
  ErrorStatus,
  NavigationView,
  ParsedLogEntry,
  ProjectWorkspace,
} from './types/debugflow';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './utils/storage';

function DebugFlowWorkspace() {
  const [storageState, setStorageState] = useState<DebugFlowStorageState>(() =>
    loadWorkspaceState()
  );
  const [activeView, setActiveView] = useState<NavigationView>('overview');
  const [selectedErrorId, setSelectedErrorId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [filePickerSignal, setFilePickerSignal] = useState(0);

  // Persist every workspace change cleanly to LocalStorage
  useEffect(() => {
    const result = saveWorkspaceState(storageState);
    if (!result.ok) {
      setStorageWarning(result.error ?? 'Failed to save changes to browser storage.');
    } else if (storageWarning) {
      setStorageWarning(null);
    }
  }, [storageState, storageWarning]);

  const activeProject: ProjectWorkspace = useMemo(() => {
    return (
      storageState.projects.find((p) => p.id === storageState.activeProjectId) ??
      storageState.projects[0]
    );
  }, [storageState]);

  const analysis = useMemo(
    () => analyzeLogs(activeProject.rawInput),
    [activeProject.rawInput]
  );

  const handleSelectProject = (projectId: string) => {
    setStorageState((prev) => ({
      ...prev,
      activeProjectId: projectId,
    }));
    setSelectedErrorId(null);
  };

  const handleCreateProject = (name: string, environment: string) => {
    const newProject: ProjectWorkspace = {
      id: `proj-${Date.now()}`,
      name,
      environment,
      rawInput: '',
      sourceFileName: null,
      lastAnalyzedAt: null,
      investigations: {},
    };
    setStorageState((prev) => ({
      ...prev,
      activeProjectId: newProject.id,
      projects: [...prev.projects, newProject],
    }));
    setSelectedErrorId(null);
    setActiveView('analyzer');
  };

  const handleAnalyzeLogs = (newRawInput: string, fileName: string | null) => {
    const nowIso = newRawInput.trim() ? new Date().toISOString() : null;
    setStorageState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? {
              ...p,
              rawInput: newRawInput,
              sourceFileName: fileName,
              lastAnalyzedAt: nowIso,
            }
          : p
      ),
    }));
  };

  const handleUpdateInvestigation = (
    errorId: string,
    status: ErrorStatus,
    note: string
  ) => {
    const nowIso = new Date().toISOString();
    setStorageState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === activeProject.id
          ? {
              ...p,
              investigations: {
                ...p.investigations,
                [errorId]: {
                  status,
                  note,
                  updatedAt: nowIso,
                },
              },
            }
          : p
      ),
    }));
  };

  const handleToggleSidebar = () => {
    setStorageState((prev) => ({
      ...prev,
      sidebarCollapsed: !prev.sidebarCollapsed,
    }));
  };

  const handleResetDemo = () => {
    const fresh = clearWorkspaceState();
    setStorageState(fresh);
    setSelectedErrorId(null);
    setActiveView('overview');
  };

  const handleInspectError = (errorId: string) => {
    setSelectedErrorId(errorId);
    setActiveView('explorer');
  };

  const handleInspectGroupForEntry = (entry: ParsedLogEntry) => {
    if (entry.level === 'ERROR' || entry.level === 'WARN') {
      const fingerprint = computeFingerprint(entry.level, entry.normalizedMessage);
      setSelectedErrorId(fingerprint);
      setActiveView('explorer');
    }
  };

  const handleQuickUploadClick = () => {
    setActiveView('analyzer');
    // Delay slightly if switching from another tab so the file input mounts first
    window.setTimeout(() => {
      setFilePickerSignal((n) => n + 1);
    }, 50);
  };

  return (
    <div className="min-h-screen bg-[#0D0F12] text-[#E8ECF1] flex">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        collapsed={storageState.sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onResetDemo={handleResetDemo}
        errorCount={analysis.summary.errorCount}
        uniqueErrorCount={analysis.summary.uniqueErrorTypes}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopNav
          projects={storageState.projects}
          activeProject={activeProject}
          onSelectProject={handleSelectProject}
          onCreateProject={handleCreateProject}
          activeView={activeView}
          summary={analysis.summary}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickUploadClick={handleQuickUploadClick}
        />

        {storageWarning && (
          <div className="no-print bg-[#1F1A12] border-b border-[#4D3B1A] px-6 py-2 text-xs text-[#FBBF24]">
            {storageWarning}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeView === 'overview' && (
            <OverviewView
              projectName={activeProject.name}
              environment={activeProject.environment}
              sourceFileName={activeProject.sourceFileName}
              analysis={analysis}
              investigations={activeProject.investigations}
              onNavigate={setActiveView}
              onInspectError={handleInspectError}
            />
          )}

          {activeView === 'analyzer' && (
            <LogAnalyzerView
              rawInput={activeProject.rawInput}
              sourceFileName={activeProject.sourceFileName}
              analysis={analysis}
              onAnalyze={handleAnalyzeLogs}
              onInspectGroupForEntry={handleInspectGroupForEntry}
              triggerFilePickerSignal={filePickerSignal}
            />
          )}

          {activeView === 'explorer' && (
            <ErrorExplorerView
              analysis={analysis}
              investigations={activeProject.investigations}
              selectedErrorId={selectedErrorId}
              onSelectError={setSelectedErrorId}
              onUpdateInvestigation={handleUpdateInvestigation}
              onNavigateToAnalyzer={() => setActiveView('analyzer')}
            />
          )}

          {activeView === 'timeline' && (
            <TimelineView
              analysis={analysis}
              onInspectGroupForEntry={handleInspectGroupForEntry}
              onNavigateToAnalyzer={() => setActiveView('analyzer')}
            />
          )}

          {activeView === 'reports' && (
            <DebugReportView
              project={activeProject}
              analysis={analysis}
              onNavigateToAnalyzer={() => setActiveView('analyzer')}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DebugFlowWorkspace />
    </ErrorBoundary>
  );
}
