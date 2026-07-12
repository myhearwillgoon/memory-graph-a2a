# memory-graph-a2a

> **Multi-Agent Collaboration Framework with Graph-Based Memory & Event-Driven Architecture**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue.svg)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Status](https://img.shields.io/badge/Status-Design%20Complete-orange.svg)]()

A production-grade framework enabling multiple AI agents to collaborate through shared knowledge graphs, event-driven communication, and hybrid vector-graph retrieval. Built on top of OpenClaw, designed for insurance, compliance, and risk-management workflows.

---

## 🌟 Why memory-graph-a2a?

Most multi-agent systems are **flat** — agents share text, not understanding. memory-graph-a2a changes that:

| Dimension | Traditional | memory-graph-a2a |
|-----------|-------------|------------------|
| **Memory** | "What I remember" | "What I remember + how things connect + what it means" |
| **Retrieval** | Flat vector search | Hybrid Fusion: vector + graph reasoning |
| **Collaboration** | Message passing | Event-driven + shared graph state |
| **Governance** | None | Supervision-level permission control + audit trail |

**Core differentiator**: Agents don't just share data — they share a *reasoning graph* that captures relationships, constraints, and domain knowledge.

---

## 🏗️ Architecture at a Glance

```
┌─────────────────────────────────────────────┐
│           Supervision Level                  │
│  ┌──────────┐  ┌──────────┐                 │
│  │ 军师 (AI)│  │ Chan (H) │                 │
│  └────┬─────┘  └────┬─────┘                 │
│       └──────┬──────┘                        │
│              ▼                               │
│     ┌─────────────────┐                      │
│     │ SGT Permission  │                      │
│     │ Control         │                      │
│     └────────┬────────┘                      │
└──────────────┼───────────────────────────────┘
               │
               ▼
┌──────────────────────────────────────────────┐
│              Branch Level                     │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐      │
│  │ Agent A │  │ Agent B │  │ Agent C │      │
│  │(Coord.) │  │(Review) │  │(Execute)│      │
│  └────┬────┘  └────┬────┘  └────┬────┘      │
│       └─────┬──────┘             │           │
│             ▼                    │           │
│    ┌──────────────┐              │           │
│    │   EventBus   │              │           │
│    │ (Event Bus)  │              │           │
│    └──────┬───────┘              │           │
│           │                      ▼           │
│           ▼            ┌──────────────┐      │
│  ┌──────────────┐      │  Proposal    │      │
│  │   Mapper     │      │ (Change      │      │
│  │ (Graph Map)  │      │  Analysis)   │      │
│  └──────┬───────┘      └──────┬───────┘      │
│         │                      │              │
│         ▼                      ▼              │
│  ┌──────────────────────────────────┐         │
│  │        Graph Database            │         │
│  │     (Neo4j + LanceDB)            │         │
│  └──────────────────────────────────┘         │
└───────────────────────────────────────────────┘
```

### Key Components

| Module | Responsibility |
|--------|---------------|
| **SGT Permission Control** | Two-tier access: Supervision (军师/Chan) vs Branch (agents) |
| **Proposal Module** | Auto-analyzes change impact, generates review proposals |
| **Supervision Review** | Human/AI review with conflict resolution |
| **EventBus** | Event-driven broadcast with retry, timeout, and dead-letter queue |
| **Mapper** | User input → graph nodes/edges automatic mapping |
| **Hybrid Fusion** | Vector (LanceDB) + Graph (Neo4j) fused retrieval |
| **Reasoning Engine** | Path reasoning + pattern matching + scenario identification |

---

## 🧰 Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Language** | TypeScript 5.0+ | Type-safe agent framework |
| **Graph DB** | Neo4j | Knowledge graph storage & Cypher queries |
| **Vector DB** | LanceDB | Embedding storage & similarity search |
| **Fusion** | RRF (Reciprocal Rank Fusion) | Hybrid vector + graph retrieval |
| **Events** | EventBus (pub/sub) | Inter-agent async communication |
| **Permissions** | SGT (Supervision Graph Token) | Two-tier access control |

---

## 📐 Architecture (Mermaid)

```mermaid
flowchart TB
    subgraph Supervision
        SJ["军师 (AI)"] --> SGT["SGT Permission Control"]
        CH["Chan (Human)"] --> SGT
    end

    SGT -->|"dispatch"| BR["Branch Level"]

    subgraph Branch
        AGA["Agent A<br/>(Coordinator)"] -->|"events"| EB["EventBus"]
        AGB["Agent B<br/>(Reviewer)"] -->|"events"| EB
        AGC["Agent C<br/>(Executor)"] -->|"events"| EB
        EB -->|"broadcast"| PM["Proposal Module<br/>(Change Analysis)"]
    end

    PM -->|"impact analysis"| SGT
    EB -->|"map"| MAP["Mapper<br/>(Graph Mapping)"]
    MAP -->|"nodes/edges"| GDB["Graph Database<br/>(Neo4j + LanceDB)"]

    GDB -->|"hybrid retrieval"| HF["Hybrid Fusion<br/>(RRF k=60)"]
    HF -->|"reasoning"| RE["Reasoning Engine<br/>(Path + Pattern)"]
    RE -->|"result"| AGA
```

---

## 🚀 Quick Start

### Prerequisites

- Node.js 18+
- TypeScript 5.0+
- Neo4j (for graph storage)
- LanceDB (for vector storage)

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/memory-graph-a2a.git
cd memory-graph-a2a

# Install dependencies
npm install

# Run tests
npm test
```

### Basic Usage

```typescript
import { MemoryGraphA2A } from 'memory-graph-a2a';

const graph = new MemoryGraphA2A({
  neo4j: { uri: 'bolt://localhost:7687', user: 'neo4j', password: 'password' },
  lancedb: { uri: './lancedb' },
  eventBus: 'local' // or 'redis' for distributed
});

// Map user input to graph
await graph.mapper.mapInput('审核保险合同条款');

// Hybrid search
const results = await graph.hybridFusion.search('保险理赔风险');

// Reasoning
const reasoning = await graph.reasoning.pathReasoning('理赔关联路径');
```

---

## 📋 Three Core Scenarios

### 1. Contract Review (合同审核)

Trigger keywords: `合同`, `审核`, `保险`, `违规条款`

```
User Input → Mapper → Graph Update → EventBus → Agent B → Hybrid Search → Reasoning → Result
```

### 2. Violation Detection (违规检测)

Trigger keywords: `违规`, `异常`, `警报`, `风险`

```
Violation Trigger → Real-time Reasoning → Immediate Broadcast → Agent Response
```

### 3. Claims Processing (理赔)

Trigger keywords: `理赔`, `索赔`, `赔付`, `claim`

```
Claim Request → Graph Association → Multi-Agent Collaboration → Auto Payout
```

---

## 📐 Design Documents

| Document | Description |
|----------|-------------|
| [Proposal](proposal.md) | V3 proposal with Chan's confirmed requirements |
| [Requirements](requirements.md) | Full functional & non-functional requirements (FR-001 ~ FR-009) |
| [Design](design.md) | Architecture design, module interfaces, data flow |
| [Tasks](tasks.md) | Implementation task breakdown |
| [Test Cases](test-cases.md) | Test scenario coverage |

---

## 🔒 Security & Governance

- **Two-tier permission model**: Supervision Level (军师/Chan) vs Branch Level (agents)
- **Token-based auth** for human operators (Feishu access_token + session binding)
- **Session-based auth** for AI agents (OpenClaw session_key + agent_id binding)
- **Full audit trail**: All SGT modifications, proposals, events, and permission denials logged
- **Idempotent events**: UUID-based deduplication prevents duplicate processing

---

## 🛠️ Technology Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Language | TypeScript 5.0 | Type safety, OpenClaw compatibility |
| Graph DB | Neo4j | Path reasoning, relationship queries |
| Vector DB | LanceDB | Semantic search, embedding storage |
| Event Bus | EventEmitter (MVP) / Redis Pub/Sub (Phase 2) | Inter-agent communication |
| Auth | Feishu API + OpenClaw Session | Two-tier access control |

---

## 📊 Status

| Phase | Status | Notes |
|-------|--------|-------|
| Proposal (V3) | ✅ Complete | Chan confirmed |
| Requirements | ✅ Complete | 9 functional requirements |
| Design | ✅ Complete | 8 modules, full interfaces |
| Implementation | ⏳ Pending | Waiting on Chan's go-ahead |

---

## 📄 License

MIT — see [LICENSE](LICENSE) for details.

---

*Built by 小龙 (军师) for Chan's AI Legion. Be water, my friend.* 🐉
