import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SingleLayerAdapter } from '../../src/legacy/single-layer-adapter';
import { GraphClient } from '../../src/graph-client';
import { GraphLayerManager } from '../../src/layers/graph-layer-manager';
import { ConfigManager } from '../../src/layers/config-manager';
import { MemoryRecord } from '../../src/mapper';

const mockGraphClient = {
  createNode: vi.fn(),
  runQuery: vi.fn(),
  createRelationship: vi.fn(),
};

const mockLayerManager = {
  hasLayer: vi.fn(),
  getLayer: vi.fn(),
  getAllLayers: vi.fn(),
};

const mockConfigManager = {
  isMultiLayerEnabled: vi.fn(),
};

describe('SingleLayerAdapter', () => {
  let adapter: SingleLayerAdapter;

  beforeEach(() => {
    vi.clearAllMocks();
    mockConfigManager.isMultiLayerEnabled.mockReturnValue(false);
    adapter = new SingleLayerAdapter({
      graphClient: mockGraphClient as unknown as GraphClient,
      layerManager: mockLayerManager as unknown as GraphLayerManager,
      configManager: mockConfigManager as unknown as ConfigManager,
    });
  });

  describe('store', () => {
    it('should store in single layer mode', async () => {
      const memory: MemoryRecord = {
        id: 'mem-1',
        type: 'fact',
        content: 'Test content',
      };

      mockGraphClient.createNode.mockResolvedValue({
        id: 'mem-1',
        label: 'fact',
        properties: { content: 'Test content' }
      });

      const result = await adapter.store(memory);

      expect(result).toBeDefined();
      expect(mockGraphClient.createNode).toHaveBeenCalled();
    });
  });

  describe('retrieveById', () => {
    it('should return null for non-existent memory', async () => {
      mockGraphClient.runQuery.mockResolvedValue([]);

      const result = await adapter.retrieveById('non-existent');

      expect(result).toBeNull();
    });

    it('should return memory for existing id', async () => {
      mockGraphClient.runQuery.mockResolvedValue([{
        n: {
          id: 'mem-1',
          label: 'fact',
          properties: {
            id: 'mem-1',
            content: 'Test content',
          }
        }
      }]);

      const result = await adapter.retrieveById('mem-1');

      expect(result).toBeDefined();
      expect(result?.id).toBe('mem-1');
      expect(result?.content).toBe('Test content');
    });
  });

  describe('isMultiLayerMode', () => {
    it('should return false when multi-layer is disabled', () => {
      expect(adapter.isMultiLayerMode()).toBe(false);
    });

    it('should return true when multi-layer is enabled with layerManager', () => {
      mockConfigManager.isMultiLayerEnabled.mockReturnValue(true);
      expect(adapter.isMultiLayerMode()).toBe(true);
    });
  });
});
