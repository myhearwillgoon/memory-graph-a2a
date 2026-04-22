import { GraphClient } from '../graph-client';
import { GraphLayer, LayerConfig } from './graph-layer';
import { LayerNotFoundError, LayerAlreadyExistsError } from './error-types';
import { logger } from '../../utils/logger';

export interface GraphLayerManagerConfig {
  defaultLayer?: string;
  enforceIsolation?: boolean;
}

export class GraphLayerManager {
  private client: GraphClient;
  private layers: Map<string, GraphLayer> = new Map();
  private layerConfigs: Map<string, LayerConfig> = new Map();
  private config: GraphLayerManagerConfig;

  constructor(client: GraphClient, config: GraphLayerManagerConfig = {}) {
    this.client = client;
    this.config = {
      enforceIsolation: true,
      ...config
    };
  }

  async createLayer(config: LayerConfig): Promise<GraphLayer> {
    if (this.layers.has(config.id)) {
      throw new LayerAlreadyExistsError(config.id);
    }

    logger.info('Creating graph layer', {
      layerId: config.id,
      name: config.name,
    });

    await this.createNeo4jConstraints(config);

    const layer = new GraphLayer(this.client, config);
    this.layers.set(config.id, layer);
    this.layerConfigs.set(config.id, config);

    logger.info('Graph layer created successfully', {
      layerId: config.id,
    });

    return layer;
  }

  getLayer(layerId: string): GraphLayer {
    const layer = this.layers.get(layerId);
    if (!layer) {
      throw new LayerNotFoundError(layerId);
    }
    return layer;
  }

  hasLayer(layerId: string): boolean {
    return this.layers.has(layerId);
  }

  getAllLayers(): GraphLayer[] {
    return Array.from(this.layers.values());
  }

  getLayerIds(): string[] {
    return Array.from(this.layers.keys());
  }

  checkAccess(layerId: string, agentId: string): boolean {
    try {
      const layer = this.getLayer(layerId);
      return layer.checkAccess(agentId);
    } catch {
      return false;
    }
  }

  async checkIsolation(
    sourceLayerId: string,
    targetLayerId: string,
    operation: 'read' | 'write' | 'map'
  ): Promise<boolean> {
    if (!this.config.enforceIsolation) {
      return true;
    }

    if (sourceLayerId === targetLayerId) {
      return true;
    }

    const mappingQuery = `
      MATCH (source:Layer:${sourceLayerId})-[r:CROSS_LAYER_MAPPING]->(target:Layer:${targetLayerId})
      RETURN count(r) as mappingCount
    `;
    
    try {
      const results = await this.client.runQuery(mappingQuery);
      return results.length > 0 && results[0].mappingCount > 0;
    } catch (error) {
      logger.error('Failed to check isolation', { error });
      return false;
    }
  }

  async removeLayer(layerId: string): Promise<void> {
    if (!this.layers.has(layerId)) {
      throw new LayerNotFoundError(layerId);
    }

    this.layers.delete(layerId);
    this.layerConfigs.delete(layerId);

    logger.info('Graph layer removed', { layerId });
  }

  getLayerConfig(layerId: string): LayerConfig | undefined {
    return this.layerConfigs.get(layerId);
  }

  private async createNeo4jConstraints(config: LayerConfig): Promise<void> {
    for (const nodeType of config.schema.nodeTypes) {
      const constraintName = `${config.id}_${nodeType.toLowerCase().replace(/[^a-z0-9]/g, '_')}_id`;
      const constraintQuery = `
        CREATE CONSTRAINT ${constraintName} IF NOT EXISTS
        FOR (n:Layer:${config.id}:${nodeType})
        REQUIRE n.id IS UNIQUE
      `;
      try {
        await this.client.runQuery(constraintQuery);
        logger.debug('Created Neo4j constraint', { constraintName });
      } catch (error) {
        logger.warn(`Failed to create constraint ${constraintName}:`, error);
      }
    }

    const mappingConstraintQuery = `
      CREATE CONSTRAINT ${config.id}_cross_layer_mapping_id IF NOT EXISTS
      FOR ()-[r:CROSS_LAYER_MAPPING]->()
      REQUIRE r.id IS UNIQUE
    `;
    try {
      await this.client.runQuery(mappingConstraintQuery);
    } catch (error) {
      logger.warn('Failed to create mapping constraint:', error);
    }
  }
}
