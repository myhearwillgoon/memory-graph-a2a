import { GraphClient } from '../graph-client';
import { GraphLayerManager } from '../layers/graph-layer-manager';
import { CrossLayerQueryError } from '../layers/error-types';
import { MappingPath } from '../mapping/mapping-types';
import { logger } from '../../utils/logger';

export interface CrossLayerQuery {
  cypher?: string;
  where?: string;
  orderBy?: string;
  limit?: number;
  agentId: string;
  params?: Record<string, any>;
}

export interface CrossLayerQueryResult {
  nodes: Array<{
    id: string;
    layer: string;
    labels: string[];
    properties: Record<string, any>;
  }>;
  relationships: Array<{
    id: string;
    type: string;
    startNodeId: string;
    endNodeId: string;
    properties: Record<string, any>;
  }>;
  paths: MappingPath[];
  executionTime: number;
}

export class CrossLayerQueryEngine {
  private graphClient: GraphClient;
  private layerManager: GraphLayerManager;

  constructor(graphClient: GraphClient, layerManager: GraphLayerManager) {
    this.graphClient = graphClient;
    this.layerManager = layerManager;
  }

  async queryAcrossLayers(
    query: CrossLayerQuery,
    layers: string[]
  ): Promise<CrossLayerQueryResult> {
    const startTime = Date.now();

    for (const layer of layers) {
      if (!this.layerManager.checkAccess(layer, query.agentId)) {
        throw new CrossLayerQueryError(
          layers,
          query.cypher || query.where || '',
          `Access denied for agent '${query.agentId}' to layer '${layer}'`
        );
      }
    }

    const cypher = query.cypher || this.buildCrossLayerCypher(query, layers);
    
    logger.debug('Executing cross-layer query', { 
      layers, 
      agentId: query.agentId 
    });

    const results = await this.graphClient.runQuery(cypher, query.params);

    const nodes = new Map<string, { id: string; layer: string; labels: string[]; properties: Record<string, any> }>();
    const relationships = new Map<string, { id: string; type: string; startNodeId: string; endNodeId: string; properties: Record<string, any> }>();

    for (const record of results) {
      if (record.n) {
        const layer = this.getNodeLayer(record.n.labels, layers);
        nodes.set(record.n.id, {
          id: record.n.id,
          layer,
          labels: record.n.labels,
          properties: record.n.properties
        });
      }
      if (record.m) {
        const layer = this.getNodeLayer(record.m.labels, layers);
        nodes.set(record.m.id, {
          id: record.m.id,
          layer,
          labels: record.m.labels,
          properties: record.m.properties
        });
      }
      if (record.r) {
        relationships.set(record.r.id, record.r);
      }
    }

    const paths = await this.discoverPaths(
      Array.from(nodes.values()).map(n => n.id),
      layers
    );

    const executionTime = Date.now() - startTime;
    
    logger.info('Cross-layer query completed', { 
      layers, 
      nodeCount: nodes.size,
      executionTime 
    });

    return {
      nodes: Array.from(nodes.values()),
      relationships: Array.from(relationships.values()),
      paths,
      executionTime
    };
  }

  async traceMappingPath(
    sourceId: string,
    targetLayer: string,
    maxDepth: number = 3,
    agentId: string
  ): Promise<MappingPath[]> {
    if (!this.layerManager.checkAccess(targetLayer, agentId)) {
      throw new CrossLayerQueryError(
        [targetLayer],
        `traceMappingPath(${sourceId})`,
        `Access denied for agent '${agentId}' to layer '${targetLayer}'`
      );
    }

    logger.debug('Tracing mapping path', { sourceId, targetLayer, maxDepth });

    const query = `
      MATCH (source)
      WHERE source.id = $sourceId
      MATCH path = (source)-[:CROSS_LAYER_MAPPING*1..${maxDepth}]->(target:Layer:${targetLayer})
      WITH path,
           [node IN nodes(path) | {
             id: node.id,
             layer: [label IN labels(node) WHERE label IN $layers][0],
             labels: labels(node)
           }] as nodeInfos,
           [rel IN relationships(path) | {
             type: rel.type,
             confidence: rel.confidence
           }] as relInfos
      RETURN nodeInfos, relInfos,
             reduce(conf = 1.0, r IN relationships(path) | conf * r.confidence) as totalConfidence,
             length(path) as hopCount
      ORDER BY totalConfidence DESC, hopCount ASC
      LIMIT 10
    `;

    const results = await this.graphClient.runQuery<{
      nodeInfos: Array<{ id: string; layer: string; labels: string[] }>;
      relInfos: Array<{ type: string; confidence: number }>;
      totalConfidence: number;
      hopCount: number;
    }>(query, { sourceId, targetLayer, layers: this.layerManager.getLayerIds() });

    logger.info('Path tracing completed', { 
      sourceId, 
      targetLayer, 
      pathCount: results.length 
    });

    return results.map(r => ({
      nodes: r.nodeInfos,
      relationships: r.relInfos,
      totalConfidence: r.totalConfidence,
      hopCount: r.hopCount
    }));
  }

  async queryWithPathTracing(
    query: CrossLayerQuery,
    layers: string[],
    traceOptions?: {
      maxDepth?: number;
      minConfidence?: number;
    }
  ): Promise<CrossLayerQueryResult> {
    const result = await this.queryAcrossLayers(query, layers);

    const enhancedPaths: MappingPath[] = [];
    for (const node of result.nodes) {
      for (const otherLayer of layers) {
        if (node.layer !== otherLayer) {
          const paths = await this.traceMappingPath(
            node.id,
            otherLayer,
            traceOptions?.maxDepth || 3,
            query.agentId
          );
          enhancedPaths.push(...paths.filter(p => 
            p.totalConfidence >= (traceOptions?.minConfidence || 0.5)
          ));
        }
      }
    }

    return {
      ...result,
      paths: [...result.paths, ...enhancedPaths]
    };
  }

  buildCrossLayerCypher(query: CrossLayerQuery, layers: string[]): string {
    const layerLabels = layers.map(l => `Layer:${l}`).join('|');

    let cypher = `MATCH (n:${layerLabels})`;

    if (query.where) {
      cypher += ` WHERE ${query.where}`;
    }

    cypher += `
      OPTIONAL MATCH (n)-[r:CROSS_LAYER_MAPPING]->(m)
      WHERE m:${layers.map(l => `Layer:${l}`).join(':')}
      RETURN n, r, m
    `;

    if (query.orderBy) {
      cypher += ` ORDER BY ${query.orderBy}`;
    }

    if (query.limit) {
      cypher += ` LIMIT ${query.limit}`;
    }

    return cypher;
  }

  private async discoverPaths(
    nodeIds: string[],
    layers: string[]
  ): Promise<MappingPath[]> {
    if (nodeIds.length === 0) return [];

    const query = `
      UNWIND $nodeIds as nodeId
      MATCH (n {id: nodeId})
      MATCH path = (n)-[:CROSS_LAYER_MAPPING*1..3]->(m)
      WHERE m:${layers.map(l => `Layer:${l}`).join(':')}
      WITH path,
           [node IN nodes(path) | {
             id: node.id,
             layer: [label IN labels(node) WHERE label IN $layers][0],
             labels: labels(node)
           }] as nodeInfos,
           [rel IN relationships(path) | {
             type: rel.type,
             confidence: rel.confidence
           }] as relInfos
      RETURN nodeInfos, relInfos,
             reduce(conf = 1.0, r IN relationships(path) | conf * r.confidence) as totalConfidence,
             length(path) as hopCount
      LIMIT 50
    `;

    const results = await this.graphClient.runQuery<{
      nodeInfos: Array<{ id: string; layer: string; labels: string[] }>;
      relInfos: Array<{ type: string; confidence: number }>;
      totalConfidence: number;
      hopCount: number;
    }>(query, { nodeIds, layers });

    return results.map(r => ({
      nodes: r.nodeInfos,
      relationships: r.relInfos,
      totalConfidence: r.totalConfidence,
      hopCount: r.hopCount
    }));
  }

  private getNodeLayer(labels: string[], allowedLayers: string[]): string {
    for (const label of labels) {
      if (label.startsWith('Layer:')) {
        const layerId = label.replace('Layer:', '');
        if (allowedLayers.includes(layerId)) {
          return layerId;
        }
      }
    }
    return labels[0] || 'unknown';
  }
}

export function createCrossLayerQueryEngine(
  graphClient: GraphClient,
  layerManager: GraphLayerManager
): CrossLayerQueryEngine {
  return new CrossLayerQueryEngine(graphClient, layerManager);
}
