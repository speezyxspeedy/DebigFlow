import { useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy } from 'lucide-react';
import { StackFrame } from '../types/debugflow';

interface StackTraceViewerProps {
  lines: string[];
  frames: StackFrame[];
  defaultExpanded?: boolean;
  compact?: boolean;
}

export function StackTraceViewer({
  lines,
  frames,
  defaultExpanded = true,
  compact = false,
}: StackTraceViewerProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [showInternal, setShowInternal] = useState(true);
  const [copied, setCopied] = useState(false);

  if (lines.length === 0) {
    return null;
  }

  const appFrameCount = frames.filter((f) => !f.isInternal).length;
  const internalFrameCount = frames.length - appFrameCount;
  const visibleFrames = showInternal ? frames : frames.filter((f) => !f.isInternal);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via textarea
      const ta = document.createElement('textarea');
      ta.value = lines.join('\n');
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="border border-[#252A33] rounded-md bg-[#0D0F12] overflow-hidden print-code">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#13161B] border-b border-[#252A33] print-surface">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E8ECF1] hover:text-white transition-colors whitespace-nowrap"
        >
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-[#9BA3B0]" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[#9BA3B0]" />
          )}
          <span>Stack Trace</span>
          <span className="text-[#6B7280]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-[#9BA3B0]">
            {frames.length} {frames.length === 1 ? 'frame' : 'frames'}
          </span>
          {internalFrameCount > 0 && (
            <>
              <span className="text-[#6B7280]" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#6B7280]">
                {appFrameCount} app / {internalFrameCount} runtime
              </span>
            </>
          )}
        </button>

        <div className="flex items-center gap-3 no-print">
          {internalFrameCount > 0 && expanded && (
            <button
              type="button"
              onClick={() => setShowInternal((prev) => !prev)}
              className="text-xs text-[#9BA3B0] hover:text-[#E8ECF1] transition-colors whitespace-nowrap"
            >
              {showInternal ? 'Hide runtime frames' : `Show runtime frames (${internalFrameCount})`}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9BA3B0] hover:text-[#E8ECF1] transition-colors whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                <span className="text-[#4ADE80]">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy trace</span>
              </>
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className={`overflow-x-auto ${compact ? 'p-2.5' : 'p-3'}`}>
          <ol className="space-y-1 font-mono text-xs leading-relaxed">
            {visibleFrames.map((frame, index) => (
              <li
                key={`${frame.raw}-${index}`}
                className={`flex items-baseline gap-3 px-2 py-1 rounded ${
                  frame.isInternal
                    ? 'text-[#6B7280]'
                    : 'text-[#E8ECF1] bg-[#161B22]/70'
                }`}
              >
                <span className="text-[11px] tabular-nums text-[#4B5563] select-none w-5 text-right shrink-0">
                  {index + 1}
                </span>
                {frame.filePath ? (
                  <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    {frame.functionName && (
                      <span
                        className={
                          frame.isInternal
                            ? 'text-[#9BA3B0]'
                            : 'text-[#93C5FD] font-medium'
                        }
                      >
                        {frame.functionName}
                      </span>
                    )}
                    <span
                      className={
                        frame.isInternal
                          ? 'text-[#6B7280]'
                          : 'text-[#E8ECF1]'
                      }
                    >
                      {frame.filePath}
                      {frame.lineNumber !== null && (
                        <span className="text-[#FBBF24] tabular-nums">
                          :{frame.lineNumber}
                          {frame.columnNumber !== null ? `:${frame.columnNumber}` : ''}
                        </span>
                      )}
                    </span>
                  </div>
                ) : (
                  <span className="break-all">{frame.raw}</span>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
