export class LayerAccessError extends Error {
  constructor(
    public layerId: string,
    public agentId: string,
    public operation: string
  ) {
    super(`Access denied: Agent '${agentId}' cannot perform '${operation}' on layer '${layerId}'`);
    this.name = 'LayerAccessError';
  }
}

export class MappingDiscoveryError extends Error {
  constructor(
    public sourceLayer: string,
    public targetLayer: string,
    public reason: string
  ) {
    super(`Mapping discovery failed from '${sourceLayer}' to '${targetLayer}': ${reason}`);
    this.name = 'MappingDiscoveryError';
  }
}

export class CrossLayerQueryError extends Error {
  constructor(
    public layers: string[],
    public query: string,
    public reason: string
  ) {
    super(`Cross-layer query failed for layers [${layers.join(', ')}]: ${reason}`);
    this.name = 'CrossLayerQueryError';
  }
}

export class LayerNotFoundError extends Error {
  constructor(public layerId: string) {
    super(`Layer '${layerId}' not found`);
    this.name = 'LayerNotFoundError';
  }
}

export class LayerAlreadyExistsError extends Error {
  constructor(public layerId: string) {
    super(`Layer '${layerId}' already exists`);
    this.name = 'LayerAlreadyExistsError';
  }
}

export class InvalidConfigurationError extends Error {
  constructor(public configPath: string, public reason: string) {
    super(`Invalid configuration at '${configPath}': ${reason}`);
    this.name = 'InvalidConfigurationError';
  }
}

export class ConstraintViolationError extends Error {
  constructor(
    public constraintType: string,
    public nodeId: string,
    public reason: string
  ) {
    super(`Constraint violation (${constraintType}) for node '${nodeId}': ${reason}`);
    this.name = 'ConstraintViolationError';
  }
}
