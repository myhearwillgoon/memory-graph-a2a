import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CrossLayerQueryEngine, CrossLayerQuery } from '../../src/query/cross-layer-query';
import { GraphClient } from '../../src/graph-client';
import { GraphLayerManager } from '../../src/layers/graph-layer-manager';
import { CrossLayerQueryError } from '../../src/layers/error-types';

const mockGraphClient = {
  runQuery: vi.fn(),
};

const mockLayerManager = {
  checkAccess: vi.fn(),
  getLayerIds: vi.fn(),
};

describe('CrossLayerQueryEngine', () => {
  let engine: CrossLayerQueryEngine;

  beforeEach(() => {
    vi.clearAllMocks();
    engine = new CrossLayerQueryEngine(
      mockGraphClient as unknown as GraphClient,
      mockLayerManager as unknown as GraphLayerManager
    );
  });

  describe('queryAcrossLayers', () => {
    const query: CrossLayerQuery = {
      agentId: 'test-agent',
      cypher: 'MATCH (n) RETURN n',
      params: { limit: 10 }
    };

    it('should query multiple layers with access', async () => {
      mockLayerManager.checkAccess.mockReturnValue(true);
      mockGraphClient.runQuery.mockResolvedValue([
        {
          n: {
            id: 'node-1',
            labels: ['Layer:crawler', 'Input:File'],
            properties: { name: 'Test' }
          }
        }
      ]);

      const result = await engine.queryAcrossLayers(query, ['crawler', 'analyzer']);

      expect(result.nodes).toHaveLength(1);
      expect(result.executionTime).toBeGreaterThanOrEqual(0);
    });

    it('should throw CrossLayerQueryError for denied access', async () => {
      mockLayerManager.checkAccess.mockImplementation((layer: string) => layer !== 'analyzer');

      await expect(
        engine.queryAcrossLayers(query, ['crawler', 'analyzer'])
      ).rejects.toThrow(CrossLayerQueryError);
    });
  });

  describe('traceMappingPath', () => {
    it('should throw CrossLayerQueryError without access', async () => {
      mockLayerManager.checkAccess.mockReturnValue(false);

      await expect(
        engine.traceMappingPath('source-1', 'analyzer', 3, 'unauthorized-agent')
      ).rejects.toThrow(CrossLayerQueryError);
    });
  });

  describe('buildCrossLayerCypher', () => {
    it('should generate cypher with layer labels', () => {
      const query: CrossLayerQuery = {
        agentId: 'test-agent',
        where: 'n.name = $name',
        orderBy: 'n.createdAt DESC',
        limit: 10
      };

      const cypher = engine.buildCrossLayerCypher(query, ['crawler', 'analyzer']);

      expect(cypher).toContain('Layer:crawler|Layer:analyzer');
      expect(cypher).toContain('WHERE n.name = $name');
      expect(cypher).toContain('ORDER BY n.createdAt DESC');
      expect(cypher).toContain('LIMIT 10');
    });
  });
});
