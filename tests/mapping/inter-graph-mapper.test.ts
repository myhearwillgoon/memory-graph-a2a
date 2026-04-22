import { describe, it, expect, beforeEach, vi } from 'vitest';
import { InterGraphMapper } from '../../src/mapping/inter-graph-mapper';
import { GraphClient } from '../../src/graph-client';
import { GraphLayerManager } from '../../src/layers/graph-layer-manager';
import { MappingRule } from '../../src/mapping/mapping-types';

const mockGraphClient = {
  runQuery: vi.fn(),
};

const mockLayerManager = {
  hasLayer: vi.fn(),
};

const mockRules: MappingRule[] = [
  {
    name: 'time-window',
    type: 'time',
    enabled: true,
    priority: 3,
    config: { window: 'PT5M' }
  },
  {
    name: 'id-match',
    type: 'id-match',
    enabled: true,
    priority: 1,
    config: { field: 'reference_id' }
  }
];

describe('InterGraphMapper', () => {
  let mapper: InterGraphMapper;

  beforeEach(() => {
    vi.clearAllMocks();
    mockLayerManager.hasLayer.mockReturnValue(true);
    mapper = new InterGraphMapper(
      mockGraphClient as unknown as GraphClient,
      mockLayerManager as unknown as GraphLayerManager,
      mockRules
    );
  });

  describe('discoverMappings', () => {
    it('should discover mappings by time window', async () => {
      mockGraphClient.runQuery.mockResolvedValue([
        { sourceId: 's1', targetId: 't1', confidence: 0.9 }
      ]);

      const results = await mapper.discoverMappings('crawler', 'analyzer');

      expect(results).toHaveLength(1);
      expect(results[0]).toMatchObject({
        sourceId: 's1',
        targetId: 't1',
        sourceLayer: 'crawler',
        targetLayer: 'analyzer',
        confidence: 0.9,
        rule: 'time-window'
      });
    });

    it('should skip disabled rules', async () => {
      const mapperWithDisabled = new InterGraphMapper(
        mockGraphClient as unknown as GraphClient,
        mockLayerManager as unknown as GraphLayerManager,
        [{ ...mockRules[0], enabled: false }, mockRules[1]]
      );

      mockGraphClient.runQuery.mockResolvedValue([
        { sourceId: 's1', targetId: 't1', confidence: 0.8 }
      ]);

      const results = await mapperWithDisabled.discoverMappings('crawler', 'analyzer');

      expect(results[0].rule).toBe('id-match');
    });
  });

  describe('createMapping', () => {
    it('should create mapping relationship', async () => {
      mockGraphClient.runQuery.mockResolvedValue([{ r: { id: 'map-1' } }]);

      const mapping = await mapper.createMapping({
        sourceId: 's1',
        targetId: 't1',
        sourceLayer: 'crawler',
        targetLayer: 'analyzer',
        type: 'ANALYZED_BY',
        confidence: 0.95,
        rule: 'time-window'
      });

      expect(mapping).toBeDefined();
      expect(mapping.id).toMatch(/^map-/);
      expect(mapping.createdAt).toBeDefined();
    });

    it('should generate unique IDs', async () => {
      mockGraphClient.runQuery.mockResolvedValue([{ r: {} }]);

      const mapping1 = await mapper.createMapping({
        sourceId: 's1',
        targetId: 't1',
        sourceLayer: 'crawler',
        targetLayer: 'analyzer',
        type: 'ANALYZED_BY',
        confidence: 0.95,
        rule: 'time-window'
      });

      const mapping2 = await mapper.createMapping({
        sourceId: 's2',
        targetId: 't2',
        sourceLayer: 'crawler',
        targetLayer: 'analyzer',
        type: 'ANALYZED_BY',
        confidence: 0.95,
        rule: 'time-window'
      });

      expect(mapping1.id).not.toBe(mapping2.id);
    });
  });

  describe('rule management', () => {
    it('should add new rule', () => {
      const newRule: MappingRule = {
        name: 'custom-rule',
        type: 'time',
        enabled: true,
        priority: 5,
        config: { window: 'PT10M' }
      };

      mapper.addRule(newRule);

      expect(() => mapper.discoverMappings('crawler', 'analyzer')).not.toThrow();
    });
  });
});
