import { ErrorStatus, LogLevel } from '../types/debugflow';

export function SeverityText({ level }: { level: LogLevel }) {
  const colorMap: Record<LogLevel, string> = {
    ERROR: 'text-[#F87171]',
    WARN: 'text-[#FBBF24]',
    INFO: 'text-[#7DD3FC]',
    DEBUG: 'text-[#9BA3B0]',
  };

  return (
    <span className={`font-mono text-xs font-semibold tracking-wide ${colorMap[level]}`}>
      {level}
    </span>
  );
}

export function StatusText({ status }: { status: ErrorStatus }) {
  const colorMap: Record<ErrorStatus, string> = {
    Open: 'text-[#F87171]',
    Investigating: 'text-[#FBBF24]',
    Resolved: 'text-[#4ADE80]',
    Ignored: 'text-[#9BA3B0]',
  };

  return (
    <span className={`text-xs font-medium whitespace-nowrap ${colorMap[status]}`}>
      {status}
    </span>
  );
}
