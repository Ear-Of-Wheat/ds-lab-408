# DS-Lab 408 · C 语言数据结构交互式可视化实验室

面向中国计算机考研 408 的开源交互式 C 语言数据结构可视化实验室（Stage 1：单链表深度版）。

## 核心特性（Stage 1）

- **通用状态快照引擎（`src/engine`）**：完全解耦、深度不可变的帧序列 `Snapshot[]`，支持任意步进、拖拽跳转与实时复杂度统计（`pointerHops`、`comparisons`、`allocCount`、`freeCount`），架构预留 `binary-tree` / `graph` 扩展能力。
- **单链表 408 完整操作集（`src/algorithms/linkedList`）**：
  - 头插法建表（`List_HeadInsert`）
  - 尾插法建表（`List_TailInsert`）
  - 按位序插入（`ListInsert`）+ **408 经典翻车现场**错误写法对比（先 `p->next = s` 再 `s->next = p->next`，可视化 `s->next = s` 自环死循环弧线、断链红色虚线残影、后续泄漏结点灰化标红与 `Memory Leak` 顶部警示）
  - 按位序删除（`ListDelete`，含 `&e` 带回与 `free(q)` 释放）
  - 原地逆置（`ListReverse`：带头结点头插摘链法 / 不带头结点三指针法）
- **带头结点 vs 不带头结点一键切换**：王道/严蔚敏风格 C 代码、指针初始化及边界分支实时同步切换。
- **代码 ↔ 画布双向联动**：悬停或点击左侧 C 代码指针变量（`L`、`p`、`s`、`q`、`r`、`pre`、`cur`、`next`）同步高亮画布指针与目标结点；点击任意 `LNode` 卡片弹出结构体内存切片浮窗。
- **A/B 双主题一键切换**：
  - **极客暗夜实验室（默认）**：`#0B0E14` 点阵网格画布 + `#38BDF8` 冷青外发光 + `#FBBF24` 代码聚焦。
  - **暖纸手账与工科蓝图**：`#FAF8F5` 坐标方格纸纹理 + `#2563EB` 工程蓝 + `#6D28D9` 内存地址铭牌。
- **桌面端与平板横屏双端适配**：支持 `Space`（播放/暂停）、`←`/`→`（单步）、`R`（重置）、画布拖拽平移与滚轮缩放、全工具按钮 `≥ 44×44px` 触控热区、左侧代码面板一键折叠全屏看画布。

## 本地开发与测试

```bash
npm install
npm run dev        # 启动本地开发服务器
npx vitest run     # 运行单元测试
npm run build      # TypeScript 校验 + Vite 生产构建
```

## 目录结构

```text
src/
├── engine/               # 通用不可变 SnapshotEngine 与地址分配器
├── algorithms/linkedList # 单链表王道/严蔚敏 C 代码模板与快照生成器
├── components/           # SVG 画布、C 代码面板、结构体浮窗、时间轴与顶部工具栏
├── themes/               # A/B 双主题 CSS 变量系统
└── tests/                # Vitest 单元测试套件
```