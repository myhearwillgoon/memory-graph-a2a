import { GraphClient, Node, Relationship } from '../graph-client';
import { GraphLayerManager } from '../layers/graph-layer-manager';
import { ConfigManager } from '../layers/config-manager';
import { MemoryRecord } from '../mapper';
import { logger } from '../../utils/logger';

export interface SingleLayerAdapterConfig {
  graphClient: GraphClient;
  layerManager?: GraphLayerManager;
  configManager: ConfigManager;
  defaultLayerId?: string;
}

export class SingleLayerAdapter {
  private graphClient: GraphClient;
  private layerManager?: GraphLayerManager;
  private configManager: ConfigManager;
  private defaultLayerId: string;

  constructor(config: SingleLayerAdapterConfig) {
    this.graphClient = config.graphClient;
    this.layerManager = config.layerManager;
    this.configManager = config.configManager;
    this.defaultLayerId = config.defaultLayerId || 'default';
  }

  async store(memory: MemoryRecord, agentId?: string): Promise<Node> {
    if (this.isMultiLayerMode()) {
      return this.storeInMultiLayerMode(memory, agentId);
    }
    return this.storeInSingleLayerMode(memory);
  }

  async retrieveById(id: string): Promise<MemoryRecord | null> {
    const query = `
      MATCH (n {id: $id})
      RETURN n
    `;
    const results = await this.graphClient.runQuery(query, { id });
    
    if (results.length === 0) return null;
    
    return this.nodeToMemoryRecord(results[0].n);
  }

  async retrieveByType(type: string, limit: number = 100): Promise<MemoryRecord[]> {
    const query = `
      MATCH (n:${type})
      RETURN n
      LIMIT $limit
    `;
    const results = await this.graphClient.runQuery(query, { limit });
    return results.map((r: { n: Node }) => this.nodeToMemoryRecord(r.n));
  }

  async createRelationship(
    sourceId: string,
    targetId: string,
    type: string,
    properties?: Record<string, any>
  ): Promise<Relationship> {
    return await this.graphClient.createRelationship({
      sourceId,
      targetId,
      type,
      properties: properties || {}
    });
  }

  async query(cypher: string, params?: Record<string, any>): Promise<any[]> {
    return await this.graphClient.runQuery(cypher, params);
  }

  async batchStore(memories: MemoryRecord[], agentId?: string): Promise<Node[]> {
    const results: Node[] = [];
    for (const memory of memories) {
      const node = await this.store(memory, agentId);
      results.push(node);
    }
    return results;
  }

  isMultiLayerMode(): boolean {
    return this.configManager.isMultiLayerEnabled() && !!this.layerManager;
  }

  private async storeInSingleLayerMode(memory: MemoryRecord): Promise<Node> {
    logger.debug('Storing memory in single-layer mode', { memoryId: memory.id });

    return await this.graphClient.createNode({
      id: memory.id,
      label: memory.type,
      properties: {
        content: memory.content,
        summary: memory.summary,
        confidence: memory.confidence,
        source: memory.source,
        scope: memory.scope,
        userId: memory.userId,
        createdAt: memory.createdAt?.toISOString(),
        updatedAt: memory.updatedAt?.toISOString(),
        metadata: memory.metadata,
      }
    });
  }

  private async storeInMultiLayerMode(
    memory: MemoryRecord,
    agentId?: string
  ): Promise<Node> {
    if (!this.layerManager || !agentId) {
      logger.warn('Multi-layer mode but no layerManager or agentId, falling back to single-layer');
      return this.storeInSingleLayerMode(memory);
    }

    const layerId = this.determineLayerForAgent(agentId);
    
    try {
      const layer = this.layerManager.getLayer(layerId);
      
      logger.debug('Storing memory in multi-layer mode', { 
        memoryId: memory.id, 
        layerId,
        agentId 
      });

      return await layer.storeMemory(memory, agentId);
    } catch (error) {
      logger.error('Failed to store in layer, falling back to single-layer', { 
        layerId, 
        error 
      });
      return this.storeInSingleLayerMode(memory);
    }
  }

  private determineLayerForAgent(agentId: string): string {
    const layerMapping: Record<string, string> = {
      'crawler-agent': 'crawler',
      'crawler': 'crawler',
      'analyzer-agent': 'analyzer',
      'analyzer': 'analyzer',
      'delivery-agent': 'delivery',
      'delivery': 'delivery'
    };

    const mappedLayer = layerMapping[agentId];
    if (mappedLayer && this.layerManager?.hasLayer(mappedLayer)) {
      return mappedLayer;
    }

    const layers = this.layerManager?.getAllLayers() || [];
    for (const layer of layers) {
      if (layer.checkAccess(agentId)) {
        return layer.getId();
      }
    }

    return this.defaultLayerId;
  }

  private nodeToMemoryRecord(node: Node): MemoryRecord {
    const props = node.properties;
    
    return {
      id: props.id as string,
      type: node.label as MemoryRecord['type'],
      content: props.content as string,
      summary: props.summary as string | undefined,
      confidence: props.confidence as number | undefined,
      source: props.source as string | undefined,
      scope: props.scope as string | undefined,
      userId: props.userId as string | undefined,
      createdAt: props.createdAt ? new Date(props.createdAt as string) : undefined,
      updatedAt: props.updatedAt ? new Date(props.updatedAt as string) : undefined,
      metadata: props.metadata as Record<string, any> | undefined,
    };
  }
}

export function createSingleLayerAdapter(config: SingleLayerAdapterConfig): SingleLayerAdapter {
  return new SingleLayerAdapter(config);
}
