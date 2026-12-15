'use client';

import { IconCode as Code } from '@tabler/icons-react';
import { useEffect, useRef } from 'react';

import { cn } from '@/lib/utils';

interface DebuggerCodePanelProps {
  code: string;
  source?: React.ReactNode;
  currentLine?: number | null;
  className?: string;
}

export function DebuggerCodePanel({
  code,
  source,
  currentLine,
  className,
}: DebuggerCodePanelProps) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!currentLine || !source) return;
    const line = panel.current?.querySelectorAll<HTMLElement>('pre code > .line')[currentLine - 1];
    if (!line) return;
    line.setAttribute('aria-current', 'step');
    line.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    return () => line.removeAttribute('aria-current');
  }, [currentLine, source]);

  return (
    <section
      className={cn(
        'flex flex-col rounded-xl border border-slate-700/50 bg-[#0a0a0a] overflow-hidden',
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700/50 bg-[#111]">
        <div className="flex items-center gap-2">
          <Code className="h-4 w-4 text-slate-400" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Source Code
          </span>
        </div>
        {currentLine && <span className="text-xs font-mono text-pink-400">Line {currentLine}</span>}
      </div>

      <div
        ref={panel}
        data-testid="debugger-source"
        className="debugger-source flex-1 min-h-0 overflow-hidden"
      >
        {source ?? (
          <pre className="h-full overflow-auto p-4 text-sm">
            <code>{code}</code>
          </pre>
        )}
      </div>

      {/* Footer hint */}
      <div className="px-4 py-2 border-t border-slate-700/50 bg-[#111]">
        <p className="text-[10px] text-slate-500">
          {currentLine
            ? 'Pink highlight shows the current line being executed'
            : 'Run the code to see step-by-step execution'}
        </p>
      </div>
    </section>
  );
}
