import { EventEmitter } from 'events';
import { readFile } from 'fs/promises';
import { watch } from 'fs';
import { MappingRule, MappingResult } from './mapping-types';
import { InterGraphMapper } from './inter-graph-mapper';
import { logger } from '../../utils/logger';

export interface MappingRulesEngineConfig {
  rulesPath?: string;
  hotReload?: boolean;
}

export class MappingRulesEngine extends EventEmitter {
  private rules: Map<string, MappingRule> = new Map();
  private mapper: InterGraphMapper;
  private config: MappingRulesEngineConfig;
  private watcher: ReturnType<typeof watch> | null = null;

  constructor(mapper: InterGraphMapper, config: MappingRulesEngineConfig = {}) {
    super();
    this.mapper = mapper;
    this.config = config;

    if (config.rulesPath && config.hotReload) {
      this.startWatching();
    }
  }

  async loadRules(rulesPath: string): Promise<void> {
    try {
      const content = await readFile(rulesPath, 'utf-8');
      const rules = JSON.parse(content) as MappingRule[];
      this.setRules(rules);
      
      logger.info('Mapping rules loaded', { rulesPath, count: rules.length });
      this.emit('loaded', rules);
    } catch (error) {
      logger.error('Failed to load mapping rules', { rulesPath, error });
      this.emit('error', error);
      throw error;
    }
  }

  setRules(rules: MappingRule[]): void {
    this.rules.clear();
    for (const rule of rules) {
      this.rules.set(rule.name, rule);
    }
    this.mapper.setRules(this.getAllRules());
    
    logger.info('Mapping rules updated', { count: rules.length });
    this.emit('updated', this.getAllRules());
  }

  addRule(rule: MappingRule): void {
    this.rules.set(rule.name, rule);
    this.mapper.addRule(rule);
    
    logger.info('Mapping rule added', { ruleName: rule.name });
    this.emit('ruleAdded', rule);
  }

  removeRule(ruleName: string): boolean {
    const existed = this.rules.delete(ruleName);
    if (existed) {
      this.mapper.setRules(this.getAllRules());
      
      logger.info('Mapping rule removed', { ruleName });
      this.emit('ruleRemoved', ruleName);
    }
    return existed;
  }

  updateRule(ruleName: string, updates: Partial<MappingRule>): boolean {
    const rule = this.rules.get(ruleName);
    if (!rule) return false;

    const updatedRule = { ...rule, ...updates };
    this.rules.set(ruleName, updatedRule);
    this.mapper.setRules(this.getAllRules());
    
    logger.info('Mapping rule updated', { ruleName });
    this.emit('ruleUpdated', updatedRule);
    return true;
  }

  enableRule(ruleName: string): boolean {
    return this.updateRule(ruleName, { enabled: true });
  }

  disableRule(ruleName: string): boolean {
    return this.updateRule(ruleName, { enabled: false });
  }

  getRule(ruleName: string): MappingRule | undefined {
    return this.rules.get(ruleName);
  }

  getAllRules(): MappingRule[] {
    return Array.from(this.rules.values()).sort((a, b) => b.priority - a.priority);
  }

  getEnabledRules(): MappingRule[] {
    return this.getAllRules().filter(r => r.enabled);
  }

  getRulesByType(type: MappingRule['type']): MappingRule[] {
    return this.getAllRules().filter(r => r.type === type);
  }

  hasRule(ruleName: string): boolean {
    return this.rules.has(ruleName);
  }

  async executeRules(
    sourceLayer: string,
    targetLayer: string,
    ruleNames?: string[]
  ): Promise<MappingResult[]> {
    const rulesToExecute = ruleNames
      ? ruleNames.map(name => this.rules.get(name)).filter((r): r is MappingRule => !!r && r.enabled)
      : this.getEnabledRules();

    logger.info('Executing mapping rules', { 
      sourceLayer, 
      targetLayer, 
      ruleCount: rulesToExecute.length 
    });

    const originalRules = this.getAllRules();
    this.mapper.setRules(rulesToExecute);

    try {
      const results = await this.mapper.discoverMappings(sourceLayer, targetLayer);
      
      logger.info('Mapping rules executed', { 
        sourceLayer, 
        targetLayer, 
        resultCount: results.length 
      });
      
      return results;
    } finally {
      this.mapper.setRules(originalRules);
    }
  }

  private startWatching(): void {
    if (!this.config.rulesPath) return;

    try {
      const watcher = watch(this.config.rulesPath);
      this.watcher = watcher as unknown as ReturnType<typeof watch>;
      
      (async () => {
        for await (const event of watcher) {
          if (event.eventType === 'change') {
            logger.info('Rules file changed, reloading...');
            await this.reloadRules();
          }
        }
      })();
    } catch (error) {
      logger.error('Failed to start rules file watcher:', error);
    }
  }

  private async reloadRules(): Promise<void> {
    if (!this.config.rulesPath) return;

    try {
      await this.loadRules(this.config.rulesPath);
      this.emit('reloaded');
    } catch (error) {
      this.emit('error', error);
    }
  }

  dispose(): void {
    if (this.watcher) {
      this.watcher = null;
    }
    this.removeAllListeners();
  }
}

export function createMappingRulesEngine(
  mapper: InterGraphMapper,
  config?: MappingRulesEngineConfig
): MappingRulesEngine {
  return new MappingRulesEngine(mapper, config);
}
