import { GraphClient } from '../graph-client';
import { GraphLayerManager } from './graph-layer-manager';
import { logger } from '../../utils/logger';

export interface IsolationPolicy {
  type: 'strict' | 'relaxed' | 'custom';
  allowedMappings?: string[];
  customRules?: IsolationRule[];
}

export interface IsolationRule {
  sourceLayer: string;
  targetLayer: string;
  operation: 'read' | 'write' | 'map';
  allowed: boolean;
  conditions?: Record<string, any>;
}

export interface IsolationCheck {
  sourceLayer: string;
  targetLayer: string;
  operation: 'read' | 'write' | 'map';
  agentId: string;
}

export interface IsolationCheckResult {
  allowed: boolean;
  reason?: string;
  requiresMapping?: boolean;
}

export class LayerIsolation {
  private manager: GraphLayerManager;
  private client: GraphClient;
  private policy: IsolationPolicy;
  private customRules: Map<string, IsolationRule> = new Map();

  constructor(
    manager: GraphLayerManager,
    client: GraphClient,
    policy: IsolationPolicy = { type: 'strict' }
  ) {
    this.manager = manager;
    this.client = client;
    this.policy = policy;

    if (policy.customRules) {
      for (const rule of policy.customRules) {
        this.addCustomRule(rule);
      }
    }
  }

  addCustomRule(rule: IsolationRule): void {
    const key = `${rule.sourceLayer}:${rule.targetLayer}:${rule.operation}`;
    this.customRules.set(key, rule);
  }

  removeCustomRule(sourceLayer: string, targetLayer: string, operation: string): void {
    const key = `${sourceLayer}:${targetLayer}:${operation}`;
    this.customRules.delete(key);
  }

  async check(check: IsolationCheck): Promise<IsolationCheckResult> {
    const customRule = this.getCustomRule(check.sourceLayer, check.targetLayer, check.operation);
    if (customRule) {
      return {
        allowed: customRule.allowed,
        reason: customRule.allowed ? 'Custom rule allowed' : 'Custom rule denied',
        requiresMapping: false
      };
    }

    switch (this.policy.type) {
      case 'strict':
        return this.checkStrict(check);
      case 'relaxed':
        return this.checkRelaxed(check);
      case 'custom':
        return this.checkCustom(check);
      default:
        return this.checkStrict(check);
    }
  }

  private async checkStrict(check: IsolationCheck): Promise<IsolationCheckResult> {
    if (check.sourceLayer === check.targetLayer) {
      return {
        allowed: true,
        reason: 'Same layer access allowed',
        requiresMapping: false
      };
    }

    if (check.operation === 'read') {
      const hasMapping = await this.hasCrossLayerMapping(check.sourceLayer, check.targetLayer);
      if (hasMapping) {
        return {
          allowed: true,
          reason: 'Cross-layer mapping exists',
          requiresMapping: true
        };
      }
    }

    if (check.operation === 'map') {
      const hasAccess = this.manager.checkAccess(check.targetLayer, check.agentId);
      if (hasAccess) {
        return {
          allowed: true,
          reason: 'Agent has access to target layer',
          requiresMapping: false
        };
      }
    }

    return {
      allowed: false,
      reason: `Strict isolation: ${check.operation} from '${check.sourceLayer}' to '${check.targetLayer}' not allowed without explicit mapping`,
      requiresMapping: check.operation === 'read'
    };
  }

  private async checkRelaxed(check: IsolationCheck): Promise<IsolationCheckResult> {
    if (check.sourceLayer === check.targetLayer) {
      return {
        allowed: true,
        reason: 'Same layer access allowed',
        requiresMapping: false
      };
    }

    const sourceConfig = this.manager.getLayerConfig(check.sourceLayer);
    const targetConfig = this.manager.getLayerConfig(check.targetLayer);

    if (!sourceConfig || !targetConfig) {
      return {
        allowed: false,
        reason: 'One or both layers not found',
        requiresMapping: false
      };
    }

    const hasMapping = await this.hasCrossLayerMapping(check.sourceLayer, check.targetLayer);
    if (hasMapping) {
      return {
        allowed: true,
        reason: 'Cross-layer mapping exists',
        requiresMapping: true
      };
    }

    const allowedMappings = this.policy.allowedMappings || [];
    const mappingKey = `${check.sourceLayer}->${check.targetLayer}`;
    
    if (allowedMappings.includes(mappingKey) || allowedMappings.includes('*')) {
      return {
        allowed: true,
        reason: 'Relaxed policy allows this mapping',
        requiresMapping: false
      };
    }

    return {
      allowed: check.operation !== 'write',
      reason: check.operation === 'write' 
        ? `Write operations require explicit mapping in relaxed mode`
        : `Read operations allowed in relaxed mode`,
      requiresMapping: check.operation === 'write'
    };
  }

  private async checkCustom(check: IsolationCheck): Promise<IsolationCheckResult> {
    return this.checkStrict(check);
  }

  private getCustomRule(
    sourceLayer: string,
    targetLayer: string,
    operation: string
  ): IsolationRule | undefined {
    const specificKey = `${sourceLayer}:${targetLayer}:${operation}`;
    const wildcardKey = `${sourceLayer}:${targetLayer}:*`;
    
    return this.customRules.get(specificKey) || this.customRules.get(wildcardKey);
  }

  private async hasCrossLayerMapping(sourceLayer: string, targetLayer: string): Promise<boolean> {
    const query = `
      MATCH (source:Layer:${sourceLayer})-[r:CROSS_LAYER_MAPPING]->(target:Layer:${targetLayer})
      RETURN count(r) as count
      LIMIT 1
    `;
    
    try {
      const results = await this.client.runQuery(query);
      return results.length > 0 && results[0].count > 0;
    } catch (error) {
      logger.warn(`Failed to check cross-layer mapping: ${error}`);
      return false;
    }
  }

  getPolicy(): IsolationPolicy {
    return { ...this.policy };
  }

  updatePolicy(policy: Partial<IsolationPolicy>): void {
    this.policy = { ...this.policy, ...policy };
  }
}
