import { describe, expect, it } from 'vitest';
import {
  BINARY_TREE_PRESETS,
  generateBinaryTreeSnapshots,
  getBinaryTreeTemplate,
  parseLevelOrderInput,
  type BinaryTreeTraversal,
  type TraversalImpl,
} from '../algorithms/binaryTree';
import { SnapshotEngine } from '../engine';

function runTraversal(
  levelOrderInput: (number | null)[],
  traversal: BinaryTreeTraversal,
  impl: TraversalImpl = 'recursive',
) {
  const frames = generateBinaryTreeSnapshots({
    traversal,
    impl,
    levelOrderInput,
  });
  const engine = new SnapshotEngine(frames);
  const template = getBinaryTreeTemplate(traversal, impl);
  const finalSnap = engine.getAt(engine.getTotal() - 1)!;
  return {
    engine,
    template,
    finalSnap,
    output: finalSnap.outputSequence ?? [],
  };
}

describe('Binary Tree Traversal — 递归与非递归严格一致性', () => {
  const asymmetric = BINARY_TREE_PRESETS[0].values; // [1, 2, 3, null, 4, 5, 6]

  it('produces exact expected outputs on 408 classic asymmetric tree [1, 2, 3, null, 4, 5, 6]', () => {
    expect(runTraversal(asymmetric, 'preorder', 'recursive').output).toEqual([1, 2, 4, 3, 5, 6]);
    expect(runTraversal(asymmetric, 'preorder', 'iterative').output).toEqual([1, 2, 4, 3, 5, 6]);

    expect(runTraversal(asymmetric, 'inorder', 'recursive').output).toEqual([2, 4, 1, 5, 3, 6]);
    expect(runTraversal(asymmetric, 'inorder', 'iterative').output).toEqual([2, 4, 1, 5, 3, 6]);

    expect(runTraversal(asymmetric, 'postorder', 'recursive').output).toEqual([4, 2, 5, 6, 3, 1]);
    expect(runTraversal(asymmetric, 'postorder', 'iterative').output).toEqual([4, 2, 5, 6, 3, 1]);

    expect(runTraversal(asymmetric, 'levelorder').output).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it.each(BINARY_TREE_PRESETS)(
    'matches recursive vs iterative outputs for all traversals on preset "$label"',
    (preset) => {
      for (const traversal of ['preorder', 'inorder', 'postorder'] as const) {
        const rec = runTraversal(preset.values, traversal, 'recursive');
        const iter = runTraversal(preset.values, traversal, 'iterative');
        expect(iter.output).toEqual(rec.output);
        expect(rec.finalSnap.alert?.type).toBe('success');
        expect(iter.finalSnap.alert?.type).toBe('success');
      }

      const level = runTraversal(preset.values, 'levelorder');
      const expectedNonNull = preset.values.filter((v): v is number => v !== null);
      expect(level.output).toEqual(expectedNonNull);
    },
  );

  it('handles empty tree [] and single-node tree [42] cleanly across all modes', () => {
    const modes: [BinaryTreeTraversal, TraversalImpl][] = [
      ['preorder', 'recursive'],
      ['preorder', 'iterative'],
      ['inorder', 'recursive'],
      ['inorder', 'iterative'],
      ['postorder', 'recursive'],
      ['postorder', 'iterative'],
      ['levelorder', 'iterative'],
    ];

    for (const [traversal, impl] of modes) {
      const empty = runTraversal([], traversal, impl);
      expect(empty.output).toEqual([]);
      expect(empty.finalSnap.nodes.length).toBe(0);

      const single = runTraversal([42], traversal, impl);
      expect(single.output).toEqual([42]);
    }
  });

  it('populates real-time auxStructure (call-stack / stack / queue) and quiz checkpoints', () => {
    const recIn = runTraversal(asymmetric, 'inorder', 'recursive');
    expect(recIn.engine.getAll().some((f) => (f.auxStructure?.items.length ?? 0) > 0)).toBe(true);
    expect(recIn.finalSnap.auxStructure?.kind).toBe('call-stack');
    expect(recIn.finalSnap.auxStructure?.items.length).toBe(0);

    const iterPost = runTraversal(asymmetric, 'postorder', 'iterative');
    expect(iterPost.finalSnap.auxStructure?.kind).toBe('stack');
    expect(iterPost.engine.getAll().some((f) => (f.auxStructure?.items.length ?? 0) >= 2)).toBe(true);

    const level = runTraversal(asymmetric, 'levelorder');
    expect(level.finalSnap.auxStructure?.kind).toBe('queue');
    expect(level.engine.getAll().some((f) => f.quiz !== undefined)).toBe(true);

    // Every quiz checkpoint's options include its correctAnswer
    for (const frame of iterPost.engine.getAll()) {
      if (frame.quiz) {
        expect(frame.quiz.options).toContain(frame.quiz.correctAnswer);
      }
    }
  });

  it('keeps activeLine within template bounds and produces collision-free tree coordinates', () => {
    const modes: [BinaryTreeTraversal, TraversalImpl][] = [
      ['preorder', 'recursive'],
      ['preorder', 'iterative'],
      ['inorder', 'recursive'],
      ['inorder', 'iterative'],
      ['postorder', 'recursive'],
      ['postorder', 'iterative'],
      ['levelorder', 'iterative'],
    ];

    for (const [traversal, impl] of modes) {
      const { engine, template, finalSnap } = runTraversal(
        BINARY_TREE_PRESETS[2].values,
        traversal,
        impl,
      );
      for (const frame of engine.getAll()) {
        expect(frame.activeLine).toBeGreaterThanOrEqual(1);
        expect(frame.activeLine).toBeLessThanOrEqual(template.lines.length);
      }
      // Verify no two nodes share the same (x, y) coordinate
      const coordKeys = new Set(finalSnap.nodes.map((n) => `${n.x},${n.y}`));
      expect(coordKeys.size).toBe(finalSnap.nodes.length);
    }
  });
});

describe('parseLevelOrderInput', () => {
  it('parses integers and null placeholders and rejects invalid roots', () => {
    expect(parseLevelOrderInput('1, 2, 3, null, 4, #, 6')).toEqual({
      values: [1, 2, 3, null, 4, null, 6],
      error: null,
    });
    expect(parseLevelOrderInput('')).toEqual({ values: [], error: null });
    expect(parseLevelOrderInput('null, 1, 2').error).toBeTruthy();
    expect(parseLevelOrderInput('1, abc').error).toBeTruthy();
  });
});
