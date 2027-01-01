import {
  AddressAllocator,
  type AuxStructureState,
  type HighlightedEdge,
  type NodeVisualStatus,
  type PointerTag,
  type SnapshotInput,
  type SnapshotNode,
  type SnapshotQuiz,
} from '../../engine';
import { computeBinaryTreeLayout } from '../treeLayout';
import type { BinaryTreeParams, BinaryTreeTraversal } from './types';

interface TreeNodeInternal {
  id: string;
  address: string;
  data: number;
  leftId: string | null;
  rightId: string | null;
  parentId: string | null;
}

function buildTreeFromLevelOrder(input: readonly (number | null)[]): {
  rootId: string | null;
  nodes: TreeNodeInternal[];
  nodeMap: Map<string, TreeNodeInternal>;
} {
  const allocator = new AddressAllocator(0x2040);
  const nodes: TreeNodeInternal[] = [];
  const nodeMap = new Map<string, TreeNodeInternal>();

  if (input.length === 0 || input[0] === null) {
    return { rootId: null, nodes, nodeMap };
  }

  let seq = 0;
  const makeNode = (val: number, parentId: string | null): TreeNodeInternal => {
    const node: TreeNodeInternal = {
      id: `bt_${++seq}`,
      address: allocator.next(),
      data: val,
      leftId: null,
      rightId: null,
      parentId,
    };
    nodes.push(node);
    nodeMap.set(node.id, node);
    return node;
  };

  const root = makeNode(input[0], null);
  const queue: TreeNodeInternal[] = [root];
  let idx = 1;

  while (queue.length > 0 && idx < input.length) {
    const parent = queue.shift()!;

    if (idx < input.length) {
      const leftVal = input[idx++];
      if (leftVal !== null) {
        const leftNode = makeNode(leftVal, parent.id);
        parent.leftId = leftNode.id;
        queue.push(leftNode);
      }
    }

    if (idx < input.length) {
      const rightVal = input[idx++];
      if (rightVal !== null) {
        const rightNode = makeNode(rightVal, parent.id);
        parent.rightId = rightNode.id;
        queue.push(rightNode);
      }
    }
  }

  return { rootId: root.id, nodes, nodeMap };
}

function buildBtQuiz(
  quizIndex: number,
  nextNode: TreeNodeInternal,
  allNodes: readonly TreeNodeInternal[],
  traversal: BinaryTreeTraversal,
  outputSoFar: readonly number[],
): SnapshotQuiz | undefined {
  // Unique candidate values from the tree
  const uniqueVals = Array.from(new Set(allNodes.map((n) => n.data)));
  if (uniqueVals.length < 3) return undefined;

  const distractors = uniqueVals
    .filter((v) => v !== nextNode.data)
    .slice(0, 3);

  // Deterministic option ordering sorted numerically so the correct answer isn't always first
  const options = [...distractors, nextNode.data]
    .sort((a, b) => a - b)
    .map((v) => String(v));

  const ruleText: Record<BinaryTreeTraversal, string> = {
    preorder: '先序遍历遵循「根 → 左 → 右」，到达结点后优先访问根结点本身。',
    inorder: '中序遍历遵循「左 → 根 → 右」，当左子树遍历完毕回溯时访问当前根结点。',
    postorder: '后序遍历遵循「左 → 右 → 根」，左右子树均访问完毕后才访问根结点。',
    levelorder: '层序遍历借助先进先出队列 Q，按队头顺序逐层访问结点。',
  };

  return {
    id: `bt-quiz-${traversal}-${quizIndex}-${nextNode.id}`,
    kind: 'bt-next-output',
    prompt: `当前已输出 [${outputSoFar.join(', ') || '空'}]，下一步将访问并输出哪个结点？`,
    options,
    correctAnswer: String(nextNode.data),
    explanation: `答案是 ${nextNode.data}（地址 ${nextNode.address}）。${ruleText[traversal]}`,
  };
}

export function generateBinaryTreeSnapshots(params: BinaryTreeParams): SnapshotInput[] {
  const { rootId, nodes, nodeMap } = buildTreeFromLevelOrder(params.levelOrderInput);
  const coords = computeBinaryTreeLayout(rootId, nodes, {
    xStep: 92,
    yStep: 106,
    topPadding: 92,
    centerX: 420,
  });

  const frames: SnapshotInput[] = [];
  const visitedIds = new Set<string>();
  const output: number[] = [];
  const metrics = {
    pointerHops: 0,
    comparisons: 0,
    allocCount: 0,
    freeCount: 0,
  };

  // Pick up to 4 strategic quiz checkpoints spaced across node visits
  const totalCount = nodes.length;
  const quizVisitOrdinals = new Set<number>();
  if (totalCount >= 3) {
    quizVisitOrdinals.add(1);
    quizVisitOrdinals.add(Math.ceil(totalCount / 2));
    if (totalCount >= 5) {
      quizVisitOrdinals.add(totalCount - 1);
    }
    if (totalCount >= 7) {
      quizVisitOrdinals.add(2);
    }
  }
  let visitOrdinal = 0;

  const addrOf = (id: string | null): string => {
    if (!id) return 'NULL';
    const n = nodeMap.get(id);
    return n ? `${n.address} (${n.data})` : 'NULL';
  };

  const pushFrame = (opts: {
    activeLine: number;
    activeNodeId?: string | null;
    visitingNodeId?: string | null;
    pointers: PointerTag[];
    variables: Record<string, string>;
    narration: string;
    auxStructure: AuxStructureState;
    highlightedEdge?: HighlightedEdge;
    quiz?: SnapshotQuiz;
    alert?: SnapshotInput['alert'];
  }) => {
    const snapNodes: SnapshotNode[] = nodes.map((n) => {
      const pos = coords.get(n.id) ?? { x: 420, y: 100 };
      let status: NodeVisualStatus = 'normal';
      if (opts.activeNodeId === n.id) {
        status = 'active';
      } else if (opts.visitingNodeId === n.id) {
        status = 'visiting';
      } else if (visitedIds.has(n.id)) {
        status = 'completed';
      }
      return {
        id: n.id,
        address: n.address,
        data: n.data,
        nextId: null,
        leftId: n.leftId,
        rightId: n.rightId,
        parentId: n.parentId,
        x: pos.x,
        y: pos.y,
        status,
      };
    });

    frames.push({
      structureType: 'binary-tree',
      nodes: snapNodes,
      pointers: opts.pointers,
      brokenEdges: [],
      activeLine: opts.activeLine,
      variables: { ...opts.variables },
      narration: opts.narration,
      metrics: { ...metrics },
      highlightedEdge: opts.highlightedEdge,
      auxStructure: opts.auxStructure,
      outputSequence: [...output],
      quiz: opts.quiz,
      alert: opts.alert,
    });
  };

  const maybeQuizForVisit = (node: TreeNodeInternal): SnapshotQuiz | undefined => {
    visitOrdinal += 1;
    if (quizVisitOrdinals.has(visitOrdinal)) {
      return buildBtQuiz(visitOrdinal, node, nodes, params.traversal, output);
    }
    return undefined;
  };

  // Empty tree fast path
  if (!rootId) {
    const kind =
      params.traversal === 'levelorder'
        ? 'queue'
        : params.impl === 'recursive'
          ? 'call-stack'
          : 'stack';
    const title =
      kind === 'queue'
        ? '辅助队列 Q'
        : kind === 'call-stack'
          ? '递归调用栈'
          : '工作栈 S';
    pushFrame({
      activeLine: 1,
      pointers: [{ name: 'T', targetId: null, role: 'head' }],
      variables: { T: 'NULL', 输出: '[]' },
      auxStructure: { kind, title, items: [] },
      alert: {
        type: 'warning',
        title: '当前为空二叉树',
        message: 'T == NULL，遍历直接结束。可点击上方预设或输入层序序列构建二叉树。',
      },
      narration: '当前二叉树为空（T == NULL），无需遍历。',
    });
    return frames;
  }

  // =========================================================================
  // 1. LEVEL ORDER TRAVERSAL (Queue Q)
  // =========================================================================
  if (params.traversal === 'levelorder') {
    const queue: TreeNodeInternal[] = [];
    const makeQueueAux = (): AuxStructureState => ({
      kind: 'queue',
      title: '辅助队列 Q (队头 → 队尾)',
      items: queue.map((qNode, idx) => ({
        id: `q-${qNode.id}-${idx}`,
        label: `结点 ${qNode.data}`,
        subLabel: qNode.address,
        nodeId: qNode.id,
        highlight: idx === 0,
      })),
    });

    pushFrame({
      activeLine: 2,
      pointers: [{ name: 'T', targetId: rootId, role: 'head' }],
      variables: { T: addrOf(rootId), Q长度: '0' },
      auxStructure: makeQueueAux(),
      narration: '初始化辅助队列 Q，准备从根结点开始执行层序遍历。',
    });

    const rootNode = nodeMap.get(rootId)!;
    metrics.comparisons += 1;
    queue.push(rootNode);
    pushFrame({
      activeLine: 3,
      visitingNodeId: rootNode.id,
      pointers: [{ name: 'T', targetId: rootId, role: 'head' }],
      variables: { T: addrOf(rootId), 入队: String(rootNode.data), Q长度: '1' },
      auxStructure: makeQueueAux(),
      narration: `根结点 T 非空，将根结点 ${rootNode.data}（${rootNode.address}）入队 Q。`,
    });

    while (queue.length > 0) {
      metrics.comparisons += 1;
      const p = queue.shift()!;
      metrics.pointerHops += 1;

      const quiz = maybeQuizForVisit(p);
      pushFrame({
        activeLine: 5,
        visitingNodeId: p.id,
        pointers: [
          { name: 'T', targetId: rootId, role: 'head' },
          { name: 'p', targetId: p.id, role: 'cursor' },
        ],
        variables: { p: addrOf(p.id), Q长度: String(queue.length) },
        auxStructure: makeQueueAux(),
        quiz,
        narration: `队头结点 ${p.data}（${p.address}）出队，准备访问输出。`,
      });

      visitedIds.add(p.id);
      output.push(p.data);
      pushFrame({
        activeLine: 6,
        activeNodeId: p.id,
        pointers: [
          { name: 'T', targetId: rootId, role: 'head' },
          { name: 'p', targetId: p.id, role: 'cursor' },
        ],
        variables: { p: addrOf(p.id), visit: String(p.data), 已输出: String(output.length) },
        auxStructure: makeQueueAux(),
        narration: `visit(p)：访问并输出结点 ${p.data}！`,
      });

      metrics.comparisons += 1;
      if (p.leftId) {
        const leftNode = nodeMap.get(p.leftId)!;
        queue.push(leftNode);
        metrics.pointerHops += 1;
        pushFrame({
          activeLine: 8,
          activeNodeId: p.id,
          visitingNodeId: leftNode.id,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: p.id, role: 'cursor' },
          ],
          variables: { p: addrOf(p.id), 左孩子入队: String(leftNode.data), Q长度: String(queue.length) },
          auxStructure: makeQueueAux(),
          highlightedEdge: { fromId: p.id, toId: leftNode.id },
          narration: `p->lchild 非空，将左孩子 ${leftNode.data}（${leftNode.address}）入队。`,
        });
      }

      metrics.comparisons += 1;
      if (p.rightId) {
        const rightNode = nodeMap.get(p.rightId)!;
        queue.push(rightNode);
        metrics.pointerHops += 1;
        pushFrame({
          activeLine: 10,
          activeNodeId: p.id,
          visitingNodeId: rightNode.id,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: p.id, role: 'cursor' },
          ],
          variables: { p: addrOf(p.id), 右孩子入队: String(rightNode.data), Q长度: String(queue.length) },
          auxStructure: makeQueueAux(),
          highlightedEdge: { fromId: p.id, toId: rightNode.id },
          narration: `p->rchild 非空，将右孩子 ${rightNode.data}（${rightNode.address}）入队。`,
        });
      }
    }

    metrics.comparisons += 1;
    pushFrame({
      activeLine: 12,
      pointers: [{ name: 'T', targetId: rootId, role: 'head' }],
      variables: { Q: '空', 输出序列: output.join(' ') },
      auxStructure: makeQueueAux(),
      alert: {
        type: 'success',
        title: '层序遍历完成',
        message: `层序输出序列：[${output.join(' → ')}]，共访问 ${output.length} 个结点。`,
      },
      narration: `队列 Q 已空，层序遍历完成！最终序列：[${output.join(' → ')}]。`,
    });

    return frames;
  }

  // =========================================================================
  // 2. RECURSIVE TRAVERSALS (PreOrder / InOrder / PostOrder with Call Stack)
  // =========================================================================
  if (params.impl === 'recursive') {
    const fnName =
      params.traversal === 'preorder'
        ? 'PreOrder'
        : params.traversal === 'inorder'
          ? 'InOrder'
          : 'PostOrder';
    const callStack: { id: string; node: TreeNodeInternal; phase: string }[] = [];

    const makeCallStackAux = (): AuxStructureState => ({
      kind: 'call-stack',
      title: '系统递归调用栈 (栈顶在上)',
      items: callStack.map((frame, idx) => ({
        id: frame.id,
        label: `${fnName}(${frame.node.data})`,
        subLabel: `${frame.node.address} · ${frame.phase}`,
        nodeId: frame.node.id,
        highlight: idx === callStack.length - 1,
      })),
    });

    let callSeq = 0;

    pushFrame({
      activeLine: 1,
      pointers: [{ name: 'T', targetId: rootId, role: 'head' }],
      variables: { T: addrOf(rootId), 栈深: '0' },
      auxStructure: makeCallStackAux(),
      narration: `准备执行 ${fnName} 递归遍历，从根结点 ${addrOf(rootId)} 进入递归调用栈。`,
    });

    const dfs = (nodeId: string | null, parentId: string | null) => {
      metrics.comparisons += 1;
      if (!nodeId) {
        return;
      }

      const node = nodeMap.get(nodeId)!;
      const frameObj = {
        id: `cf-${++callSeq}-${node.id}`,
        node,
        phase: '进入栈帧',
      };
      callStack.push(frameObj);
      metrics.pointerHops += 1;

      pushFrame({
        activeLine: 2,
        visitingNodeId: node.id,
        pointers: [{ name: 'T', targetId: node.id, role: 'cursor' }],
        variables: { T: addrOf(node.id), 栈深: String(callStack.length) },
        auxStructure: makeCallStackAux(),
        highlightedEdge: parentId ? { fromId: parentId, toId: node.id } : undefined,
        narration: `压入递归栈帧 ${fnName}(${node.data})，判断 T != NULL 成立。`,
      });

      const doVisit = (visitLine: number) => {
        frameObj.phase = '准备 visit';
        const quiz = maybeQuizForVisit(node);
        if (quiz) {
          pushFrame({
            activeLine: visitLine,
            visitingNodeId: node.id,
            pointers: [{ name: 'T', targetId: node.id, role: 'cursor' }],
            variables: { T: addrOf(node.id), 栈深: String(callStack.length) },
            auxStructure: makeCallStackAux(),
            quiz,
            narration: `即将执行 visit(${node.data})，先猜猜这一步输出哪个结点？`,
          });
        }

        frameObj.phase = '已访问输出';
        visitedIds.add(node.id);
        output.push(node.data);
        pushFrame({
          activeLine: visitLine,
          activeNodeId: node.id,
          pointers: [{ name: 'T', targetId: node.id, role: 'cursor' }],
          variables: { T: addrOf(node.id), visit: String(node.data), 栈深: String(callStack.length) },
          auxStructure: makeCallStackAux(),
          narration: `visit(T)：访问并输出结点 ${node.data}（${node.address}）！`,
        });
      };

      const goLeft = (leftLine: number) => {
        frameObj.phase = '递归左子树';
        pushFrame({
          activeLine: leftLine,
          visitingNodeId: node.id,
          pointers: [{ name: 'T', targetId: node.id, role: 'cursor' }],
          variables: { T: addrOf(node.id), 'T->lchild': addrOf(node.leftId), 栈深: String(callStack.length) },
          auxStructure: makeCallStackAux(),
          highlightedEdge: node.leftId ? { fromId: node.id, toId: node.leftId } : undefined,
          narration: node.leftId
            ? `深入左子树：调用 ${fnName}(T->lchild) 进入结点 ${nodeMap.get(node.leftId)!.data}。`
            : `T->lchild 为 NULL，左子树递归直接返回。`,
        });
        dfs(node.leftId, node.id);
      };

      const goRight = (rightLine: number) => {
        frameObj.phase = '递归右子树';
        pushFrame({
          activeLine: rightLine,
          visitingNodeId: node.id,
          pointers: [{ name: 'T', targetId: node.id, role: 'cursor' }],
          variables: { T: addrOf(node.id), 'T->rchild': addrOf(node.rightId), 栈深: String(callStack.length) },
          auxStructure: makeCallStackAux(),
          highlightedEdge: node.rightId ? { fromId: node.id, toId: node.rightId } : undefined,
          narration: node.rightId
            ? `深入右子树：调用 ${fnName}(T->rchild) 进入结点 ${nodeMap.get(node.rightId)!.data}。`
            : `T->rchild 为 NULL，右子树递归直接返回。`,
        });
        dfs(node.rightId, node.id);
      };

      if (params.traversal === 'preorder') {
        doVisit(3);
        goLeft(4);
        goRight(5);
      } else if (params.traversal === 'inorder') {
        goLeft(3);
        doVisit(4);
        goRight(5);
      } else {
        goLeft(3);
        goRight(4);
        doVisit(5);
      }

      callStack.pop();
      pushFrame({
        activeLine: 7,
        pointers: [
          {
            name: 'T',
            targetId: callStack.length > 0 ? callStack[callStack.length - 1].node.id : rootId,
            role: 'cursor',
          },
        ],
        variables: { 返回栈帧: `${fnName}(${node.data})`, 栈深: String(callStack.length) },
        auxStructure: makeCallStackAux(),
        narration: `栈帧 ${fnName}(${node.data}) 执行完毕出栈，回溯到上层调用。`,
      });
    };

    dfs(rootId, null);

    pushFrame({
      activeLine: 7,
      pointers: [{ name: 'T', targetId: rootId, role: 'head' }],
      variables: { 栈深: '0', 输出序列: output.join(' ') },
      auxStructure: makeCallStackAux(),
      alert: {
        type: 'success',
        title: `${fnName} 递归遍历完成`,
        message: `最终输出序列：[${output.join(' → ')}]，共访问 ${output.length} 个结点。`,
      },
      narration: `${fnName} 递归遍历结束！输出序列：[${output.join(' → ')}]。`,
    });

    return frames;
  }

  // =========================================================================
  // 3. ITERATIVE TRAVERSALS (Explicit Work Stack S)
  // =========================================================================
  const stack: TreeNodeInternal[] = [];
  const makeStackAux = (): AuxStructureState => ({
    kind: 'stack',
    title: '显式工作栈 S (栈顶在上)',
    items: stack.map((sNode, idx) => ({
      id: `st-${sNode.id}-${idx}`,
      label: `结点 ${sNode.data}`,
      subLabel: sNode.address,
      nodeId: sNode.id,
      highlight: idx === stack.length - 1,
    })),
  });

  if (params.traversal === 'preorder') {
    let p: string | null = rootId;
    pushFrame({
      activeLine: 2,
      visitingNodeId: p,
      pointers: [
        { name: 'T', targetId: rootId, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
      ],
      variables: { T: addrOf(rootId), p: addrOf(p), 栈深: '0' },
      auxStructure: makeStackAux(),
      narration: '初始化工作栈 S，令工作指针 p = T 指向根结点。',
    });

    while (p !== null || stack.length > 0) {
      metrics.comparisons += 1;
      if (p !== null) {
        const pNode: TreeNodeInternal = nodeMap.get(p)!;
        const quiz = maybeQuizForVisit(pNode);
        if (quiz) {
          pushFrame({
            activeLine: 5,
            visitingNodeId: pNode.id,
            pointers: [
              { name: 'T', targetId: rootId, role: 'head' },
              { name: 'p', targetId: pNode.id, role: 'cursor' },
            ],
            variables: { p: addrOf(pNode.id), 栈深: String(stack.length) },
            auxStructure: makeStackAux(),
            quiz,
            narration: `p 非空，即将访问根结点并压栈，先预测下一步输出！`,
          });
        }

        visitedIds.add(pNode.id);
        output.push(pNode.data);
        pushFrame({
          activeLine: 5,
          activeNodeId: pNode.id,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: pNode.id, role: 'cursor' },
          ],
          variables: { p: addrOf(pNode.id), visit: String(pNode.data), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          narration: `visit(p)：先序非递归在入栈前立刻访问结点 ${pNode.data}！`,
        });

        stack.push(pNode);
        pushFrame({
          activeLine: 6,
          activeNodeId: pNode.id,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: pNode.id, role: 'cursor' },
          ],
          variables: { p: addrOf(pNode.id), Push: String(pNode.data), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          narration: `Push(S, p)：将结点 ${pNode.data} 压入工作栈 S，稍后借其找右子树。`,
        });

        const nextLeft: string | null = pNode.leftId;
        p = nextLeft;
        metrics.pointerHops += 1;
        pushFrame({
          activeLine: 7,
          visitingNodeId: p,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: p, role: 'cursor' },
          ],
          variables: { p: addrOf(p), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          highlightedEdge: p ? { fromId: pNode.id, toId: p } : undefined,
          narration: p
            ? `p = p->lchild：继续向左下探至结点 ${nodeMap.get(p)!.data}。`
            : 'p = p->lchild 为 NULL，左侧走到底，准备弹栈转向右子树。',
        });
      } else {
        const popped = stack.pop()!;
        p = popped.id;
        metrics.pointerHops += 1;
        pushFrame({
          activeLine: 9,
          visitingNodeId: p,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: p, role: 'cursor' },
          ],
          variables: { Pop: String(popped.data), p: addrOf(p), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          narration: `Pop(S, p)：弹出栈顶结点 ${popped.data}，准备进入其右子树。`,
        });

        p = popped.rightId;
        metrics.pointerHops += 1;
        pushFrame({
          activeLine: 10,
          visitingNodeId: p,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: p, role: 'cursor' },
          ],
          variables: { p: addrOf(p), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          highlightedEdge: p ? { fromId: popped.id, toId: p } : undefined,
          narration: p
            ? `p = p->rchild：转向右孩子 ${nodeMap.get(p)!.data}。`
            : 'p->rchild 为 NULL，继续从栈 S 弹出下一个待回溯结点。',
        });
      }
    }

    metrics.comparisons += 1;
    pushFrame({
      activeLine: 13,
      pointers: [{ name: 'T', targetId: rootId, role: 'head' }],
      variables: { p: 'NULL', 栈深: '0', 输出序列: output.join(' ') },
      auxStructure: makeStackAux(),
      alert: {
        type: 'success',
        title: '先序非递归遍历完成',
        message: `最终输出序列：[${output.join(' → ')}]，与先序递归结果完全一致。`,
      },
      narration: `p == NULL 且工作栈 S 已空，先序非递归遍历完成！`,
    });
    return frames;
  }

  if (params.traversal === 'inorder') {
    let p: string | null = rootId;
    pushFrame({
      activeLine: 2,
      visitingNodeId: p,
      pointers: [
        { name: 'T', targetId: rootId, role: 'head' },
        { name: 'p', targetId: p, role: 'cursor' },
      ],
      variables: { T: addrOf(rootId), p: addrOf(p), 栈深: '0' },
      auxStructure: makeStackAux(),
      narration: '初始化工作栈 S，令 p = T，准备一路向左压栈。',
    });

    while (p !== null || stack.length > 0) {
      metrics.comparisons += 1;
      if (p !== null) {
        const pNode: TreeNodeInternal = nodeMap.get(p)!;
        stack.push(pNode);
        pushFrame({
          activeLine: 5,
          visitingNodeId: pNode.id,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: pNode.id, role: 'cursor' },
          ],
          variables: { p: addrOf(pNode.id), Push: String(pNode.data), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          narration: `Push(S, p)：暂不访问 ${pNode.data}，先压栈保存，优先探查左子树。`,
        });

        p = pNode.leftId;
        metrics.pointerHops += 1;
        pushFrame({
          activeLine: 6,
          visitingNodeId: p,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: p, role: 'cursor' },
          ],
          variables: { p: addrOf(p), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          highlightedEdge: p ? { fromId: pNode.id, toId: p } : undefined,
          narration: p
            ? `p = p->lchild：向左移动至结点 ${nodeMap.get(p)!.data}。`
            : 'p->lchild 为 NULL，左侧走到底，下一拍弹栈访问根！',
        });
      } else {
        const popped = stack.pop()!;
        p = popped.id;
        metrics.pointerHops += 1;
        const quiz = maybeQuizForVisit(popped);

        pushFrame({
          activeLine: 8,
          visitingNodeId: p,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: p, role: 'cursor' },
          ],
          variables: { Pop: String(popped.data), p: addrOf(p), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          quiz,
          narration: `Pop(S, p)：弹出栈顶结点 ${popped.data}，其左子树已全部处理完毕。`,
        });

        visitedIds.add(popped.id);
        output.push(popped.data);
        pushFrame({
          activeLine: 9,
          activeNodeId: popped.id,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: popped.id, role: 'cursor' },
          ],
          variables: { p: addrOf(popped.id), visit: String(popped.data), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          narration: `visit(p)：出栈时访问并输出结点 ${popped.data}！`,
        });

        p = popped.rightId;
        metrics.pointerHops += 1;
        pushFrame({
          activeLine: 10,
          visitingNodeId: p,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: p, role: 'cursor' },
          ],
          variables: { p: addrOf(p), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          highlightedEdge: p ? { fromId: popped.id, toId: p } : undefined,
          narration: p
            ? `p = p->rchild：转向右孩子 ${nodeMap.get(p)!.data}。`
            : 'p->rchild 为 NULL，继续弹栈回溯。',
        });
      }
    }

    metrics.comparisons += 1;
    pushFrame({
      activeLine: 13,
      pointers: [{ name: 'T', targetId: rootId, role: 'head' }],
      variables: { p: 'NULL', 栈深: '0', 输出序列: output.join(' ') },
      auxStructure: makeStackAux(),
      alert: {
        type: 'success',
        title: '中序非递归遍历完成',
        message: `最终输出序列：[${output.join(' → ')}]，与中序递归结果完全一致。`,
      },
      narration: `中序非递归遍历完成！输出序列：[${output.join(' → ')}]。`,
    });
    return frames;
  }

  // Iterative Postorder with recent-visited pointer r (408 gold-standard algorithm)
  let p: string | null = rootId;
  let r: string | null = null;

  pushFrame({
    activeLine: 2,
    visitingNodeId: p,
    pointers: [
      { name: 'T', targetId: rootId, role: 'head' },
      { name: 'p', targetId: p, role: 'cursor' },
      { name: 'r', targetId: r, role: 'aux' },
    ],
    variables: { T: addrOf(rootId), p: addrOf(p), r: 'NULL', 栈深: '0' },
    auxStructure: makeStackAux(),
    narration: '初始化工作栈 S、工作指针 p = T，以及 408 核心标记指针 r = NULL（记录最近访问结点）。',
  });

  while (p !== null || stack.length > 0) {
    metrics.comparisons += 1;
    if (p !== null) {
      const pNode: TreeNodeInternal = nodeMap.get(p)!;
      stack.push(pNode);
      const nextLeft: string | null = pNode.leftId;
      p = nextLeft;
      metrics.pointerHops += 1;

      pushFrame({
        activeLine: 5,
        visitingNodeId: pNode.id,
        pointers: [
          { name: 'T', targetId: rootId, role: 'head' },
          { name: 'p', targetId: p, role: 'cursor' },
          { name: 'r', targetId: r, role: 'aux' },
        ],
        variables: { Push: String(pNode.data), p: addrOf(p), r: addrOf(r), 栈深: String(stack.length) },
        auxStructure: makeStackAux(),
        highlightedEdge: p ? { fromId: pNode.id, toId: p } : undefined,
        narration: `结点 ${pNode.data} 入栈并向左移动 p = p->lchild（${p ? nodeMap.get(p)!.data : 'NULL'}）。`,
      });
    } else {
      const topNode = stack[stack.length - 1];
      p = topNode.id;
      pushFrame({
        activeLine: 7,
        visitingNodeId: p,
        pointers: [
          { name: 'T', targetId: rootId, role: 'head' },
          { name: 'p', targetId: p, role: 'cursor' },
          { name: 'r', targetId: r, role: 'aux' },
        ],
        variables: { GetTop: String(topNode.data), 'p->rchild': addrOf(topNode.rightId), r: addrOf(r) },
        auxStructure: makeStackAux(),
        narration: `GetTop(S, p) 窥视栈顶结点 ${topNode.data}，检查其右子树是否已访问。`,
      });

      metrics.comparisons += 1;
      if (topNode.rightId && topNode.rightId !== r) {
        p = topNode.rightId;
        metrics.pointerHops += 1;
        pushFrame({
          activeLine: 9,
          visitingNodeId: p,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: p, role: 'cursor' },
            { name: 'r', targetId: r, role: 'aux' },
          ],
          variables: { p: addrOf(p), r: addrOf(r), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          highlightedEdge: { fromId: topNode.id, toId: p },
          narration: `右孩子 ${nodeMap.get(p)!.data} 非空且未访问（!= r），转向右子树！`,
        });
      } else {
        const quiz = maybeQuizForVisit(topNode);
        if (quiz) {
          pushFrame({
            activeLine: 11,
            visitingNodeId: topNode.id,
            pointers: [
              { name: 'T', targetId: rootId, role: 'head' },
              { name: 'p', targetId: topNode.id, role: 'cursor' },
              { name: 'r', targetId: r, role: 'aux' },
            ],
            variables: { p: addrOf(topNode.id), r: addrOf(r), 栈深: String(stack.length) },
            auxStructure: makeStackAux(),
            quiz,
            narration: `栈顶 ${topNode.data} 右子树为空或刚访问完（== r），即将弹出访问，猜猜下一个输出！`,
          });
        }

        stack.pop();
        visitedIds.add(topNode.id);
        output.push(topNode.data);
        pushFrame({
          activeLine: 11,
          activeNodeId: topNode.id,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: topNode.id, role: 'cursor' },
            { name: 'r', targetId: r, role: 'aux' },
          ],
          variables: { Pop: String(topNode.data), visit: String(topNode.data), 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          narration: `Pop(S, p) 并 visit(${topNode.data})：左右子树均已完成，正式输出根结点！`,
        });

        r = topNode.id;
        p = null;
        metrics.pointerHops += 1;
        pushFrame({
          activeLine: 12,
          pointers: [
            { name: 'T', targetId: rootId, role: 'head' },
            { name: 'p', targetId: null, role: 'cursor' },
            { name: 'r', targetId: r, role: 'aux' },
          ],
          variables: { r: addrOf(r), p: 'NULL', 栈深: String(stack.length) },
          auxStructure: makeStackAux(),
          narration: `更新 r = ${topNode.data}（标记刚访问完），并置 p = NULL 防止重复压左子树（408 必背细节！）。`,
        });
      }
    }
  }

  metrics.comparisons += 1;
  pushFrame({
    activeLine: 16,
    pointers: [
      { name: 'T', targetId: rootId, role: 'head' },
      { name: 'r', targetId: r, role: 'aux' },
    ],
    variables: { p: 'NULL', 栈深: '0', 输出序列: output.join(' ') },
    auxStructure: makeStackAux(),
    alert: {
      type: 'success',
      title: '后序非递归遍历完成',
      message: `最终输出序列：[${output.join(' → ')}]，与后序递归结果完全一致。`,
    },
    narration: `后序非递归遍历完成！最终输出序列：[${output.join(' → ')}]。`,
  });

  return frames;
}
