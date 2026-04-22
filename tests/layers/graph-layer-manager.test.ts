import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GraphLayerManager } from '../../src/layers/graph-layer-manager';
import { GraphClient } from '../../src/graph-client';
import { LayerConfig } from '../../src/layers/graph-layer';
import { LayerNotFoundError, LayerAlreadyExistsError } from '../../src/layers/error-types';

const mockGraphClient = {
  runQuery: vi.fn(),
};

const mockLayerConfig: LayerConfig = {
  id: 'test-layer',
  name: 'Test Layer',
  schema: {
    nodeTypes: ['Test:Node'],
    relationshipTypes: ['TEST_REL']
  },
  permissions: ['test-agent']
};

describe('GraphLayerManager', () => {
  let manager: GraphLayerManager;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGraphClient.runQuery.mockResolvedValue([]);
    manager = new GraphLayerManager(mockGraphClient as unknown as GraphClient);
  });

  describe('createLayer', () => {
    it('should create new layer', async () => {
      const layer = await manager.createLayer(mockLayerConfig);

      expect(layer).toBeDefined();
      expect(layer.getId()).toBe('test-layer');
      expect(manager.hasLayer('test-layer')).toBe(true);
    });

    it('should throw LayerAlreadyExistsError for duplicate', async () => {
      await manager.createLayer(mockLayerConfig);

      await expect(manager.createLayer(mockLayerConfig)).rejects.toThrow(LayerAlreadyExistsError);
    });
  });

  describe('getLayer', () => {
    it('should return existing layer', async () => {
      await manager.createLayer(mockLayerConfig);

      const layer = manager.getLayer('test-layer');

      expect(layer).toBeDefined();
      expect(layer.getId()).toBe('test-layer');
    });

    it('should throw LayerNotFoundError for non-existent', () => {
      expect(() => manager.getLayer('non-existent')).toThrow(LayerNotFoundError);
    });
  });

  describe('checkAccess', () => {
    it('should return true for permitted agent', async () => {
      await manager.createLayer(mockLayerConfig);

      expect(manager.checkAccess('test-layer', 'test-agent')).toBe(true);
    });

    it('should return false for non-permitted agent', async () => {
      await manager.createLayer(mockLayerConfig);

      expect(manager.checkAccess('test-layer', 'unauthorized-agent')).toBe(false);
    });
  });

  describe('getAllLayers', () => {
    it('should return all layers', async () => {
      await manager.createLayer({ ...mockLayerConfig, id: 'layer-1' });
      await manager.createLayer({ ...mockLayerConfig, id: 'layer-2' });

      const layers = manager.getAllLayers();

      expect(layers).toHaveLength(2);
    });
  });
});
