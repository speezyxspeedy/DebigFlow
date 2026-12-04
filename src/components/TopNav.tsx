import { useState } from 'react';
import { ChevronDown, Menu, Plus, Upload } from 'lucide-react';
import { AnalysisSummary, NavigationView, ProjectWorkspace } from '../types/debugflow';
import { formatTimestampShort } from '../engine/exporter';

interface TopNavProps {
  projects: ProjectWorkspace[];
  activeProject: ProjectWorkspace;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (name: string, environment: string) => void;
  activeView: NavigationView;
  summary: AnalysisSummary;
  onOpenMobileMenu: () => void;
  onQuickUploadClick: () => void;
}

const VIEW_LABELS: Record<NavigationView, string> = {
  overview: 'Overview',
  analyzer: 'Log Analyzer',
  explorer: 'Error Explorer',
  timeline: 'Timeline & Analytics',
  reports: 'Debug Reports',
};

export function TopNav({
  projects,
  activeProject,
  onSelectProject,
  onCreateProject,
  activeView,
  summary,
  onOpenMobileMenu,
  onQuickUploadClick,
}: TopNavProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEnv, setNewEnv] = useState('Local');

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateProject(trimmed, newEnv.trim() || 'Local');
    setNewName('');
    setNewEnv('Local');
    setCreating(false);
    setDropdownOpen(false);
  };

  return (
    <header className="h-14 bg-[#13161B] border-b border-[#252A33] px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
      {/* Left: Mobile menu button + Project selector + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 text-[#9BA3B0] hover:text-[#E8ECF1] rounded-md hover:bg-[#1A1E25]"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Project selector dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setDropdownOpen((prev) => !prev);
              setCreating(false);
            }}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-[#E8ECF1] bg-[#1A1E25] hover:bg-[#222731] border border-[#252A33] rounded-md transition-colors max-w-[200px] sm:max-w-[240px]"
          >
            <span className="truncate">{activeProject.name}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#9BA3B0] shrink-0" />
          </button>

          {dropdownOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => {
                  setDropdownOpen(false);
                  setCreating(false);
                }}
              />
              <div className="absolute left-0 mt-1.5 w-72 bg-[#13161B] border border-[#252A33] rounded-md shadow-xl z-50 overflow-hidden">
                <div className="px-3 py-2 border-b border-[#252A33] text-xs font-medium text-[#9BA3B0]">
                  Workspaces
                </div>

                <div className="max-h-56 overflow-y-auto py-1">
                  {projects.map((project) => {
                    const isSelected = project.id === activeProject.id;
                    return (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => {
                          onSelectProject(project.id);
                          setDropdownOpen(false);
                        }}
                        className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 text-sm transition-colors ${
                          isSelected
                            ? 'bg-[#1D232E] text-[#E8ECF1] font-medium'
                            : 'text-[#9BA3B0] hover:bg-[#1A1E25] hover:text-[#E8ECF1]'
                        }`}
                      >
                        <span className="truncate">{project.name}</span>
                        <span className="text-xs text-[#6B7280] shrink-0">
                          {project.environment}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-[#252A33] p-2">
                  {creating ? (
                    <form onSubmit={handleCreateSubmit} className="space-y-2 p-1">
                      <input
                        type="text"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        placeholder="Project name (e.g. Worker API)"
                        autoFocus
                        className="w-full px-2.5 py-1.5 text-xs bg-[#0D0F12] border border-[#252A33] rounded text-[#E8ECF1] placeholder:text-[#6B7280] focus:outline-none focus:border-[#3B82F6]"
                      />
                      <input
                        type="text"
                        value={newEnv}
                        onChange={(e) => setNewEnv(e.target.value)}
                        placeholder="Environment (e.g. Production)"
                        className="w-full px-2.5 py-1.5 text-xs bg-[#0D0F12] border border-[#252A33] rounded text-[#E8ECF1] placeholder:text-[#6B7280] focus:outline-none focus:border-[#3B82F6]"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="flex-1 px-2.5 py-1.5 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded transition-colors"
                        >
                          Create Workspace
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreating(false)}
                          className="px-2.5 py-1.5 text-xs text-[#9BA3B0] hover:text-[#E8ECF1]"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCreating(true)}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-[#60A5FA] hover:bg-[#1A1E25] rounded transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New project workspace
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>

        <span className="hidden sm:inline text-[#3F4756]" aria-hidden="true">
          /
        </span>
        <span className="hidden sm:inline text-sm text-[#9BA3B0] truncate whitespace-nowrap">
          {VIEW_LABELS[activeView]}
        </span>
      </div>

      {/* Right: Factual analysis status + single primary action */}
      <div className="flex items-center gap-5 shrink-0">
        <div className="hidden md:flex items-center gap-2 text-xs text-[#9BA3B0] font-mono tabular-nums whitespace-nowrap">
          <span>{summary.totalLogs} logs</span>
          <span className="text-[#3F4756]" aria-hidden="true">
            ·
          </span>
          <span className={summary.errorCount > 0 ? 'text-[#F87171]' : 'text-[#9BA3B0]'}>
            {summary.errorCount} errors
          </span>
          {activeProject.lastAnalyzedAt && (
            <>
              <span className="text-[#3F4756]" aria-hidden="true">
                ·
              </span>
              <span className="text-[#6B7280]">
                Analyzed {formatTimestampShort(activeProject.lastAnalyzedAt)}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onQuickUploadClick}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload Logs</span>
        </button>
      </div>
    </header>
  );
}
