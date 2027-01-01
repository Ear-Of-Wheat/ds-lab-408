import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Code2, Eye, Pin } from 'lucide-react';
import {
  C_STRUCT_DEFINITION,
  type CodeTemplate,
} from '../algorithms/linkedList';

interface CodePanelProps {
  template: CodeTemplate;
  structLabel?: string;
  structLines?: readonly string[];
  activeLine: number;
  variables: Readonly<Record<string, string>>;
  activePointers: ReadonlySet<string>;
  highlightedPointer: string | null;
  pinnedPointer: string | null;
  onHoverPointer: (name: string | null) => void;
  onTogglePinPointer: (name: string) => void;
}

const C_KEYWORDS = new Set([
  'if',
  'else',
  'for',
  'while',
  'return',
  'sizeof',
  'struct',
  'typedef',
]);

const C_TYPES = new Set([
  'int',
  'double',
  'char',
  'bool',
  'void',
  'LinkList',
  'LNode',
  'BiTree',
  'BiTNode',
  'AVLTree',
  'AVLNode',
  'BTree',
  'BTNode',
  'HNode',
  'EMPTY',
  'SqStack',
  'SString',
  'MGraph',
  'Token',
  'ElemType',
  'INF',
  'NULL',
  'true',
  'false',
]);

interface Token {
  text: string;
  kind: 'comment' | 'keyword' | 'type' | 'number' | 'pointer' | 'func' | 'plain';
}

function tokenizeCLine(line: string, pointerVarSet: ReadonlySet<string>): Token[] {
  const commentIdx = line.indexOf('//');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens: Token[] = [];
  const regex = /(\b[A-Za-z_][A-Za-z0-9_]*\b|\b\d+\b|->|[^\sA-Za-z0-9_]+|\s+)/g;
  let match: RegExpExecArray | null;
  let prevNonSpace = '';

  while ((match = regex.exec(codePart)) !== null) {
    const text = match[0];
    if (/^\s+$/.test(text)) {
      tokens.push({ text, kind: 'plain' });
      continue;
    }

    if (/^\d+$/.test(text)) {
      tokens.push({ text, kind: 'number' });
    } else if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(text)) {
      const nextChar = codePart[regex.lastIndex] ?? '';
      if (prevNonSpace === '->') {
        // Struct member field (e.g., ->next, ->data), not a local pointer variable
        tokens.push({ text, kind: 'plain' });
      } else if (C_KEYWORDS.has(text)) {
        tokens.push({ text, kind: 'keyword' });
      } else if (C_TYPES.has(text)) {
        tokens.push({ text, kind: 'type' });
      } else if (pointerVarSet.has(text)) {
        tokens.push({ text, kind: 'pointer' });
      } else if (nextChar === '(') {
        tokens.push({ text, kind: 'func' });
      } else {
        tokens.push({ text, kind: 'plain' });
      }
    } else {
      tokens.push({ text, kind: 'plain' });
    }

    prevNonSpace = text;
  }

  if (commentPart) {
    tokens.push({ text: commentPart, kind: 'comment' });
  }
  return tokens;
}

export function CodePanel({
  template,
  structLabel = 'LNode 定义',
  structLines = C_STRUCT_DEFINITION,
  activeLine,
  variables,
  activePointers,
  highlightedPointer,
  pinnedPointer,
  onHoverPointer,
  onTogglePinPointer,
}: CodePanelProps) {
  const [structOpen, setStructOpen] = useState(false);
  const activeLineRef = useRef<HTMLDivElement | null>(null);
  const pointerVarSet = new Set(template.pointerVars);

  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth',
      });
    }
  }, [activeLine, template.title]);

  const varEntries = Object.entries(variables);

  return (
    <aside
      aria-label="王道/严蔚敏风格 C 语言代码与变量监视面板"
      className="flex h-full w-full flex-col border-r"
      style={{
        backgroundColor: 'var(--bg-panel)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Panel Header */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 border-b px-3.5 py-2.5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Code2 size={16} style={{ color: 'var(--accent-pointer)' }} />
          <h2
            className="truncate text-xs font-bold"
            style={{ color: 'var(--text-primary)' }}
          >
            {template.title}
          </h2>
        </div>
        <button
          id="btn-toggle-struct-def"
          type="button"
          onClick={() => setStructOpen((v) => !v)}
          className="font-mono-code flex min-h-[44px] shrink-0 items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium transition-colors cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {structOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <span>{structLabel}</span>
        </button>
      </div>

      {/* Collapsible Struct Definition */}
      {structOpen && (
        <div
          className="font-mono-code shrink-0 border-b px-3.5 py-2.5 text-[11px] leading-5"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {structLines.map((line, i) => (
            <div key={i} className="whitespace-pre">
              {line}
            </div>
          ))}
        </div>
      )}

      {/* Interactive Pointer Legend Hint */}
      <div
        className="flex shrink-0 flex-wrap items-center gap-1.5 border-b px-3.5 py-1.5 text-[11px]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-muted)',
        }}
      >
        <span>联动指针：</span>
        {template.pointerVars.map((ptrName) => {
          const isHighlighted = highlightedPointer === ptrName;
          const isPinned = pinnedPointer === ptrName;
          const isLive = activePointers.has(ptrName);
          return (
            <button
              key={ptrName}
              type="button"
              onMouseEnter={() => onHoverPointer(ptrName)}
              onMouseLeave={() => onHoverPointer(null)}
              onClick={() => onTogglePinPointer(ptrName)}
              className="font-mono-code inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-lg px-2 text-xs font-bold transition-all cursor-pointer"
              style={{
                backgroundColor: isHighlighted
                  ? 'var(--accent-pointer)'
                  : 'var(--accent-pointer-soft)',
                color: isHighlighted ? 'var(--text-on-accent)' : 'var(--accent-pointer)',
                opacity: isLive || isHighlighted ? 1 : 0.6,
                border: isPinned
                  ? '1px solid var(--accent-code-line)'
                  : '1px solid transparent',
              }}
              title={`悬停预览 / 点击锁定指针 ${ptrName}`}
            >
              <span>{ptrName}</span>
              {isPinned && <Pin size={10} />}
            </button>
          );
        })}
      </div>

      {/* C Source Code Lines */}
      <div
        className="font-mono-code min-h-0 flex-1 overflow-auto py-2 text-[11.5px] leading-6 xl:text-[12px]"
        role="region"
        aria-label="C 语言算法源码"
      >
        {template.lines.map((line, idx) => {
          const lineNumber = idx + 1;
          const isActive = lineNumber === activeLine;
          const tokens = tokenizeCLine(line, pointerVarSet);

          return (
            <div
              key={lineNumber}
              ref={isActive ? activeLineRef : null}
              data-line={lineNumber}
              data-active={isActive ? 'true' : 'false'}
              className="flex items-stretch px-2 transition-colors"
              style={{
                backgroundColor: isActive ? 'var(--accent-code-line-bg)' : 'transparent',
                borderLeft: isActive
                  ? '3px solid var(--accent-code-line)'
                  : '3px solid transparent',
              }}
            >
              <span
                className="w-7 shrink-0 select-none pr-2.5 text-right text-[11px]"
                style={{
                  color: isActive ? 'var(--accent-code-line)' : 'var(--text-muted)',
                  fontWeight: isActive ? 700 : 400,
                }}
              >
                {lineNumber}
              </span>
              <span className="whitespace-pre pr-3">
                {tokens.map((tok, tIdx) => {
                  if (tok.kind === 'pointer') {
                    const isPtrHighlighted = highlightedPointer === tok.text;
                    return (
                      <button
                        key={tIdx}
                        type="button"
                        onMouseEnter={() => onHoverPointer(tok.text)}
                        onMouseLeave={() => onHoverPointer(null)}
                        onClick={() => onTogglePinPointer(tok.text)}
                        className="font-mono-code inline rounded px-1 py-0 font-bold transition-all cursor-pointer"
                        style={{
                          backgroundColor: isPtrHighlighted
                            ? 'var(--accent-pointer)'
                            : 'var(--accent-pointer-soft)',
                          color: isPtrHighlighted
                            ? 'var(--text-on-accent)'
                            : 'var(--syn-ptr)',
                          boxShadow: isPtrHighlighted
                            ? '0 0 10px var(--accent-pointer-glow)'
                            : 'none',
                        }}
                        title={`联动高亮画布中的指针 ${tok.text}`}
                      >
                        {tok.text}
                      </button>
                    );
                  }

                  let color = 'var(--text-primary)';
                  if (tok.kind === 'keyword') color = 'var(--syn-keyword)';
                  else if (tok.kind === 'type') color = 'var(--syn-type)';
                  else if (tok.kind === 'func') color = 'var(--syn-func)';
                  else if (tok.kind === 'number') color = 'var(--syn-number)';
                  else if (tok.kind === 'comment') color = 'var(--syn-comment)';

                  return (
                    <span
                      key={tIdx}
                      style={{
                        color,
                        fontStyle: tok.kind === 'comment' ? 'italic' : 'normal',
                      }}
                    >
                      {tok.text}
                    </span>
                  );
                })}
              </span>
            </div>
          );
        })}
      </div>

      {/* Variable Watch Panel */}
      <div
        className="shrink-0 border-t px-3.5 py-3"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            <Eye size={14} style={{ color: 'var(--accent-pointer)' }} />
            <span>变量监视器</span>
          </div>
          <span className="font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Line {activeLine}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {varEntries.map(([key, val]) => {
            const isPtr = pointerVarSet.has(key);
            const isHighlighted = isPtr && highlightedPointer === key;
            const isDangerVal = val.includes('自环') || val.includes('覆盖') || val.includes('危险');
            const isAddrVal = val.startsWith('0x');

            return (
              <div
                key={key}
                onMouseEnter={() => (isPtr ? onHoverPointer(key) : undefined)}
                onMouseLeave={() => (isPtr ? onHoverPointer(null) : undefined)}
                onClick={() => (isPtr ? onTogglePinPointer(key) : undefined)}
                className={`font-mono-code flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11.5px] transition-colors ${
                  isPtr ? 'cursor-pointer' : ''
                }`}
                style={{
                  backgroundColor: isHighlighted
                    ? 'var(--accent-pointer-soft)'
                    : 'var(--bg-input)',
                  borderColor: isHighlighted
                    ? 'var(--accent-pointer)'
                    : isDangerVal
                      ? 'var(--accent-danger-border)'
                      : 'var(--border-subtle)',
                }}
              >
                <span
                  className="shrink-0 font-semibold"
                  style={{
                    color: isPtr ? 'var(--accent-pointer)' : 'var(--text-secondary)',
                  }}
                >
                  {key}
                </span>
                <span
                  className="truncate font-semibold"
                  title={val}
                  style={{
                    color: isDangerVal
                      ? 'var(--accent-danger)'
                      : isAddrVal
                        ? 'var(--accent-addr)'
                        : 'var(--text-primary)',
                  }}
                >
                  {val}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
