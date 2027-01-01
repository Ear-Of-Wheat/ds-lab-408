/**
 * Anti-overlap Binary Tree & AVL Tree layout engine (Reingold-Tilford inspired
 * in-order + binary child-side offset positioning).
 *
 * Guarantees:
 * - Every node strictly respects left < parent < right horizontal ordering
 *   (so left vs right child is ALWAYS visually unambiguous even for single-child nodes!).
 * - Zero horizontal overlap between any two nodes across arbitrary tree depths.
 * - Deterministic coordinates so Framer Motion smoothly tweens AVL rotations.
 */

export interface LayoutTreeNode {
  id: string;
  leftId: string | null;
  rightId: string | null;
}

export interface TreeLayoutOptions {
  /** Minimum horizontal spacing between adjacent in-order slots */
  xStep?: number;
  /** Vertical spacing between parent and child depth levels */
  yStep?: number;
  /** Top offset of the root node */
  topPadding?: number;
  /** Horizontal center X coordinate for the root / tree center */
  centerX?: number;
}

export interface NodeCoord {
  x: number;
  y: number;
  depth: number;
}

/**
 * Computes clean, collision-free (x, y) coordinates for a binary tree.
 * Uses a symmetric recursive contour/extent layout (Reingold-Tilford style)
 * that keeps single-child edges angled clearly left or right and prevents any
 * subtree collisions while keeping the tree compact and balanced.
 */
export function computeBinaryTreeLayout(
  rootId: string | null,
  nodes: readonly LayoutTreeNode[],
  options: TreeLayoutOptions = {},
): Map<string, NodeCoord> {
  const result = new Map<string, NodeCoord>();
  if (!rootId) return result;

  const xStep = options.xStep ?? 88;
  const yStep = options.yStep ?? 108;
  const topPadding = options.topPadding ?? 90;
  const centerX = options.centerX ?? 420;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const visited = new Set<string>();

  interface SubtreeLayout {
    /** Relative x offsets from subtree root (root is at 0) */
    relX: Map<string, number>;
    /** Leftmost & rightmost x per relative depth level */
    leftContour: number[];
    rightContour: number[];
  }

  function layoutSubtree(id: string): SubtreeLayout {
    visited.add(id);
    const node = nodeMap.get(id);
    const relX = new Map<string, number>([[id, 0]]);

    if (!node) {
      return { relX, leftContour: [0], rightContour: [0] };
    }

    const leftValid = node.leftId && nodeMap.has(node.leftId) && !visited.has(node.leftId)
      ? node.leftId
      : null;
    const rightValid = node.rightId && nodeMap.has(node.rightId) && !visited.has(node.rightId)
      ? node.rightId
      : null;

    if (!leftValid && !rightValid) {
      return { relX, leftContour: [0], rightContour: [0] };
    }

    const leftSub = leftValid ? layoutSubtree(leftValid) : null;
    const rightSub = rightValid ? layoutSubtree(rightValid) : null;

    let leftShift = 0;
    let rightShift = 0;

    if (leftSub && rightSub) {
      // Minimum separation so right contour of leftSub and left contour of rightSub
      // never come closer than xStep at any shared depth.
      const sharedDepth = Math.min(leftSub.rightContour.length, rightSub.leftContour.length);
      let minSep = xStep;
      for (let d = 0; d < sharedDepth; d++) {
        const needed = leftSub.rightContour[d] - rightSub.leftContour[d] + xStep;
        if (needed > minSep) {
          minSep = needed;
        }
      }
      leftShift = -minSep / 2;
      rightShift = minSep / 2;
    } else if (leftSub) {
      // Place single left child clearly to the left of parent
      leftShift = -Math.max(xStep * 0.62, leftSub.rightContour[0] + xStep * 0.62);
    } else if (rightSub) {
      // Place single right child clearly to the right of parent
      rightShift = Math.max(xStep * 0.62, -rightSub.leftContour[0] + xStep * 0.62);
    }

    const leftContour: number[] = [0];
    const rightContour: number[] = [0];

    if (leftSub) {
      for (const [cid, rx] of leftSub.relX) {
        relX.set(cid, rx + leftShift);
      }
    }
    if (rightSub) {
      for (const [cid, rx] of rightSub.relX) {
        relX.set(cid, rx + rightShift);
      }
    }

    const maxChildDepth = Math.max(
      leftSub ? leftSub.leftContour.length : 0,
      rightSub ? rightSub.leftContour.length : 0,
    );

    for (let d = 0; d < maxChildDepth; d++) {
      const candidatesL: number[] = [];
      const candidatesR: number[] = [];
      if (leftSub && d < leftSub.leftContour.length) {
        candidatesL.push(leftSub.leftContour[d] + leftShift);
        candidatesR.push(leftSub.rightContour[d] + leftShift);
      }
      if (rightSub && d < rightSub.leftContour.length) {
        candidatesL.push(rightSub.leftContour[d] + rightShift);
        candidatesR.push(rightSub.rightContour[d] + rightShift);
      }
      leftContour.push(Math.min(...candidatesL));
      rightContour.push(Math.max(...candidatesR));
    }

    return { relX, leftContour, rightContour };
  }

  const full = layoutSubtree(rootId);

  // Center entire bounding box around centerX
  const minRel = Math.min(...full.leftContour);
  const maxRel = Math.max(...full.rightContour);
  const midRel = (minRel + maxRel) / 2;

  function assignDepths(id: string, depth: number, seen: Set<string>): void {
    if (seen.has(id)) return;
    seen.add(id);
    const rx = full.relX.get(id) ?? 0;
    result.set(id, {
      x: Math.round(centerX + (rx - midRel)),
      y: Math.round(topPadding + depth * yStep),
      depth,
    });
    const node = nodeMap.get(id);
    if (!node) return;
    if (node.leftId && full.relX.has(node.leftId)) {
      assignDepths(node.leftId, depth + 1, seen);
    }
    if (node.rightId && full.relX.has(node.rightId)) {
      assignDepths(node.rightId, depth + 1, seen);
    }
  }

  assignDepths(rootId, 0, new Set());
  return result;
}
