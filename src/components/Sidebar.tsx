import { useState } from 'react';
import {
  Activity,
  Bug,
  ChevronLeft,
  ChevronRight,
  FileCode2,
  FileText,
  LayoutDashboard,
  RotateCcw,
  Terminal,
  X,
} from 'lucide-react';
import { NavigationView } from '../types/debugflow';

interface SidebarProps {
  activeView: NavigationView;
  onSelectView: (view: NavigationView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onResetDemo: () => void;
  errorCount: number;
  uniqueErrorCount: number;
}

const NAV_ITEMS: Array<{
  id: NavigationView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'analyzer', label: 'Log Analyzer', icon: FileCode2 },
  { id: 'explorer', label: 'Error Explorer', icon: Bug },
  { id: 'timeline', label: 'Timeline & Analytics', icon: Activity },
  { id: 'reports', label: 'Debug Reports', icon: FileText },
];

export function Sidebar({
  activeView,
  onSelectView,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onResetDemo,
  errorCount,
  uniqueErrorCount,
}: SidebarProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const handleNavClick = (view: NavigationView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const handleConfirmReset = () => {
    onResetDemo();
    setConfirmReset(false);
    onCloseMobile();
  };

  const renderSidebarBody = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex flex-col h-full bg-[#13161B] border-r border-[#252A33]">
        {/* Brand row */}
        <div
          className={`h-14 flex items-center border-b border-[#252A33] shrink-0 ${
            isCompact ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavClick('overview')}
            className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded"
            title="DebugFlow"
          >
            <div className="w-7 h-7 rounded-md bg-[#1F242D] border border-[#2F3745] flex items-center justify-center shrink-0">
              <Terminal className="w-4 h-4 text-[#60A5FA]" />
            </div>
            {!isCompact && (
              <span className="font-display text-base font-bold tracking-tight text-[#E8ECF1] whitespace-nowrap">
                DebugFlow
              </span>
            )}
          </button>

          {isMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="p-1.5 text-[#9BA3B0] hover:text-[#E8ECF1] rounded-md hover:bg-[#1A1E25]"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation links */}
        <nav className="flex-1 py-4 px-2.5 space-y-1 overflow-y-auto" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            const showCount =
              !isCompact && item.id === 'explorer' && uniqueErrorCount > 0;
            const showErrorCount =
              !isCompact && item.id === 'analyzer' && errorCount > 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={isCompact ? item.label : undefined}
                className={`w-full flex items-center gap-3 rounded-md text-sm font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] ${
                  isCompact ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2'
                } ${
                  isActive
                    ? 'bg-[#1D232E] text-[#E8ECF1]'
                    : 'text-[#9BA3B0] hover:text-[#E8ECF1] hover:bg-[#191D24]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#60A5FA]' : 'text-[#6B7280]'
                    }`}
                  />
                  {!isCompact && (
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                  )}
                </span>
                {showCount && (
                  <span className="font-mono text-xs tabular-nums text-[#F87171] shrink-0">
                    {uniqueErrorCount}
                  </span>
                )}
                {showErrorCount && (
                  <span className="font-mono text-xs tabular-nums text-[#6B7280] shrink-0">
                    {errorCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom controls: Reset Demo + Collapse */}
        <div className="p-2.5 border-t border-[#252A33] space-y-1.5 shrink-0">
          {confirmReset && !isCompact ? (
            <div className="p-2.5 rounded-md bg-[#1A1E25] border border-[#252A33] space-y-2">
              <p className="text-xs text-[#E8ECF1] leading-snug">
                Restore default demo logs and clear saved notes?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  className="flex-1 px-2.5 py-1.5 text-xs font-medium bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded transition-colors whitespace-nowrap"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#9BA3B0] hover:text-[#E8ECF1] rounded hover:bg-[#252A33] transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (isCompact) {
                  onResetDemo();
                } else {
                  setConfirmReset(true);
                }
              }}
              title="Reset Demo Data"
              className={`w-full flex items-center gap-2.5 rounded-md text-xs font-medium text-[#9BA3B0] hover:text-[#E8ECF1] hover:bg-[#191D24] transition-colors ${
                isCompact ? 'justify-center px-2 py-2' : 'px-3 py-2'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              {!isCompact && <span className="whitespace-nowrap">Reset Demo</span>}
            </button>
          )}

          {!isMobile && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={`w-full flex items-center gap-2.5 rounded-md text-xs font-medium text-[#6B7280] hover:text-[#E8ECF1] hover:bg-[#191D24] transition-colors ${
                isCompact ? 'justify-center px-2 py-2' : 'px-3 py-2'
              }`}
            >
              {collapsed ? (
                <ChevronRight className="w-4 h-4 shrink-0" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">Collapse Sidebar</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 no-print transition-[width] duration-150 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile / tablet slide-over sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 w-64 max-w-[80vw] z-50">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
}
