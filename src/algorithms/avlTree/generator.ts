import {
  AddressAllocator,
  type HighlightedEdge,
  type ImbalanceKind,
  type NodeVisualStatus,
  type PointerTag,
  type Snapshot,
  type SnapshotAlert,
  type SnapshotInput,
  type SnapshotNode,
  type SnapshotQuiz,
  type UnbalancedSubtreeHighlight,
} from '../../engine';
import { computeBinaryTreeLayout } from '../treeLayout';
import {
  AVL_QUIZ_OPTIONS,
  imbalanceKindToQuizOption,
  type AvlParams,
} from './types';

interface AvlNodeInternal {
  id: string;
  address: string;
  key: number;
  leftId: string | null;
  rightId: string | null;
  parentId: string | null;
  height: number;
  bf: number;
}

class AvlSimulator {
  readonly allocator = new AddressAllocator(0x3040);
  readonly nodeMap = new Map<string, AvlNodeInternal>();
  rootId: string | null = null;
  private seq = 0;
  readonly frames: SnapshotInput[] = [];
  readonly metrics = {
    pointerHops: 0,
    comparisons: 0,
    allocCount: 0,
    freeCount: 0,
  };
  recording = true;
  rotationLog: ImbalanceKind[] = [];
  private quizSeq = 0;

  getNode(id: string | null): AvlNodeInternal | undefined {
    return id ? this.nodeMap.get(id) : undefined;
  }

  addrOf(id: string | null): string {
    const n = this.getNode(id);
    return n ? `${n.address} (${n.key})` : 'NULL';
  }

  createNode(key: number, parentId: string | null): AvlNodeInternal {
    const node: AvlNodeInternal = {
      id: `avl_${++this.seq}`,
      address: this.allocator.next(),
      key,
      leftId: null,
      rightId: null,
      parentId,
      height: 1,
      bf: 0,
    };
    this.nodeMap.set(node.id, node);
    if (this.recording) {
      this.metrics.allocCount += 1;
    }
    return node;
  }

  heightOf(id: string | null): number {
    return id ? (this.nodeMap.get(id)?.height ?? 0) : 0;
  }

  recalcNode(id: string): void {
    const n = this.nodeMap.get(id);
    if (!n) return;
    const hl = this.heightOf(n.leftId);
    const hr = this.heightOf(n.rightId);
    n.height = 1 + Math.max(hl, hr);
    n.bf = hl - hr;
  }

  recalcAll(id: string | null): void {
    if (!id) return;
    const n = this.nodeMap.get(id);
    if (!n) return;
    this.recalcAll(n.leftId);
    this.recalcAll(n.rightId);
    this.recalcNode(id);
  }

  collectSubtreeIds(id: string | null): string[] {
    if (!id) return [];
    const out: string[] = [];
    const walk = (cur: string | null) => {
      if (!cur) return;
      const n = this.nodeMap.get(cur);
      if (!n) return;
      out.push(cur);
      walk(n.leftId);
      walk(n.rightId);
    };
    walk(id);
    return out;
  }

  /** Replace a child link on parent (or update rootId if parent is null) */
  replaceChild(parentId: string | null, oldChildId: string, newChildId: string | null): void {
    if (newChildId) {
      const child = this.nodeMap.get(newChildId);
      if (child) child.parentId = parentId;
    }
    if (!parentId) {
      this.rootId = newChildId;
      return;
    }
    const parent = this.nodeMap.get(parentId);
    if (!parent) return;
    if (parent.leftId === oldChildId) {
      parent.leftId = newChildId;
    } else if (parent.rightId === oldChildId) {
      parent.rightId = newChildId;
    }
  }

  /** Performs structural Right Rotation around pivotId and returns new subtree root id */
  rotateRightStruct(pivotId: string): {
    newRootId: string;
    adoptedId: string | null;
  } {
    const T = this.nodeMap.get(pivotId)!;
    const p = this.nodeMap.get(T.leftId!)!;
    const adoptedId = p.rightId;
    const parentId = T.parentId;

    T.leftId = adoptedId;
    if (adoptedId) {
      this.nodeMap.get(adoptedId)!.parentId = T.id;
    }
    p.rightId = T.id;
    T.parentId = p.id;
    this.replaceChild(parentId, T.id, p.id);

    this.recalcNode(T.id);
    this.recalcNode(p.id);
    if (this.recording) this.metrics.pointerHops += 3;
    return { newRootId: p.id, adoptedId };
  }

  /** Performs structural Left Rotation around pivotId and returns new subtree root id */
  rotateLeftStruct(pivotId: string): {
    newRootId: string;
    adoptedId: string | null;
  } {
    const T = this.nodeMap.get(pivotId)!;
    const p = this.nodeMap.get(T.rightId!)!;
    const adoptedId = p.leftId;
    const parentId = T.parentId;

    T.rightId = adoptedId;
    if (adoptedId) {
      this.nodeMap.get(adoptedId)!.parentId = T.id;
    }
    p.leftId = T.id;
    T.parentId = p.id;
    this.replaceChild(parentId, T.id, p.id);

    this.recalcNode(T.id);
    this.recalcNode(p.id);
    if (this.recording) this.metrics.pointerHops += 3;
    return { newRootId: p.id, adoptedId };
  }

  pushFrame(opts: {
    activeLine: number;
    statusMap?: Record<string, NodeVisualStatus>;
    pointers: PointerTag[];
    variables: Record<string, string>;
    narration: string;
    highlightedEdge?: HighlightedEdge;
    unbalancedSubtree?: UnbalancedSubtreeHighlight;
    quiz?: SnapshotQuiz;
    alert?: SnapshotAlert;
  }): void {
    if (!this.recording) return;

    const allNodes = Array.from(this.nodeMap.values());
    const coords = computeBinaryTreeLayout(this.rootId, allNodes, {
      xStep: 118,
      yStep: 114,
      topPadding: 94,
      centerX: 430,
    });

    const snapNodes: SnapshotNode[] = allNodes
      .filter((n) => coords.has(n.id))
      .map((n) => {
        const pos = coords.get(n.id)!;
        const explicitStatus = opts.statusMap?.[n.id];
        const status: NodeVisualStatus =
          explicitStatus ?? (Math.abs(n.bf) >= 2 ? 'unbalanced' : 'normal');
        return {
          id: n.id,
          address: n.address,
          data: n.key,
          nextId: null,
          leftId: n.leftId,
          rightId: n.rightId,
          parentId: n.parentId,
          x: pos.x,
          y: pos.y,
          height: n.height,
          bf: n.bf,
          status,
        };
      });

    this.frames.push({
      structureType: 'avl-tree',
      nodes: snapNodes,
      pointers: opts.pointers,
      brokenEdges: [],
      activeLine: opts.activeLine,
      variables: { ...opts.variables },
      narration: opts.narration,
      metrics: { ...this.metrics },
      highlightedEdge: opts.highlightedEdge,
      unbalancedSubtree: opts.unbalancedSubtree,
      quiz: opts.quiz,
      alert: opts.alert,
    });
  }

  private makeRotationQuiz(
    kind: ImbalanceKind,
    pivot: AvlNodeInternal,
    child: AvlNodeInternal,
  ): SnapshotQuiz {
    const explanations: Record<ImbalanceKind, string> = {
      LL: `失衡结点 ${pivot.key} 的 BF = ${pivot.bf}（左高），其左孩子 ${child.key} 的 BF = ${child.bf}（>= 0），属于 LL 型，只需对 ${pivot.key} 执行一次右单旋。`,
      RR: `失衡结点 ${pivot.key} 的 BF = ${pivot.bf}（右高），其右孩子 ${child.key} 的 BF = ${child.bf}（<= 0），属于 RR 型，只需对 ${pivot.key} 执行一次左单旋。`,
      LR: `失衡结点 ${pivot.key} 的 BF = ${pivot.bf}（左高），但其左孩子 ${child.key} 的 BF = ${child.bf}（< 0，右高），属于 LR 型，必须先对左孩子 ${child.key} 左旋，再对根 ${pivot.key} 右旋。`,
      RL: `失衡结点 ${pivot.key} 的 BF = ${pivot.bf}（右高），但其右孩子 ${child.key} 的 BF = ${child.bf}（> 0，左高），属于 RL 型，必须先对右孩子 ${child.key} 右旋，再对根 ${pivot.key} 左旋。`,
    };

    return {
      id: `avl-quiz-${++this.quizSeq}-${kind}-${pivot.id}`,
      kind: 'avl-rotation',
      prompt: `当前最小不平衡子树（根结点 ${pivot.key}，BF=${pivot.bf > 0 ? `+${pivot.bf}` : pivot.bf}）触发了哪种旋转？`,
      options: [...AVL_QUIZ_OPTIONS],
      correctAnswer: imbalanceKindToQuizOption(kind),
      explanation: explanations[kind],
    };
  }

  /**
   * Bottom-up rebalance from startParentId up to rootId.
   * Line numbers match templates.ts for both insert and delete modes.
   */
  rebalanceUpward(startNodeId: string | null, isDelete: boolean): void {
    const lineUpdateH = isDelete ? 20 : 16;
    const lineLL = isDelete ? 21 : 17;
    const lineLR = isDelete ? 22 : 18;
    const lineRR = isDelete ? 24 : 20;
    const lineRL = isDelete ? 25 : 21;

    let curId: string | null = startNodeId;
    while (curId) {
      const cur = this.nodeMap.get(curId);
      if (!cur) break;
      const parentBefore = cur.parentId;
      this.recalcNode(cur.id);

      if (Math.abs(cur.bf) >= 2) {
        const isLeftHeavy = cur.bf > 1;
        const childId = isLeftHeavy ? cur.leftId! : cur.rightId!;
        const child = this.nodeMap.get(childId)!;

        let kind: ImbalanceKind;
        if (isLeftHeavy) {
          kind = child.bf >= 0 ? 'LL' : 'LR';
        } else {
          kind = child.bf <= 0 ? 'RR' : 'RL';
        }

        this.rotationLog.push(kind);
        const subtreeIds = this.collectSubtreeIds(cur.id);
        const statusMap: Record<string, NodeVisualStatus> = {};
        for (const sid of subtreeIds) statusMap[sid] = 'unbalanced';

        const planText: Record<ImbalanceKind, string> = {
          LL: `检测到 LL 型失衡（BF(${cur.key}) = +${cur.bf}），准备对结点 ${cur.key} 执行右单旋！`,
          RR: `检测到 RR 型失衡（BF(${cur.key}) = ${cur.bf}），准备对结点 ${cur.key} 执行左单旋！`,
          LR: `检测到 LR 型失衡（BF(${cur.key}) = +${cur.bf}, BF(${child.key}) = ${child.bf}），准备先对左子树 ${child.key} 左旋，再对根结点 ${cur.key} 右旋！`,
          RL: `检测到 RL 型失衡（BF(${cur.key}) = ${cur.bf}, BF(${child.key}) = +${child.bf}），准备先对右子树 ${child.key} 右旋，再对根结点 ${cur.key} 左旋！`,
        };

        const dispatchLine =
          kind === 'LL' ? lineLL : kind === 'LR' ? lineLR : kind === 'RR' ? lineRR : lineRL;

        // Pre-rotation imbalance frame + 408 Quiz Checkpoint!
        this.pushFrame({
          activeLine: dispatchLine,
          statusMap,
          pointers: [
            { name: 'T', targetId: cur.id, role: 'target' },
            { name: 'p', targetId: child.id, role: 'cursor' },
          ],
          variables: {
            失衡根T: `${cur.key} (${cur.address})`,
            'BF(T)': cur.bf > 0 ? `+${cur.bf}` : String(cur.bf),
            'BF(子)': child.bf > 0 ? `+${child.bf}` : String(child.bf),
            失衡类型: `${kind} 型`,
          },
          unbalancedSubtree: {
            rootId: cur.id,
            nodeIds: subtreeIds,
            kind,
            label: `最小不平衡子树 · ${kind} 型失衡`,
          },
          quiz: this.makeRotationQuiz(kind, cur, child),
          alert: {
            type: 'warning',
            title: `检测到 ${kind} 型失衡（|BF| = ${Math.abs(cur.bf)} >= 2）`,
            message: planText[kind],
          },
          narration: planText[kind],
        });

        // Perform actual rotation(s) with smooth Framer Motion frames
        if (kind === 'LL') {
          const { newRootId, adoptedId } = this.rotateRightStruct(cur.id);
          const newRoot = this.nodeMap.get(newRootId)!;
          const rotStatus: Record<string, NodeVisualStatus> = {
            [newRoot.id]: 'rotating',
            [cur.id]: 'rotating',
          };
          if (adoptedId) rotStatus[adoptedId] = 'active';

          this.pushFrame({
            activeLine: 3,
            statusMap: rotStatus,
            pointers: [
              { name: 'p', targetId: newRoot.id, role: 'new' },
              { name: 'T', targetId: cur.id, role: 'cursor' },
            ],
            variables: {
              新子树根p: `${newRoot.key} (h=${newRoot.height}, BF=${newRoot.bf})`,
              原根T: `${cur.key} (h=${cur.height}, BF=${cur.bf})`,
              过继子树: adoptedId ? String(this.nodeMap.get(adoptedId)!.key) : 'NULL',
            },
            highlightedEdge: { fromId: newRoot.id, toId: cur.id },
            narration: adoptedId
              ? `LL 右单旋完成：${newRoot.key} 升为新根，${cur.key} 右沉为右孩子，原右子树 ${this.nodeMap.get(adoptedId)!.key} 过继为 ${cur.key} 的左孩子！`
              : `LL 右单旋完成：${newRoot.key} 升为新根，${cur.key} 右沉为 ${newRoot.key} 的右孩子！`,
          });

          curId = newRoot.parentId;
        } else if (kind === 'RR') {
          const { newRootId, adoptedId } = this.rotateLeftStruct(cur.id);
          const newRoot = this.nodeMap.get(newRootId)!;
          const rotStatus: Record<string, NodeVisualStatus> = {
            [newRoot.id]: 'rotating',
            [cur.id]: 'rotating',
          };
          if (adoptedId) rotStatus[adoptedId] = 'active';

          this.pushFrame({
            activeLine: 8,
            statusMap: rotStatus,
            pointers: [
              { name: 'p', targetId: newRoot.id, role: 'new' },
              { name: 'T', targetId: cur.id, role: 'cursor' },
            ],
            variables: {
              新子树根p: `${newRoot.key} (h=${newRoot.height}, BF=${newRoot.bf})`,
              原根T: `${cur.key} (h=${cur.height}, BF=${cur.bf})`,
              过继子树: adoptedId ? String(this.nodeMap.get(adoptedId)!.key) : 'NULL',
            },
            highlightedEdge: { fromId: newRoot.id, toId: cur.id },
            narration: adoptedId
              ? `RR 左单旋完成：${newRoot.key} 升为新根，${cur.key} 左沉为左孩子，原左子树 ${this.nodeMap.get(adoptedId)!.key} 过继为 ${cur.key} 的右孩子！`
              : `RR 左单旋完成：${newRoot.key} 升为新根，${cur.key} 左沉为 ${newRoot.key} 的左孩子！`,
          });

          curId = newRoot.parentId;
        } else if (kind === 'LR') {
          // Step 1: RotateLeft on cur.leftId
          const { newRootId: midRootId, adoptedId: midAdopted } = this.rotateLeftStruct(child.id);
          this.recalcNode(cur.id);
          const midRoot = this.nodeMap.get(midRootId)!;

          this.pushFrame({
            activeLine: 8,
            statusMap: {
              [cur.id]: 'unbalanced',
              [midRoot.id]: 'rotating',
              [child.id]: 'rotating',
            },
            pointers: [
              { name: 'T', targetId: cur.id, role: 'target' },
              { name: 'p', targetId: midRoot.id, role: 'new' },
            ],
            variables: {
              阶段: 'LR 第 1 步：左子树左旋',
              上升结点: String(midRoot.key),
              过继子树: midAdopted ? String(this.nodeMap.get(midAdopted)!.key) : 'NULL',
            },
            highlightedEdge: { fromId: midRoot.id, toId: child.id },
            narration: `LR 第 1 步完成：对左孩子 ${child.key} 左旋，${midRoot.key} 上升，转化为标准 LL 形态！`,
          });

          // Step 2: RotateRight on cur.id
          const { newRootId: finalRootId, adoptedId: finalAdopted } = this.rotateRightStruct(cur.id);
          const finalRoot = this.nodeMap.get(finalRootId)!;

          this.pushFrame({
            activeLine: 3,
            statusMap: {
              [finalRoot.id]: 'completed',
              [cur.id]: 'rotating',
              [child.id]: 'rotating',
            },
            pointers: [
              { name: 'p', targetId: finalRoot.id, role: 'new' },
              { name: 'T', targetId: cur.id, role: 'cursor' },
            ],
            variables: {
              阶段: 'LR 第 2 步：根结点右旋',
              新子树根p: `${finalRoot.key} (h=${finalRoot.height}, BF=${finalRoot.bf})`,
              过继子树: finalAdopted ? String(this.nodeMap.get(finalAdopted)!.key) : 'NULL',
            },
            highlightedEdge: { fromId: finalRoot.id, toId: cur.id },
            narration: `LR 第 2 步完成：对 ${cur.key} 右旋，${finalRoot.key} 升为新根，整棵子树恢复平衡！`,
          });

          curId = finalRoot.parentId;
        } else {
          // RL: Step 1 RotateRight on cur.rightId
          const { newRootId: midRootId, adoptedId: midAdopted } = this.rotateRightStruct(child.id);
          this.recalcNode(cur.id);
          const midRoot = this.nodeMap.get(midRootId)!;

          this.pushFrame({
            activeLine: 3,
            statusMap: {
              [cur.id]: 'unbalanced',
              [midRoot.id]: 'rotating',
              [child.id]: 'rotating',
            },
            pointers: [
              { name: 'T', targetId: cur.id, role: 'target' },
              { name: 'p', targetId: midRoot.id, role: 'new' },
            ],
            variables: {
              阶段: 'RL 第 1 步：右子树右旋',
              上升结点: String(midRoot.key),
              过继子树: midAdopted ? String(this.nodeMap.get(midAdopted)!.key) : 'NULL',
            },
            highlightedEdge: { fromId: midRoot.id, toId: child.id },
            narration: `RL 第 1 步完成：对右孩子 ${child.key} 右旋，${midRoot.key} 上升，转化为标准 RR 形态！`,
          });

          // Step 2: RotateLeft on cur.id
          const { newRootId: finalRootId, adoptedId: finalAdopted } = this.rotateLeftStruct(cur.id);
          const finalRoot = this.nodeMap.get(finalRootId)!;

          this.pushFrame({
            activeLine: 8,
            statusMap: {
              [finalRoot.id]: 'completed',
              [cur.id]: 'rotating',
              [child.id]: 'rotating',
            },
            pointers: [
              { name: 'p', targetId: finalRoot.id, role: 'new' },
              { name: 'T', targetId: cur.id, role: 'cursor' },
            ],
            variables: {
              阶段: 'RL 第 2 步：根结点左旋',
              新子树根p: `${finalRoot.key} (h=${finalRoot.height}, BF=${finalRoot.bf})`,
              过继子树: finalAdopted ? String(this.nodeMap.get(finalAdopted)!.key) : 'NULL',
            },
            highlightedEdge: { fromId: finalRoot.id, toId: cur.id },
            narration: `RL 第 2 步完成：对 ${cur.key} 左旋，${finalRoot.key} 升为新根，整棵子树恢复平衡！`,
          });

          curId = finalRoot.parentId;
        }
      } else {
        this.pushFrame({
          activeLine: lineUpdateH,
          statusMap: { [cur.id]: 'visiting' },
          pointers: [{ name: 'T', targetId: cur.id, role: 'cursor' }],
          variables: {
            当前回溯T: `${cur.key}`,
            height: String(cur.height),
            BF: cur.bf > 0 ? `+${cur.bf}` : String(cur.bf),
          },
          narration: `回溯更新结点 ${cur.key}：树高 h = ${cur.height}，平衡因子 BF = ${cur.bf > 0 ? `+${cur.bf}` : cur.bf}（满足 |BF| <= 1）。`,
        });
        curId = parentBefore;
      }
    }
  }

  insertKey(key: number): void {
    if (!this.rootId) {
      const node = this.createNode(key, null);
      this.rootId = node.id;
      this.pushFrame({
        activeLine: 12,
        statusMap: { [node.id]: 'new' },
        pointers: [{ name: 'T', targetId: node.id, role: 'head' }],
        variables: { x: String(key), 新根T: `${node.key} (${node.address})`, BF: '0' },
        narration: `空树插入关键字 ${key}，分配新结点（${node.address}）作为根结点。`,
      });
      return;
    }

    let curId: string | null = this.rootId;
    let parentId: string | null = null;
    let wentLeft = true;

    while (curId) {
      const cur: AvlNodeInternal = this.nodeMap.get(curId)!;
      if (this.recording) this.metrics.comparisons += 1;

      if (key === cur.key) {
        this.pushFrame({
          activeLine: 15,
          statusMap: { [cur.id]: 'active' },
          pointers: [{ name: 'T', targetId: cur.id, role: 'cursor' }],
          variables: { x: String(key), T: `${cur.key}` },
          narration: `关键字 ${key} 已存在于 AVL 树中，跳过重复插入。`,
        });
        return;
      }

      parentId = cur.id;
      if (key < cur.key) {
        wentLeft = true;
        const nextId: string | null = cur.leftId;
        if (this.recording) this.metrics.pointerHops += 1;
        this.pushFrame({
          activeLine: 13,
          statusMap: { [cur.id]: 'visiting' },
          pointers: [{ name: 'T', targetId: cur.id, role: 'cursor' }],
          variables: { x: String(key), 'T->key': String(cur.key), 走向: '左子树' },
          highlightedEdge: nextId ? { fromId: cur.id, toId: nextId } : undefined,
          narration: `${key} < ${cur.key}，沿左子树继续寻找插入位置。`,
        });
        curId = nextId;
      } else {
        wentLeft = false;
        const nextId: string | null = cur.rightId;
        if (this.recording) this.metrics.pointerHops += 1;
        this.pushFrame({
          activeLine: 14,
          statusMap: { [cur.id]: 'visiting' },
          pointers: [{ name: 'T', targetId: cur.id, role: 'cursor' }],
          variables: { x: String(key), 'T->key': String(cur.key), 走向: '右子树' },
          highlightedEdge: nextId ? { fromId: cur.id, toId: nextId } : undefined,
          narration: `${key} > ${cur.key}，沿右子树继续寻找插入位置。`,
        });
        curId = nextId;
      }
    }

    const parent = this.nodeMap.get(parentId!)!;
    const newNode = this.createNode(key, parent.id);
    if (wentLeft) {
      parent.leftId = newNode.id;
    } else {
      parent.rightId = newNode.id;
    }
    this.recalcAll(this.rootId);

    this.pushFrame({
      activeLine: 12,
      statusMap: { [newNode.id]: 'new' },
      pointers: [{ name: 'T', targetId: newNode.id, role: 'new' }],
      variables: { x: String(key), 新结点: `${newNode.address}`, 父结点: String(parent.key) },
      highlightedEdge: { fromId: parent.id, toId: newNode.id },
      narration: `malloc 分配新叶子结点 ${key}（${newNode.address}），挂接为 ${parent.key} 的${wentLeft ? '左' : '右'}孩子。`,
    });

    this.rebalanceUpward(parent.id, false);
  }

  deleteKey(key: number): boolean {
    let curId = this.rootId;

    while (curId) {
      const cur: AvlNodeInternal = this.nodeMap.get(curId)!;
      if (this.recording) this.metrics.comparisons += 1;

      if (key === cur.key) {
        break;
      }
      if (key < cur.key) {
        const nextId: string | null = cur.leftId;
        if (this.recording) this.metrics.pointerHops += 1;
        this.pushFrame({
          activeLine: 13,
          statusMap: { [cur.id]: 'visiting' },
          pointers: [{ name: 'T', targetId: cur.id, role: 'cursor' }],
          variables: { x: String(key), 'T->key': String(cur.key), 方向: '向左查找' },
          highlightedEdge: nextId ? { fromId: cur.id, toId: nextId } : undefined,
          narration: `${key} < ${cur.key}，进入左子树查找待删结点 ${key}。`,
        });
        curId = nextId;
      } else {
        const nextId: string | null = cur.rightId;
        if (this.recording) this.metrics.pointerHops += 1;
        this.pushFrame({
          activeLine: 14,
          statusMap: { [cur.id]: 'visiting' },
          pointers: [{ name: 'T', targetId: cur.id, role: 'cursor' }],
          variables: { x: String(key), 'T->key': String(cur.key), 方向: '向右查找' },
          highlightedEdge: nextId ? { fromId: cur.id, toId: nextId } : undefined,
          narration: `${key} > ${cur.key}，进入右子树查找待删结点 ${key}。`,
        });
        curId = nextId;
      }
    }

    if (!curId) {
      this.pushFrame({
        activeLine: 12,
        pointers: [{ name: 'T', targetId: null, role: 'cursor' }],
        variables: { x: String(key), 结果: '未找到' },
        alert: {
          type: 'error',
          title: `未找到关键字 ${key}`,
          message: `AVL 树中不存在值为 ${key} 的结点，删除操作直接返回。`,
        },
        narration: `查找至空指针 T == NULL，树中不存在关键字 ${key}。`,
      });
      return false;
    }

    const target = this.nodeMap.get(curId)!;
    this.pushFrame({
      activeLine: 15,
      statusMap: { [target.id]: 'deleting' },
      pointers: [{ name: 'T', targetId: target.id, role: 'target' }],
      variables: { 待删T: `${target.key} (${target.address})` },
      narration: `定位到待删结点 ${target.key}（${target.address}），判断其孩子分支情况。`,
    });

    let rebalanceStartId: string | null = null;

    if (!target.leftId || !target.rightId) {
      const replacementId = target.leftId ?? target.rightId;
      rebalanceStartId = target.parentId;
      this.replaceChild(target.parentId, target.id, replacementId);
      this.nodeMap.delete(target.id);
      if (this.recording) this.metrics.freeCount += 1;
      this.recalcAll(this.rootId);

      this.pushFrame({
        activeLine: 16,
        statusMap: replacementId ? { [replacementId]: 'active' } : undefined,
        pointers: [{ name: 'T', targetId: replacementId ?? rebalanceStartId, role: 'cursor' }],
        variables: { 已释放: `${target.key} (${target.address})`, 顶替子结点: this.addrOf(replacementId) },
        narration: replacementId
          ? `结点 ${target.key} 仅有单孩子，由 ${this.nodeMap.get(replacementId)!.key} 直接顶替并 free(${target.address})。`
          : `结点 ${target.key} 为叶子结点，直接摘除并调用 free(${target.address}) 释放内存。`,
      });
    } else {
      // Two children: replace with in-order successor (min of right subtree)
      let succ = this.nodeMap.get(target.rightId)!;
      while (succ.leftId) {
        if (this.recording) this.metrics.pointerHops += 1;
        succ = this.nodeMap.get(succ.leftId)!;
      }

      this.pushFrame({
        activeLine: 17,
        statusMap: { [target.id]: 'deleting', [succ.id]: 'active' },
        pointers: [
          { name: 'T', targetId: target.id, role: 'target' },
          { name: 's', targetId: succ.id, role: 'new' },
        ],
        variables: { 待删T: String(target.key), 中序后继s: `${succ.key} (${succ.address})` },
        narration: `结点 ${target.key} 同时有左右子树，找到右子树最左结点（中序后继）s = ${succ.key} 准备顶替。`,
      });

      const oldKey = target.key;
      target.key = succ.key;
      rebalanceStartId = succ.parentId;
      this.replaceChild(succ.parentId, succ.id, succ.rightId);
      this.nodeMap.delete(succ.id);
      if (this.recording) this.metrics.freeCount += 1;
      this.recalcAll(this.rootId);

      this.pushFrame({
        activeLine: 18,
        statusMap: { [target.id]: 'active' },
        pointers: [{ name: 'T', targetId: target.id, role: 'cursor' }],
        variables: { 原值: String(oldKey), 新值: String(target.key), 已释放后继: succ.address },
        narration: `用后继值 ${target.key} 覆盖原结点并释放原后继 ${succ.address}，接着自底向上检查平衡！`,
      });
    }

    this.rebalanceUpward(rebalanceStartId, true);
    return true;
  }
}

export function generateAvlSnapshots(params: AvlParams): SnapshotInput[] {
  const sim = new AvlSimulator();

  if (params.mode === 'build') {
    sim.recording = true;
    sim.pushFrame({
      activeLine: 11,
      pointers: [{ name: 'T', targetId: null, role: 'head' }],
      variables: { 待插序列: `[${params.sequence.join(', ')}]` },
      narration:
        params.sequence.length > 0
          ? `准备依次插入序列 [${params.sequence.join(', ')}] 构建 AVL 平衡树，观察高度、BF 与旋转平衡过程。`
          : '输入序列为空，请从上方选择 LL / RR / LR / RL 经典考题预设或输入整数序列。',
    });

    for (const key of params.sequence) {
      sim.insertKey(key);
    }

    const doneStatus: Record<string, NodeVisualStatus> = {};
    for (const id of sim.nodeMap.keys()) doneStatus[id] = 'completed';

    sim.pushFrame({
      activeLine: 23,
      statusMap: doneStatus,
      pointers: [{ name: 'T', targetId: sim.rootId, role: 'head' }],
      variables: {
        根结点: sim.addrOf(sim.rootId),
        总结点数: String(sim.nodeMap.size),
        触发旋转: sim.rotationLog.length > 0 ? sim.rotationLog.join(' → ') : '无需旋转',
      },
      alert: {
        type: 'success',
        title: 'AVL 平衡树构建完成',
        message:
          sim.rotationLog.length > 0
            ? `所有结点满足 BST 有序性且 |BF| <= 1，本次共触发旋转：${sim.rotationLog.join(' → ')}。`
            : `共插入 ${sim.nodeMap.size} 个结点，全程保持绝对平衡（|BF| <= 1）。`,
      },
      narration: `AVL 树构建完毕！当前根结点 ${sim.addrOf(sim.rootId)}，所有结点均满足 |BF| <= 1。`,
    });

    return sim.frames;
  }

  // For single 'insert' or 'delete': build base tree silently first
  sim.recording = false;
  for (const key of params.sequence) {
    sim.insertKey(key);
  }
  sim.rotationLog = [];
  sim.recording = true;

  if (params.mode === 'insert') {
    sim.pushFrame({
      activeLine: 11,
      pointers: [{ name: 'T', targetId: sim.rootId, role: 'head' }],
      variables: { 根T: sim.addrOf(sim.rootId), 待插入x: String(params.targetValue) },
      narration: `准备向当前 AVL 树插入单个关键字 x = ${params.targetValue}。`,
    });

    sim.insertKey(params.targetValue);

    const doneStatus: Record<string, NodeVisualStatus> = {};
    for (const id of sim.nodeMap.keys()) doneStatus[id] = 'completed';
    sim.pushFrame({
      activeLine: 23,
      statusMap: doneStatus,
      pointers: [{ name: 'T', targetId: sim.rootId, role: 'head' }],
      variables: {
        根结点: sim.addrOf(sim.rootId),
        总结点数: String(sim.nodeMap.size),
        触发旋转: sim.rotationLog.length > 0 ? sim.rotationLog.join(' → ') : '无',
      },
      alert: {
        type: 'success',
        title: `插入 ${params.targetValue} 完成`,
        message:
          sim.rotationLog.length > 0
            ? `插入后触发 ${sim.rotationLog.join(' → ')} 旋转，整棵 AVL 树重新平衡。`
            : `插入 ${params.targetValue} 后所有结点保持 |BF| <= 1。`,
      },
      narration: `关键字 ${params.targetValue} 插入完成，当前根结点 ${sim.addrOf(sim.rootId)}。`,
    });

    return sim.frames;
  }

  // mode === 'delete'
  sim.pushFrame({
    activeLine: 11,
    pointers: [{ name: 'T', targetId: sim.rootId, role: 'head' }],
    variables: { 根T: sim.addrOf(sim.rootId), 待删除x: String(params.targetValue) },
    narration: `准备从当前 AVL 树删除关键字 x = ${params.targetValue}，并在删除后自底向上恢复平衡。`,
  });

  const deleted = sim.deleteKey(params.targetValue);
  if (deleted) {
    const doneStatus: Record<string, NodeVisualStatus> = {};
    for (const id of sim.nodeMap.keys()) doneStatus[id] = 'completed';
    sim.pushFrame({
      activeLine: 27,
      statusMap: doneStatus,
      pointers: [{ name: 'T', targetId: sim.rootId, role: 'head' }],
      variables: {
        根结点: sim.addrOf(sim.rootId),
        剩余结点: String(sim.nodeMap.size),
        触发旋转: sim.rotationLog.length > 0 ? sim.rotationLog.join(' → ') : '无',
      },
      alert: {
        type: 'success',
        title: `删除 ${params.targetValue} 完成`,
        message:
          sim.rotationLog.length > 0
            ? `删除后回溯触发 ${sim.rotationLog.join(' → ')} 旋转，AVL 树恢复严格平衡。`
            : `已安全删除 ${params.targetValue}，剩余结点均满足 |BF| <= 1。`,
      },
      narration: `关键字 ${params.targetValue} 已删除并完成再平衡！`,
    });
  }

  return sim.frames;
}

/**
 * Pure verification helper used in Vitest unit tests to validate that an AVL Snapshot
 * strictly obeys BST in-order sorting, accurate node heights, and |BF| <= 1 everywhere.
 */
export function validateAvlSnapshot(snapshot: Snapshot): {
  isValidBst: boolean;
  isBalanced: boolean;
  heightsAccurate: boolean;
  inorderKeys: number[];
  rootKey: number | null;
} {
  const nodeMap = new Map(snapshot.nodes.map((n) => [n.id, n]));
  const rootPtr = snapshot.pointers.find((p) => p.name === 'T');
  const rootId =
    rootPtr?.targetId ??
    snapshot.nodes.find((n) => !n.parentId)?.id ??
    null;

  if (!rootId || !nodeMap.has(rootId)) {
    return {
      isValidBst: true,
      isBalanced: true,
      heightsAccurate: true,
      inorderKeys: [],
      rootKey: null,
    };
  }

  const inorderKeys: number[] = [];
  let isBalanced = true;
  let heightsAccurate = true;

  const verify = (id: string | null): number => {
    if (!id) return 0;
    const node = nodeMap.get(id);
    if (!node) return 0;
    const lh = verify(node.leftId ?? null);
    inorderKeys.push(Number(node.data));
    const rh = verify(node.rightId ?? null);
    const trueH = 1 + Math.max(lh, rh);
    const trueBf = lh - rh;
    if (node.height !== trueH || node.bf !== trueBf) {
      heightsAccurate = false;
    }
    if (Math.abs(trueBf) > 1) {
      isBalanced = false;
    }
    return trueH;
  };

  verify(rootId);

  let isValidBst = true;
  for (let i = 1; i < inorderKeys.length; i++) {
    if (inorderKeys[i] <= inorderKeys[i - 1]) {
      isValidBst = false;
      break;
    }
  }

  const rootNode = nodeMap.get(rootId)!;
  return {
    isValidBst,
    isBalanced,
    heightsAccurate,
    inorderKeys,
    rootKey: Number(rootNode.data),
  };
}
