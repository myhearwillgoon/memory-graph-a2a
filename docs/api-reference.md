# Multi-Layer Graph Memory API Reference

## Table of Contents

- [Core Classes](#core-classes)
  - [GraphLayer](#graphlayer)
  - [GraphLayerManager](#graphlayermanager)
  - [InterGraphMapper](#intergraphmapper)
  - [CrossLayerQueryEngine](#crosslayerqueryengine)
  - [ConfigManager](#configmanager)
  - [SingleLayerAdapter](#singlelayeradapter)
- [Types](#types)
- [Error Handling](#error-handling)

---

## Core Classes

### GraphLayer

Individual graph layer with access control.

```typescript
class GraphLayer {
  constructor(client: GraphClient, config: LayerConfig);
  
  // Properties
  getId(): string;
  getName(): string;
  getConfig(): LayerConfig;
  
  // Access Control
  checkAccess(agentId: string): boolean;
  
  // Operations
  storeNode(node: NodeData, agentId: string): Promise<Node>;
  storeMemory(memory: MemoryRecord, agentId: string): Promise<Node>;
  query(cypher: string, params: Record<string, any>, agentId: string): Promise<any[]>;
  createRelationship(startId: string, endId: string, type: string, props: Record<string, any>, agentId: string): Promise<Relationship>;
  findById(id: string, agentId: string): Promise<Node | null>;
  findByType(type: string, limit: number, agentId: string): Promise<Node[]>;
}
```

**Example:**

```typescript
const layer = await layerManager.createLayer({
  id: 'crawler',
  name: 'Crawler Layer',
  schema: {
    nodeTypes: ['Input:File'],
    relationshipTypes: ['RECEIVED_FROM']
  },
  permissions: ['crawler-agent']
});

await layer.storeMemory({
  id: 'input-1',
  type: 'fact',
  content: 'Raw input data'
}, 'crawler-agent');
```

---

### GraphLayerManager

Manages multiple graph layers and enforces isolation.

```typescript
class GraphLayerManager {
  constructor(client: GraphClient, config?: GraphLayerManagerConfig);
  
  // Layer Management
  createLayer(config: LayerConfig): Promise<GraphLayer>;
  getLayer(layerId: string): GraphLayer;
  hasLayer(layerId: string): boolean;
  getAllLayers(): GraphLayer[];
  getLayerIds(): string[];
  removeLayer(layerId: string): Promise<void>;
  
  // Access Control
  checkAccess(layerId: string, agentId: string): boolean;
  
  // Isolation
  checkIsolation(sourceLayer: string, targetLayer: string, operation: 'read' | 'write' | 'map'): Promise<boolean>;
}
```

**Example:**

```typescript
const manager = new GraphLayerManager(graphClient);

await manager.createLayer({
  id: 'analyzer',
  name: 'Analyzer Layer',
  schema: { nodeTypes: ['Analysis:Insight'], relationshipTypes: ['DERIVED_FROM'] },
  permissions: ['analyzer-agent']
});

// Check isolation
const canAccess = await manager.checkIsolation('crawler', 'analyzer', 'read');
```

---

### InterGraphMapper

Discovers and creates mappings between layers.

```typescript
class InterGraphMapper {
  constructor(
    graphClient: GraphClient,
    layerManager: GraphLayerManager,
    rules: MappingRule[],
    embedder?: EmbeddingProvider
  );
  
  // Rule Management
  setRules(rules: MappingRule[]): void;
  addRule(rule: MappingRule): void;
  
  // Discovery
  discoverMappings(
    sourceLayer: string,
    targetLayer: string,
    options?: MappingDiscoveryOptions
  ): Promise<MappingResult[]>;
  
  // Mapping Creation
  createMapping(mapping: Omit<Mapping, 'id' | 'createdAt'>): Promise<Mapping>;
  batchCreateMappings(mappings: Array<Omit<Mapping, 'id' | 'createdAt'>>): Promise<Mapping[]>;
}
```

**Example:**

```typescript
const mapper = new InterGraphMapper(graphClient, layerManager, [
  {
    name: 'time-window',
    type: 'time',
    enabled: true,
    priority: 3,
    config: { window: 'PT5M' }
  },
  {
    name: 'similarity',
    type: 'embedding',
    enabled: true,
    priority: 2,
    config: { threshold: 0.7 }
  }
]);

// Discover mappings
const mappings = await mapper.discoverMappings('crawler', 'analyzer');

// Create mapping
await mapper.createMapping({
  sourceId: 'input-1',
  targetId: 'analysis-1',
  sourceLayer: 'crawler',
  targetLayer: 'analyzer',
  type: 'ANALYZED_BY',
  confidence: 0.95,
  rule: 'time-window'
});
```

---

### CrossLayerQueryEngine

Executes queries across multiple layers.

```typescript
class CrossLayerQueryEngine {
  constructor(graphClient: GraphClient, layerManager: GraphLayerManager);
  
  // Cross-Layer Query
  queryAcrossLayers(
    query: CrossLayerQuery,
    layers: string[]
  ): Promise<CrossLayerQueryResult>;
  
  // Path Tracing
  traceMappingPath(
    sourceId: string,
    targetLayer: string,
    maxDepth: number,
    agentId: string
  ): Promise<MappingPath[]>;
  
  // Enhanced Query with Path Tracing
  queryWithPathTracing(
    query: CrossLayerQuery,
    layers: string[],
    traceOptions?: { maxDepth?: number; minConfidence?: number }
  ): Promise<CrossLayerQueryResult>;
}
```

**Example:**

```typescript
const queryEngine = new CrossLayerQueryEngine(graphClient, layerManager);

// Query across layers
const results = await queryEngine.queryAcrossLayers(
  {
    agentId: 'analyzer-agent',
    where: 'n.confidence > 0.8',
    limit: 100
  },
  ['crawler', 'analyzer', 'delivery']
);

// Trace path
const paths = await queryEngine.traceMappingPath(
  'input-1',
  'delivery',
  3,
  'analyzer-agent'
);
```

---

### ConfigManager

Manages multi-layer configuration with hot reload.

```typescript
class ConfigManager extends EventEmitter {
  constructor(initialConfig?: MultiLayerConfig);
  
  // Configuration Loading
  loadFromFile(path: string): Promise<void>;
  updateConfig(updates: Partial<MultiLayerConfig>): void;
  getConfig(): MultiLayerConfig;
  
  // Hot Reload
  enableHotReload(): void;
  disableHotReload(): void;
  
  // Queries
  getMode(): 'single-layer' | 'multi-layer' | 'hybrid';
  isMultiLayerEnabled(): boolean;
  getLayerDefinitions(): LayerConfig[];
  getMappingRules(): MappingRuleConfig[];
  getIsolationPolicy(): 'strict' | 'relaxed' | 'custom';
}
```

**Example:**

```typescript
const configManager = new ConfigManager();
await configManager.loadFromFile('./config.json');
configManager.enableHotReload();

configManager.on('updated', ({ changes }) => {
  console.log('Config updated:', changes);
});
```

---

### SingleLayerAdapter

Provides backward compatibility with single-layer mode.

```typescript
class SingleLayerAdapter {
  constructor(config: SingleLayerAdapterConfig);
  
  // Memory Operations
  store(memory: MemoryRecord, agentId?: string): Promise<Node>;
  retrieveById(id: string): Promise<MemoryRecord | null>;
  retrieveByType(type: string, limit?: number): Promise<MemoryRecord[]>;
  
  // Query
  query(cypher: string, params?: Record<string, any>): Promise<any[]>;
  
  // Batch Operations
  batchStore(memories: MemoryRecord[], agentId?: string): Promise<Node[]>;
  
  // Mode Detection
  isMultiLayerMode(): boolean;
}
```

**Example:**

```typescript
const adapter = new SingleLayerAdapter({
  graphClient,
  layerManager,
  configManager,
  defaultLayerId: 'default'
});

// Works in both modes
const node = await adapter.store({
  id: 'memory-1',
  type: 'fact',
  content: 'Important information'
}, 'crawler-agent');
```

---

## Types

### LayerConfig

```typescript
interface LayerConfig {
  id: string;
  name: string;
  description?: string;
  schema: {
    nodeTypes: string[];
    relationshipTypes: string[];
  };
  permissions: string[];
  metadata?: Record<string, any>;
}
```

### MappingRule

```typescript
interface MappingRule {
  name: string;
  type: 'time' | 'embedding' | 'id-match';
  enabled: boolean;
  priority: number;
  config: {
    window?: string;      // ISO 8601 duration (e.g., "PT5M")
    threshold?: number;   // Similarity threshold (0-1)
    field?: string;        // ID match field name
  };
}
```

### MappingResult

```typescript
interface MappingResult {
  sourceId: string;
  targetId: string;
  sourceLayer: string;
  targetLayer: string;
  type: string;
  confidence: number;
  rule: string;
  metadata?: Record<string, any>;
}
```

### CrossLayerQuery

```typescript
interface CrossLayerQuery {
  cypher?: string;              // Custom Cypher query
  where?: string;               // WHERE clause conditions
  orderBy?: string;             // ORDER BY clause
  limit?: number;               // Result limit
  agentId: string;              // Agent making the query
  params?: Record<string, any>; // Query parameters
}
```

### MappingPath

```typescript
interface MappingPath {
  nodes: Array<{
    id: string;
    layer: string;
    labels: string[];
  }>;
  relationships: Array<{
    type: string;
    confidence: number;
  }>;
  totalConfidence: number;
  hopCount: number;
}
```

---

## Error Handling

### Custom Error Types

| Error | Description | HTTP Status |
|-------|-------------|-------------|
| `LayerAccessError` | Agent lacks permission for layer operation | 403 |
| `LayerNotFoundError` | Requested layer does not exist | 404 |
| `LayerAlreadyExistsError` | Attempt to create duplicate layer | 409 |
| `MappingDiscoveryError` | Failed to discover cross-layer mappings | 500 |
| `CrossLayerQueryError` | Query execution failed | 500 |
| `InvalidConfigurationError` | Configuration validation failed | 400 |
| `ConstraintViolationError` | Neo4j constraint violation | 422 |

**Example:**

```typescript
import { LayerAccessError, LayerNotFoundError } from 'memory-graph-a2a/layers';

try {
  const layer = layerManager.getLayer('analyzer');
  await layer.query('MATCH (n) RETURN n', {}, 'unauthorized-agent');
} catch (error) {
  if (error instanceof LayerAccessError) {
    console.error(`Access denied: ${error.agentId} cannot ${error.operation} on ${error.layerId}`);
  } else if (error instanceof LayerNotFoundError) {
    console.error(`Layer not found: ${error.layerId}`);
  }
}
```

---

## Events

### ConfigManager Events

| Event | Payload | Description |
|-------|---------|-------------|
| `loaded` | `MultiLayerConfig` | Configuration loaded from file |
| `updated` | `{ config, changes }` | Configuration updated |
| `reloaded` | `{ config, changes }` | Configuration reloaded (hot reload) |
| `error` | `Error` | Configuration error |

### MappingRulesEngine Events

| Event | Payload | Description |
|-------|---------|-------------|
| `loaded` | `MappingRule[]` | Rules loaded |
| `updated` | `MappingRule[]` | Rules updated |
| `ruleAdded` | `MappingRule` | New rule added |
| `ruleRemoved` | `string` | Rule removed (by name) |
| `ruleUpdated` | `MappingRule` | Rule updated |
| `reloaded` | - | Rules reloaded |

---

## Performance Guidelines

### Query Optimization

1. **Use specific labels**: `(n:Layer:crawler:Input:File)` instead of `(n)`
2. **Limit hop count**: Keep `maxDepth <= 3` for most queries
3. **Add time filters**: Include `createdAt` filters for recent data
4. **Use indexes**: Ensure Neo4j indexes on `id`, `createdAt`, and layer labels

### Mapping Discovery

- **Time window**: Default `PT5M` (5 minutes), increase for batch processing
- **Similarity threshold**: Default `0.7`, lower for broader matching
- **Batch size**: Process mappings in batches of 100-1000

### Memory Usage

- **Layer cache**: Cache frequently accessed layers
- **Query results**: Implement pagination for large result sets
- **Mapping cache**: Cache cross-layer mappings for read-heavy workloads

---

**Version**: 1.0.0  
**Last Updated**: 2026-04-22
