export interface HealthDependencies {
  redis: boolean;
  storage: boolean;
  database: boolean;
}

export interface HealthResponse {
  status: 'ok';
  dependencies: HealthDependencies;
}
