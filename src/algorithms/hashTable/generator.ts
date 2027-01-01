import {
  AddressAllocator,
  type AslFailTerm,
  type AslSuccessTerm,
  type HashAslBreakdown,
  type HashChainNode,
  type HashCollisionMode,
  type HashSlotSnapshot,
  type HashTableSnapshotState,
  type SnapshotInput,
} from '../../engine';
import type { HashTableParams } from './types';

function hashMod(key: number, p: number): number {
  return ((key % p) + p) % p;
}

/**
 * Pure 408-compliant ASL calculator for both Linear Probing and Chaining.
 * - Linear probing ASL_fail strictly uses denominator = p (addresses 0..p-1),
 *   counting probes up to AND INCLUDING the first empty slot.
 * - Chaining ASL_fail strictly uses denominator = p (addresses 0..p-1),
 *   counting (chainLen + 1) comparisons including the terminating NULL check.
 */
export function computeHashAsl(
  mode: HashCollisionMode,
  tableSize: number,
  divisor: number,
  linearSlots: readonly (number | null)[],
  chains: readonly (readonly HashChainNode[])[],
): HashAslBreakdown {
  const m = tableSize;
  const p = Math.min(divisor, m);

  if (mode === 'linear-probing') {
    const successTerms: AslSuccessTerm[] = [];
    for (let slotIdx = 0; slotIdx < m; slotIdx++) {
      const key = linearSlots[slotIdx];
      if (key === null) continue;
      const home = hashMod(key, p);
      const path: number[] = [];
      let probes = 0;
      for (let step = 0; step < m; step++) {
        const idx = (home + step) % m;
        path.push(idx);
        probes += 1;
        if (linearSlots[idx] === key) break;
      }
      successTerms.push({ key, homeAddr: home, probes, pathIndices: path });
    }

    const failTerms: AslFailTerm[] = [];
    for (let addr = 0; addr < p; addr++) {
      const path: number[] = [];
      let probes = 0;
      for (let step = 0; step < m; step++) {
        const idx = (addr + step) % m;
        path.push(idx);
        probes += 1;
        if (linearSlots[idx] === null) break;
      }
      failTerms.push({ addr, probes, pathIndices: path });
    }

    const successNum = successTerms.reduce((acc, t) => acc + t.probes, 0);
    const successDen = successTerms.length;
    const failNum = failTerms.reduce((acc, t) => acc + t.probes, 0);
    const failDen = p;

    return {
      successTerms,
      successNumerator: successNum,
      successDenominator: successDen,
      successValue: successDen > 0 ? successNum / successDen : 0,
      failTerms,
      failNumerator: failNum,
      failDenominator: failDen,
      failValue: failDen > 0 ? failNum / failDen : 0,
      loadFactor: m > 0 ? successDen / m : 0,
    };
  }

  // Chaining mode
  const successTerms: AslSuccessTerm[] = [];
  let totalInserted = 0;
  for (let addr = 0; addr < m; addr++) {
    const chain = chains[addr];
    chain.forEach((node, pos0) => {
      totalInserted += 1;
      successTerms.push({
        key: node.key,
        homeAddr: addr,
        probes: pos0 + 1,
        pathIndices: [addr],
      });
    });
  }

  const failTerms: AslFailTerm[] = [];
  for (let addr = 0; addr < p; addr++) {
    const len = chains[addr].length;
    failTerms.push({
      addr,
      probes: len + 1, // Includes terminating NULL check per 408 convention
      pathIndices: [addr],
    });
  }

  const successNum = successTerms.reduce((acc, t) => acc + t.probes, 0);
  const failNum = failTerms.reduce((acc, t) => acc + t.probes, 0);

  return {
    successTerms,
    successNumerator: successNum,
    successDenominator: totalInserted,
    successValue: totalInserted > 0 ? successNum / totalInserted : 0,
    failTerms,
    failNumerator: failNum,
    failDenominator: p,
    failValue: p > 0 ? failNum / p : 0,
    loadFactor: m > 0 ? totalInserted / m : 0,
  };
}

export function generateHashTableSnapshots(params: HashTableParams): SnapshotInput[] {
  const m = Math.max(5, Math.min(17, Math.trunc(params.tableSize)));
  const p = Math.max(2, Math.min(m, Math.trunc(params.divisor)));
  const mode = params.mode;

  const allocator = new AddressAllocator(0x5040);
  let nodeSeq = 0;
  const linearSlots: (number | null)[] = new Array(m).fill(null);
  const chains: HashChainNode[][] = Array.from({ length: m }, () => []);
  const frames: SnapshotInput[] = [];
  const metrics = { pointerHops: 0, comparisons: 0, allocCount: 0, freeCount: 0 };

  const makeSnapshot = (opts: {
    activeLine: number;
    action: 'build' | 'search';
    currentKey?: number;
    homeAddr?: number;
    probePath?: number[];
    slotStatusOverrides?: Record<number, HashSlotSnapshot['status']>;
    activeChainNodeId?: string;
    activeChainStatus?: HashChainNode['status'];
    searchResult?: 'found' | 'not-found';
    searchComparisons?: number;
    variables?: Record<string, string>;
    narration: string;
    alert?: SnapshotInput['alert'];
  }) => {
    const asl = computeHashAsl(mode, m, p, linearSlots, chains);
    const slots: HashSlotSnapshot[] = Array.from({ length: m }, (_, idx) => {
      const val = linearSlots[idx];
      const defaultStatus: HashSlotSnapshot['status'] =
        mode === 'linear-probing'
          ? val === null
            ? 'empty'
            : 'occupied'
          : chains[idx].length === 0
            ? 'empty'
            : 'occupied';

      const chainCopy: HashChainNode[] = chains[idx].map((cn) => ({
        ...cn,
        status:
          opts.activeChainNodeId === cn.id
            ? (opts.activeChainStatus ?? 'active')
            : 'normal',
      }));

      return {
        index: idx,
        value: val,
        status: opts.slotStatusOverrides?.[idx] ?? defaultStatus,
        chain: chainCopy,
      };
    });

    const state: HashTableSnapshotState = {
      mode,
      action: opts.action,
      tableSize: m,
      divisor: p,
      slots,
      currentKey: opts.currentKey,
      homeAddr: opts.homeAddr,
      probePath: opts.probePath ? [...opts.probePath] : [],
      searchResult: opts.searchResult,
      searchComparisons: opts.searchComparisons,
      asl,
    };

    frames.push({
      structureType: 'hash-table',
      nodes: [],
      pointers: [],
      brokenEdges: [],
      activeLine: opts.activeLine,
      variables: {
        表长m: String(m),
        模数p: String(p),
        装填因子α: asl.loadFactor.toFixed(2),
        ...opts.variables,
      },
      narration: opts.narration,
      metrics: { ...metrics },
      alert: opts.alert,
      hashTableState: state,
    });
  };

  // Helper to silently populate table before 'search' mode
  const populateSilently = () => {
    for (const key of params.keys) {
      const h0 = hashMod(key, p);
      if (mode === 'linear-probing') {
        for (let step = 0; step < m; step++) {
          const idx = (h0 + step) % m;
          if (linearSlots[idx] === key) break;
          if (linearSlots[idx] === null) {
            linearSlots[idx] = key;
            break;
          }
        }
      } else {
        if (!chains[h0].some((n) => n.key === key)) {
          chains[h0].push({
            id: `hn_${++nodeSeq}`,
            address: allocator.next(),
            key,
            status: 'normal',
          });
        }
      }
    }
  };

  // =========================================================================
  // ACTION 1: BUILD HASH TABLE
  // =========================================================================
  if (params.action === 'build') {
    makeSnapshot({
      activeLine: 1,
      action: 'build',
      narration:
        mode === 'linear-probing'
          ? `初始化表长 m=${m} 的空散列表，散列函数 H(key) = key % ${p}，冲突处理：开放定址·线性探测。`
          : `初始化表长 m=${m} 的散列表指针数组，散列函数 H(key) = key % ${p}，冲突处理：拉链法（链地址法）。`,
    });

    for (const key of params.keys) {
      const h0 = hashMod(key, p);

      if (mode === 'linear-probing') {
        const path: number[] = [];
        let placed = false;

        makeSnapshot({
          activeLine: 2,
          action: 'build',
          currentKey: key,
          homeAddr: h0,
          probePath: [h0],
          slotStatusOverrides: { [h0]: 'probing' },
          variables: { key: String(key), h0: `${key} % ${p} = ${h0}` },
          narration: `准备插入 ${key}：计算初始散列地址 H(${key}) = ${key} % ${p} = ${h0}。`,
        });

        for (let step = 0; step < m; step++) {
          const idx = (h0 + step) % m;
          path.push(idx);
          metrics.comparisons += 1;
          metrics.pointerHops += 1;

          if (linearSlots[idx] === key) {
            placed = true;
            makeSnapshot({
              activeLine: 6,
              action: 'build',
              currentKey: key,
              homeAddr: h0,
              probePath: path,
              slotStatusOverrides: { [idx]: 'found' },
              variables: { key: String(key), idx: String(idx) },
              narration: `槽位 [${idx}] 已存在关键字 ${key}，跳过重复插入。`,
            });
            break;
          }

          if (linearSlots[idx] === null) {
            linearSlots[idx] = key;
            placed = true;
            makeSnapshot({
              activeLine: 6,
              action: 'build',
              currentKey: key,
              homeAddr: h0,
              probePath: path,
              slotStatusOverrides: { [idx]: 'inserted' },
              variables: { key: String(key), 落位idx: String(idx), 探测次数: String(step + 1) },
              narration:
                step === 0
                  ? `槽位 [${idx}] 为空，直接存入 ${key}（无冲突，1 次探测）！`
                  : `历经 ${step} 次冲突后找到空槽 [${idx}]，成功存入 ${key}（共探测 ${step + 1} 次）！`,
            });
            break;
          }

          // Collision!
          makeSnapshot({
            activeLine: 8,
            action: 'build',
            currentKey: key,
            homeAddr: h0,
            probePath: path,
            slotStatusOverrides: { [idx]: 'collision' },
            variables: {
              key: String(key),
              冲突槽idx: `${idx} (存有 ${linearSlots[idx]})`,
              下一步: String((idx + 1) % m),
            },
            narration: `⚠ 冲突！槽位 [${idx}] 已被 ${linearSlots[idx]} 占用，线性探测下一槽位 (${idx}+1) % ${m} = ${(idx + 1) % m}。`,
          });
        }

        if (!placed) {
          makeSnapshot({
            activeLine: 10,
            action: 'build',
            currentKey: key,
            homeAddr: h0,
            probePath: path,
            alert: {
              type: 'error',
              title: '散列表已满，无法继续插入',
              message: `表长 m=${m} 已全部占满，关键字 ${key} 插入失败。`,
            },
            narration: `散列表已满（装填因子 α = 1.00），无法存入 ${key}！`,
          });
          break;
        }
      } else {
        // Chaining insert
        const alreadyExists = chains[h0].some((n) => n.key === key);
        metrics.comparisons += 1;
        if (alreadyExists) {
          continue;
        }
        const newNode: HashChainNode = {
          id: `hn_${++nodeSeq}`,
          address: allocator.next(),
          key,
          status: 'new',
        };
        chains[h0].push(newNode);
        metrics.allocCount += 1;
        metrics.pointerHops += chains[h0].length;

        makeSnapshot({
          activeLine: 5,
          action: 'build',
          currentKey: key,
          homeAddr: h0,
          probePath: [h0],
          slotStatusOverrides: { [h0]: 'inserted' },
          activeChainNodeId: newNode.id,
          activeChainStatus: 'new',
          variables: {
            key: String(key),
            h0: `${key} % ${p} = ${h0}`,
            新结点: newNode.address,
            链长: String(chains[h0].length),
          },
          narration:
            chains[h0].length === 1
              ? `H(${key}) = ${h0}，malloc 新结点（${newNode.address}）挂载到 ${h0} 号同义词链首！`
              : `H(${key}) = ${h0} 发生同义词冲突，malloc 新结点（${newNode.address}）顺延挂载至 ${h0} 号链第 ${chains[h0].length} 位（无线性聚集）！`,
        });
      }
    }

    const finalAsl = computeHashAsl(mode, m, p, linearSlots, chains);
    makeSnapshot({
      activeLine: mode === 'linear-probing' ? 6 : 5,
      action: 'build',
      alert: {
        type: 'success',
        title: `${mode === 'linear-probing' ? '线性探测' : '拉链法'}散列表构建完成`,
        message: `ASL成功 = ${finalAsl.successNumerator}/${finalAsl.successDenominator} (${finalAsl.successValue.toFixed(2)}) ｜ ASL失败 = ${finalAsl.failNumerator}/${finalAsl.failDenominator} (${finalAsl.failValue.toFixed(2)})`,
      },
      narration: `建表完毕！点击下方 ASL 拆解面板中任意一项，可在画布高亮对应的探测/遍历路径。`,
    });

    return frames;
  }

  // =========================================================================
  // ACTION 2: INTERACTIVE SEARCH PROBE ANIMATION
  // =========================================================================
  populateSilently();
  const target = params.searchKey;
  const h0 = hashMod(target, p);

  makeSnapshot({
    activeLine: 2,
    action: 'search',
    currentKey: target,
    homeAddr: h0,
    probePath: [h0],
    slotStatusOverrides: { [h0]: 'probing' },
    variables: { 查找目标: String(target), h0: `${target} % ${p} = ${h0}` },
    narration: `开始查找目标 key = ${target}：计算散列基址 H(${target}) = ${target} % ${p} = ${h0}。`,
  });

  if (mode === 'linear-probing') {
    const path: number[] = [];
    let cmp = 0;

    for (let step = 0; step < m; step++) {
      const idx = (h0 + step) % m;
      path.push(idx);
      cmp += 1;
      metrics.comparisons += 1;
      metrics.pointerHops += 1;

      if (linearSlots[idx] === target) {
        makeSnapshot({
          activeLine: 5,
          action: 'search',
          currentKey: target,
          homeAddr: h0,
          probePath: path,
          slotStatusOverrides: { [idx]: 'found' },
          searchResult: 'found',
          searchComparisons: cmp,
          variables: { 查找目标: String(target), 命中槽位: String(idx), 比较次数: String(cmp) },
          alert: {
            type: 'success',
            title: `查找成功！槽位 [${idx}] 命中 ${target}`,
            message: `探测路径：${path.join(' → ')}，本次查找共比较 ${cmp} 次。`,
          },
          narration: `命中目标！HT[${idx}] == ${target}，查找成功，共比较 ${cmp} 次。`,
        });
        return frames;
      }

      if (linearSlots[idx] === null) {
        makeSnapshot({
          activeLine: 6,
          action: 'search',
          currentKey: target,
          homeAddr: h0,
          probePath: path,
          slotStatusOverrides: { [idx]: 'not-found' },
          searchResult: 'not-found',
          searchComparisons: cmp,
          variables: { 查找目标: String(target), 遇空槽: String(idx), 比较次数: String(cmp) },
          alert: {
            type: 'error',
            title: `查找失败：目标 ${target} 不存在`,
            message: `探测路径 ${path.join(' → ')} 在槽位 [${idx}] 遇到空槽终止，共比较 ${cmp} 次（空槽本身计 1 次！）。`,
          },
          narration: `槽位 [${idx}] 为 EMPTY，确认关键字 ${target} 不在散列表中，本次失败查找共比较 ${cmp} 次！`,
        });
        return frames;
      }

      makeSnapshot({
        activeLine: 4,
        action: 'search',
        currentKey: target,
        homeAddr: h0,
        probePath: path,
        slotStatusOverrides: { [idx]: 'collision' },
        variables: {
          查找目标: String(target),
          当前槽idx: `${idx} (${linearSlots[idx]})`,
          累计比较: String(cmp),
        },
        narration: `HT[${idx}] = ${linearSlots[idx]} != ${target}，继续向后线性探测下一个槽位 ${(idx + 1) % m}。`,
      });
    }

    makeSnapshot({
      activeLine: 8,
      action: 'search',
      currentKey: target,
      homeAddr: h0,
      probePath: path,
      searchResult: 'not-found',
      searchComparisons: cmp,
      alert: {
        type: 'error',
        title: `查找失败：全表已满未找到 ${target}`,
        message: `完整探测 ${cmp} 个槽位均未命中 ${target}。`,
      },
      narration: `遍历整表 ${cmp} 个槽位未找到 ${target}，返回 -1。`,
    });
    return frames;
  }

  // Chaining Search
  const chain = chains[h0];
  let cmp = 0;
  for (let i = 0; i < chain.length; i++) {
    const node = chain[i];
    cmp += 1;
    metrics.comparisons += 1;
    metrics.pointerHops += 1;

    if (node.key === target) {
      makeSnapshot({
        activeLine: 5,
        action: 'search',
        currentKey: target,
        homeAddr: h0,
        probePath: [h0],
        slotStatusOverrides: { [h0]: 'found' },
        activeChainNodeId: node.id,
        activeChainStatus: 'found',
        searchResult: 'found',
        searchComparisons: cmp,
        variables: { 查找目标: String(target), 桶地址h0: String(h0), 比较次数: String(cmp) },
        alert: {
          type: 'success',
          title: `拉链查找成功！在 ${h0} 号链第 ${cmp} 结点命中 ${target}`,
          message: `命中结点地址 ${node.address}，本次共比较 ${cmp} 次。`,
        },
        narration: `命中目标！在 ${h0} 号同义词链第 ${cmp} 个结点（${node.address}）找到 ${target}。`,
      });
      return frames;
    }

    makeSnapshot({
      activeLine: 6,
      action: 'search',
      currentKey: target,
      homeAddr: h0,
      probePath: [h0],
      slotStatusOverrides: { [h0]: 'probing' },
      activeChainNodeId: node.id,
      activeChainStatus: 'visiting',
      variables: { 查找目标: String(target), 当前结点: `${node.key} (${node.address})`, 累计比较: String(cmp) },
      narration: `当前结点 ${node.key} != ${target}，指针 q = q->next 沿 ${h0} 号同义词链继续后移。`,
    });
  }

  // Terminating NULL pointer check
  cmp += 1;
  metrics.comparisons += 1;
  makeSnapshot({
    activeLine: 8,
    action: 'search',
    currentKey: target,
    homeAddr: h0,
    probePath: [h0],
    slotStatusOverrides: { [h0]: 'not-found' },
    searchResult: 'not-found',
    searchComparisons: cmp,
    variables: { 查找目标: String(target), 桶地址h0: String(h0), 比较次数: String(cmp) },
    alert: {
      type: 'error',
      title: `拉链查找失败：目标 ${target} 不存在`,
      message: `遍历完 ${h0} 号链全部 ${chain.length} 个结点并遇到 NULL，共比较 ${cmp} 次（含空指针判定）。`,
    },
    narration: `q 到达链表末尾 NULL，确认 ${target} 不存在，返回 NULL（含空指针判定共 ${cmp} 次比较）。`,
  });

  return frames;
}
