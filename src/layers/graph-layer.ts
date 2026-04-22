import { GraphClient, Node, Relationship } from '../graph-client';
import { MemoryRecord } from '../mapper';
import { LayerAccessError } from './error-types';
import { logger } from '../../utils/logger';

export interface LayerConfig {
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

export interface NodeData {
  id: string;
  label: string;
  properties: Record<string, any>;
}

export class GraphLayer {
  private client: GraphClient;
  private config: LayerConfig;

  constructor(client: GraphClient, config: LayerConfig) {
    this.client = client;
    this.config = config;
  }

  getId(): string {
    return this.config.id;
  }

  getName(): string {
    return this.config.name;
  }

  getConfig(): LayerConfig {
    return { ...this.config };
  }

  checkAccess(agentId: string): boolean {
    return this.config.permissions.includes(agentId) || this.config.permissions.includes('*');
  }

  async storeNode(node: NodeData, agentId: string): Promise<Node> {
    if (!this.checkAccess(agentId)) {
      throw new LayerAccessError(this.config.id, agentId, 'storeNode');
    }

    const layerLabel = `Layer:${this.config.id}`;
    const labels = [layerLabel];
    
    if (this.config.schema.nodeTypes.includes(node.label)) {
      labels.push(node.label);
    }

    logger.info('Storing node in layer', {
      layerId: this.config.id,
      nodeId: node.id,
      agentId,
    });

    return await this.client.createNode({
      id: node.id,
      label: labels.join(':'),
      properties: node.properties,
    });
  }

  async storeMemory(memory: MemoryRecord, agentId: string): Promise<Node> {
    if (!this.checkAccess(agentId)) {
      throw new LayerAccessError(this.config.id, agentId, 'storeMemory');
    }

    const nodeData: NodeData = {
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
      },
    };

    return await this.storeNode(nodeData, agentId);
  }

  async query(cypher: string, params: Record<string, any> = {}, agentId: string): Promise<any[]> {
    if (!this.checkAccess(agentId)) {
      throw new LayerAccessError(this.config.id, agentId, 'query');
    }

    const layerQuery = this.injectLayerFilter(cypher);
    
    logger.debug('Executing layer query', {
      layerId: this.config.id,
      agentId,
    });

    return await this.client.runQuery(layerQuery, params);
  }

  async createRelationship(
    startNodeId: string,
    endNodeId: string,
    type: string,
    properties: Record<string, any> = {},
    agentId: string
  ): Promise<Relationship> {
    if (!this.checkAccess(agentId)) {
      throw new LayerAccessError(this.config.id, agentId, 'createRelationship');
    }

    if (!this.config.schema.relationshipTypes.includes(type)) {
      throw new Error(`Relationship type '${type}' not allowed in layer '${this.config.id}'`);
    }

    return await this.client.createRelationship({
      sourceId: startNodeId,
      targetId: endNodeId,
      type,
      properties,
    });
  }

  async findById(id: string, agentId: string): Promise<Node | null> {
    if (!this.checkAccess(agentId)) {
      throw new LayerAccessError(this.config.id, agentId, 'findById');
    }

    const query = `
      MATCH (n:Layer:${this.config.id} {id: $id})
      RETURN n
    `;
    const results = await this.client.runQuery(query, { id });
    return results.length > 0 ? results[0].n : null;
  }

  async findByType(type: string, limit: number = 100, agentId: string): Promise<Node[]> {
    if (!this.checkAccess(agentId)) {
      throw new LayerAccessError(this.config.id, agentId, 'findByType');
    }

    const query = `
      MATCH (n:Layer:${this.config.id}:${type})
      RETURN n
      LIMIT $limit
    `;
    const results = await this.client.runQuery(query, { limit });
    return results.map((r: { n: Node }) => r.n);
  }

  private injectLayerFilter(cypher: string): string {
    if (cypher.includes('MATCH (n') && !cypher.includes(`Layer:${this.config.id}`)) {
      return cypher.replace(
        /MATCH \(n[^)]*\)/,
        `MATCH (n:Layer:${this.config.id})`
      );
    }
    return cypher;
  }
}
