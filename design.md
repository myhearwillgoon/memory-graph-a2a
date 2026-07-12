# memory-graph-a2a Multi-Agent Collaboration Framework - Design

**版本**: V3  
**创建时间**: 2026-04-27 00:15  
**创建者**: 小龙 (main)  
**确认者**: Chan  
**状态**: ✅ 已确认  

---

## 🏗️ 架构设计

### 整体架构

```
┌─────────────────────────────────────────────────────────┐
│                    Supervision Level                     │
│  ┌─────────────┐  ┌─────────────┐                       │
│  │ 军师 (小龙)  │  │   Chan      │                       │
│  │ (AI)        │  │   (人类)    │                       │
│  └──────┬──────┘  └──────┬──────┘                       │
│         └────────┬────────┘                              │
│                  ▼                                       │
│         ┌─────────────────┐                             │
│         │  SGT 权限控制    │                             │
│         │  (Supervision    │                             │
│         │   Graph Table)  │                             │
│         └────────┬────────┘                             │
└──────────────────┼──────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────┐
│                   Branch Level                          │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │  Agent A    │  │  Agent B    │  │  Agent C    │     │
│  │ (协调器)    │  │ (审核员)    │  │ (执行器)    │     │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘     │
│         └────────┬────────┘                 │            │
│                  ▼                          │            │
│         ┌─────────────────┐                │            │
│         │  EventBus       │                │            │
│         │  (事件广播)      │                │            │
│         └────────┬────────┘                │            │
│                  │                          │            │
│                  ▼                          ▼            │
│         ┌─────────────────┐  ┌─────────────────┐       │
│         │  Mapper         │  │  Proposal       │       │
│         │  (图谱映射)      │  │  (变更分析)     │       │
│         └────────┬────────┘  └────────┬────────┘       │
│                  │                     │                │
│                  ▼                     ▼                │
│         ┌─────────────────────────────────────┐        │
│         │         Graph Database              │        │
│         │    (Neo4j + LanceDB)                │        │
│         └─────────────────────────────────────┘        │
└─────────────────────────────────────────────────────────┘
```

---

## 📐 模块设计

### 1. SGT 权限控制模块

**职责**: 控制 SGT 修改权限

**接口**:
```typescript
interface SGTPermissionControl {
  canModify(role: string, token?: string, session?: Session): boolean;
  modifySGT(role: string, changes: any, token?: string, session?: Session): Promise<void>;
  getPermissions(): Promise<Permission[]>;
}

interface Session {
  sessionKey: string;
  agentId: string;
  expiresAt: number;
}
```

**实现**:
- **Chan**: Token 验证 (飞书 access_token + session 绑定)
- **军师 (小龙)**: Agent Session 验证 (OpenClaw session_key + agent_id 绑定)
- **分支 Agent**: 权限拒绝 (返回 403 + 审计日志)
- Token/Session 过期时返回 401，要求重新认证

---

### 2. Proposal 模块

**职责**: Agent 自动分析变更影响

**接口**:
```typescript
interface ProposalModule {
  analyzeChange(input: string): Promise<Proposal>;
  getProposal(id: string): Promise<Proposal>;
  listProposals(): Promise<Proposal[]>;
}

interface Proposal {
  id: string;
  changeContent: string;
  impactScope: string[];
  potentialConflicts: Conflict[];
  status: 'pending' | 'reviewing' | 'approved' | 'rejected';
}
```

**实现**:
- 自动分析用户输入
- 生成 Proposal 文档
- 包含变更内容、影响范围、潜在冲突

---

### 3. Supervision Level 审阅模块

**职责**: Proposal 审阅

**接口**:
```typescript
interface SupervisionReview {
  reviewProposal(proposalId: string, reviewer: string): Promise<ReviewResult>;
  getReviewResult(proposalId: string): Promise<ReviewResult>;
}

interface ReviewResult {
  proposalId: string;
  reviewer: string;
  decision: 'approved' | 'rejected' | 'modified';
  conflicts: Conflict[];
  finalDecision: string;
}
```

**实现**:
- 审阅 Proposal
- 解决冲突矛盾
- 输出最终决定

---

### 4. Branch Agent 执行器模块

**职责**: 按最终决定执行

**接口**:
```typescript
interface BranchAgentExecutor {
  executeDecision(decision: string): Promise<void>;
  getExecutionStatus(): Promise<ExecutionStatus>;
}
```

**实现**:
- 接收最终决定
- 按决定内容执行
- 无自主修改权限

---

### 5. EventBus 事件广播模块

**职责**: 事件驱动、实时广播

**接口**:
```typescript
interface EventBus {
  publish(event: string, data: any): Promise<void>;
  subscribe(event: string, callback: Function): void;
  unsubscribe(event: string, callback: Function): void;
}

interface EventBusEvent {
  eventId: string;        // UUID
  timestamp: number;      // 时间戳
  event: string;          // 事件类型
  data: any;              // 事件数据
  retryCount?: number;    // 重试次数
  originalEventId?: string; // 原始事件 ID (重试时)
}
```

**MVP 部署模式**: 单机 EventEmitter (TypeScript `events` 模块)

**事件设计**:

| 事件类型 | 触发条件 | 订阅者 |
|----------|---------|--------|
| `graph.update` | 图谱节点/边更新 | Agent B, Agent C |
| `proposal.created` | Proposal 生成 | 军师, Chan |
| `proposal.reviewed` | Proposal 审阅完成 | 分支 Agent |
| `decision.issued` | 最终决定发出 | 分支 Agent |
| `agent.error` | Agent 执行失败 | 军师 |
| `event.retry` | 事件重试 | 订阅者 |
| `event.timeout` | 事件超时未处理 | 军师 |
| `event.dead_letter` | 事件重试失败 (超过 3 次) | 军师 |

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

**实现**:
```typescript
import { EventEmitter } from 'events';

class LocalEventBus extends EventEmitter {
  private eventStore: Map<string, EventBusEvent> = new Map();
  private processedEvents: Set<string> = new Set();
  
  async publish(event: string, data: any): Promise<void> {
    const eventObj: EventBusEvent = {
      eventId: generateUUID(),
      timestamp: Date.now(),
      event,
      data
    };
    
    // 持久化
    this.eventStore.set(eventObj.eventId, eventObj);
    
    // 广播
    this.emit(event, eventObj);
  }
  
  subscribe(event: string, callback: Function): void {
    this.on(event, async (eventObj: EventBusEvent) => {
      // 幂等性检查
      if (this.processedEvents.has(eventObj.eventId)) {
        return; // 忽略重复事件
      }
      
      try {
        // 执行回调 (带超时)
        await Promise.race([
          callback(eventObj),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Event timeout')), 30000)
          )
        ]);
        
        // 标记已处理
        this.processedEvents.add(eventObj.eventId);
      } catch (error) {
        // 重试逻辑
        const retryCount = (eventObj.retryCount || 0) + 1;
        if (retryCount <= 3) {
          const delay = Math.pow(2, retryCount - 1) * 1000; // 1s, 2s, 4s
          setTimeout(() => {
            this.emit(event, { ...eventObj, retryCount });
          }, delay);
        } else {
          // 死信队列
          this.emit('event.dead_letter', { ...eventObj, retryCount, error });
        }
      }
    });
  }
}
```

---

### 6. Mapper 图谱映射模块

**职责**: 用户输入 → 图谱节点/边

**接口**:
```typescript
interface GraphMapper {
  mapInput(input: string): Promise<GraphUpdate>;
  getMappingRules(): Promise<MappingRule[]>;
}
```

**实现**:
- 自动映射用户输入
- 生成图谱节点/边
- 更新图谱数据库

---

### 7. Hybrid Fusion 检索模块

**职责**: 向量 + 图谱融合检索

**接口**:
```typescript
interface HybridFusion {
  search(query: string): Promise<SearchResult>;
  vectorSearch(query: string): Promise<VectorResult[]>;
  graphSearch(query: string): Promise<GraphResult[]>;
  fuseResults(vectorResults: VectorResult[], graphResults: GraphResult[]): Promise<SearchResult>;
}
```

**实现**:
- 向量检索
- 图谱检索
- 融合结果

---

### 8. Reasoning Engine 推理模块

**职责**: 图谱推理引擎

**接口**:
```typescript
interface ReasoningEngine {
  reason(query: string): Promise<ReasoningResult>;
  pathReasoning(query: string): Promise<PathResult>;
  patternReasoning(query: string): Promise<PatternResult>;
}
```

**实现**:
- 路径推理
- 模式推理
- 场景识别

---

## 📊 数据流设计

### 场景一：合同审核

```
用户输入 → Mapper → 图谱节点/边
                ↓
         EventBus → 通知 Agent B
                ↓
         Agent B → Hybrid Fusion 检索
                ↓
         Reasoning Engine → 推理
                ↓
         结果回写图谱
```

### 场景二：违规检测

```
违规检测 → 实时推理 → 立即广播 → Agent B 响应
```

### 场景三：理赔

```
理赔请求 → 图谱关联 → 多 Agent 协作 → 自动赔付
```

---

## 📐 技术选型

| 模块 | 技术 | 说明 |
|------|------|------|
| 图谱数据库 | Neo4j | 图数据库，支持路径推理 |
| 向量数据库 | LanceDB | 向量检索，支持混合检索 |
| 事件总线 | EventBus | 事件驱动，实时广播 |
| 开发语言 | TypeScript | 类型安全，易于维护 |

---

## 📐 部署架构

```
┌─────────────────────────────────────────────────────────┐
│                    主节点 (Machine A)                    │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │ 军师 (小龙)  │  │  EventBus   │  │  Proposal   │     │
│  │  (AI)       │  │  (事件广播)  │  │  (变更分析) │     │
│  └─────────────┘  └─────────────┘  └─────────────┘     │
│                                                         │
│  ┌─────────────┐  ┌─────────────┐                      │
│  │  Neo4j      │  │  LanceDB    │                      │
│  │  (图谱)     │  │  (向量)     │                      │
│  └─────────────┘  └─────────────┘                      │
└─────────────────────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────┐
│                   计算节点 (Machine B)                   │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐     │
│  │  Agent B    │  │  Agent C    │  │  Mapper     │     │
│  │  (审核员)   │  │  (执行器)   │  │  (图谱映射)  │     │
│  └─────────────┘  └─────────────┘  └─────────────┘     │
│                                                         │
│  ┌─────────────┐  ┌─────────────┐                      │
│  │  Reasoning  │  │  Hybrid     │                      │
│  │  Engine     │  │  Fusion     │                      │
│  └─────────────┘  └─────────────┘                      │
└─────────────────────────────────────────────────────────┘
```

---

**备注**: 此文档为 memory-graph-a2a 多 Agent 协作框架的架构设计，V3 版本已由 Chan 确认。

*小龙 🐉 - 2026-04-27 00:15*
