# DebugFlow — Error Intelligence & Debugging Platform

DebugFlow is a browser-local developer utility for analyzing application logs, parsing multi-line stack traces, grouping duplicate errors by normalized signatures, visualizing error volume spikes, and generating structured debugging reports.

All log parsing, error grouping, hypothesis matching, and workspace persistence run locally in the browser with zero external backend dependencies.

## Features

### Log Analyzer
- Paste raw logs directly or upload `.log`, `.txt`, and `.json` files via file picker or drag-and-drop.
- Supports plain-text timestamped logs, JSON arrays/objects, NDJSON (JSON-lines), and multi-line stack traces.
- Classifies `ERROR`, `WARN`, `INFO`, and `DEBUG` entries and captures malformed or truncated lines without failing the rest of the dataset.
- Includes live search, severity filters, a stack-trace-only toggle, column sorting, expandable row inspection, and pagination.

### Stack Trace Explorer
- Automatically detects and parses JavaScript/TypeScript (Node/V8), Python, Java, and Go stack trace frames.
- Highlights function names, file paths, and line/column numbers while separating application frames from runtime/library internals (`node_modules`, `node:internal`).
- Supports toggling runtime frames and one-click copying of individual stack traces.

### Error Intelligence & Debugging Workspace
- Normalizes dynamic tokens (request IDs, UUIDs, IP addresses, timestamps, durations, queue/pool counters) and computes deterministic FNV-1a fingerprints to group duplicate errors.
- Tracks total occurrences, first/last seen timestamps, mean recurrence intervals, and error categories.
- Provides transparent, rule-based **Root-Cause Hypotheses** (clearly labeled as hypotheses rather than confirmed diagnoses) displaying the exact matched rule, signal text, and suggested verification checks.
- Persists triage status (`Open`, `Investigating`, `Resolved`, `Ignored`) and personal investigation notes in `localStorage`.

### Timeline & Analytics
- Interactive Recharts frequency visualizations built directly from analyzed log timestamps with adaptive bucket intervals.
- Highlights statistically elevated error burst windows (spikes) and allows clicking any chart bar or spike card to filter matching events.
- Includes severity series toggles, time-range presets, and a category frequency breakdown chart.

### Debug Reports & Exports
- Generates structured incident reports covering analysis summary, severity/category distribution, most frequent errors, recurring patterns, volume spikes, root-cause hypotheses, captured stack traces, and investigation notes.
- Exports downloadable `.json` and RFC-4180 `.csv` files, plus a clean print-friendly layout (`Print / Save PDF`).

### Multi-Workspace & Demo Data
- Switch between project workspaces or create new workspaces from the top navigation bar.
- Pre-loaded with two realistic sample datasets: **Checkout API** (plain-text production logs with DB pool exhaustion, `ECONNREFUSED`, payment timeouts, auth errors, runtime `TypeError` stack traces, and an elevated spike window) and **Auth Gateway** (structured NDJSON logs).
- Includes a **Reset Demo** action in the sidebar to restore default datasets and clear local workspace state.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite**
- **Tailwind CSS v4**
- **Recharts** for interactive charts
- **Lucide React** for UI icons
- **Browser `localStorage`** for persistent workspace state

## Project Structure

```text
src/
├── components/
│   ├── DebugReportView.tsx   # Structured report preview, JSON/CSV export, print view
│   ├── ErrorBoundary.tsx     # Top-level React error boundary with recovery action
│   ├── ErrorExplorerView.tsx # Grouped error signatures, hypotheses, notes, & stack traces
│   ├── LogAnalyzerView.tsx   # Raw log editor, file upload dropzone, & parsed log table
│   ├── OverviewView.tsx      # Metric summary, spike notice, charts, & top signatures
│   ├── SeverityText.tsx      # Typographic severity and triage status labels
│   ├── Sidebar.tsx           # Collapsible desktop sidebar & mobile drawer
│   ├── StackTraceViewer.tsx  # Expandable, copyable frame-by-frame stack trace viewer
│   ├── TimelineView.tsx      # Interactive timeline, spike detection, & drill-down table
│   └── TopNav.tsx            # Workspace switcher, analysis summary, & quick upload
├── data/
│   └── sampleLogs.ts         # Pre-loaded plain-text and NDJSON sample workspaces
├── engine/
│   ├── analyzer.ts           # Grouping, recurrence intervals, & spike detection pipeline
│   ├── exporter.ts           # Report builder, JSON/CSV serialization, & date formatters
│   ├── hypotheses.ts         # Transparent rule-based categorization & root-cause hints
│   ├── normalizer.ts         # Dynamic value stripping & deterministic FNV-1a hashing
│   ├── parser.ts             # Plain-text, JSON, NDJSON, & malformed-line log parser
│   └── stackTraceParser.ts   # Multi-language stack frame parser
├── types/
│   └── debugflow.ts          # TypeScript interfaces for logs, groups, timelines, & reports
├── utils/
│   └── storage.ts            # Versioned localStorage load, save, and reset utilities
├── App.tsx                   # Main workspace state orchestration
├── index.css                 # Theme configuration, scrollbars, and print styles
└── main.tsx                  # React entry point
```

## Getting Started

### Prerequisites
- Node.js 18+ and npm

### Installation & Local Development

```bash
npm install
npm run dev
```

The application runs on `http://localhost:3000`.

### Build & Type Checking

```bash
npm run lint    # Run TypeScript type checks (tsc --noEmit)
npm run build   # Build production bundle into dist/
npm run preview # Preview the production build locally
```
