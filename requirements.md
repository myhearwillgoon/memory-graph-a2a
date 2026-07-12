# memory-graph-a2a Multi-Agent Collaboration Framework - Requirements

**版本**: V3  
**创建时间**: 2026-04-27 00:15  
**创建者**: 小龙 (main)  
**确认者**: Chan  
**状态**: ✅ 已确认  

---

## 📋 功能需求

### FR-001: SGT 权限控制

**描述**: 只有军师 (小龙) 或 Chan 可以修改 SGT（Supervision Graph Table）

**规则**:
- 权限等级：最高级 (Supervision Level)
- 可修改者：军师 (小龙/AI) + Chan (人类)
- 分支 Agent 无权限

**权限验证机制** (Round 4 升级):
- **Chan**: Token 验证 (飞书 access_token + session 绑定)
- **军师 (小龙)**: Agent Session 验证 (OpenClaw session_key + agent_id 绑定)
- **分支 Agent**: 权限拒绝 (返回 403 + 审计日志)

**验收标准**:
- [ ] 只有军师/Chan 可以修改 SGT
- [ ] 分支 Agent 尝试修改时返回权限拒绝 (403)
- [ ] 所有 SGT 修改操作记录审计日志 (who/when/what)
- [ ] Token/Session 过期时返回 401，要求重新认证

---

### FR-002: Proposal 模块

**描述**: Agent 自动分析变更影响，记录存入 Proposal 模块

**规则**:
- 模块名：Proposal（不是 Rules）
- Proposal 包含：变更内容、影响范围、潜在冲突
- 自动分析触发：用户输入、场景识别

**验收标准**:
- [ ] Agent 自动分析变更影响
- [ ] 记录存入 Proposal 模块
- [ ] Proposal 包含变更内容、影响范围、潜在冲突

---

### FR-003: Supervision Level 审阅

**描述**: Proposal 由军师/Chan 审阅，解决冲突矛盾

**规则**:
- 审阅重点：解决冲突矛盾（Conflicts）
- 审阅依据：全局上下文大局观
- 输出：最终决定

**验收标准**:
- [ ] Proposal 提交给军师/Chan 审阅
- [ ] 审阅解决冲突矛盾
- [ ] 输出最终决定

---

### FR-004: 分支 Agent 执行器

**描述**: 分支 Agent 按最终决定执行，无自主修改权限

**规则**:
- 分支 Agent 按决定内容执行
- 无自主修改权限

**验收标准**:
- [ ] 分支 Agent 接收最终决定
- [ ] 按决定内容执行
- [ ] 无自主修改权限

---

### FR-005: EventBus 事件广播

**描述**: 图谱更新后，通过 EventBus 通知相关 Agent

**规则**:
- 事件驱动
- 实时广播
- 多 Agent 协作

**MVP 部署模式** (Round 3 明确):
- **MVP 阶段**: 单机 EventEmitter (TypeScript `events` 模块)
- **Phase 2**: 扩展 Redis Pub/Sub (分布式)
- **事件顺序**: 事件 ID (UUID) + 时间戳保证

**事件设计** (Round 4 补充):

| 事件类型 | 触发条件 | 数据格式 | 订阅者 |
|----------|---------|---------|--------|
| `graph.update` | 图谱节点/边更新 | `{eventId, timestamp, type, nodeId, edgeId, data}` | Agent B, Agent C |
| `proposal.created` | Proposal 生成 | `{eventId, timestamp, proposalId, changeContent}` | 军师, Chan |
| `proposal.reviewed` | Proposal 审阅完成 | `{eventId, timestamp, proposalId, decision}` | 分支 Agent |
| `decision.issued` | 最终决定发出 | `{eventId, timestamp, decisionId, action}` | 分支 Agent |
| `agent.error` | Agent 执行失败 | `{eventId, timestamp, agentId, error, retryCount}` | 军师 |
| `event.retry` | 事件重试 | `{eventId, timestamp, originalEventId, retryCount}` | 订阅者 |
| `event.timeout` | 事件超时未处理 | `{eventId, timestamp, originalEventId, timeoutMs}` | 军师 |
| `event.dead_letter` | 事件重试失败 (超过 3 次) | `{eventId, timestamp, originalEventId, error}` | 军师 |

**重试机制**:
- 最大重试次数: 3 次
- 重试间隔: 指数退避 (1s → 2s → 4s)
- 重试失败 → 死信队列 (dead letter)

**超时机制**:
- 事件处理超时: 30s
- 超时未处理 → 触发 `event.timeout` 事件
- 超时后自动重试 (最多 3 次)

**幂等性保证**:
- 每个事件有唯一 `eventId` (UUID)
- 订阅者基于 `eventId` 去重
- 重复事件直接忽略

**验收标准**:
- [ ] 图谱更新触发事件
- [ ] EventBus 广播通知
- [ ] 相关 Agent 接收通知
- [ ] 事件重试机制正常工作 (最多 3 次)
- [ ] 事件超时机制正常工作 (30s)
- [ ] 死信队列正常工作 (重试 3 次后)
- [ ] 事件幂等性保证 (基于 eventId 去重)
- [ ] 所有事件记录审计日志

---

### FR-006: Hybrid Fusion 检索

**描述**: 向量 + 图谱融合检索

**规则**:
- 向量检索
- 图谱检索
- 融合结果

**验收标准**:
- [ ] 向量检索返回相关节点
- [ ] 图谱检索返回相关路径
- [ ] 融合结果返回最终答案

---

### FR-007: Reasoning Engine 推理

**描述**: 图谱推理引擎，路径/模式推理

**规则**:
- 路径推理
- 模式推理
- 场景识别

**MVP 范围** (Round 3 明确):
- **MVP 阶段**: 先实现路径推理 (确定性 Cypher 查询)
- **模式推理**: 用规则引擎 (JSON 规则库) 而非纯 LLM
- **场景识别**: 关键词 + 图谱路径匹配

**验收标准**:
- [ ] 路径推理返回推理路径
- [ ] 模式推理返回推理模式 (规则引擎)
- [ ] 场景识别返回场景类型 (关键词匹配)

---

### FR-008: 异常处理 (新增)

**描述**: 系统必须处理所有异常场景，保证稳定性

**异常场景覆盖** (Round 5 补充):

| 异常类型 | 触发条件 | 处理方式 | 恢复策略 |
|----------|---------|---------|---------|
| 权限拒绝 | 分支 Agent 尝试修改 SGT | 返回 403 + 审计日志 | 无 (拒绝) |
| Token 过期 | Chan/军师 Token 过期 | 返回 401 + 要求重新认证 | Chan 重新登录 |
| 事件处理失败 | Agent 执行失败 | 重试 (最多 3 次) | 死信队列 |
| 事件超时 | 事件 30s 未处理 | 触发 timeout 事件 | 自动重试 |
| 图谱更新冲突 | 多个 Agent 同时更新 | 乐观锁 + 版本号 | 重试 |
| 检索失败 | LanceDB/Neo4j 不可用 | 返回降级结果 | 缓存 fallback |
| 推理超时 | 推理 >2s | 返回部分结果 | 异步继续 |
| Proposal 审阅超时 | Chan 2h 未审阅 | 军师临时决定 | 降级 |

**验收标准**:
- [ ] 所有异常场景有明确处理方式
- [ ] 异常处理不阻塞主流程
- [ ] 异常记录审计日志
- [ ] 降级策略保证系统可用性

---

### FR-009: 审计日志 (新增)

**描述**: 所有关键操作必须记录审计日志

**审计范围**:
- SGT 修改 (who/when/what)
- Proposal 创建/审阅 (who/when/decision)
- 事件广播/接收 (eventId/timestamp/status)
- 权限拒绝 (who/when/reason)
- 异常处理 (type/when/recovery)

**验收标准**:
- [ ] 所有关键操作记录审计日志
- [ ] 审计日志可查询 (按时间/操作类型/操作者)
- [ ] 审计日志持久化到数据库

---

## 📋 非功能需求

### NFR-001: 性能

- 事件广播延迟 < 100ms
- 检索响应时间 < 500ms
- 推理响应时间 < 1s

### NFR-002: 可靠性

- 事件广播成功率 > 99%
- 检索准确率 > 90%
- 推理准确率 > 85%

### NFR-003: 安全性 (Round 1/2/3 补充)

- SGT 权限控制
- Proposal 审阅机制
- 分支 Agent 权限限制
- **未授权访问拦截率 > 99.9%** (新增)
- **审计日志完整率 100%** (新增)
- **Token/Session 过期自动拒绝** (新增)

---

## 📋 场景需求

### 场景一：合同审核

**触发关键词**: 合同、审核、保险、违规条款

**Workflow**:
1. 用户输入触发
2. Mapper 自动映射
3. EventBus 事件广播
4. Agent B 检索图谱
5. Reasoning Engine 推理
6. 结果回写图谱

### 场景二：违规检测

**触发关键词**: 违规、异常、警报、风险

**Workflow**:
1. 违规检测触发
2. 实时推理
3. 立即广播
4. Agent B 响应

### 场景三：理赔

**触发关键词**: 理赔、索赔、赔付、claim

**Workflow**:
1. 理赔请求触发
2. 图谱关联
3. 多 Agent 协作
4. 自动赔付

---

## 📋 技术需求

### 技术栈
- TypeScript/JavaScript
- Neo4j (图谱数据库)
- LanceDB (向量数据库)
- EventBus (事件广播)

### 架构
- 事件驱动架构
- 图谱共享架构
- Hybrid Fusion 检索架构
- Reasoning Engine 推理架构

---

**备注**: 此文档为 memory-graph-a2a 多 Agent 协作框架的需求规格说明，V3 版本已由 Chan 确认。

*小龙 🐉 - 2026-04-27 00:15*
