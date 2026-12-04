import { createDefaultStorageState } from '../data/sampleLogs';
import { DebugFlowStorageState } from '../types/debugflow';

const STORAGE_KEY = 'debugflow_workspace_state_v1';

export function loadWorkspaceState(): DebugFlowStorageState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultStorageState();
    }
    const parsed = JSON.parse(raw) as Partial<DebugFlowStorageState>;
    if (
      !parsed ||
      !Array.isArray(parsed.projects) ||
      parsed.projects.length === 0 ||
      typeof parsed.activeProjectId !== 'string'
    ) {
      return createDefaultStorageState();
    }

    const activeExists = parsed.projects.some((p) => p.id === parsed.activeProjectId);
    return {
      version: 1,
      activeProjectId: activeExists ? parsed.activeProjectId : parsed.projects[0].id,
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      projects: parsed.projects.map((p) => ({
        id: String(p.id),
        name: String(p.name || 'Untitled Project'),
        environment: String(p.environment || 'Local'),
        rawInput: typeof p.rawInput === 'string' ? p.rawInput : '',
        sourceFileName: typeof p.sourceFileName === 'string' ? p.sourceFileName : null,
        lastAnalyzedAt: typeof p.lastAnalyzedAt === 'string' ? p.lastAnalyzedAt : null,
        investigations:
          p.investigations && typeof p.investigations === 'object' ? p.investigations : {},
      })),
    };
  } catch {
    return createDefaultStorageState();
  }
}

export function saveWorkspaceState(state: DebugFlowStorageState): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to persist workspace state to LocalStorage (storage quota may be exceeded).',
    };
  }
}

export function clearWorkspaceState(): DebugFlowStorageState {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
  const fresh = createDefaultStorageState();
  saveWorkspaceState(fresh);
  return fresh;
}
