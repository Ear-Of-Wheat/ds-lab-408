import {
  AddressAllocator,
  type BTreeNodeSnapshot,
  type BTreeOrder,
  type BTreeSnapshotState,
  type Snapshot,
  type SnapshotAlert,
  type SnapshotInput,
  type SnapshotQuiz,
} from '../../engine';
import type { BTreeParams } from './types';

interface BTNodeInternal {
  id: string;
  address: string;
  keys: number[];
  childIds: string[];
  parentId: string | null;
}

export const BTREE_KEY_W = 40;
export const BTREE_PTR_W = 14;
export const BTREE_NODE_H = 44;
const BTREE_H_GAP = 26;
const BTREE_Y_STEP = 112;

export function computeBTreeNodeWidth(order: BTreeOrder, keyCount: number): number {
  const slots = Math.max(order - 1, keyCount);
  return slots * BTREE_KEY_W + (slots + 1) * BTREE_PTR_W;
}

class BTreeSimulator {
  readonly order: BTreeOrder;
  readonly allocator = new AddressAllocator(0x4040);
  readonly nodeMap = new Map<string, BTNodeInternal>();
  rootId: string | null = null;
  private seq = 0;
  private quizSeq = 0;
  splitCount = 0;
  recording = true;
  readonly frames: SnapshotInput[] = [];
  readonly metrics = {
    pointerHops: 0,
    comparisons: 0,
    allocCount: 0,
    freeCount: 0,
  };

  constructor(order: BTreeOrder) {
    this.order = order;
  }

  createNode(keys: number[], parentId: string | null, childIds: string[] = []): BTNodeInternal {
    const node: BTNodeInternal = {
      id: `bt_node_${++this.seq}`,
      address: this.allocator.next(),
      keys: [...keys],
      childIds: [...childIds],
      parentId,
    };
    this.nodeMap.set(node.id, node);
    if (this.recording) {
      this.metrics.allocCount += 1;
    }
    return node;
  }

  /**
   * Dynamic subtree-width B-Tree layout guaranteed to prevent overlaps
   * across arbitrary orders (3 or 5) and tree heights.
   */
  private computeLayout(): {
    coords: Map<string, { x: number; y: number; width: number; depth: number }>;
    height: number;
  } {
    const coords = new Map<string, { x: number; y: number; width: number; depth: number }>();
    if (!this.rootId) return { coords, height: 0 };

    const subtreeWidths = new Map<string, number>();

    const measure = (id: string): number => {
      const node = this.nodeMap.get(id)!;
      const ownW = computeBTreeNodeWidth(this.order, node.keys.length);
      if (node.childIds.length === 0) {
        subtreeWidths.set(id, ownW);
        return ownW;
      }
      let childrenTotal = 0;
      for (const cid of node.childIds) {
        childrenTotal += measure(cid);
      }
      childrenTotal += (node.childIds.length - 1) * BTREE_H_GAP;
      const total = Math.max(ownW, childrenTotal);
      subtreeWidths.set(id, total);
      return total;
    };

    measure(this.rootId);

    let maxDepth = 0;
    const place = (id: string, centerX: number, depth: number) => {
      maxDepth = Math.max(maxDepth, depth);
      const node = this.nodeMap.get(id)!;
      const ownW = computeBTreeNodeWidth(this.order, node.keys.length);
      coords.set(id, {
        x: Math.round(centerX),
        y: Math.round(78 + depth * BTREE_Y_STEP),
        width: ownW,
        depth,
      });

      if (node.childIds.length === 0) return;

      let childrenSpan = (node.childIds.length - 1) * BTREE_H_GAP;
      for (const cid of node.childIds) {
        childrenSpan += subtreeWidths.get(cid)!;
      }
      let cursorX = centerX - childrenSpan / 2;
      for (const cid of node.childIds) {
        const cw = subtreeWidths.get(cid)!;
        place(cid, cursorX + cw / 2, depth + 1);
        cursorX += cw + BTREE_H_GAP;
      }
    };

    place(this.rootId, 460, 0);
    return { coords, height: maxDepth + 1 };
  }

  private countTotalKeys(): number {
    let total = 0;
    for (const n of this.nodeMap.values()) {
      total += n.keys.length;
    }
    return total;
  }

  pushFrame(opts: {
    activeLine: number;
    statusMap?: Record<string, BTreeNodeSnapshot['status']>;
    highlightKeys?: Record<string, number>;
    promoteKeys?: Record<string, number>;
    activeKey?: number;
    promotingKey?: number;
    variables?: Record<string, string>;
    narration: string;
    quiz?: SnapshotQuiz;
    alert?: SnapshotAlert;
  }): void {
    if (!this.recording) return;

    const { coords, height } = this.computeLayout();
    const nodes: BTreeNodeSnapshot[] = [];

    for (const [id, layout] of coords.entries()) {
      const n = this.nodeMap.get(id)!;
      const status: BTreeNodeSnapshot['status'] =
        opts.statusMap?.[id] ?? (n.keys.length >= this.order ? 'overflow' : 'normal');
      nodes.push({
        id: n.id,
        address: n.address,
        keys: [...n.keys],
        childIds: [...n.childIds],
        parentId: n.parentId,
        isLeaf: n.childIds.length === 0,
        x: layout.x,
        y: layout.y,
        width: layout.width,
        depth: layout.depth,
        status,
        highlightKeyIndex: opts.highlightKeys?.[id],
        promoteKeyIndex: opts.promoteKeys?.[id],
      });
    }

    const state: BTreeSnapshotState = {
      order: this.order,
      rootId: this.rootId,
      nodes,
      height,
      totalKeys: this.countTotalKeys(),
      splitCount: this.splitCount,
      activeKey: opts.activeKey,
      promotingKey: opts.promotingKey,
    };

    this.frames.push({
      structureType: 'b-tree',
      nodes: [],
      pointers: [],
      brokenEdges: [],
      activeLine: opts.activeLine,
      variables: {
        阶数m: String(this.order),
        树高h: String(height),
        总关键字: String(state.totalKeys),
        分裂次数: String(this.splitCount),
        ...opts.variables,
      },
      narration: opts.narration,
      metrics: { ...this.metrics },
      quiz: opts.quiz,
      alert: opts.alert,
      bTreeState: state,
    });
  }

  insertKey(key: number): void {
    if (!this.rootId) {
      const root = this.createNode([key], null);
      this.rootId = root.id;
      this.pushFrame({
        activeLine: 14,
        statusMap: { [root.id]: 'new' },
        highlightKeys: { [root.id]: 0 },
        activeKey: key,
        variables: { 插入k: String(key), 根节点: root.address },
        narration: `空树插入关键字 ${key}，创建初始根节点（${root.address}）。`,
      });
      return;
    }

    // Step 1: Descend from root to target leaf
    let curId = this.rootId;
    while (true) {
      const cur = this.nodeMap.get(curId)!;
      let idx = 0;
      while (idx < cur.keys.length && key > cur.keys[idx]) {
        if (this.recording) this.metrics.comparisons += 1;
        idx += 1;
      }
      if (idx < cur.keys.length) {
        if (this.recording) this.metrics.comparisons += 1;
        if (cur.keys[idx] === key) {
          this.pushFrame({
            activeLine: 15,
            statusMap: { [cur.id]: 'active' },
            highlightKeys: { [cur.id]: idx },
            activeKey: key,
            variables: { 插入k: String(key), 当前节点: cur.address },
            narration: `关键字 ${key} 已存在于节点 ${cur.address} 中，跳过重复插入。`,
          });
          return;
        }
      }

      if (cur.childIds.length === 0) {
        // Reached leaf!
        break;
      }

      const nextChildId = cur.childIds[idx];
      if (this.recording) this.metrics.pointerHops += 1;
      this.pushFrame({
        activeLine: 15,
        statusMap: { [cur.id]: 'visiting', [nextChildId]: 'active' },
        activeKey: key,
        variables: { 插入k: String(key), 下探分支: `ptr[${idx}]` },
        narration: `节点 [${cur.keys.join(', ')}] 为非叶节点，按大小沿第 ${idx} 号子树指针向下寻找叶子节点。`,
      });
      curId = nextChildId;
    }

    // Step 2: Insert key in sorted order inside leaf
    const leaf = this.nodeMap.get(curId)!;
    let insertIdx = 0;
    while (insertIdx < leaf.keys.length && leaf.keys[insertIdx] < key) {
      insertIdx += 1;
    }
    leaf.keys.splice(insertIdx, 0, key);

    this.pushFrame({
      activeLine: 16,
      statusMap: { [leaf.id]: leaf.keys.length >= this.order ? 'overflow' : 'active' },
      highlightKeys: { [leaf.id]: insertIdx },
      activeKey: key,
      variables: { 插入k: String(key), 目标叶子: leaf.address, 'p->n': String(leaf.keys.length) },
      narration: `将关键字 ${key} 有序插入叶子节点（${leaf.address}），当前该节点关键字数 n = ${leaf.keys.length}（上限 ${this.order - 1}）。`,
    });

    // Step 3: Check overflow & split upward iteratively
    let checkId: string | null = leaf.id;
    while (checkId) {
      const node: BTNodeInternal = this.nodeMap.get(checkId)!;
      if (node.keys.length < this.order) {
        break;
      }

      const midIdx = Math.ceil(this.order / 2) - 1; // 1 for m=3, 2 for m=5
      const upKey = node.keys[midIdx];

      // 408 Self-Quiz Checkpoint on overflow frame!
      const quiz: SnapshotQuiz = {
        id: `btree-quiz-${++this.quizSeq}-${node.id}-${upKey}`,
        kind: 'btree-split-promote',
        prompt: `当前节点 [${node.keys.join(', ')}] 关键字数达到 m = ${this.order} 发生溢出！哪个关键字将上移到父节点？`,
        options: node.keys.map((k) => String(k)),
        correctAnswer: String(upKey),
        explanation: `按 408 规范，${this.order} 阶 B 树节点溢出时取第 ⌈${this.order}/2⌉ = ${midIdx + 1} 个关键字「${upKey}」上移至父节点，左侧 [${node.keys.slice(0, midIdx).join(', ')}] 与右侧 [${node.keys.slice(midIdx + 1).join(', ')}] 裂为两个新节点！`,
      };

      this.pushFrame({
        activeLine: 2,
        statusMap: { [node.id]: 'overflow' },
        promoteKeys: { [node.id]: midIdx },
        activeKey: key,
        promotingKey: upKey,
        variables: {
          溢出节点: node.address,
          'p->n': `${node.keys.length} (== m 溢出!)`,
          '⌈m/2⌉上移': String(upKey),
        },
        quiz,
        alert: {
          type: 'warning',
          title: `节点溢出（n = ${node.keys.length} == m），即将分裂！`,
          message: `节点 [${node.keys.join(', ')}] 超过上限 ${this.order - 1}，第 ⌈m/2⌉ 个关键字 ${upKey} 将上移并一分为二。`,
        },
        narration: `⚠ 节点 [${node.keys.join(', ')}] 溢出！圈出第 ${midIdx + 1} 个中间关键字 ${upKey} 准备上移分裂！`,
      });

      // Perform split: left retains node.id, right is freshly allocated q
      const leftKeys = node.keys.slice(0, midIdx);
      const rightKeys = node.keys.slice(midIdx + 1);
      const hasChildren = node.childIds.length > 0;
      const leftChildren = hasChildren ? node.childIds.slice(0, midIdx + 1) : [];
      const rightChildren = hasChildren ? node.childIds.slice(midIdx + 1) : [];

      node.keys = leftKeys;
      node.childIds = leftChildren;

      const rightNode = this.createNode(rightKeys, node.parentId, rightChildren);
      for (const rCid of rightChildren) {
        const child = this.nodeMap.get(rCid);
        if (child) child.parentId = rightNode.id;
      }

      if (this.recording) {
        this.splitCount += 1;
        this.metrics.pointerHops += 2;
      }

      if (!node.parentId) {
        // Root split -> Tree grows taller by 1!
        const newRoot = this.createNode([upKey], null, [node.id, rightNode.id]);
        node.parentId = newRoot.id;
        rightNode.parentId = newRoot.id;
        this.rootId = newRoot.id;

        this.pushFrame({
          activeLine: 7,
          statusMap: {
            [newRoot.id]: 'new',
            [node.id]: 'active',
            [rightNode.id]: 'new',
          },
          highlightKeys: { [newRoot.id]: 0 },
          activeKey: key,
          promotingKey: upKey,
          variables: {
            新根节点: `${newRoot.address} [${upKey}]`,
            左裂节点: `[${leftKeys.join(', ')}]`,
            右裂节点: `[${rightKeys.join(', ')}]`,
          },
          narration: `🌱 根节点分裂长高！${upKey} 升为崭新根节点，左半 [${leftKeys.join(', ')}] 与右半 [${rightKeys.join(', ')}] 挂接为左右子树！`,
        });
        checkId = null;
      } else {
        const parent: BTNodeInternal = this.nodeMap.get(node.parentId)!;
        const childPos = parent.childIds.indexOf(node.id);
        parent.keys.splice(childPos, 0, upKey);
        parent.childIds.splice(childPos + 1, 0, rightNode.id);

        this.pushFrame({
          activeLine: 9,
          statusMap: {
            [parent.id]: parent.keys.length >= this.order ? 'overflow' : 'active',
            [node.id]: 'active',
            [rightNode.id]: 'new',
          },
          highlightKeys: { [parent.id]: childPos },
          activeKey: key,
          promotingKey: upKey,
          variables: {
            上移关键字: String(upKey),
            父节点: `[${parent.keys.join(', ')}]`,
            右裂节点q: rightNode.address,
          },
          narration:
            parent.keys.length >= this.order
              ? `关键字 ${upKey} 上移并入父节点后，父节点也达到 ${this.order} 个关键字，即将触发连续向上级联分裂！`
              : `分裂完成：${upKey} 上移并入父节点，左右节点 [${leftKeys.join(', ')}] 与 [${rightKeys.join(', ')}] 均满足 B 树规范。`,
        });
        checkId = parent.id;
      }
    }
  }
}

export function generateBTreeSnapshots(params: BTreeParams): SnapshotInput[] {
  const sim = new BTreeSimulator(params.order);

  if (params.mode === 'build') {
    sim.recording = true;
    sim.pushFrame({
      activeLine: 13,
      variables: { 待插序列: `[${params.sequence.join(', ')}]` },
      narration:
        params.sequence.length > 0
          ? `准备依次插入 [${params.sequence.join(', ')}] 构建 ${params.order} 阶 B 树（单节点最多 ${params.order - 1} 个关键字）。`
          : `序列为空，请选择 3 阶 / 5 阶考题预设或输入关键字序列。`,
    });

    for (const k of params.sequence) {
      sim.insertKey(k);
    }

    const doneMap: Record<string, BTreeNodeSnapshot['status']> = {};
    for (const id of sim.nodeMap.keys()) doneMap[id] = 'completed';

    sim.pushFrame({
      activeLine: 18,
      statusMap: doneMap,
      alert: {
        type: 'success',
        title: `${params.order} 阶 B 树构建完成`,
        message: `所有叶子处于同一层，共触发 ${sim.splitCount} 次溢出分裂，所有节点严格满足关键字数范围 [${Math.ceil(params.order / 2) - 1}, ${params.order - 1}]。`,
      },
      narration: `${params.order} 阶 B 树构建完毕！共经历 ${sim.splitCount} 次分裂，整棵树绝对平衡。`,
    });
    return sim.frames;
  }

  // Single insert into existing tree
  sim.recording = false;
  for (const k of params.sequence) {
    sim.insertKey(k);
  }
  sim.splitCount = 0;
  sim.recording = true;

  sim.pushFrame({
    activeLine: 13,
    activeKey: params.targetKey,
    variables: { 插入k: String(params.targetKey) },
    narration: `准备向当前 ${params.order} 阶 B 树插入单个关键字 k = ${params.targetKey}。`,
  });

  sim.insertKey(params.targetKey);

  const doneMap: Record<string, BTreeNodeSnapshot['status']> = {};
  for (const id of sim.nodeMap.keys()) doneMap[id] = 'completed';
  sim.pushFrame({
    activeLine: 18,
    statusMap: doneMap,
    alert: {
      type: 'success',
      title: `插入 ${params.targetKey} 完成`,
      message:
        sim.splitCount > 0
          ? `本次插入触发 ${sim.splitCount} 次分裂，整棵 ${params.order} 阶 B 树保持绝对平衡。`
          : `关键字 ${params.targetKey} 已直接落入叶子节点，未触发溢出分裂。`,
    },
    narration: `关键字 ${params.targetKey} 插入完成！`,
  });

  return sim.frames;
}

/**
 * Rigorous B-Tree invariant validator for Vitest unit tests.
 */
export function validateBTreeSnapshot(snapshot: Snapshot): {
  isValidOrder: boolean;
  keyCountsValid: boolean;
  childCountsValid: boolean;
  allLeavesSameDepth: boolean;
  inorderKeys: number[];
  leafDepths: number[];
} {
  const state = snapshot.bTreeState;
  if (!state || !state.rootId || state.nodes.length === 0) {
    return {
      isValidOrder: true,
      keyCountsValid: true,
      childCountsValid: true,
      allLeavesSameDepth: true,
      inorderKeys: [],
      leafDepths: [],
    };
  }

  const nodeMap = new Map(state.nodes.map((n) => [n.id, n]));
  const minKeys = Math.ceil(state.order / 2) - 1;
  const maxKeys = state.order - 1;

  const inorderKeys: number[] = [];
  const leafDepths: number[] = [];
  let keyCountsValid = true;
  let childCountsValid = true;

  const traverse = (id: string, depth: number) => {
    const node = nodeMap.get(id)!;
    const isRoot = id === state.rootId;

    // Key count check
    if (isRoot) {
      if (node.keys.length < 1 || node.keys.length > maxKeys) {
        keyCountsValid = false;
      }
    } else if (node.keys.length < minKeys || node.keys.length > maxKeys) {
      keyCountsValid = false;
    }

    // Child count & leaf depth check
    if (node.childIds.length === 0) {
      leafDepths.push(depth);
      for (const k of node.keys) inorderKeys.push(k);
    } else {
      if (node.childIds.length !== node.keys.length + 1) {
        childCountsValid = false;
      }
      for (let i = 0; i < node.keys.length; i++) {
        traverse(node.childIds[i], depth + 1);
        inorderKeys.push(node.keys[i]);
      }
      traverse(node.childIds[node.keys.length], depth + 1);
    }
  };

  traverse(state.rootId, 0);

  let isValidOrder = true;
  for (let i = 1; i < inorderKeys.length; i++) {
    if (inorderKeys[i] <= inorderKeys[i - 1]) {
      isValidOrder = false;
      break;
    }
  }

  const allLeavesSameDepth =
    leafDepths.length === 0 || leafDepths.every((d) => d === leafDepths[0]);

  return {
    isValidOrder,
    keyCountsValid,
    childCountsValid,
    allLeavesSameDepth,
    inorderKeys,
    leafDepths,
  };
}
