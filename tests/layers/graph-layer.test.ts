import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GraphLayer, LayerConfig } from '../../src/layers/graph-layer';
import { GraphClient } from '../../src/graph-client';
import { LayerAccessError } from '../../src/layers/error-types';

const mockGraphClient = {
  createNode: vi.fn(),
  runQuery: vi.fn(),
  createRelationship: vi.fn(),
};

const mockConfig: LayerConfig = {
  id: 'test-layer',
  name: 'Test Layer',
  schema: {
    nodeTypes: ['Test:Node'],
    relationshipTypes: ['TEST_REL']
  },
  permissions: ['test-agent', 'admin-agent']
};

describe('GraphLayer', () => {
  let layer: GraphLayer;

  beforeEach(() => {
    vi.clearAllMocks();
    layer = new GraphLayer(mockGraphClient as unknown as GraphClient, mockConfig);
  });

  describe('constructor', () => {
    it('should create instance with config', () => {
      expect(layer).toBeDefined();
      expect(layer.getId()).toBe('test-layer');
      expect(layer.getName()).toBe('Test Layer');
    });

    it('should return config copy', () => {
      const config = layer.getConfig();
      expect(config).toEqual(mockConfig);
      expect(config).not.toBe(mockConfig);
    });
  });

  describe('checkAccess', () => {
    it('should allow access for permitted agent', () => {
      expect(layer.checkAccess('test-agent')).toBe(true);
    });

    it('should allow access for wildcard permission', () => {
      const wildcardConfig = { ...mockConfig, permissions: ['*'] };
      const wildcardLayer = new GraphLayer(mockGraphClient as unknown as GraphClient, wildcardConfig);
      expect(wildcardLayer.checkAccess('any-agent')).toBe(true);
    });

    it('should deny access for non-permitted agent', () => {
      expect(layer.checkAccess('unauthorized-agent')).toBe(false);
    });
  });

  describe('storeNode', () => {
    it('should throw LayerAccessError for unauthorized agent', async () => {
      await expect(
        layer.storeNode({ id: 'node-1', label: 'Test', properties: {} }, 'unauthorized-agent')
      ).rejects.toThrow(LayerAccessError);
    });
  });

  describe('query', () => {
    it('should throw LayerAccessError for unauthorized agent', async () => {
      await expect(
        layer.query('MATCH (n) RETURN n', {}, 'unauthorized-agent')
      ).rejects.toThrow(LayerAccessError);
    });
  });

  describe('createRelationship', () => {
    it('should throw error for disallowed relationship type', async () => {
      await expect(
        layer.createRelationship('node-1', 'node-2', 'INVALID_REL', {}, 'test-agent')
      ).rejects.toThrow("Relationship type 'INVALID_REL' not allowed");
    });
  });
});
