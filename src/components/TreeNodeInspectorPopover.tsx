import { motion } from 'framer-motion';
import { Binary, X } from 'lucide-react';
import type { SnapshotNode } from '../engine';

interface TreeNodeInspectorPopoverProps {
  node: SnapshotNode;
  leftNode?: SnapshotNode;
  rightNode?: SnapshotNode;
  pointingPointers: string[];
  isAvl: boolean;
  onClose: () => void;
}

export function TreeNodeInspectorPopover({
  node,
  leftNode,
  rightNode,
  pointingPointers,
  isAvl,
  onClose,
}: TreeNodeInspectorPopoverProps) {
  const isUnbalanced = typeof node.bf === 'number' && Math.abs(node.bf) >= 2;

  return (
    <motion.aside
      id="tree-struct-inspector"
      aria-label="树结点结构体内存切片浮窗"
      initial={{ opacity: 0, y: 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.96 }}
      transition={{ duration: 0.16 }}
      className="floating-glass absolute right-3 bottom-[136px] z-30 w-80 max-w-[calc(100%-1.5rem)] rounded-2xl p-4"
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg border"
            style={{
              backgroundColor: 'var(--accent-addr-bg)',
              borderColor: 'var(--accent-addr-border)',
              color: 'var(--accent-addr)',
            }}
          >
            <Binary size={16} />
          </div>
          <div>
            <h3 className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              {isAvl ? 'struct AVLNode 内存切片' : 'struct BiTNode 内存切片'}
            </h3>
            <p
              className="font-mono-code text-[11px] font-semibold"
              style={{ color: 'var(--accent-addr)' }}
            >
              addr = {node.address}
            </p>
          </div>
        </div>
        <button
          id="btn-close-tree-inspector"
          type="button"
          onClick={onClose}
          aria-label="关闭结构体切片浮窗"
          className="flex h-11 w-11 -mt-2 -mr-2 items-center justify-center rounded-lg transition-colors cursor-pointer"
          style={{ color: 'var(--text-muted)' }}
        >
          <X size={16} />
        </button>
      </div>

      <div
        className="font-mono-code space-y-2 rounded-xl border p-3 text-xs"
        style={{
          backgroundColor: 'var(--bg-input)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: 'var(--text-muted)' }}>addr</span>
          <span className="font-semibold" style={{ color: 'var(--accent-addr)' }}>
            {node.address}
          </span>
        </div>
        <div className="h-px w-full" style={{ backgroundColor: 'var(--border-subtle)' }} />
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: 'var(--text-muted)' }}>{isAvl ? 'int key' : 'ElemType data'}</span>
          <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
            {String(node.data)}
          </span>
        </div>
        {isAvl && (
          <>
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--text-muted)' }}>int height</span>
              <span className="font-semibold" style={{ color: 'var(--accent-pointer)' }}>
                {node.height ?? 1}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--text-muted)' }}>BF = h(L) - h(R)</span>
              <span
                className="font-bold"
                style={{
                  color: isUnbalanced ? 'var(--accent-danger)' : 'var(--accent-completed)',
                }}
              >
                {typeof node.bf === 'number' && node.bf > 0 ? `+${node.bf}` : String(node.bf ?? 0)}
                {isUnbalanced ? ' (失衡!)' : ' (平衡)'}
              </span>
            </div>
          </>
        )}
        <div className="h-px w-full" style={{ backgroundColor: 'var(--border-subtle)' }} />
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: 'var(--text-muted)' }}>*lchild</span>
          <span
            className="font-semibold"
            style={{ color: leftNode ? 'var(--accent-pointer)' : 'var(--text-muted)' }}
          >
            {leftNode ? `${leftNode.address} (${leftNode.data})` : 'NULL'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: 'var(--text-muted)' }}>*rchild</span>
          <span
            className="font-semibold"
            style={{ color: rightNode ? 'var(--accent-pointer)' : 'var(--text-muted)' }}
          >
            {rightNode ? `${rightNode.address} (${rightNode.data})` : 'NULL'}
          </span>
        </div>
        {pointingPointers.length > 0 && (
          <>
            <div className="h-px w-full" style={{ backgroundColor: 'var(--border-subtle)' }} />
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--text-muted)' }}>指向此处的指针</span>
              <div className="flex flex-wrap justify-end gap-1">
                {pointingPointers.map((ptr) => (
                  <span
                    key={ptr}
                    className="rounded px-1.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--accent-pointer-soft)',
                      color: 'var(--accent-pointer)',
                    }}
                  >
                    {ptr}
                  </span>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </motion.aside>
  );
}
