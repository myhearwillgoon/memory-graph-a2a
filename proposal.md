# memory-graph-a2a Multi-Agent Collaboration Framework - Proposal V3

**版本**: V3  
**创建时间**: 2026-04-27 00:01  
**创建者**: 小龙 (main)  
**确认者**: Chan  
**状态**: ✅ 已确认  

---

## 📋 Chan 确认的 V3 需求

### 1. SGT 修改权限

```
权限等级：最高级 (Supervision Level)
可修改者：
  - 军师 (小龙/AI) — 唯一 AI 级权限
  - Chan (人类) — 唯一人类级权限
```

**规则**：只有军师或 Chan 可以修改 SGT（Supervision Graph Table），分支 Agent 无权限。

---

### 2. 变更影响分析流程

#### a. Agent 自动分析 → Proposal 模块

```
Agent 自动分析变更影响
→ 记录存入 Proposal 模块（非 Rules 模块）
→ Proposal 包含：变更内容、影响范围、潜在冲突
```

**命名**：模块名 = `Proposal`（不是 `Rules`）

#### b. Supervision Level Agent 审阅

```
Proposal → 军师/Chan 审阅
→ 审阅重点：解决冲突矛盾（Conflicts）
→ 审阅依据：全局上下文大局观
→ 输出：最终决定
```

**为什么需要审阅**：
- Proposal 中可能包含多个冲突点
- 需要按整体上下文大局判断
- 分支 Agent 无法全局视角

#### c. 发送最终决定给分支 Agent

```
最终决定 → 分支 Agent 执行
→ 分支 Agent 按决定内容执行
→ 无自主修改权限
```

---

### 3. 权限架构总结

| 层级 | 权限 | 角色 | 示例 |
|------|------|------|------|
| **Supervision Level** | SGT 修改 + Proposal 审阅 | 军师 (小龙) / Chan | 解决冲突、全局决策 |
| **Branch Level** | 执行决定 | 分支 Agent | 按决定执行，无修改权 |

---

## 🎯 核心前提

```
Agent A（我/小龙）：负责接收用户请求、协调任务
Agent B（审核员）：负责审核合同条款
```

---

## 场景一：📋 合同审核场景

**设定**：
- Agent A（我/小龙）：负责接收用户请求、协调任务
- Agent B（审核员）：负责审核合同条款

**Workflow 逐步拆解**：

### Step 1: 用户输入触发

```
触发关键词：合同、审核、保险、违规条款
→ 我识别到这是合同场景，需要激活图谱
```

### Step 2: 写入图谱（Mapper 自动映射）

```
用户输入 → Mapper → 图谱节点/边
```

### Step 3: 事件广播（EventBus）

```
图谱更新 → EventBus → 通知 Agent B
```

### Step 4: Agent B 检索图谱（Hybrid Fusion）

```
Agent B 查询 → 向量 + 图谱融合检索
```

### Step 5: 图谱推理（Reasoning Engine）

```
图谱推理引擎 → 路径/模式推理
```

### Step 6: 结果回写图谱

```
审核结果 → 回写图谱 → 更新知识
```

---

## 场景二：⚠️ 违规检测场景

**触发关键词**：违规、异常、警报、风险

**与合同场景的区别**：

| 维度 | 合同审核 | 违规检测 |
|------|---------|---------|
| 触发词 | 合同、审核、保险 | 违规、异常、警报 |
| 推理重点 | 条款合规性 | 异常模式识别 |
| 输出 | 审核报告 | 警报通知 |

**Workflow 差异**：
```
违规检测 → 实时推理 → 立即广播 → Agent B 响应
```

---

## 场景三：💰 理赔场景

**触发关键词**：理赔、索赔、赔付、claim

**图谱 Schema**：
```
Claim → Policy → Incident → Payment
```

**Workflow 差异**：
```
理赔请求 → 图谱关联 → 多 Agent 协作 → 自动赔付
```

---

## 多 Agent 协作的核心机制

```
1. 事件驱动 (EventBus)
2. 图谱共享 (Shared Graph)
3. Hybrid Fusion 检索
4. Reasoning Engine 推理
```

---

## 关键词触发对照表

| 关键词 | 场景 | 触发 Agent | 推理类型 |
|--------|------|-----------|---------|
| 合同、审核 | 合同审核 | Agent A + B | 条款合规性 |
| 违规、异常 | 违规检测 | Agent A + B | 异常模式 |
| 理赔、索赔 | 理赔 | Agent A + B | 关联推理 |

---

## 核心区别总结

| 维度 | lancedb-pro | graph-a2a |
|------|-------------|-----------|
| 记忆方式 | "我记得什么" | "我记得什么 + 它们之间有什么关系 + 这意味着什么" |
| 检索方式 | 扁平检索 | 图谱推理 |
| 多 Agent | 无 | 事件驱动 + 图谱共享 |

---

## 📋 待办事项

- [x] **Chan 审阅本方案** — ✅ 已确认 V3 版本
- [ ] **开发 memory-graph-a2a Skill** — 按场景逐步实现
- [ ] **实现 EventBus 事件广播** — 多 Agent 协作核心
- [ ] **实现 Hybrid Fusion 检索** — 向量 + 图谱融合
- [ ] **实现 Reasoning Engine** — 图谱推理引擎
- [ ] **端到端测试** — 三个场景全覆盖

---

**备注**: 此方案为 memory-graph-a2a 多 Agent 协作的完整 Workflow 设计，V3 版本已由 Chan 确认细节。

*小龙 🐉 - 2026-04-27 00:01*
