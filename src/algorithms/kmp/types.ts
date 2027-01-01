import type { KmpPhase } from '../../engine';
import type { CodeTemplate } from '../linkedList/types';

export interface KmpParams {
  phase: KmpPhase;
  text: string;
  pattern: string;
  useNextVal: boolean;
}

export interface KmpPreset {
  id: string;
  label: string;
  shortLabel: string;
  text: string;
  pattern: string;
  description: string;
}

export const KMP_PRESETS: readonly KmpPreset[] = [
  {
    id: 'wangdao-12',
    label: '408 真题 ababaaababaa',
    shortLabel: 'ababaaababaa',
    text: 'ababaababaaababaa',
    pattern: 'ababaaababaa',
    description: '王道 408 必背 12 位模式串，next 与 nextval 对比极佳',
  },
  {
    id: 'aaaab-opt',
    label: 'nextval 极限优化 aaaab',
    shortLabel: 'aaaab 优化',
    text: 'aaabaaaabaaab',
    pattern: 'aaaab',
    description: 'next=[0,1,2,3,4] vs nextval=[0,0,0,0,4]，大幅减少无效比较',
  },
  {
    id: 'yan-classic',
    label: '严蔚敏经典 abcac',
    shortLabel: 'abcac 匹配',
    text: 'ababcabcacbab',
    pattern: 'abcac',
    description: '严蔚敏教材经典匹配例题，清晰演示主串 i 不回溯',
  },
];

export type KmpCodeTemplate = CodeTemplate;
