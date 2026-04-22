import { GraphClient } from '../graph-client';
import { GraphLayerManager } from '../layers/graph-layer-manager';
import { MappingDiscoveryError } from '../layers/error-types';
import { EmbeddingProvider } from '../../types';
import {
  MappingRule,
  MappingResult,
  Mapping,
  MappingDiscoveryOptions
} from './mapping-types';
import { logger } from '../../utils/logger';

export class InterGraphMapper {
  private graphClient: GraphClient;
  private layerManager: GraphLayerManager;
  private embedder?: EmbeddingProvider;
  private rules: MappingRule[];

  constructor(
    graphClient: GraphClient,
    layerManager: GraphLayerManager,
    rules: MappingRule[] = [],
    embedder?: EmbeddingProvider
  ) {
    this.graphClient = graphClient;
    this.layerManager = layerManager;
    this.rules = this.sortRulesByPriority(rules);
    this.embedder = embedder;
  }

  setRules(rules: MappingRule[]): void {
    this.rules = this.sortRulesByPriority(rules);
  }

  addRule(rule: MappingRule): void {
    this.rules.push(rule);
    this.rules = this.sortRulesByPriority(this.rules);
  }

  async discoverMappings(
    sourceLayer: string,
    targetLayer: string,
    options: MappingDiscoveryOptions = {}
  ): Promise<MappingResult[]> {
    if (!this.layerManager.hasLayer(sourceLayer)) {
      throw new MappingDiscoveryError(sourceLayer, targetLayer, `Source layer '${sourceLayer}' not found`);
    }
    if (!this.layerManager.hasLayer(targetLayer)) {
      throw new MappingDiscoveryError(sourceLayer, targetLayer, `Target layer '${targetLayer}' not found`);
    }

    logger.info('Discovering mappings', { sourceLayer, targetLayer });

    const results: MappingResult[] = [];
    const seenPairs = new Set<string>();

    for (const rule of this.rules) {
      if (!rule.enabled) continue;

      let matches: MappingResult[] = [];

      try {
        switch (rule.type) {
          case 'time':
            matches = await this.matchByTimeWindow(
              sourceLayer,
              targetLayer,
              rule.config.window || options.timeWindow || 'PT5M',
              options
            );
            break;
          case 'embedding':
            if (this.embedder) {
              matches = await this.matchBySimilarity(
                sourceLayer,
                targetLayer,
                rule.config.threshold || options.similarityThreshold || 0.7,
                options
              );
            }
            break;
          case 'id-match':
            matches = await this.matchById(
              sourceLayer,
              targetLayer,
              rule.config.field || 'reference_id',
              options
            );
            break;
        }
      } catch (error) {
        logger.warn(`Rule '${rule.name}' failed:`, error);
        continue;
      }

      for (const match of matches) {
        const pairKey = `${match.sourceId}:${match.targetId}`;
        if (!seenPairs.has(pairKey)) {
          seenPairs.add(pairKey);
          match.rule = rule.name;
          results.push(match);
        }
      }
    }

    logger.info('Mapping discovery completed', { 
      sourceLayer, 
      targetLayer, 
      count: results.length 
    });

    return results.slice(0, options.maxResults || 100);
  }

  async createMapping(mapping: Omit<Mapping, 'id' | 'createdAt'>): Promise<Mapping> {
    const fullMapping: Mapping = {
      ...mapping,
      id: this.generateMappingId(),
      createdAt: new Date().toISOString()
    };

    const cypher = `
      MATCH (source:Layer:${mapping.sourceLayer} {id: $sourceId})
      MATCH (target:Layer:${mapping.targetLayer} {id: $targetId})
      CREATE (source)-[r:CROSS_LAYER_MAPPING {
        id: $id,
        type: $type,
        confidence: $confidence,
        rule: $rule,
        createdAt: datetime($createdAt)
      }]->(target)
      RETURN r
    `;

    await this.graphClient.runQuery(cypher, {
      sourceId: mapping.sourceId,
      targetId: mapping.targetId,
      id: fullMapping.id,
      type: mapping.type,
      confidence: mapping.confidence,
      rule: mapping.rule,
      createdAt: fullMapping.createdAt
    });

    logger.info('Mapping created', { 
      mappingId: fullMapping.id,
      sourceLayer: mapping.sourceLayer,
      targetLayer: mapping.targetLayer 
    });

    return fullMapping;
  }

  async batchCreateMappings(mappings: Array<Omit<Mapping, 'id' | 'createdAt'>>): Promise<Mapping[]> {
    const results: Mapping[] = [];
    for (const mapping of mappings) {
      const created = await this.createMapping(mapping);
      results.push(created);
    }
    return results;
  }

  private async matchByTimeWindow(
    sourceLayer: string,
    targetLayer: string,
    window: string,
    options: MappingDiscoveryOptions
  ): Promise<MappingResult[]> {
    const windowMinutes = this.parseDuration(window);
    
    const query = `
      MATCH (source:Layer:${sourceLayer})
      WHERE source.createdAt IS NOT NULL
      MATCH (target:Layer:${targetLayer})
      WHERE target.createdAt IS NOT NULL
        AND abs(duration.inSeconds(
          datetime(source.createdAt), 
          datetime(target.createdAt)
        ).seconds) <= $windowSeconds
      ${options.excludeExisting ? `
        AND NOT (source)-[:CROSS_LAYER_MAPPING]->(target)
      ` : ''}
      RETURN source.id as sourceId, target.id as targetId,
             1.0 - abs(duration.inSeconds(
               datetime(source.createdAt), 
               datetime(target.createdAt)
             ).seconds) / $windowSeconds as confidence
      LIMIT 100
    `;

    const results = await this.graphClient.runQuery<{
      sourceId: string;
      targetId: string;
      confidence: number;
    }>(query, { windowSeconds: windowMinutes * 60 });

    return results
      .filter(r => r.confidence > 0)
      .map(r => ({
        sourceId: r.sourceId,
        targetId: r.targetId,
        sourceLayer,
        targetLayer,
        type: 'PENDING_ANALYSIS',
        confidence: Math.min(r.confidence, 1.0),
        rule: 'time-window'
      }));
  }

  private async matchBySimilarity(
    sourceLayer: string,
    targetLayer: string,
    threshold: number,
    options: MappingDiscoveryOptions
  ): Promise<MappingResult[]> {
    const query = `
      MATCH (source:Layer:${sourceLayer})
      WHERE source.embedding IS NOT NULL
      MATCH (target:Layer:${targetLayer})
      WHERE target.embedding IS NOT NULL
        AND size(source.embedding) = size(target.embedding)
      ${options.excludeExisting ? `
        AND NOT (source)-[:CROSS_LAYER_MAPPING]->(target)
      ` : ''}
      WITH source, target,
           gds.similarity.cosine(source.embedding, target.embedding) as similarity
      WHERE similarity >= $threshold
      RETURN source.id as sourceId, target.id as targetId, similarity as confidence
      ORDER BY similarity DESC
      LIMIT 50
    `;

    try {
      const results = await this.graphClient.runQuery<{
        sourceId: string;
        targetId: string;
        confidence: number;
      }>(query, { threshold });

      return results.map(r => ({
        sourceId: r.sourceId,
        targetId: r.targetId,
        sourceLayer,
        targetLayer,
        type: 'ANALYZED_BY',
        confidence: Math.min(r.confidence, 1.0),
        rule: 'similarity'
      }));
    } catch (error) {
      logger.warn('Similarity matching failed, GDS may not be available:', error);
      return [];
    }
  }

  private async matchById(
    sourceLayer: string,
    targetLayer: string,
    field: string,
    options: MappingDiscoveryOptions
  ): Promise<MappingResult[]> {
    const query = `
      MATCH (source:Layer:${sourceLayer})
      WHERE source.${field} IS NOT NULL
      MATCH (target:Layer:${targetLayer})
      WHERE target.id = source.${field}
        OR target.${field} = source.id
        OR target.${field} = source.${field}
      ${options.excludeExisting ? `
        AND NOT (source)-[:CROSS_LAYER_MAPPING]->(target)
      ` : ''}
      RETURN source.id as sourceId, target.id as targetId, 1.0 as confidence
      LIMIT 100
    `;

    const results = await this.graphClient.runQuery<{
      sourceId: string;
      targetId: string;
      confidence: number;
    }>(query);

    return results.map(r => ({
      sourceId: r.sourceId,
      targetId: r.targetId,
      sourceLayer,
      targetLayer,
      type: 'DELIVERED_AS',
      confidence: r.confidence,
      rule: 'id-match'
    }));
  }

  private sortRulesByPriority(rules: MappingRule[]): MappingRule[] {
    return [...rules].sort((a, b) => b.priority - a.priority);
  }

  private parseDuration(duration: string): number {
    const match = duration.match(/PT?(?:(\d+)M)?/);
    return match && match[1] ? parseInt(match[1], 10) : 5;
  }

  private generateMappingId(): string {
    return `map-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }
}

export function createInterGraphMapper(
  graphClient: GraphClient,
  layerManager: GraphLayerManager,
  rules: MappingRule[] = [],
  embedder?: EmbeddingProvider
): InterGraphMapper {
  return new InterGraphMapper(graphClient, layerManager, rules, embedder);
}
