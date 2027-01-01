import { motion } from 'framer-motion';
import { Binary, X } from 'lucide-react';
import type { SnapshotNode } from '../engine';

interface NodeInspectorPopoverProps {
  node: SnapshotNode;
  nextNode: SnapshotNode | undefined;
  pointingPointers: string[];
  onClose: () => void;
}

const STATUS_LABELS: Record<SnapshotNode['status'], { label: string; colorVar: string }> = {
  normal: { label: '正常在链 (In-Chain)', colorVar: 'var(--text-secondary)' },
  active: { label: '当前聚焦 (Active)', colorVar: 'var(--accent-pointer)' },
  visiting: { label: '指针扫描中 (Visiting)', colorVar: 'var(--accent-visiting)' },
  new: { label: '新分配堆结点 (malloc)', colorVar: 'var(--accent-pointer)' },
  completed: { label: '已完成 (Done)', colorVar: 'var(--accent-completed)' },
  deleting: { label: '待释放 / 异常状态', colorVar: 'var(--accent-danger)' },
  leaked: { label: '断链内存泄漏 (Memory Leak)', colorVar: 'var(--accent-danger)' },
  unbalanced: { label: '失衡状态 (|BF| >= 2)', colorVar: 'var(--accent-danger)' },
  rotating: { label: '旋转平衡中 (Rotating)', colorVar: 'var(--accent-pointer)' },
};

export function NodeInspectorPopover({
  node,
  nextNode,
  pointingPointers,
  onClose,
}: NodeInspectorPopoverProps) {
  const statusInfo = STATUS_LABELS[node.status];
  const isSelfLoop = node.nextId === node.id;
  const nextAddressDisplay = isSelfLoop
    ? `${node.address} (⚠ 自环指向自身!)`
    : nextNode
      ? nextNode.address
      : 'NULL (0x0000)';

  return (
    <motion.aside
      id="node-struct-inspector"
      aria-label="结点结构体内存切片浮窗"
      initial={{ opacity: 0, y: 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.96 }}
      transition={{ duration: 0.16 }}
      className="floating-glass absolute right-3 bottom-32 z-30 w-80 max-w-[calc(100%-1.5rem)] rounded-2xl p-4"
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
              struct LNode 内存切片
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
          id="btn-close-inspector"
          type="button"
          onClick={onClose}
          aria-label="关闭结构体切片浮窗"
          className="flex h-11 w-11 -mt-2 -mr-2 items-center justify-center rounded-lg transition-colors cursor-pointer"
          style={{ color: 'var(--text-muted)' }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Memory Layout Box */}
      <div
        className="font-mono-code space-y-2 rounded-xl border p-3 text-xs"
        style={{
          backgroundColor: 'var(--bg-input)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: 'var(--text-muted)' }}>addr (首地址)</span>
          <span className="font-semibold" style={{ color: 'var(--accent-addr)' }}>
            {node.address}
          </span>
        </div>
        <div
          className="h-px w-full"
          style={{ backgroundColor: 'var(--border-subtle)' }}
        />
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: 'var(--text-muted)' }}>ElemType data</span>
          <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
            {node.isHead ? '∅ (头结点不存数据)' : String(node.data)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: 'var(--text-muted)' }}>LNode *next</span>
          <span
            className="font-semibold text-right"
            style={{
              color: isSelfLoop
                ? 'var(--accent-danger)'
                : nextNode
                  ? 'var(--accent-pointer)'
                  : 'var(--text-muted)',
            }}
          >
            {nextAddressDisplay}
          </span>
        </div>
        <div
          className="h-px w-full"
          style={{ backgroundColor: 'var(--border-subtle)' }}
        />
        <div className="flex items-center justify-between gap-2">
          <span style={{ color: 'var(--text-muted)' }}>状态标记</span>
          <span className="font-sans text-[11px] font-semibold" style={{ color: statusInfo.colorVar }}>
            {statusInfo.label}
          </span>
        </div>
        {pointingPointers.length > 0 && (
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
        )}
      </div>

      <p className="mt-2.5 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        提示：在 64 位系统下 <code className="font-mono-code">sizeof(LNode)</code> 通常因内存对齐为 16 字节（4B int + 4B padding + 8B 指针）。
      </p>
    </motion.aside>
  );
}
