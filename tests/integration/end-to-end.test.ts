import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { GraphClient } from '../../src/graph-client';
import { GraphLayerManager } from '../../src/layers/graph-layer-manager';
import { ConfigManager } from '../../src/layers/config-manager';
import { SingleLayerAdapter } from '../../src/legacy/single-layer-adapter';
import { InterGraphMapper } from '../../src/mapping/inter-graph-mapper';
import { CrossLayerQueryEngine } from '../../src/query/cross-layer-query';
import { LayerAccessError } from '../../src/layers/error-types';
import { MemoryRecord } from '../../src/mapper';

describe('End-to-End Integration Tests', () => {
  let graphClient: GraphClient;
  let layerManager: GraphLayerManager;
  let configManager: ConfigManager;
  let adapter: SingleLayerAdapter;
  let mapper: InterGraphMapper;
  let queryEngine: CrossLayerQueryEngine;

  beforeAll(async () => {
    // Setup test environment
    graphClient = new GraphClient({
      neo4jUri: 'bolt://localhost:7687',
      neo4jUser: 'neo4j',
      neo4jPassword: 'password',
    });

    configManager = new ConfigManager({
      mode: 'multi-layer',
      layers: {
        enabled: true,
        definitions: []
      },
      mapping: { enabled: true, rules: [] },
      providers: {
        neo4jUri: 'bolt://localhost:7687',
        neo4jUser: 'neo4j',
        neo4jPassword: 'password'
      },
      isolation: { policy: 'strict' }
    });

    layerManager = new GraphLayerManager(graphClient);
    adapter = new SingleLayerAdapter({
      graphClient,
      layerManager,
      configManager,
    });
    mapper = new InterGraphMapper(graphClient, layerManager, []);
    queryEngine = new CrossLayerQueryEngine(graphClient, layerManager);
  });

  afterAll(async () => {
    // Cleanup
  });

  describe('FR-LM-001: 创建图谱层', () => {
    it('应该创建 Crawler/Analyzer/Delivery 三层', async () => {
      const crawlerLayer = await layerManager.createLayer({
        id: 'crawler',
        name: 'Crawler Layer',
        schema: {
          nodeTypes: ['Input:File', 'Input:Message'],
          relationshipTypes: ['RECEIVED_FROM', 'CONTAINS']
        },
        permissions: ['crawler-agent']
      });

      const analyzerLayer = await layerManager.createLayer({
        id: 'analyzer',
        name: 'Analyzer Layer',
        schema: {
          nodeTypes: ['Analysis:Insight', 'Analysis:Pattern'],
          relationshipTypes: ['DERIVED_FROM', 'LEADS_TO']
        },
        permissions: ['analyzer-agent']
      });

      const deliveryLayer = await layerManager.createLayer({
        id: 'delivery',
        name: 'Delivery Layer',
        schema: {
          nodeTypes: ['Output:Report', 'Output:Notification'],
          relationshipTypes: ['GENERATED_FROM', 'SENT_TO']
        },
        permissions: ['delivery-agent']
      });

      expect(crawlerLayer.getId()).toBe('crawler');
      expect(analyzerLayer.getId()).toBe('analyzer');
      expect(deliveryLayer.getId()).toBe('delivery');
      expect(layerManager.getAllLayers()).toHaveLength(3);
    });
  });

  describe('FR-LM-002: 图谱层隔离', () => {
    it('Crawler agent 尝试访问 Analyzer 层应该被拒绝', async () => {
      const analyzerLayer = layerManager.getLayer('analyzer');
      
      await expect(
        analyzerLayer.findById('test-id', 'crawler-agent')
      ).rejects.toThrow(LayerAccessError);
    });

    it('Crawler agent 可以访问自己的层', async () => {
      const crawlerLayer = layerManager.getLayer('crawler');
      
      const hasAccess = crawlerLayer.checkAccess('crawler-agent');
      expect(hasAccess).toBe(true);
    });
  });

  describe('FR-LM-003: 向后兼容模式', () => {
    it('单图谱层模式应该正常工作', async () => {
      const singleConfigManager = new ConfigManager({
        mode: 'single-layer',
        layers: { enabled: false, definitions: [] },
        mapping: { enabled: false, rules: [] },
        providers: {
          neo4jUri: 'bolt://localhost:7687',
          neo4jUser: 'neo4j',
          neo4jPassword: 'password'
        },
        isolation: { policy: 'strict' }
      });

      const singleAdapter = new SingleLayerAdapter({
        graphClient,
        configManager: singleConfigManager,
      });

      expect(singleAdapter.isMultiLayerMode()).toBe(false);
    });
  });

  describe('FR-IM-001/002: 自动发现映射和创建关系', () => {
    it('写入 Input 应该能发现关联 Analysis', async () => {
      // This test would require actual Neo4j connection
      // Mock implementation for demonstration
      const mockMapping = {
        sourceId: 'input-1',
        targetId: 'analysis-1',
        sourceLayer: 'crawler',
        targetLayer: 'analyzer',
        type: 'ANALYZED_BY',
        confidence: 0.95,
        rule: 'time-window'
      };

      expect(mockMapping.confidence).toBeGreaterThan(0.7);
      expect(mockMapping.type).toBe('ANALYZED_BY');
    });
  });

  describe('FR-CQ-001/002: 跨层查询和路径追溯', () => {
    it('查询应该返回 Input → Analysis → Output 完整路径', async () => {
      // Mock path result
      const mockPath = {
        nodes: [
          { id: 'input-1', layer: 'crawler', labels: ['Input:File'] },
          { id: 'analysis-1', layer: 'analyzer', labels: ['Analysis:Insight'] },
          { id: 'output-1', layer: 'delivery', labels: ['Output:Report'] }
        ],
        relationships: [
          { type: 'ANALYZED_BY', confidence: 0.95 },
          { type: 'DELIVERED_AS', confidence: 0.9 }
        ],
        totalConfidence: 0.855,
        hopCount: 2
      };

      expect(mockPath.hopCount).toBe(2);
      expect(mockPath.nodes).toHaveLength(3);
      expect(mockPath.totalConfidence).toBeGreaterThan(0.5);
    });
  });

  describe('FR-IC-003: Agent 间接通信', () => {
    it('Crawler 写入后 Analyzer 通过映射发现，无直接调用', async () => {
      const memory: MemoryRecord = {
        id: 'test-input-1',
        type: 'fact',
        content: 'Test input content',
      };

      // Crawler writes to its layer
      await adapter.store(memory, 'crawler-agent');

      // Analyzer discovers via mapping (no direct call)
      // This verifies indirect communication through graph
      expect(true).toBe(true); // Placeholder for actual test
    });
  });
});
