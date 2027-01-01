import { describe, expect, it } from 'vitest';
import {
  AVL_PRESETS,
  generateAvlSnapshots,
  getAvlTemplate,
  validateAvlSnapshot,
  type AvlOperationMode,
} from '../algorithms/avlTree';
import { SnapshotEngine } from '../engine';

function runAvl(mode: AvlOperationMode, sequence: number[], targetValue = 0) {
  const frames = generateAvlSnapshots({ mode, sequence, targetValue });
  const engine = new SnapshotEngine(frames);
  const template = getAvlTemplate(mode);
  const finalSnap = engine.getAt(engine.getTotal() - 1)!;
  const validation = validateAvlSnapshot(finalSnap);
  return { engine, template, finalSnap, validation };
}

describe('AVL Balanced Tree — LL / RR / LR / RL 四种旋转精准验证', () => {
  it('executes LL Right Single Rotation accurately on [30, 20, 10] and classic LL preset', () => {
    const simple = runAvl('build', [30, 20, 10]);
    expect(simple.validation).toEqual({
      isValidBst: true,
      isBalanced: true,
      heightsAccurate: true,
      inorderKeys: [10, 20, 30],
      rootKey: 20,
    });
    expect(simple.engine.getAll().some((f) => f.unbalancedSubtree?.kind === 'LL')).toBe(true);

    const preset = AVL_PRESETS.find((p) => p.id === 'LL')!;
    const full = runAvl('build', preset.sequence);
    expect(full.validation.isValidBst).toBe(true);
    expect(full.validation.isBalanced).toBe(true);
    expect(full.validation.heightsAccurate).toBe(true);
    expect(full.validation.rootKey).toBe(20);
    expect(full.validation.inorderKeys).toEqual([5, 10, 20, 30, 40, 50]);

    const quizFrame = full.engine.getAll().find((f) => f.unbalancedSubtree?.kind === 'LL');
    expect(quizFrame?.quiz?.correctAnswer).toBe('LL（右单旋）');
  });

  it('executes RR Left Single Rotation accurately on [10, 20, 30] and classic RR preset', () => {
    const simple = runAvl('build', [10, 20, 30]);
    expect(simple.validation).toEqual({
      isValidBst: true,
      isBalanced: true,
      heightsAccurate: true,
      inorderKeys: [10, 20, 30],
      rootKey: 20,
    });
    expect(simple.engine.getAll().some((f) => f.unbalancedSubtree?.kind === 'RR')).toBe(true);

    const preset = AVL_PRESETS.find((p) => p.id === 'RR')!;
    const full = runAvl('build', preset.sequence);
    expect(full.validation.isValidBst).toBe(true);
    expect(full.validation.isBalanced).toBe(true);
    expect(full.validation.heightsAccurate).toBe(true);
    expect(full.validation.rootKey).toBe(40);
    expect(full.validation.inorderKeys).toEqual([10, 20, 30, 40, 50, 60]);

    const quizFrame = full.engine.getAll().find((f) => f.unbalancedSubtree?.kind === 'RR');
    expect(quizFrame?.quiz?.correctAnswer).toBe('RR（左单旋）');
  });

  it('executes LR Double Rotation accurately on [30, 10, 20] and classic LR preset', () => {
    const simple = runAvl('build', [30, 10, 20]);
    expect(simple.validation).toEqual({
      isValidBst: true,
      isBalanced: true,
      heightsAccurate: true,
      inorderKeys: [10, 20, 30],
      rootKey: 20,
    });
    expect(simple.engine.getAll().some((f) => f.unbalancedSubtree?.kind === 'LR')).toBe(true);

    const preset = AVL_PRESETS.find((p) => p.id === 'LR')!;
    const full = runAvl('build', preset.sequence);
    expect(full.validation.isValidBst).toBe(true);
    expect(full.validation.isBalanced).toBe(true);
    expect(full.validation.heightsAccurate).toBe(true);
    expect(full.validation.rootKey).toBe(30);
    expect(full.validation.inorderKeys).toEqual([10, 20, 25, 30, 50, 60]);

    const quizFrame = full.engine.getAll().find((f) => f.unbalancedSubtree?.kind === 'LR');
    expect(quizFrame?.quiz?.correctAnswer).toBe('LR（先左后右双旋）');
  });

  it('executes RL Double Rotation accurately on [10, 30, 20] and classic RL preset', () => {
    const simple = runAvl('build', [10, 30, 20]);
    expect(simple.validation).toEqual({
      isValidBst: true,
      isBalanced: true,
      heightsAccurate: true,
      inorderKeys: [10, 20, 30],
      rootKey: 20,
    });
    expect(simple.engine.getAll().some((f) => f.unbalancedSubtree?.kind === 'RL')).toBe(true);

    const preset = AVL_PRESETS.find((p) => p.id === 'RL')!;
    const full = runAvl('build', preset.sequence);
    expect(full.validation.isValidBst).toBe(true);
    expect(full.validation.isBalanced).toBe(true);
    expect(full.validation.heightsAccurate).toBe(true);
    expect(full.validation.rootKey).toBe(40);
    expect(full.validation.inorderKeys).toEqual([10, 20, 40, 45, 50, 60]);

    const quizFrame = full.engine.getAll().find((f) => f.unbalancedSubtree?.kind === 'RL');
    expect(quizFrame?.quiz?.correctAnswer).toBe('RL（先右后左双旋）');
  });
});

describe('AVL Balanced Tree — 连续插入、删除与严格 BST + |BF|<=1 不变量', () => {
  it('maintains BST ordering, accurate heights, and |BF| <= 1 across ascending, descending, and zigzag sequences', () => {
    const sequences = [
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
      [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1],
      [50, 25, 75, 10, 30, 60, 80, 5, 15, 27, 55, 1],
    ];

    for (const seq of sequences) {
      const { validation } = runAvl('build', seq);
      expect(validation.isValidBst).toBe(true);
      expect(validation.isBalanced).toBe(true);
      expect(validation.heightsAccurate).toBe(true);
      expect(validation.inorderKeys).toEqual([...seq].sort((a, b) => a - b));
    }
  });

  it('rebalances properly on single insert and single delete (leaf, 2-child root, and rebalance-triggering delete)', () => {
    // Single insert triggering LR
    const ins = runAvl('insert', [50, 20, 60, 10, 30], 25);
    expect(ins.validation.isValidBst).toBe(true);
    expect(ins.validation.isBalanced).toBe(true);
    expect(ins.validation.heightsAccurate).toBe(true);
    expect(ins.validation.rootKey).toBe(30);
    expect(ins.finalSnap.metrics.allocCount).toBe(1);

    // Delete causing RR/RL rebalance: base [30, 20, 50, 40, 60, 70], delete 20
    const delRebalance = runAvl('delete', [30, 20, 50, 40, 60, 70], 20);
    expect(delRebalance.validation.isValidBst).toBe(true);
    expect(delRebalance.validation.isBalanced).toBe(true);
    expect(delRebalance.validation.heightsAccurate).toBe(true);
    expect(delRebalance.validation.inorderKeys).toEqual([30, 40, 50, 60, 70]);
    expect(delRebalance.finalSnap.metrics.freeCount).toBe(1);

    // Delete 2-child root node
    const delRoot = runAvl('delete', [40, 20, 60, 10, 30, 50, 70], 40);
    expect(delRoot.validation.isValidBst).toBe(true);
    expect(delRoot.validation.isBalanced).toBe(true);
    expect(delRoot.validation.heightsAccurate).toBe(true);
    expect(delRoot.validation.inorderKeys).toEqual([10, 20, 30, 50, 60, 70]);

    // Delete non-existent key
    const delMissing = runAvl('delete', [20, 10, 30], 999);
    expect(delMissing.finalSnap.alert?.type).toBe('error');
    expect(delMissing.finalSnap.metrics.freeCount).toBe(0);
    expect(delMissing.validation.inorderKeys).toEqual([10, 20, 30]);
  });

  it('keeps activeLine within template line bounds across build, insert, and delete', () => {
    for (const preset of AVL_PRESETS) {
      const { engine, template } = runAvl('build', preset.sequence);
      for (const frame of engine.getAll()) {
        expect(frame.activeLine).toBeGreaterThanOrEqual(1);
        expect(frame.activeLine).toBeLessThanOrEqual(template.lines.length);
      }
    }

    const del = runAvl('delete', [40, 20, 60, 10, 30, 50, 70], 40);
    for (const frame of del.engine.getAll()) {
      expect(frame.activeLine).toBeGreaterThanOrEqual(1);
      expect(frame.activeLine).toBeLessThanOrEqual(del.template.lines.length);
    }
  });
});
