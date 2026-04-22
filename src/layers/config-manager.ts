import { readFile, watch } from 'fs/promises';
import { existsSync } from 'fs';
import { EventEmitter } from 'events';
import { LayerConfig } from './graph-layer';
import { InvalidConfigurationError } from './error-types';
import { logger } from '../../utils/logger';

export interface MultiLayerConfig {
  mode: 'single-layer' | 'multi-layer' | 'hybrid';
  layers: {
    enabled: boolean;
    definitions: LayerConfig[];
  };
  mapping: {
    enabled: boolean;
    rules: MappingRuleConfig[];
  };
  providers: {
    neo4jUri: string;
    neo4jUser: string;
    neo4jPassword: string;
  };
  isolation: {
    policy: 'strict' | 'relaxed' | 'custom';
    allowedMappings?: string[];
  };
}

export interface MappingRuleConfig {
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

export class ConfigManager extends EventEmitter {
  private config: MultiLayerConfig;
  private configPath: string | null = null;
  private watcher: ReturnType<typeof watch> | null = null;
  private hotReloadEnabled: boolean = false;

  constructor(initialConfig?: MultiLayerConfig) {
    super();
    this.config = initialConfig || this.getDefaultConfig();
  }

  private getDefaultConfig(): MultiLayerConfig {
    return {
      mode: 'single-layer',
      layers: {
        enabled: false,
        definitions: []
      },
      mapping: {
        enabled: false,
        rules: []
      },
      providers: {
        neo4jUri: 'bolt://localhost:7687',
        neo4jUser: 'neo4j',
        neo4jPassword: 'password'
      },
      isolation: {
        policy: 'strict'
      }
    };
  }

  async loadFromFile(path: string): Promise<void> {
    if (!existsSync(path)) {
      throw new InvalidConfigurationError(path, 'File does not exist');
    }

    try {
      const content = await readFile(path, 'utf-8');
      const loadedConfig = JSON.parse(content) as Partial<MultiLayerConfig>;
      this.config = this.mergeConfig(this.config, loadedConfig);
      this.configPath = path;
      
      logger.info('Configuration loaded from file', { path });
      this.emit('loaded', this.config);
    } catch (error) {
      logger.error('Failed to load configuration', { path, error });
      throw new InvalidConfigurationError(
        path,
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }

  enableHotReload(): void {
    if (this.hotReloadEnabled || !this.configPath) {
      return;
    }

    this.hotReloadEnabled = true;
    this.startWatching();
    logger.info('Hot reload enabled', { configPath: this.configPath });
  }

  disableHotReload(): void {
    this.hotReloadEnabled = false;
    if (this.watcher) {
      this.watcher = null;
    }
    logger.info('Hot reload disabled');
  }

  private async startWatching(): Promise<void> {
    if (!this.configPath) return;

    try {
      const watcher = watch(this.configPath);
      this.watcher = watcher as unknown as ReturnType<typeof watch>;
      for await (const event of watcher) {
        if (event.eventType === 'change') {
          logger.info('Configuration file changed, reloading...');
          await this.reloadConfig();
        }
      }
    } catch (error) {
      logger.error('Config watch error:', error);
    }
  }

  private async reloadConfig(): Promise<void> {
    if (!this.configPath) return;

    try {
      const content = await readFile(this.configPath, 'utf-8');
      const loadedConfig = JSON.parse(content) as Partial<MultiLayerConfig>;
      const oldConfig = { ...this.config };
      this.config = this.mergeConfig(this.config, loadedConfig);
      
      const changes = this.detectChanges(oldConfig, this.config);
      logger.info('Configuration reloaded', { changes });
      
      this.emit('reloaded', {
        config: this.config,
        changes
      });
    } catch (error) {
      logger.error('Failed to reload configuration:', error);
      this.emit('error', error);
    }
  }

  updateConfig(updates: Partial<MultiLayerConfig>): void {
    const oldConfig = { ...this.config };
    this.config = this.mergeConfig(this.config, updates);
    
    const changes = this.detectChanges(oldConfig, this.config);
    logger.info('Configuration updated', { changes });
    
    this.emit('updated', {
      config: this.config,
      changes
    });
  }

  getConfig(): MultiLayerConfig {
    return { ...this.config };
  }

  getMode(): 'single-layer' | 'multi-layer' | 'hybrid' {
    return this.config.mode;
  }

  isMultiLayerEnabled(): boolean {
    return this.config.mode !== 'single-layer' && this.config.layers.enabled;
  }

  getLayerDefinitions(): LayerConfig[] {
    return this.config.layers.definitions;
  }

  getMappingRules(): MappingRuleConfig[] {
    return this.config.mapping.rules;
  }

  getNeo4jConfig(): { uri: string; username: string; password: string } {
    return {
      uri: this.config.providers.neo4jUri,
      username: this.config.providers.neo4jUser,
      password: this.config.providers.neo4jPassword
    };
  }

  getIsolationPolicy(): 'strict' | 'relaxed' | 'custom' {
    return this.config.isolation.policy;
  }

  private mergeConfig(
    base: MultiLayerConfig,
    updates: Partial<MultiLayerConfig>
  ): MultiLayerConfig {
    return {
      mode: updates.mode ?? base.mode,
      layers: {
        enabled: updates.layers?.enabled ?? base.layers.enabled,
        definitions: updates.layers?.definitions ?? base.layers.definitions
      },
      mapping: {
        enabled: updates.mapping?.enabled ?? base.mapping.enabled,
        rules: updates.mapping?.rules ?? base.mapping.rules
      },
      providers: {
        neo4jUri: updates.providers?.neo4jUri ?? base.providers.neo4jUri,
        neo4jUser: updates.providers?.neo4jUser ?? base.providers.neo4jUser,
        neo4jPassword: updates.providers?.neo4jPassword ?? base.providers.neo4jPassword
      },
      isolation: {
        policy: updates.isolation?.policy ?? base.isolation.policy,
        allowedMappings: updates.isolation?.allowedMappings ?? base.isolation.allowedMappings
      }
    };
  }

  private detectChanges(
    oldConfig: MultiLayerConfig,
    newConfig: MultiLayerConfig
  ): string[] {
    const changes: string[] = [];
    
    if (oldConfig.mode !== newConfig.mode) {
      changes.push(`mode: ${oldConfig.mode} -> ${newConfig.mode}`);
    }
    if (oldConfig.layers.enabled !== newConfig.layers.enabled) {
      changes.push(`layers.enabled: ${oldConfig.layers.enabled} -> ${newConfig.layers.enabled}`);
    }
    if (oldConfig.mapping.enabled !== newConfig.mapping.enabled) {
      changes.push(`mapping.enabled: ${oldConfig.mapping.enabled} -> ${newConfig.mapping.enabled}`);
    }
    if (oldConfig.isolation.policy !== newConfig.isolation.policy) {
      changes.push(`isolation.policy: ${oldConfig.isolation.policy} -> ${newConfig.isolation.policy}`);
    }
    
    return changes;
  }

  dispose(): void {
    this.disableHotReload();
    this.removeAllListeners();
  }
}
