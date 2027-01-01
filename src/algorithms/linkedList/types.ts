export type LinkedListOperation =
  | 'headInsert'
  | 'tailInsert'
  | 'insertByPos'
  | 'deleteByPos'
  | 'reverse';

export interface LinkedListParams {
  operation: LinkedListOperation;
  withHeadNode: boolean;
  /** Initial list elements (for insert/delete/reverse) or input array (for head/tail build) */
  initialValues: number[];
  /** 1-based position for insertByPos / deleteByPos */
  position: number;
  /** Element value to insert for insertByPos */
  value: number;
  /** Toggle for 408 classic mistake: p->next = s before s->next = p->next */
  wrongOrder: boolean;
}

export interface OperationMeta {
  id: LinkedListOperation;
  label: string;
  shortLabel: string;
  cName: string;
  complexity: string;
  description: string;
}

export interface CodeTemplate {
  title: string;
  signature: string;
  lines: readonly string[];
  pointerVars: readonly string[];
}
