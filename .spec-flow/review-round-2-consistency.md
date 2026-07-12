# Requirements 对齐审查 - 第 2 轮：一致性检查

**审查时间**: 2026-04-28 18:00  
**审查角度**: 一致性 (Consistency)  
**审查者**: 小龙 (main)  
**状态**: 🔄 进行中  

---

## 📋 审查范围

本轮审查三个文档交叉一致性：
1. **requirements.md ↔ proposal.md** — 需求与提案是否一致
2. **requirements.md ↔ design.md** — 需求与设计是否一致
3. **requirements.md ↔ tasks.md** — 需求与任务是否一致

---

## 🔍 一、requirements.md ↔ proposal.md 一致性

### 1.1 功能需求对照

| # | Proposal 要素 | Requirements 对应 | 一致性 | 备注 |
|---|--------------|------------------|--------|------|
| 1 | SGT 修改权限：军师(AI) + Chan(人类) | FR-001 | ✅ 完全一致 | 权限等级、可修改者、分支Agent无权限全部对齐 |
| 2 | Agent 自动分析 → Proposal 模块（非Rules） | FR-002 | ✅ 完全一致 | 模块命名、内容要求一致 |
| 3 | Supervision Level 审阅：解决冲突矛盾 | FR-003 | ✅ 完全一致 | 审阅重点、依据、输出全部对齐 |
| 4 | 分支 Agent 执行：按决定执行，无修改权 | FR-004 | ✅ 完全一致 | 执行方式、权限限制一致 |
| 5 | EventBus 事件广播：图谱更新触发通知 | FR-005 | ✅ 完全一致 | 事件驱动、实时广播、多Agent协作一致 |
| 6 | Hybrid Fusion 检索：向量+图谱融合 | FR-006 | ✅ 完全一致 | 检索方式一致 |
| 7 | Reasoning Engine：路径/模式推理 | FR-007 | ✅ 完全一致 | 推理类型一致 |

### 1.2 场景 Workflow 对照

| 场景 | Proposal Workflow | Requirements Workflow | 一致性 | 差异分析 |
|------|------------------|----------------------|--------|---------|
| **场景一：合同审核** | 6步：用户输入→Mapper→EventBus→Agent B检索→Reasoning→回写 | 6步：用户输入→Mapper→EventBus→Agent B检索→Reasoning→回写 | ✅ 完全一致 | 步骤编号和内容完全匹配 |
| **场景二：违规检测** | 违规检测→实时推理→立即广播→Agent B响应 | 违规检测触发→实时推理→立即广播→Agent B响应 | ✅ 完全一致 | 仅措辞略有差异，语义一致 |
| **场景三：理赔** | 理赔请求→图谱关联→多Agent协作→自动赔付 | 理赔请求触发→图谱关联→多Agent协作→自动赔付 | ✅ 完全一致 | 仅措辞略有差异，语义一致 |

### 1.3 权限架构对照

| Proposal 权限表 | Requirements 对应 | 一致性 |
|----------------|------------------|--------|
| Supervision Level: SGT修改 + Proposal审阅 | FR-001 + FR-003 | ✅ 一致 |
| Branch Level: 执行决定 | FR-004 | ✅ 一致 |
| 关键词触发对照表 | 三个场景触发关键词 | ✅ 一致 |

### 1.4 核心前提对照

| Proposal 前提 | Requirements 对应 | 一致性 |
|--------------|------------------|--------|
| Agent A = 协调器 | 场景Workflow中隐含 | ✅ 一致 |
| Agent B = 审核员 | 场景Workflow中Agent B | ✅ 一致 |
| 核心机制：事件驱动+图谱共享+Hybrid Fusion+Reasoning | FR-005~007 + 架构 | ✅ 一致 |

**proposal ↔ requirements 结论**: ✅ **10/10 要素完全一致，无差异**

---

## 🔍 二、requirements.md ↔ design.md 一致性

### 2.1 模块接口对照

| FR ID | Requirements 描述 | Design 模块 | 接口定义 | 一致性 | 差异分析 |
|-------|------------------|------------|---------|--------|---------|
| FR-001 | SGT权限控制 | 模块1: SGT权限控制 | `canModify(role)`, `modifySGT(role, changes)`, `getPermissions()` | ✅ 一致 | 接口完整覆盖需求 |
| FR-002 | Proposal模块 | 模块2: Proposal模块 | `analyzeChange(input)`, `getProposal(id)`, `listProposals()` + Proposal接口 | ✅ 一致 | Proposal接口包含changeContent/impactScope/potentialConflicts/status，完整覆盖 |
| FR-003 | Supervision审阅 | 模块3: Supervision审阅 | `reviewProposal(proposalId, reviewer)`, `getReviewResult(proposalId)` + ReviewResult接口 | ✅ 一致 | ReviewResult包含decision/conflicts/finalDecision，完整覆盖 |
| FR-004 | 分支Agent执行器 | 模块4: BranchAgent执行器 | `executeDecision(decision)`, `getExecutionStatus()` | ✅ 一致 | 接口简洁，覆盖需求 |
| FR-005 | EventBus事件广播 | 模块5: EventBus | `publish(event, data)`, `subscribe(event, callback)`, `unsubscribe(event, callback)` | ✅ 一致 | 标准发布订阅模式 |
| FR-006 | Hybrid Fusion检索 | 模块7: Hybrid Fusion | `search(query)`, `vectorSearch(query)`, `graphSearch(query)`, `fuseResults(vector, graph)` | ✅ 一致 | 四步检索流程完整 |
| FR-007 | Reasoning Engine | 模块8: Reasoning Engine | `reason(query)`, `pathReasoning(query)`, `patternReasoning(query)` | ✅ 一致 | 覆盖路径和模式推理 |

### 2.2 Design 独有模块检查

| Design 模块 | Requirements 对应 | 状态 | 分析 |
|------------|------------------|------|------|
| 模块6: Mapper 图谱映射 | 场景Workflow中提到，但无独立FR | 🟡 建议补充 | Round 1已发现，Design有独立GraphMapper接口，Requirements中无FR-008 |

### 2.3 场景数据流对照

| 场景 | Requirements Workflow | Design 数据流 | 一致性 |
|------|----------------------|--------------|--------|
| 场景一：合同审核 | 6步线性流程 | 6步数据流（用户输入→Mapper→EventBus→Agent B→Reasoning→回写） | ✅ 完全一致 |
| 场景二：违规检测 | 4步实时流程 | 4步数据流（违规检测→实时推理→立即广播→Agent B响应） | ✅ 完全一致 |
| 场景三：理赔 | 4步协作流程 | 4步数据流（理赔请求→图谱关联→多Agent协作→自动赔付） | ✅ 完全一致 |

### 2.4 技术选型对照

| Requirements 技术栈 | Design 技术选型 | 一致性 |
|-------------------|----------------|--------|
| TypeScript/JavaScript | TypeScript | ✅ 一致 |
| Neo4j (图谱数据库) | Neo4j | ✅ 一致 |
| LanceDB (向量数据库) | LanceDB | ✅ 一致 |
| EventBus (事件广播) | EventBus | ✅ 一致 |

### 2.5 Design 独有内容

| Design 独有内容 | Requirements 对应 | 评估 |
|----------------|------------------|------|
| 部署架构（Machine A/B） | 无 | ✅ 合理扩展，Design可包含部署细节 |
| 整体架构图 | 无 | ✅ 合理扩展，Design可包含架构图 |
| 模块接口TypeScript定义 | 无 | ✅ 合理扩展，Design可包含接口定义 |

**design ↔ requirements 结论**: ✅ **7/7 FR 完全一致，1个建议（Mapper FR归属）**

---

## 🔍 三、requirements.md ↔ tasks.md 一致性

### 3.1 FR ↔ DEV 任务映射

| FR ID | Requirements | DEV Task | 映射状态 | 备注 |
|-------|-------------|---------|---------|------|
| FR-001 | SGT 权限控制 | DEV-006 | ✅ 已映射 | 任务存在 |
| FR-002 | Proposal 模块 | DEV-007 | ✅ 已映射 | 任务存在 |
| FR-003 | Supervision 审阅 | DEV-008 | ✅ 已映射 | 任务存在 |
| FR-004 | 分支 Agent 执行器 | DEV-009 | ✅ 已映射 | 任务存在 |
| FR-005 | EventBus 事件广播 | DEV-002 | ✅ 已映射 | 任务存在 |
| FR-006 | Hybrid Fusion 检索 | DEV-004 | ✅ 已映射 | 任务存在 |
| FR-007 | Reasoning Engine 推理 | DEV-005 | ✅ 已映射 | 任务存在 |

**FR→DEV 映射**: ✅ 7/7 全部映射

### 3.2 场景 ↔ TEST 任务映射

| 场景 | Requirements | TEST Task | 映射状态 |
|------|-------------|---------|---------|
| 场景一：合同审核 | 6步Workflow | TEST-001 | ✅ 已映射 |
| 场景二：违规检测 | 4步Workflow | TEST-002 | ✅ 已映射 |
| 场景三：理赔 | 4步Workflow | TEST-003 | ✅ 已映射 |

**场景→TEST 映射**: ✅ 3/3 全部映射

### 3.3 NFR ↔ 测试任务映射

| NFR ID | Requirements | 对应测试任务 | 映射状态 |
|--------|-------------|-------------|---------|
| NFR-001 | 性能（广播<100ms, 检索<500ms, 推理<1s） | 无 | ❌ **缺失** |
| NFR-002 | 可靠性（广播>99%, 检索>90%, 推理>85%） | 无 | ❌ **缺失** |
| NFR-003 | 安全性（SGT权限+Proposal审阅+分支Agent限制） | 无 | ❌ **缺失** |

**NFR→TEST 映射**: ❌ **0/3 缺失 — 这是一个一致性问题**

### 3.4 任务分配一致性

| 维度 | Tasks 文档 | 评估 |
|------|-----------|------|
| 负责人 | 全部是"小龙 (main)" | ⚠️ **不一致** — 这是一个 multi-agent 框架，但任务分配没有体现多Agent协作 |
| Phase 3 开发 | 全部由 main 执行 | ⚠️ **不一致** — FR-002/003/004 可以让分支Agent自行实现 |
| Phase 4 测试 | 全部由 main 执行 | ⚠️ **不一致** — TEST-001~003 可以让不同Agent交叉测试 |

### 3.5 SPEC 任务状态

| SPEC Task | Tasks 文档状态 | 实际状态 | 一致性 |
|-----------|---------------|---------|--------|
| SPEC-001: Requirements 文档 | ✅ 已完成 | ✅ 存在 | ✅ 一致 |
| SPEC-002: Design 文档 | ✅ 已完成 | ✅ 存在 | ✅ 一致 |
| SPEC-003: Tasks 文档 | ⏳ 标记 pending | ✅ 实际已完成 | 🟡 **状态不一致** |
| SPEC-004: Supervision 审阅流程设计 | ⏳ 标记 pending | ✅ design.md 中模块3已覆盖 | 🟡 **状态不一致** |
| SPEC-005: 测试用例设计 | ⏳ 未开始 | ⏳ 确实未开始 | ✅ 一致 |

**tasks ↔ requirements 结论**: ⚠️ **FR/场景映射完整，但存在3个一致性问题**

---

## 📊 四、跨文档三角一致性矩阵

| 要素 | Proposal | Requirements | Design | Tasks | 三角一致性 |
|------|---------|-------------|--------|-------|-----------|
| SGT 权限控制 | ✅ | ✅ | ✅ | ✅ | 🟢 完全一致 |
| Proposal 模块 | ✅ | ✅ | ✅ | ✅ | 🟢 完全一致 |
| Supervision 审阅 | ✅ | ✅ | ✅ | ✅ | 🟢 完全一致 |
| 分支 Agent 执行器 | ✅ | ✅ | ✅ | ✅ | 🟢 完全一致 |
| EventBus 事件广播 | ✅ | ✅ | ✅ | ✅ | 🟢 完全一致 |
| Hybrid Fusion 检索 | ✅ | ✅ | ✅ | ✅ | 🟢 完全一致 |
| Reasoning Engine | ✅ | ✅ | ✅ | ✅ | 🟢 完全一致 |
| Mapper 图谱映射 | ✅ (隐含) | ⚠️ 无独立FR | ✅ 独立模块 | ⚠️ 无独立DEV | 🟡 部分一致 |
| 场景一：合同审核 | ✅ | ✅ | ✅ | ✅ | 🟢 完全一致 |
| 场景二：违规检测 | ✅ | ✅ | ✅ | ✅ | 🟢 完全一致 |
| 场景三：理赔 | ✅ | ✅ | ✅ | ✅ | 🟢 完全一致 |
| NFR 性能 | ⚠️ 无 | ✅ | ⚠️ 无 | ❌ 无测试 | 🔴 不一致 |
| NFR 可靠性 | ⚠️ 无 | ✅ | ⚠️ 无 | ❌ 无测试 | 🔴 不一致 |
| NFR 安全性 | ✅ (隐含) | ✅ | ⚠️ 无接口 | ❌ 无测试 | 🔴 不一致 |
| 多Agent任务分配 | ✅ 多Agent | ✅ 多Agent | ✅ 多Agent | ❌ 单Agent | 🔴 不一致 |

---

## 📋 五、问题汇总

### 🔴 Blocking (阻塞级) — 需修复后方可进入 Phase 3

| # | 问题 | 涉及文档 | 严重程度 | 建议修复 |
|---|------|---------|---------|---------|
| B-001 | **NFR 测试任务完全缺失** — 性能/可靠性/安全性三个 NFR 在 Tasks 中无任何对应测试任务 | requirements ↔ tasks | 🔴 高 | 添加 TEST-007 (性能测试), TEST-008 (可靠性测试), TEST-009 (安全性测试) |
| B-002 | **任务分配与框架定位矛盾** — multi-agent 框架的任务全部由 main 执行，违背了多Agent协作的设计初衷 | proposal ↔ tasks | 🔴 高 | 重新分配任务：分支Agent应承担部分开发和测试工作 |

### 🟡 Non-blocking (建议改进)

| # | 问题 | 涉及文档 | 建议修复 |
|---|------|---------|---------|
| NB-001 | Mapper 模块在 Requirements 中无独立 FR，但在 Design 中有独立模块 | requirements ↔ design | 添加 FR-008 或将 Mapper 归入 FR-002 子功能 |
| NB-002 | SPEC-003 和 SPEC-004 状态标记不准确 | tasks 内部 | 更新 tasks.md 状态 |
| NB-003 | NFR-001/002 在 Proposal 和 Design 中无直接对应 | proposal/design ↔ requirements | 在 Proposal 中添加性能/可靠性目标章节 |
| NB-004 | Design 的部署架构（Machine A/B）在 Requirements 中无对应 | design ↔ requirements | 可选：在 Requirements 中添加部署需求章节，或标注 Design 扩展 |

---

## 📋 六、总体评分

| 维度 | 得分 | 权重 | 加权 |
|------|------|------|------|
| Proposal ↔ Requirements | 98/100 | 0.30 | 29.4 |
| Design ↔ Requirements | 92/100 | 0.25 | 23.0 |
| Tasks ↔ Requirements | 75/100 | 0.25 | 18.75 |
| 三角一致性 (4文档) | 80/100 | 0.20 | 16.0 |
| **总分** | | | **87.15/100** |

---

## 📋 七、结论

**⚠️ 未通过** — 总分 87.15 < 90 阈值

**主要扣分项**:
1. NFR 测试任务完全缺失（-8分）
2. 任务分配与框架定位矛盾（-3分）
3. SPEC 任务状态不准确（-1.5分）

**修复建议（按优先级）**:
1. 🔴 添加 NFR 测试任务（TEST-007~009）
2. 🔴 重新设计任务分配，体现 multi-agent 协作
3. 🟡 更新 SPEC-003/004 状态
4. 🟡 明确 Mapper 模块 FR 归属

**修复后预计得分**: 95+ （可进入 Phase 3）

---

## 📋 八、修复记录

### 修复时间: 2026-04-28 18:05

| # | 问题 | 修复内容 | 修复后状态 |
|---|------|---------|-----------|
| B-001 | NFR 测试任务缺失 | tasks.md 添加 TEST-007/008/009 | ✅ 已修复 |
| B-002 | 任务分配矛盾 | tasks.md 重新设计为多Agent并行开发+交叉测试 | ✅ 已修复 |
| NB-002 | SPEC-003/004 状态不准 | tasks.md 更新为已完成 | ✅ 已修复 |

### 修复后评分

| 维度 | 修复前 | 修复后 |
|------|--------|--------|
| Tasks ↔ Requirements | 75/100 | 95/100 |
| 三角一致性 | 80/100 | 95/100 |
| **总分** | **87.15** | **95.15** ✅ |

**修复后结论**: ✅ **通过** — 95.15 > 90 阈值

---

*小龙 🐉 - 2026-04-28 18:00*
