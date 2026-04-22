export interface MappingRule {
  name: string;
  type: 'time' | 'embedding' | 'id-match';
  enabled: boolean;
  priority: number;
  config: {
    window?: string;
    threshold?: number;
    field?: string;
  };
}

export interface MappingResult {
  sourceId: string;
  targetId: string;
  sourceLayer: string;
  targetLayer: string;
  type: string;
  confidence: number;
  rule: string;
  metadata?: Record<string, any>;
}

export interface Mapping {
  id: string;
  sourceId: string;
  targetId: string;
  sourceLayer: string;
  targetLayer: string;
  type: 'ANALYZED_BY' | 'DELIVERED_AS' | 'PENDING_ANALYSIS' | 'DIRECTLY_DELIVERED';
  confidence: number;
  rule: string;
  createdAt: string;
}

export interface MappingDiscoveryOptions {
  timeWindow?: string;
  similarityThreshold?: number;
  maxResults?: number;
  excludeExisting?: boolean;
}

export interface MappingPath {
  nodes: Array<{
    id: string;
    layer: string;
    labels: string[];
  }>;
  relationships: Array<{
    type: string;
    confidence: number;
  }>;
  totalConfidence: number;
  hopCount: number;
}
