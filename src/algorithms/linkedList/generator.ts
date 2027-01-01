import {
  AddressAllocator,
  type BrokenEdge,
  type ComplexityMetrics,
  type HighlightedEdge,
  type NodeVisualStatus,
  type PointerTag,
  type Snapshot,
  type SnapshotAlert,
  type SnapshotInput,
  type SnapshotNode,
} from '../../engine';
import type { LinkedListParams } from './types';

interface MutableNode {
  id: string;
  address: string;
  data: string | number;
  nextId: string | null;
  status: NodeVisualStatus;
  isHead?: boolean;
  slot: number;
  row: number;
  tag?: string;
}

class LinkedListTraceBuilder {
  readonly frames: SnapshotInput[] = [];
  readonly allocator = new AddressAllocator(0x1040);
  nodes: MutableNode[] = [];
  metrics: {
    pointerHops: number;
    comparisons: number;
    allocCount: number;
    freeCount: number;
  } = {
    pointerHops: 0,
    comparisons: 0,
    allocCount: 0,
    freeCount: 0,
  };
  private nodeSeq = 0;

  createNode(
    data: string | number,
    options?: {
      isHead?: boolean;
      slot?: number;
      row?: number;
      status?: NodeVisualStatus;
      tag?: string;
      countAlloc?: boolean;
    },
  ): MutableNode {
    const id = options?.isHead ? 'head' : `n_${++this.nodeSeq}`;
    const node: MutableNode = {
      id,
      address: this.allocator.next(),
      data,
      nextId: null,
      status: options?.status ?? 'normal',
      isHead: options?.isHead,
      slot: options?.slot ?? this.nodes.length,
      row: options?.row ?? 0,
      tag: options?.tag,
    };
    this.nodes.push(node);
    if (options?.countAlloc) {
      this.metrics.allocCount += 1;
    }
    return node;
  }

  getNode(id: string | null): MutableNode | undefined {
    if (!id) return undefined;
    return this.nodes.find((n) => n.id === id);
  }

  addrOf(id: string | null): string {
    if (!id) return 'NULL';
    const node = this.getNode(id);
    return node ? node.address : 'NULL';
  }

  removeNode(id: string): void {
    this.nodes = this.nodes.filter((n) => n.id !== id);
  }

  resetStatuses(exceptLeaked = true): void {
    for (const node of this.nodes) {
      if (exceptLeaked && node.status === 'leaked') continue;
      node.status = 'normal';
      node.tag = node.isHead ? 'HEAD' : undefined;
    }
  }

  /**
   * Reassign sequential slots along the chain starting from headId,
   * keeping any floating/detached/leaked nodes out of collision.
   */
  layoutChain(headId: string | null, startSlot = 0): void {
    const visited = new Set<string>();
    let cur = headId;
    let slot = startSlot;
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      const node = this.getNode(cur);
      if (!node) break;
      node.slot = slot++;
      node.row = 0;
      cur = node.nextId;
    }
  }

  pushFrame(params: {
    activeLine: number;
    pointers: PointerTag[];
    variables: Record<string, string>;
    narration: string;
    brokenEdges?: BrokenEdge[];
    alert?: SnapshotAlert;
    highlightedEdge?: HighlightedEdge;
  }): void {
    const snapshotNodes: SnapshotNode[] = this.nodes.map((n) => ({
      id: n.id,
      address: n.address,
      data: n.data,
      nextId: n.nextId,
      status: n.status,
      isHead: n.isHead,
      slot: n.slot,
      row: n.row,
      tag: n.tag,
    }));

    const metricsCopy: ComplexityMetrics = {
      pointerHops: this.metrics.pointerHops,
      comparisons: this.metrics.comparisons,
      allocCount: this.metrics.allocCount,
      freeCount: this.metrics.freeCount,
    };

    this.frames.push({
      structureType: 'linked-list',
      nodes: snapshotNodes,
      pointers: params.pointers.map((p) => ({ ...p })),
      brokenEdges: params.brokenEdges ? params.brokenEdges.map((e) => ({ ...e })) : [],
      activeLine: params.activeLine,
      variables: { ...params.variables },
      narration: params.narration,
      metrics: metricsCopy,
      alert: params.alert ? { ...params.alert } : undefined,
      highlightedEdge: params.highlightedEdge ? { ...params.highlightedEdge } : undefined,
    });
  }
}

/**
 * Helper to build the initial linked list before running insert / delete / reverse.
 */
function seedInitialList(
  builder: LinkedListTraceBuilder,
  values: number[],
  withHeadNode: boolean,
): string | null {
  let headId: string | null = null;
  let prev: MutableNode | null = null;

  if (withHeadNode) {
    const head = builder.createNode('HEAD', {
      isHead: true,
      slot: 0,
      row: 0,
      tag: 'HEAD',
      countAlloc: false,
    });
    headId = head.id;
    prev = head;
  }

  for (let idx = 0; idx < values.length; idx++) {
    const node = builder.createNode(values[idx], {
      slot: withHeadNode ? idx + 1 : idx,
      row: 0,
      countAlloc: false,
    });
    if (!headId) {
      headId = node.id;
    }
    if (prev) {
      prev.nextId = node.id;
    }
    prev = node;
  }

  return headId;
}

function generateHeadInsert(values: number[], withHeadNode: boolean): SnapshotInput[] {
  const b = new LinkedListTraceBuilder();
  const arrPreview = `[${values.join(', ')}]`;
  let L: string | null = null;

  if (withHeadNode) {
    b.pushFrame({
      activeLine: 1,
      pointers: [{ name: 'L', targetId: null, role: 'head' }],
      variables: { L: 'NULL', n: String(values.length), arr: arrPreview },
      narration: `准备执行头插法建表（带头结点），待插入序列 ${arrPreview}，共 ${values.length} 个元素。`,
    });

    const head = b.createNode('HEAD', {
      isHead: true,
      slot: 0,
      row: 0,
      status: 'new',
      tag: 'HEAD',
      countAlloc: true,
    });
    L = head.id;

    b.pushFrame({
      activeLine: 2,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: head.address, n: String(values.length) },
      narration: `malloc 申请头结点（地址 ${head.address}），头指针 L 指向头结点。`,
    });

    head.status = 'active';
    head.nextId = null;
    b.pushFrame({
      activeLine: 3,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: head.address, 'L->next': 'NULL', n: String(values.length) },
      narration: '将 L->next 显式置为 NULL，防止脏指针（408 必写习惯！）。',
    });

    for (let i = 0; i < values.length; i++) {
      b.resetStatuses();
      b.metrics.comparisons += 1;
      b.pushFrame({
        activeLine: 4,
        pointers: [{ name: 'L', targetId: L, role: 'head' }],
        variables: { i: String(i), 'arr[i]': String(values[i]), L: b.addrOf(L) },
        narration: `第 ${i + 1} 轮循环：准备以头插法插入元素 arr[${i}] = ${values[i]}。`,
      });

      const s = b.createNode('?', {
        slot: 1,
        row: -1,
        status: 'new',
        tag: 'NEW',
        countAlloc: true,
      });

      b.pushFrame({
        activeLine: 5,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), L: b.addrOf(L), s: s.address },
        narration: `malloc 分配新结点 s（${s.address}），暂存于上方待挂载。`,
      });

      s.data = values[i];
      b.pushFrame({
        activeLine: 6,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), 's->data': String(values[i]), s: s.address },
        narration: `写入数据域：s->data = ${values[i]}。`,
      });

      const oldFirst = head.nextId;
      s.nextId = oldFirst;
      b.metrics.pointerHops += 1;

      b.pushFrame({
        activeLine: 7,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: {
          i: String(i),
          s: s.address,
          's->next': b.addrOf(oldFirst),
          'L->next': b.addrOf(oldFirst),
        },
        highlightedEdge: oldFirst ? { fromId: s.id, toId: oldFirst } : undefined,
        narration: oldFirst
          ? `① 先连后继：s->next = L->next（指向 ${b.addrOf(oldFirst)}），保护原首元结点不断链。`
          : '① 先连后继：当前表为空，s->next = L->next（置为 NULL）。',
      });

      const broken: BrokenEdge[] = oldFirst
        ? [{ id: `ghost-head-${i}`, fromId: head.id, toId: oldFirst, label: '原 L->next' }]
        : [];
      head.nextId = s.id;
      head.status = 'active';
      b.metrics.pointerHops += 1;

      b.pushFrame({
        activeLine: 8,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: {
          i: String(i),
          L: b.addrOf(L),
          'L->next': s.address,
          s: s.address,
        },
        brokenEdges: broken,
        highlightedEdge: { fromId: head.id, toId: s.id },
        narration: `② 再连前驱：L->next = s（${s.address}），新结点正式成为首元结点。`,
      });

      b.layoutChain(L);
      s.status = 'completed';
      s.tag = undefined;
    }

    b.metrics.comparisons += 1; // loop exit check
    b.resetStatuses();
    for (const n of b.nodes) {
      n.status = 'completed';
    }
    b.pushFrame({
      activeLine: 10,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: b.addrOf(L), n: String(values.length) },
      alert: {
        type: 'success',
        title: '头插法建表完成',
        message:
          values.length > 0
            ? `最终链表顺序为 [${[...values].reverse().join(' → ')}]，与输入顺序完全逆序。`
            : '输入数组为空，已建成带头结点的空单链表。',
      },
      narration: `返回头指针 L（${b.addrOf(L)}），头插法建表完成（注意结果与输入数组逆序）。`,
    });
  } else {
    // Without head node
    b.pushFrame({
      activeLine: 1,
      pointers: [{ name: 'L', targetId: null, role: 'head' }],
      variables: { L: 'NULL', n: String(values.length), arr: arrPreview },
      narration: `准备执行头插法建表（不带头结点），待插入序列 ${arrPreview}。`,
    });

    b.pushFrame({
      activeLine: 2,
      pointers: [{ name: 'L', targetId: null, role: 'head' }],
      variables: { L: 'NULL', n: String(values.length) },
      narration: '不带头结点时，空表直接令头指针 L = NULL。',
    });

    for (let i = 0; i < values.length; i++) {
      b.resetStatuses();
      b.metrics.comparisons += 1;
      b.pushFrame({
        activeLine: 3,
        pointers: [{ name: 'L', targetId: L, role: 'head' }],
        variables: { i: String(i), 'arr[i]': String(values[i]), L: b.addrOf(L) },
        narration: `第 ${i + 1} 轮循环：准备插入元素 arr[${i}] = ${values[i]}。`,
      });

      const s = b.createNode('?', {
        slot: 0,
        row: -1,
        status: 'new',
        tag: 'NEW',
        countAlloc: true,
      });

      b.pushFrame({
        activeLine: 4,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), L: b.addrOf(L), s: s.address },
        narration: `malloc 申请新结点 s（${s.address}）。`,
      });

      s.data = values[i];
      b.pushFrame({
        activeLine: 5,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), 's->data': String(values[i]), s: s.address },
        narration: `写入数据域：s->data = ${values[i]}。`,
      });

      const oldL = L;
      s.nextId = oldL;
      b.metrics.pointerHops += 1;
      b.pushFrame({
        activeLine: 6,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), s: s.address, 's->next': b.addrOf(oldL), L: b.addrOf(oldL) },
        highlightedEdge: oldL ? { fromId: s.id, toId: oldL } : undefined,
        narration: oldL
          ? `① s->next = L（${b.addrOf(oldL)}），新结点挂接原链表表头。`
          : '① 当前为空表，s->next = L（置为 NULL）。',
      });

      L = s.id;
      b.metrics.pointerHops += 1;
      b.pushFrame({
        activeLine: 7,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), L: s.address, s: s.address },
        narration: `② 更新头指针 L = s（${s.address}），不带头结点时每次头插都要改写 L。`,
      });

      b.layoutChain(L);
      s.tag = undefined;
    }

    b.metrics.comparisons += 1;
    b.resetStatuses();
    for (const n of b.nodes) {
      n.status = 'completed';
    }
    b.pushFrame({
      activeLine: 9,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: b.addrOf(L), n: String(values.length) },
      alert: {
        type: 'success',
        title: '头插法建表完成',
        message:
          values.length > 0
            ? `最终链表顺序为 [${[...values].reverse().join(' → ')}]，首元结点地址 ${b.addrOf(L)}。`
            : '输入数组为空，头指针 L 保持为 NULL。',
      },
      narration: `返回头指针 L（${b.addrOf(L)}），不带头结点头插法建表完成。`,
    });
  }

  return b.frames;
}

function generateTailInsert(values: number[], withHeadNode: boolean): SnapshotInput[] {
  const b = new LinkedListTraceBuilder();
  const arrPreview = `[${values.join(', ')}]`;
  let L: string | null = null;
  let r: string | null = null;

  if (withHeadNode) {
    b.pushFrame({
      activeLine: 1,
      pointers: [{ name: 'L', targetId: null, role: 'head' }],
      variables: { L: 'NULL', n: String(values.length), arr: arrPreview },
      narration: `准备执行尾插法建表（带头结点），待插入序列 ${arrPreview}。`,
    });

    const head = b.createNode('HEAD', {
      isHead: true,
      slot: 0,
      row: 0,
      status: 'new',
      tag: 'HEAD',
      countAlloc: true,
    });
    L = head.id;
    b.pushFrame({
      activeLine: 2,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: head.address, n: String(values.length) },
      narration: `malloc 申请头结点（${head.address}），L 指向头结点。`,
    });

    r = L;
    head.status = 'active';
    b.pushFrame({
      activeLine: 3,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'r', targetId: r, role: 'cursor' },
      ],
      variables: { L: head.address, r: head.address },
      narration: '初始化尾指针 r = L，后续始终让 r 跟踪链表的最后一个结点。',
    });

    for (let i = 0; i < values.length; i++) {
      b.resetStatuses();
      b.metrics.comparisons += 1;
      const tailNode = b.getNode(r)!;
      tailNode.status = 'active';

      b.pushFrame({
        activeLine: 4,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'r', targetId: r, role: 'cursor' },
        ],
        variables: { i: String(i), 'arr[i]': String(values[i]), r: tailNode.address },
        narration: `第 ${i + 1} 轮循环：准备在表尾挂接元素 arr[${i}] = ${values[i]}。`,
      });

      const s = b.createNode('?', {
        slot: i + 1,
        row: -1,
        status: 'new',
        tag: 'NEW',
        countAlloc: true,
      });

      b.pushFrame({
        activeLine: 5,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'r', targetId: r, role: 'cursor' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), r: tailNode.address, s: s.address },
        narration: `malloc 分配新结点 s（${s.address}）。`,
      });

      s.data = values[i];
      b.pushFrame({
        activeLine: 6,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'r', targetId: r, role: 'cursor' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), 's->data': String(values[i]), s: s.address },
        narration: `写入数据域：s->data = ${values[i]}。`,
      });

      tailNode.nextId = s.id;
      b.metrics.pointerHops += 1;
      b.pushFrame({
        activeLine: 7,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'r', targetId: r, role: 'cursor' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), r: tailNode.address, 'r->next': s.address },
        highlightedEdge: { fromId: tailNode.id, toId: s.id },
        narration: `将新结点接到表尾：r->next = s（${s.address}）。`,
      });

      r = s.id;
      s.row = 0;
      s.slot = i + 1;
      s.tag = undefined;
      tailNode.status = 'normal';
      s.status = 'active';
      b.metrics.pointerHops += 1;

      b.pushFrame({
        activeLine: 8,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'r', targetId: r, role: 'cursor' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), r: s.address, s: s.address },
        narration: `表尾指针 r 后移：r = s（${s.address}），保持 r 指向最新表尾。`,
      });
    }

    b.metrics.comparisons += 1;
    const finalTail = b.getNode(r)!;
    finalTail.nextId = null;
    b.pushFrame({
      activeLine: 10,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'r', targetId: r, role: 'cursor' },
      ],
      variables: { r: finalTail.address, 'r->next': 'NULL' },
      narration: '循环结束，务必执行 r->next = NULL 封闭链表尾部！',
    });

    b.resetStatuses();
    for (const n of b.nodes) {
      n.status = 'completed';
    }
    b.pushFrame({
      activeLine: 11,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: b.addrOf(L), n: String(values.length) },
      alert: {
        type: 'success',
        title: '尾插法建表完成',
        message:
          values.length > 0
            ? `最终链表顺序为 [${values.join(' → ')}]，与输入数组完全一致。`
            : '输入数组为空，已建成带头结点的空单链表。',
      },
      narration: `返回头指针 L（${b.addrOf(L)}），尾插法建表完成。`,
    });
  } else {
    // Without head node
    b.pushFrame({
      activeLine: 1,
      pointers: [{ name: 'L', targetId: null, role: 'head' }],
      variables: { L: 'NULL', n: String(values.length), arr: arrPreview },
      narration: `准备执行尾插法建表（不带头结点），待插入序列 ${arrPreview}。`,
    });

    b.pushFrame({
      activeLine: 3,
      pointers: [
        { name: 'L', targetId: null, role: 'head' },
        { name: 'r', targetId: null, role: 'cursor' },
      ],
      variables: { L: 'NULL', r: 'NULL' },
      narration: '初始化 L = NULL、尾指针 r = NULL。不带头结点插入第 1 个元素时需判空。',
    });

    for (let i = 0; i < values.length; i++) {
      b.resetStatuses();
      b.metrics.comparisons += 1;
      const tailNode = b.getNode(r);
      if (tailNode) tailNode.status = 'active';

      b.pushFrame({
        activeLine: 4,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'r', targetId: r, role: 'cursor' },
        ],
        variables: { i: String(i), 'arr[i]': String(values[i]), L: b.addrOf(L), r: b.addrOf(r) },
        narration: `第 ${i + 1} 轮循环：准备插入元素 arr[${i}] = ${values[i]}。`,
      });

      const s = b.createNode('?', {
        slot: i,
        row: -1,
        status: 'new',
        tag: 'NEW',
        countAlloc: true,
      });

      b.pushFrame({
        activeLine: 5,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'r', targetId: r, role: 'cursor' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), s: s.address },
        narration: `malloc 申请新结点 s（${s.address}）。`,
      });

      s.data = values[i];
      s.nextId = null;
      b.pushFrame({
        activeLine: 7,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'r', targetId: r, role: 'cursor' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { i: String(i), 's->data': String(values[i]), 's->next': 'NULL' },
        narration: `初始化结点数据域 s->data = ${values[i]}，指针域 s->next = NULL。`,
      });

      b.metrics.comparisons += 1;
      if (L === null) {
        L = s.id;
        r = s.id;
        s.row = 0;
        s.slot = 0;
        s.tag = undefined;
        s.status = 'active';
        b.metrics.pointerHops += 1;

        b.pushFrame({
          activeLine: 8,
          pointers: [
            { name: 'L', targetId: L, role: 'head' },
            { name: 'r', targetId: r, role: 'cursor' },
            { name: 's', targetId: s.id, role: 'new' },
          ],
          variables: { i: String(i), L: s.address, r: s.address },
          narration: `当前为空表（L == NULL），令 L = s、r = s，${s.address} 成为首元兼表尾结点。`,
        });
      } else {
        const prevTail = b.getNode(r)!;
        prevTail.nextId = s.id;
        r = s.id;
        s.row = 0;
        s.slot = i;
        s.tag = undefined;
        prevTail.status = 'normal';
        s.status = 'active';
        b.metrics.pointerHops += 2;

        b.pushFrame({
          activeLine: 9,
          pointers: [
            { name: 'L', targetId: L, role: 'head' },
            { name: 'r', targetId: r, role: 'cursor' },
            { name: 's', targetId: s.id, role: 'new' },
          ],
          variables: { i: String(i), 'prev->next': s.address, r: s.address },
          highlightedEdge: { fromId: prevTail.id, toId: s.id },
          narration: `链表非空，执行 r->next = s 挂接表尾，再令 r = s 后移尾指针。`,
        });
      }
    }

    b.metrics.comparisons += 1;
    b.resetStatuses();
    for (const n of b.nodes) {
      n.status = 'completed';
    }
    b.pushFrame({
      activeLine: 11,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: b.addrOf(L), n: String(values.length) },
      alert: {
        type: 'success',
        title: '尾插法建表完成',
        message:
          values.length > 0
            ? `最终链表顺序为 [${values.join(' → ')}]，首元结点地址 ${b.addrOf(L)}。`
            : '输入数组为空，头指针 L 保持为 NULL。',
      },
      narration: `返回头指针 L（${b.addrOf(L)}），不带头结点尾插法建表完成。`,
    });
  }

  return b.frames;
}

function generateInsertByPos(
  values: number[],
  withHeadNode: boolean,
  position: number,
  insertValue: number,
  wrongOrder: boolean,
): SnapshotInput[] {
  const b = new LinkedListTraceBuilder();
  let L = seedInitialList(b, values, withHeadNode);

  b.pushFrame({
    activeLine: 1,
    pointers: [{ name: 'L', targetId: L, role: 'head' }],
    variables: { L: b.addrOf(L), i: String(position), e: String(insertValue) },
    narration: wrongOrder
      ? `【408 翻车现场演练】准备在位序 i = ${position} 处错误插入元素 e = ${insertValue}。`
      : `准备在第 i = ${position} 个位置插入新元素 e = ${insertValue}（${withHeadNode ? '带头结点' : '不带头结点'}）。`,
  });

  // Check i < 1
  b.metrics.comparisons += 1;
  if (position < 1) {
    b.pushFrame({
      activeLine: 2,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { i: String(position), e: String(insertValue), return: 'false' },
      alert: {
        type: 'error',
        title: '位序非法（i < 1）',
        message: `位序 i = ${position} 小于 1，插入操作被边界检查拦截，返回 false。`,
      },
      narration: `判断 i < 1 成立（${position} < 1），位序非法，直接返回 false。`,
    });
    return b.frames;
  }

  // Without head node special branch: i == 1
  if (!withHeadNode && position === 1) {
    b.metrics.comparisons += 1;
    b.pushFrame({
      activeLine: 3,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { i: '1', e: String(insertValue), L: b.addrOf(L) },
      narration: '不带头结点且 i == 1：进入表头特殊处理分支，需要直接修改头指针 L。',
    });

    const s = b.createNode('?', {
      slot: 0,
      row: -1,
      status: 'new',
      tag: 'NEW',
      countAlloc: true,
    });
    b.pushFrame({
      activeLine: 4,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 's', targetId: s.id, role: 'new' },
      ],
      variables: { i: '1', e: String(insertValue), L: b.addrOf(L), s: s.address },
      narration: `malloc 申请新结点 s（${s.address}）。`,
    });

    s.data = insertValue;
    b.pushFrame({
      activeLine: 5,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 's', targetId: s.id, role: 'new' },
      ],
      variables: { 's->data': String(insertValue), L: b.addrOf(L), s: s.address },
      narration: `写入数据域：s->data = ${insertValue}。`,
    });

    if (wrongOrder) {
      const oldL = L;
      L = s.id;
      b.metrics.pointerHops += 1;

      // Mark all previously reachable nodes as leaked
      const leakedIds: string[] = [];
      let walk = oldL;
      while (walk) {
        const node = b.getNode(walk);
        if (!node) break;
        node.status = 'leaked';
        node.tag = 'LEAK';
        leakedIds.push(node.address);
        walk = node.nextId;
      }

      const leakedMsg =
        leakedIds.length > 0
          ? `原链表 ${leakedIds.length} 个结点（${leakedIds.join(', ')}）失去头指针引用，彻底断链泄漏！`
          : '虽然原表为空，但下一步 s->next = L 将立刻引发自环死循环！';

      b.pushFrame({
        activeLine: 6,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { L: s.address, s: s.address, 原L地址: b.addrOf(oldL) },
        alert: {
          type: 'memory_leak',
          title: 'Memory Leak（内存泄漏 / 断链）',
          message: leakedMsg,
        },
        narration: `❌ 翻车第 1 步：先执行 L = s，直接覆盖了原头指针 L！${leakedMsg}`,
      });

      s.nextId = s.id; // Self-loop!
      s.status = 'deleting';
      s.tag = 'LOOP!';
      b.metrics.pointerHops += 1;

      b.pushFrame({
        activeLine: 7,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { L: s.address, s: s.address, 's->next': `${s.address} (自环!)` },
        highlightedEdge: { fromId: s.id, toId: s.id, isSelfLoop: true },
        alert: {
          type: 'memory_leak',
          title: 'Memory Leak（内存泄漏 / 断链）',
          message: `s->next = L 等价于 s->next = s，形成自环死循环！${leakedIds.length > 0 ? `且原有 ${leakedIds.length} 个结点发生内存泄漏不可达。` : ''}`,
        },
        narration: `❌ 翻车第 2 步：执行 s->next = L 时，L 早已指向 s 自身，导致 s->next 弯折回指自己形成死循环！`,
      });

      b.pushFrame({
        activeLine: 8,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 's', targetId: s.id, role: 'new' },
        ],
        variables: { L: s.address, 's->next': `${s.address} (死循环)`, 泄漏结点数: String(leakedIds.length) },
        highlightedEdge: { fromId: s.id, toId: s.id, isSelfLoop: true },
        alert: {
          type: 'memory_leak',
          title: 'Memory Leak（内存泄漏 / 断链）',
          message: `408 经典口诀：插结点务必「先连后继，再连前驱」，绝不可颠倒两行指针赋值顺序！`,
        },
        narration: '函数返回 true，但链表已彻底损坏（自环死循环 + 后续结点内存泄漏）。',
      });
      return b.frames;
    }

    // Correct i == 1 without head node
    const oldL = L;
    s.nextId = oldL;
    b.metrics.pointerHops += 1;
    b.pushFrame({
      activeLine: 6,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 's', targetId: s.id, role: 'new' },
      ],
      variables: { L: b.addrOf(oldL), s: s.address, 's->next': b.addrOf(oldL) },
      highlightedEdge: oldL ? { fromId: s.id, toId: oldL } : undefined,
      narration: oldL
        ? `① 先连后继：s->next = L（${b.addrOf(oldL)}），新结点指向原第 1 个结点。`
        : '① 先连后继：原链表为空，s->next = NULL。',
    });

    L = s.id;
    b.metrics.pointerHops += 1;
    b.pushFrame({
      activeLine: 7,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 's', targetId: s.id, role: 'new' },
      ],
      variables: { L: s.address, s: s.address },
      narration: `② 再更新头指针：L = s（${s.address}），完成表头插入。`,
    });

    b.layoutChain(L);
    b.resetStatuses();
    s.status = 'completed';
    b.pushFrame({
      activeLine: 8,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: b.addrOf(L), return: 'true' },
      alert: {
        type: 'success',
        title: '按位序插入成功',
        message: `已在第 1 位成功插入元素 ${insertValue}（不带头结点表头分支）。`,
      },
      narration: `返回 true，新结点 ${insertValue} 已成为新的首元结点。`,
    });
    return b.frames;
  }

  // Standard traversal to find (i - 1)-th node
  const lineInitP = withHeadNode ? 3 : 10;
  const lineInitJ = withHeadNode ? 4 : 11;
  const lineWhile = withHeadNode ? 5 : 12;
  const lineStepP = withHeadNode ? 6 : 13;
  const lineCheckNull = withHeadNode ? 9 : 16;
  const lineMalloc = withHeadNode ? 10 : 17;
  const lineSetData = withHeadNode ? 11 : 18;
  const lineLink1 = withHeadNode ? 12 : 19;
  const lineLink2 = withHeadNode ? 13 : 20;
  const lineReturn = withHeadNode ? 14 : 21;

  if (!withHeadNode) {
    b.metrics.comparisons += 1; // checked i == 1 was false
  }

  let p: string | null = L;
  let j = withHeadNode ? 0 : 1;

  const pNodeInit = b.getNode(p);
  if (pNodeInit) pNodeInit.status = 'visiting';

  b.pushFrame({
    activeLine: lineInitP,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
    ],
    variables: { L: b.addrOf(L), p: b.addrOf(p), i: String(position), j: String(j) },
    narration: withHeadNode
      ? `初始化工作指针 p = L（指向第 0 个头结点 ${b.addrOf(p)}），计数器 j = 0。`
      : `i > 1，初始化工作指针 p = L（指向第 1 个结点 ${b.addrOf(p)}），计数器 j = 1。`,
  });

  b.pushFrame({
    activeLine: lineInitJ,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
    ],
    variables: { p: b.addrOf(p), j: String(j), 'i-1': String(position - 1) },
    narration: `目标：将指针 p 移动到第 i - 1 = ${position - 1} 个前驱结点。`,
  });

  while (p !== null && j < position - 1) {
    b.metrics.comparisons += 1;
    b.pushFrame({
      activeLine: lineWhile,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
      ],
      variables: { p: b.addrOf(p), j: String(j), 'i-1': String(position - 1) },
      narration: `循环条件满足（p != NULL 且 j = ${j} < ${position - 1}），继续向后扫描。`,
    });

    const curNode = b.getNode(p)!;
    curNode.status = 'normal';
    p = curNode.nextId;
    j += 1;
    b.metrics.pointerHops += 1;

    const nextNode = b.getNode(p);
    if (nextNode) nextNode.status = 'visiting';

    b.pushFrame({
      activeLine: lineStepP,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
      ],
      variables: { p: b.addrOf(p), j: String(j), 'i-1': String(position - 1) },
      narration: p
        ? `指针后移：p = p->next（到达 ${b.addrOf(p)}），j 递增为 ${j}。`
        : `指针后移：p = p->next 变为 NULL（已超出链表末尾），j = ${j}。`,
    });
  }

  // Loop termination comparison
  b.metrics.comparisons += 1;
  b.pushFrame({
    activeLine: lineWhile,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
    ],
    variables: { p: b.addrOf(p), j: String(j), 'i-1': String(position - 1) },
    narration:
      p === null
        ? '循环终止：p 已为空指针 NULL。'
        : `循环终止：j == i - 1（${j}），已精准定位到第 ${position - 1} 个前驱结点 p（${b.addrOf(p)}）。`,
  });

  // Check p == NULL (out of bounds)
  b.metrics.comparisons += 1;
  if (p === null) {
    b.pushFrame({
      activeLine: lineCheckNull,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: null, role: 'cursor' },
      ],
      variables: { p: 'NULL', i: String(position), return: 'false' },
      alert: {
        type: 'error',
        title: '插入位序越界（p == NULL）',
        message: `链表当前长度为 ${values.length}，最大合法插入位序为 ${values.length + 1}，位序 i = ${position} 越界，返回 false。`,
      },
      narration: `p == NULL 成立，说明插入位序 i = ${position} 超出链表合法范围，返回 false。`,
    });
    return b.frames;
  }

  const pNode = b.getNode(p)!;
  pNode.status = 'active';
  b.pushFrame({
    activeLine: lineCheckNull,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
    ],
    variables: { p: pNode.address, 'p->next': b.addrOf(pNode.nextId), i: String(position) },
    narration: `校验 p != NULL 通过！即将在前驱结点 p（${pNode.address}）之后插入新结点。`,
  });

  // Malloc s
  const s = b.createNode('?', {
    slot: pNode.slot + 0.5,
    row: -1,
    status: 'new',
    tag: 'NEW',
    countAlloc: true,
  });

  b.pushFrame({
    activeLine: lineMalloc,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
      { name: 's', targetId: s.id, role: 'new' },
    ],
    variables: { p: pNode.address, s: s.address, e: String(insertValue) },
    narration: `malloc 为新结点 s 分配堆内存（地址 ${s.address}）。`,
  });

  s.data = insertValue;
  b.pushFrame({
    activeLine: lineSetData,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
      { name: 's', targetId: s.id, role: 'new' },
    ],
    variables: { p: pNode.address, s: s.address, 's->data': String(insertValue) },
    narration: `填充数据域：s->data = ${insertValue}。`,
  });

  const oldNext = pNode.nextId;

  if (wrongOrder) {
    // WRONG ORDER: Step 1 -> p->next = s (breaks chain & leaks tail!)
    const broken: BrokenEdge[] = oldNext
      ? [{ id: 'ghost-wrong-pnext', fromId: pNode.id, toId: oldNext, label: '断链残影' }]
      : [];
    pNode.nextId = s.id;
    b.metrics.pointerHops += 1;

    // Mark all unreachable nodes from oldNext as leaked
    const leakedAddrs: string[] = [];
    let walk = oldNext;
    while (walk) {
      const node = b.getNode(walk);
      if (!node) break;
      node.status = 'leaked';
      node.tag = 'LEAK';
      leakedAddrs.push(node.address);
      walk = node.nextId;
    }

    const leakSummary =
      leakedAddrs.length > 0
        ? `原 p->next 指向的 ${leakedAddrs.length} 个后续结点（${leakedAddrs.join(', ')}）瞬间失去引用，全部断链发生内存泄漏！`
        : '虽然原 p->next 为 NULL 暂无后续结点，但下一步 s->next = p->next 将立刻制造致命自环！';

    b.pushFrame({
      activeLine: lineLink1,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
        { name: 's', targetId: s.id, role: 'new' },
      ],
      variables: {
        p: pNode.address,
        'p->next': `${s.address} (已覆盖!)`,
        s: s.address,
        丢失地址: b.addrOf(oldNext),
      },
      brokenEdges: broken,
      highlightedEdge: { fromId: pNode.id, toId: s.id },
      alert: {
        type: 'memory_leak',
        title: 'Memory Leak（内存泄漏 / 断链）',
        message: leakSummary,
      },
      narration: `❌ 翻车现场！先执行了 p->next = s，原后继地址 ${b.addrOf(oldNext)} 被直接覆盖！${leakSummary}`,
    });

    // WRONG ORDER: Step 2 -> s->next = p->next (which is s itself!)
    s.nextId = s.id;
    s.status = 'deleting';
    s.tag = 'SELF-LOOP';
    b.metrics.pointerHops += 1;

    b.pushFrame({
      activeLine: lineLink2,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
        { name: 's', targetId: s.id, role: 'new' },
      ],
      variables: {
        p: pNode.address,
        'p->next': s.address,
        s: s.address,
        's->next': `${s.address} (自环死循环!)`,
      },
      brokenEdges: broken,
      highlightedEdge: { fromId: s.id, toId: s.id, isSelfLoop: true },
      alert: {
        type: 'memory_leak',
        title: 'Memory Leak（内存泄漏 / 断链）',
        message: `致命自环：此时 p->next 已经是 s，执行 s->next = p->next 导致 s->next 指向自己（${s.address}），遍历将陷入死循环！${leakedAddrs.length > 0 ? `且 ${leakedAddrs.length} 个后续结点永久内存泄漏。` : ''}`,
      },
      narration: `❌ 灾难爆发！执行 s->next = p->next 时，右值已是 s 自身，s 的 next 指针弯折回指自身形成死循环！`,
    });

    b.pushFrame({
      activeLine: lineReturn,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
        { name: 's', targetId: s.id, role: 'new' },
      ],
      variables: {
        return: 'true (危险!)',
        's->next': `${s.address} (自环)`,
        泄漏结点数: String(leakedAddrs.length),
      },
      brokenEdges: broken,
      highlightedEdge: { fromId: s.id, toId: s.id, isSelfLoop: true },
      alert: {
        type: 'memory_leak',
        title: 'Memory Leak（内存泄漏 / 断链）',
        message: '408 必考坑点总结：单链表插入必须先 s->next = p->next 保存后继，再 p->next = s！',
      },
      narration: '演示结束：请关闭“错误写法”开关对比正确顺序，牢记“先连后继、再连前驱”。',
    });

    return b.frames;
  }

  // CORRECT ORDER: Step 1 -> s->next = p->next
  s.nextId = oldNext;
  b.metrics.pointerHops += 1;
  b.pushFrame({
    activeLine: lineLink1,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
      { name: 's', targetId: s.id, role: 'new' },
    ],
    variables: {
      p: pNode.address,
      'p->next': b.addrOf(oldNext),
      s: s.address,
      's->next': b.addrOf(oldNext),
    },
    highlightedEdge: oldNext ? { fromId: s.id, toId: oldNext } : undefined,
    narration: oldNext
      ? `① 先连后继：s->next = p->next（${b.addrOf(oldNext)}），让新结点先抓住后续链条防止断链！`
      : '① 先连后继：p 是表尾结点，s->next = p->next（置为 NULL）。',
  });

  // CORRECT ORDER: Step 2 -> p->next = s
  const broken: BrokenEdge[] = oldNext
    ? [{ id: 'ghost-insert-pnext', fromId: pNode.id, toId: oldNext, label: '原 p->next' }]
    : [];
  pNode.nextId = s.id;
  b.metrics.pointerHops += 1;

  b.pushFrame({
    activeLine: lineLink2,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
      { name: 's', targetId: s.id, role: 'new' },
    ],
    variables: {
      p: pNode.address,
      'p->next': s.address,
      s: s.address,
      's->next': b.addrOf(oldNext),
    },
    brokenEdges: broken,
    highlightedEdge: { fromId: pNode.id, toId: s.id },
    narration: `② 再连前驱：p->next = s（${s.address}），原连线变为残影，新结点无缝接入链表！`,
  });

  b.layoutChain(L);
  b.resetStatuses();
  s.status = 'completed';
  b.pushFrame({
    activeLine: lineReturn,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
      { name: 's', targetId: s.id, role: 'new' },
    ],
    variables: { L: b.addrOf(L), s: s.address, return: 'true' },
    alert: {
      type: 'success',
      title: '按位序插入成功',
      message: `已在第 ${position} 位安全插入元素 ${insertValue}，链表指针连接完整无断链。`,
    },
    narration: `返回 true，结点 ${insertValue}（${s.address}）已归位至第 ${position} 位。`,
  });

  return b.frames;
}

function generateDeleteByPos(
  values: number[],
  withHeadNode: boolean,
  position: number,
): SnapshotInput[] {
  const b = new LinkedListTraceBuilder();
  let L = seedInitialList(b, values, withHeadNode);

  b.pushFrame({
    activeLine: 1,
    pointers: [{ name: 'L', targetId: L, role: 'head' }],
    variables: { L: b.addrOf(L), i: String(position), e: '未赋值' },
    narration: `准备删除第 i = ${position} 个位置的结点（${withHeadNode ? '带头结点' : '不带头结点'}）。`,
  });

  // Bounds check
  b.metrics.comparisons += 1;
  if (position < 1 || (!withHeadNode && L === null)) {
    b.pushFrame({
      activeLine: 2,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: b.addrOf(L), i: String(position), return: 'false' },
      alert: {
        type: 'error',
        title: position < 1 ? '删除位序非法（i < 1）' : '空表无法删除（L == NULL）',
        message:
          position < 1
            ? `位序 i = ${position} 小于 1，删除操作被拒绝，返回 false。`
            : '当前链表为空表，不存在可删除的结点，返回 false。',
      },
      narration:
        position < 1
          ? `判断 i < 1 成立，位序非法，返回 false。`
          : `不带头结点且 L == NULL，空表无可删结点，返回 false。`,
    });
    return b.frames;
  }

  // Without head node special case: i == 1
  if (!withHeadNode && position === 1) {
    b.metrics.comparisons += 1;
    const qNode = b.getNode(L)!;
    qNode.status = 'deleting';
    qNode.tag = 'DEL';

    b.pushFrame({
      activeLine: 4,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'q', targetId: qNode.id, role: 'target' },
      ],
      variables: { i: '1', L: qNode.address, q: qNode.address },
      narration: `不带头结点删除第 1 个结点：令临时指针 q = L（${qNode.address}）保存待删结点。`,
    });

    const deletedVal = qNode.data;
    b.pushFrame({
      activeLine: 5,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'q', targetId: qNode.id, role: 'target' },
      ],
      variables: { q: qNode.address, e: String(deletedVal) },
      narration: `通过引用参数带回被删元素值：e = q->data = ${deletedVal}。`,
    });

    const nextId = qNode.nextId;
    const broken: BrokenEdge[] = nextId
      ? [{ id: 'ghost-del-head', fromId: qNode.id, toId: nextId, label: '原 q->next' }]
      : [];
    L = nextId;
    qNode.row = 1;
    b.metrics.pointerHops += 1;

    b.pushFrame({
      activeLine: 6,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'q', targetId: qNode.id, role: 'target' },
      ],
      variables: { L: b.addrOf(L), q: qNode.address, e: String(deletedVal) },
      brokenEdges: broken,
      narration: `头指针 L 后移：L = q->next（${b.addrOf(L)}），将结点 q 从链表头部摘除。`,
    });

    const freedAddr = qNode.address;
    b.removeNode(qNode.id);
    b.metrics.freeCount += 1;
    b.layoutChain(L);

    b.pushFrame({
      activeLine: 7,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: b.addrOf(L), e: String(deletedVal), freed: freedAddr },
      narration: `执行 free(q)，释放堆内存 ${freedAddr}，防止内存泄漏！`,
    });

    b.resetStatuses();
    for (const n of b.nodes) n.status = 'completed';
    b.pushFrame({
      activeLine: 8,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: b.addrOf(L), e: String(deletedVal), return: 'true' },
      alert: {
        type: 'success',
        title: '按位序删除成功',
        message: `已删除第 1 个结点（值 e = ${deletedVal}，原地址 ${freedAddr}）并释放内存。`,
      },
      narration: `返回 true，删除完成，带回被删元素 e = ${deletedVal}。`,
    });
    return b.frames;
  }

  // Standard traversal
  const lineInitP = withHeadNode ? 3 : 10;
  const lineInitJ = withHeadNode ? 4 : 11;
  const lineWhile = withHeadNode ? 5 : 12;
  const lineStepP = withHeadNode ? 6 : 13;
  const lineCheckInvalid = withHeadNode ? 9 : 16;
  const lineReturnFalse = withHeadNode ? 10 : 17;
  const lineSetQ = withHeadNode ? 11 : 18;
  const lineSaveE = withHeadNode ? 12 : 19;
  const lineRelink = withHeadNode ? 13 : 20;
  const lineFree = withHeadNode ? 14 : 21;
  const lineReturnTrue = withHeadNode ? 15 : 22;

  if (!withHeadNode) {
    b.metrics.comparisons += 1; // i == 1 was false
  }

  let p: string | null = L;
  let j = withHeadNode ? 0 : 1;
  const pInitNode = b.getNode(p);
  if (pInitNode) pInitNode.status = 'visiting';

  b.pushFrame({
    activeLine: lineInitP,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
    ],
    variables: { L: b.addrOf(L), p: b.addrOf(p), i: String(position), j: String(j) },
    narration: withHeadNode
      ? `初始化 p = L（指向头结点），j = 0，准备寻找第 i - 1 = ${position - 1} 个前驱结点。`
      : `初始化 p = L（指向第 1 个结点），j = 1，准备寻找第 i - 1 = ${position - 1} 个前驱结点。`,
  });

  b.pushFrame({
    activeLine: lineInitJ,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
    ],
    variables: { p: b.addrOf(p), j: String(j), 'i-1': String(position - 1) },
    narration: `计数器 j = ${j}，开始扫描定位被删结点的直接前驱。`,
  });

  while (p !== null && j < position - 1) {
    b.metrics.comparisons += 1;
    b.pushFrame({
      activeLine: lineWhile,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
      ],
      variables: { p: b.addrOf(p), j: String(j), 'i-1': String(position - 1) },
      narration: `j = ${j} < ${position - 1} 且 p != NULL，指针继续后移。`,
    });

    const cur = b.getNode(p)!;
    cur.status = 'normal';
    p = cur.nextId;
    j += 1;
    b.metrics.pointerHops += 1;

    const next = b.getNode(p);
    if (next) next.status = 'visiting';

    b.pushFrame({
      activeLine: lineStepP,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
      ],
      variables: { p: b.addrOf(p), j: String(j), 'i-1': String(position - 1) },
      narration: p
        ? `p = p->next 移至 ${b.addrOf(p)}，j 变为 ${j}。`
        : `p = p->next 变为 NULL（已到表尾之后），j = ${j}。`,
    });
  }

  b.metrics.comparisons += 1;
  const pNode = b.getNode(p);
  b.metrics.comparisons += 1;

  if (!pNode || pNode.nextId === null) {
    b.pushFrame({
      activeLine: lineCheckInvalid,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
      ],
      variables: {
        p: b.addrOf(p),
        'p->next': pNode ? b.addrOf(pNode.nextId) : 'N/A',
        i: String(position),
      },
      narration:
        !pNode
          ? 'p == NULL，前驱结点不存在！'
          : 'p->next == NULL，说明第 i 个待删结点不存在（空表或位序越界）！',
    });

    b.pushFrame({
      activeLine: lineReturnFalse,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
      ],
      variables: { p: b.addrOf(p), i: String(position), return: 'false' },
      alert: {
        type: 'error',
        title: values.length === 0 ? '空表无法删除' : '删除位序越界',
        message:
          values.length === 0
            ? '当前链表没有任何数据结点（p->next == NULL），返回 false。'
            : `当前链表长度为 ${values.length}，位序 i = ${position} 不存在对应结点，返回 false。`,
      },
      narration: `删除失败，返回 false（408 重点：删除必须同时检查 p == NULL || p->next == NULL）。`,
    });
    return b.frames;
  }

  pNode.status = 'active';
  const qNode = b.getNode(pNode.nextId)!;
  qNode.status = 'deleting';
  qNode.tag = 'DEL';
  b.metrics.pointerHops += 1;

  b.pushFrame({
    activeLine: lineSetQ,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: pNode.id, role: 'cursor' },
      { name: 'q', targetId: qNode.id, role: 'target' },
    ],
    variables: { p: pNode.address, q: qNode.address, 'q->data': String(qNode.data) },
    narration: `用工作指针 q = p->next（${qNode.address}）锁定待删的第 ${position} 个结点。`,
  });

  const deletedVal = qNode.data;
  b.pushFrame({
    activeLine: lineSaveE,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: pNode.id, role: 'cursor' },
      { name: 'q', targetId: qNode.id, role: 'target' },
    ],
    variables: { p: pNode.address, q: qNode.address, e: String(deletedVal) },
    narration: `先备份数据域：e = q->data = ${deletedVal}，通过引用参数返回给调用者。`,
  });

  const afterQ = qNode.nextId;
  const broken: BrokenEdge[] = [
    { id: 'ghost-del-pnext', fromId: pNode.id, toId: qNode.id, label: '原 p->next' },
  ];
  pNode.nextId = afterQ;
  qNode.row = 1; // Float q downward to clearly show bypass curve
  b.metrics.pointerHops += 1;

  b.pushFrame({
    activeLine: lineRelink,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: pNode.id, role: 'cursor' },
      { name: 'q', targetId: qNode.id, role: 'target' },
    ],
    variables: {
      p: pNode.address,
      'p->next': b.addrOf(afterQ),
      q: qNode.address,
      e: String(deletedVal),
    },
    brokenEdges: broken,
    highlightedEdge: afterQ ? { fromId: pNode.id, toId: afterQ } : undefined,
    narration: afterQ
      ? `执行 p->next = q->next（${b.addrOf(afterQ)}），前驱直接跨过 q 连接后继，q 已被摘链！`
      : '执行 p->next = q->next（NULL），前驱成为新的表尾结点，q 已被摘链！',
  });

  const freedAddr = qNode.address;
  b.removeNode(qNode.id);
  b.metrics.freeCount += 1;
  b.layoutChain(L);

  b.pushFrame({
    activeLine: lineFree,
    pointers: [
      { name: 'L', targetId: L, role: 'head' },
      { name: 'p', targetId: pNode.id, role: 'cursor' },
    ],
    variables: { p: pNode.address, e: String(deletedVal), freed: freedAddr },
    narration: `调用 free(q) 归还地址 ${freedAddr} 的堆空间，避免悬空内存泄漏。`,
  });

  b.resetStatuses();
  for (const n of b.nodes) n.status = 'completed';
  b.pushFrame({
    activeLine: lineReturnTrue,
    pointers: [{ name: 'L', targetId: L, role: 'head' }],
    variables: { L: b.addrOf(L), e: String(deletedVal), return: 'true' },
    alert: {
      type: 'success',
      title: '按位序删除成功',
      message: `已成功删除第 ${position} 位元素 e = ${deletedVal}（释放地址 ${freedAddr}）。`,
    },
    narration: `返回 true，第 ${position} 个结点已彻底删除并释放。`,
  });

  return b.frames;
}

function generateReverse(values: number[], withHeadNode: boolean): SnapshotInput[] {
  const b = new LinkedListTraceBuilder();
  let L = seedInitialList(b, values, withHeadNode);

  if (withHeadNode) {
    const head = b.getNode(L)!;

    b.pushFrame({
      activeLine: 1,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: head.address, 结点数: String(values.length) },
      narration: `准备对带头结点单链表执行 O(1) 空间原地逆置（408 经典头插摘链法）。`,
    });

    let p: string | null = head.nextId;
    let r: string | null = null;
    if (p) {
      b.getNode(p)!.status = 'visiting';
    }
    b.metrics.pointerHops += 1;

    b.pushFrame({
      activeLine: 2,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
        { name: 'r', targetId: null, role: 'aux' },
      ],
      variables: { L: head.address, p: b.addrOf(p), r: '未初始化' },
      narration: p
        ? `令 p = L->next（指向首元结点 ${b.addrOf(p)}），准备逐个摘取结点头插回 L。`
        : '原链表为空表（L->next == NULL），p 直接为 NULL。',
    });

    const brokenInit: BrokenEdge[] = p
      ? [{ id: 'ghost-rev-init', fromId: head.id, toId: p, label: '断开原链表' }]
      : [];
    head.nextId = null;
    head.status = 'active';
    b.metrics.pointerHops += 1;

    b.pushFrame({
      activeLine: 3,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
        { name: 'r', targetId: null, role: 'aux' },
      ],
      variables: { L: head.address, 'L->next': 'NULL', p: b.addrOf(p) },
      brokenEdges: brokenInit,
      narration: '执行 L->next = NULL，把头结点与原链断开，当作一条崭新的空链表头。',
    });

    let iter = 0;
    while (p !== null) {
      iter += 1;
      b.metrics.comparisons += 1;
      const pNode = b.getNode(p)!;
      pNode.status = 'active';

      b.pushFrame({
        activeLine: 4,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'p', targetId: p, role: 'cursor' },
          { name: 'r', targetId: r, role: 'aux' },
        ],
        variables: { 轮次: String(iter), p: pNode.address, 'p->data': String(pNode.data) },
        narration: `p != NULL，第 ${iter} 轮：准备将结点 ${pNode.data}（${pNode.address}）头插到 L 之后。`,
      });

      r = pNode.nextId;
      if (r) b.getNode(r)!.status = 'visiting';
      b.metrics.pointerHops += 1;

      b.pushFrame({
        activeLine: 5,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'p', targetId: p, role: 'cursor' },
          { name: 'r', targetId: r, role: 'aux' },
        ],
        variables: { p: pNode.address, r: b.addrOf(r), 'L->next': b.addrOf(head.nextId) },
        narration: r
          ? `① 关键防断链：r = p->next（${b.addrOf(r)}），提前用 r 记住后面还没逆置的链条！`
          : '① r = p->next 为 NULL，当前 p 已经是原链表的最后一个结点。',
      });

      const oldPNext = pNode.nextId;
      const oldHeadNext = head.nextId;
      pNode.row = -1;
      pNode.slot = 1;
      pNode.nextId = oldHeadNext;
      b.metrics.pointerHops += 1;

      const brokenP: BrokenEdge[] = oldPNext
        ? [{ id: `ghost-rev-p-${iter}`, fromId: pNode.id, toId: oldPNext, label: '原 p->next' }]
        : [];

      b.pushFrame({
        activeLine: 6,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'p', targetId: p, role: 'cursor' },
          { name: 'r', targetId: r, role: 'aux' },
        ],
        variables: { p: pNode.address, 'p->next': b.addrOf(oldHeadNext), r: b.addrOf(r) },
        brokenEdges: brokenP,
        highlightedEdge: oldHeadNext ? { fromId: pNode.id, toId: oldHeadNext } : undefined,
        narration: oldHeadNext
          ? `② 头插第 1 步：p->next = L->next（${b.addrOf(oldHeadNext)}），接上已逆置部分。`
          : '② 头插第 1 步：p->next = L->next（NULL），它将在逆置完成后成为新表尾。',
      });

      const brokenL: BrokenEdge[] = oldHeadNext
        ? [{ id: `ghost-rev-l-${iter}`, fromId: head.id, toId: oldHeadNext, label: '原 L->next' }]
        : [];
      head.nextId = pNode.id;
      b.metrics.pointerHops += 1;

      b.pushFrame({
        activeLine: 7,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'p', targetId: p, role: 'cursor' },
          { name: 'r', targetId: r, role: 'aux' },
        ],
        variables: { L: head.address, 'L->next': pNode.address, r: b.addrOf(r) },
        brokenEdges: brokenL,
        highlightedEdge: { fromId: head.id, toId: pNode.id },
        narration: `③ 头插第 2 步：L->next = p（${pNode.address}），完成本结点头插。`,
      });

      // Reflow reversed prefix cleanly, then place remaining chain right after it
      b.layoutChain(L, 0);
      let remainingSlot = 1 + iter;
      let remCur = r;
      while (remCur) {
        const remNode = b.getNode(remCur);
        if (!remNode) break;
        remNode.slot = remainingSlot++;
        remNode.row = 0;
        remCur = remNode.nextId;
      }

      pNode.status = 'completed';
      p = r;
      b.metrics.pointerHops += 1;

      b.pushFrame({
        activeLine: 8,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'p', targetId: p, role: 'cursor' },
          { name: 'r', targetId: r, role: 'aux' },
        ],
        variables: { p: b.addrOf(p), r: b.addrOf(r), 'L->next': b.addrOf(head.nextId) },
        narration: p
          ? `④ p = r（${b.addrOf(p)}），继续处理剩余未逆置的结点。`
          : '④ p = r 变为 NULL，所有结点均已头插完毕！',
      });
    }

    b.metrics.comparisons += 1; // loop exit
    b.resetStatuses();
    for (const n of b.nodes) n.status = 'completed';
    b.pushFrame({
      activeLine: 10,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: head.address, 'L->next': b.addrOf(head.nextId) },
      alert: {
        type: 'success',
        title: '原地逆置完成',
        message:
          values.length > 0
            ? `逆置结果：[${[...values].reverse().join(' → ')}]，全程未调用 malloc，空间复杂度 O(1)。`
            : '空链表逆置仍为空链表。',
      },
      narration: `原地逆置完成！时间复杂度 O(n)，辅助空间复杂度 O(1)。`,
    });
  } else {
    // Without head node: 3-pointer in-place reversal (pre, cur, next)
    b.pushFrame({
      activeLine: 1,
      pointers: [{ name: 'L', targetId: L, role: 'head' }],
      variables: { L: b.addrOf(L), 结点数: String(values.length) },
      narration: '准备对不带头结点单链表执行三指针原地逆置（pre / cur / next）。',
    });

    let pre: string | null = null;
    let cur: string | null = L;
    let next: string | null = null;
    if (cur) b.getNode(cur)!.status = 'active';

    b.pushFrame({
      activeLine: 2,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'pre', targetId: pre, role: 'aux' },
        { name: 'cur', targetId: cur, role: 'cursor' },
        { name: 'next', targetId: next, role: 'new' },
      ],
      variables: { L: b.addrOf(L), pre: 'NULL', cur: b.addrOf(cur), next: '未初始化' },
      narration: '初始化 pre = NULL、cur = L，原地逐个翻转每个结点的 next 指向。',
    });

    let iter = 0;
    while (cur !== null) {
      iter += 1;
      b.metrics.comparisons += 1;
      const curNode = b.getNode(cur)!;
      curNode.status = 'active';

      b.pushFrame({
        activeLine: 3,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'pre', targetId: pre, role: 'aux' },
          { name: 'cur', targetId: cur, role: 'cursor' },
          { name: 'next', targetId: next, role: 'new' },
        ],
        variables: { 轮次: String(iter), pre: b.addrOf(pre), cur: curNode.address },
        narration: `第 ${iter} 轮：cur 指向结点 ${curNode.data}（${curNode.address}），准备翻转其指针。`,
      });

      next = curNode.nextId;
      if (next) b.getNode(next)!.status = 'visiting';
      b.metrics.pointerHops += 1;

      b.pushFrame({
        activeLine: 4,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'pre', targetId: pre, role: 'aux' },
          { name: 'cur', targetId: cur, role: 'cursor' },
          { name: 'next', targetId: next, role: 'new' },
        ],
        variables: { pre: b.addrOf(pre), cur: curNode.address, next: b.addrOf(next) },
        narration: next
          ? `① 暂存后继：next = cur->next（${b.addrOf(next)}），防止翻转 cur->next 后丢失后续结点。`
          : '① next = cur->next 为 NULL，当前 cur 已是原表最后一个结点。',
      });

      const oldNext = curNode.nextId;
      const broken: BrokenEdge[] = oldNext
        ? [{ id: `ghost-3ptr-${iter}`, fromId: curNode.id, toId: oldNext, label: '原 cur->next' }]
        : [];
      curNode.nextId = pre;
      b.metrics.pointerHops += 1;

      b.pushFrame({
        activeLine: 5,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'pre', targetId: pre, role: 'aux' },
          { name: 'cur', targetId: cur, role: 'cursor' },
          { name: 'next', targetId: next, role: 'new' },
        ],
        variables: { pre: b.addrOf(pre), cur: curNode.address, 'cur->next': b.addrOf(pre) },
        brokenEdges: broken,
        highlightedEdge: pre ? { fromId: curNode.id, toId: pre } : undefined,
        narration: pre
          ? `② 核心翻转：cur->next = pre（${b.addrOf(pre)}），箭头掉头指向前驱结点！`
          : '② 核心翻转：cur->next = pre（NULL），原首元结点将成为逆置后的新表尾。',
      });

      pre = cur;
      curNode.status = 'completed';
      b.metrics.pointerHops += 1;

      b.pushFrame({
        activeLine: 6,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'pre', targetId: pre, role: 'aux' },
          { name: 'cur', targetId: cur, role: 'cursor' },
          { name: 'next', targetId: next, role: 'new' },
        ],
        variables: { pre: b.addrOf(pre), cur: b.addrOf(cur), next: b.addrOf(next) },
        narration: `③ pre 前移：pre = cur（${b.addrOf(pre)}）。`,
      });

      cur = next;
      if (cur) b.getNode(cur)!.status = 'active';
      b.metrics.pointerHops += 1;

      b.pushFrame({
        activeLine: 7,
        pointers: [
          { name: 'L', targetId: L, role: 'head' },
          { name: 'pre', targetId: pre, role: 'aux' },
          { name: 'cur', targetId: cur, role: 'cursor' },
          { name: 'next', targetId: next, role: 'new' },
        ],
        variables: { pre: b.addrOf(pre), cur: b.addrOf(cur), next: b.addrOf(next) },
        narration: cur
          ? `④ cur 前移：cur = next（${b.addrOf(cur)}），进入下一结点翻转。`
          : '④ cur = next 变为 NULL，所有结点指针方向已翻转完毕。',
      });
    }

    b.metrics.comparisons += 1;
    L = pre;
    b.metrics.pointerHops += 1;
    b.resetStatuses();
    for (const n of b.nodes) n.status = 'completed';

    b.pushFrame({
      activeLine: 9,
      pointers: [
        { name: 'L', targetId: L, role: 'head' },
        { name: 'pre', targetId: pre, role: 'aux' },
      ],
      variables: { L: b.addrOf(L), pre: b.addrOf(pre) },
      alert: {
        type: 'success',
        title: '三指针原地逆置完成',
        message:
          values.length > 0
            ? `头指针 L 已更新为 ${b.addrOf(L)}，沿指针读取新序为 [${[...values].reverse().join(' → ')}]。`
            : '空链表逆置完成，L 仍为 NULL。',
      },
      narration: `更新头指针 L = pre（${b.addrOf(L)}），不带头结点三指针原地逆置完成！`,
    });
  }

  return b.frames;
}

/**
 * Master entry point: generates the complete immutable SnapshotInput[] sequence
 * for any Stage 1 singly linked list operation.
 */
export function generateLinkedListSnapshots(params: LinkedListParams): SnapshotInput[] {
  switch (params.operation) {
    case 'headInsert':
      return generateHeadInsert(params.initialValues, params.withHeadNode);
    case 'tailInsert':
      return generateTailInsert(params.initialValues, params.withHeadNode);
    case 'insertByPos':
      return generateInsertByPos(
        params.initialValues,
        params.withHeadNode,
        params.position,
        params.value,
        params.wrongOrder,
      );
    case 'deleteByPos':
      return generateDeleteByPos(params.initialValues, params.withHeadNode, params.position);
    case 'reverse':
      return generateReverse(params.initialValues, params.withHeadNode);
  }
}

/**
 * Traverses the linked list starting at pointer L in a given Snapshot.
 * Safely detects cycles (such as the 408 wrong-order self-loop) and unreachable leaked nodes.
 */
export function analyzeLinkedListSnapshot(
  snapshot: Snapshot,
  withHeadNode: boolean,
): {
  values: (string | number)[];
  hasCycle: boolean;
  selfLoopNodeIds: string[];
  leakedNodeIds: string[];
  reachableNodeIds: string[];
} {
  const nodeMap = new Map(snapshot.nodes.map((n) => [n.id, n]));
  const ptrL = snapshot.pointers.find((p) => p.name === 'L');
  const reachable = new Set<string>();
  const reachableOrdered: string[] = [];
  const values: (string | number)[] = [];
  let hasCycle = false;

  let curId = ptrL?.targetId ?? null;
  while (curId !== null) {
    if (reachable.has(curId)) {
      hasCycle = true;
      break;
    }
    const node = nodeMap.get(curId);
    if (!node) break;
    reachable.add(curId);
    reachableOrdered.push(curId);
    if (!(withHeadNode && node.isHead)) {
      values.push(node.data);
    }
    curId = node.nextId;
  }

  const selfLoopNodeIds = snapshot.nodes
    .filter((n) => n.nextId === n.id)
    .map((n) => n.id);

  const leakedNodeIds = snapshot.nodes
    .filter((n) => n.status === 'leaked')
    .map((n) => n.id);

  return {
    values,
    hasCycle,
    selfLoopNodeIds,
    leakedNodeIds,
    reachableNodeIds: reachableOrdered,
  };
}
