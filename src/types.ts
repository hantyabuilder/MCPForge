export type SdkLanguage = 'typescript' | 'python';
export type TransportType = 'stdio' | 'streamable-http';

export type AgentKey = 'architect' | 'schema' | 'engineer' | 'security' | 'integration';
export type AgentStatus = 'idle' | 'running' | 'completed' | 'error';

export interface McpBuildConfig {
  serverName: string;
  sdkLanguage: SdkLanguage;
  transport: TransportType;
  apiSpec: string;
}

export interface ProjectFile {
  path: string;
  language: string;
  description: string;
  content: string;
}

export interface EnvVarSpec {
  name: string;
  description: string;
  required: boolean;
  example: string;
}

export interface ArchitectToolSpec {
  name: string;
  description: string;
  httpMethodOrAction: string;
  accessLevel: 'read-only' | 'write' | 'destructive-write';
  sourceEndpoint: string;
}

export interface ArchitectResourceSpec {
  uriTemplate: string;
  name: string;
  mimeType: string;
  description: string;
}

export interface ArchitectPromptSpec {
  name: string;
  description: string;
  arguments: string[];
  templateGoal: string;
}

export interface ArchitectOutput {
  summary: string;
  serverDomain: string;
  authStrategy: string;
  baseEnvVars: EnvVarSpec[];
  tools: ArchitectToolSpec[];
  resources: ArchitectResourceSpec[];
  prompts: ArchitectPromptSpec[];
  architectureNotes: string;
  featureChecklist: string[];
}

export interface SchemaParameterSpec {
  name: string;
  type: string;
  required: boolean;
  constraints: string;
  description: string;
}

export interface ToolSchemaSpec {
  toolName: string;
  llmDescription: string;
  parameters: SchemaParameterSpec[];
  inputSchemaCode: string;
  outputContractDescription: string;
  validExamplePayloadJson: string;
  errorGuidance: string;
}

export interface ResourceSchemaSpec {
  uriTemplate: string;
  responseFormat: string;
  description: string;
}

export interface SchemaOutput {
  summary: string;
  validationLibrary: string;
  designPrinciples: string[];
  toolSchemas: ToolSchemaSpec[];
  resourceSchemas: ResourceSchemaSpec[];
  schemaModuleCode: string;
}

export interface EngineerOutput {
  summary: string;
  sdkUsed: string;
  transportUsed: string;
  entrypointFile: string;
  runCommand: string;
  implementationNotes: string[];
  files: ProjectFile[];
}

export interface SecurityVectorCheck {
  vector: string;
  status: 'pass' | 'patched' | 'warning';
  detail: string;
}

export interface SecurityFinding {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  category: string;
  file: string;
  issue: string;
  remediation: string;
  applied: boolean;
}

export interface LeastPrivilegeEntry {
  toolName: string;
  mode: 'read-only' | 'write' | 'destructive-write';
  envGateOrGuard: string;
  rationale: string;
}

export interface SecurityOutput {
  summary: string;
  overallRiskLevel: 'low' | 'medium' | 'high' | 'critical';
  checkedVectors: SecurityVectorCheck[];
  findings: SecurityFinding[];
  leastPrivilegeMatrix: LeastPrivilegeEntry[];
  auditReportMarkdown: string;
  hardenedFiles: ProjectFile[];
}

export interface InspectorStep {
  step: number;
  title: string;
  instruction: string;
  expectedResult: string;
}

export interface ClientConfigSnippet {
  id: string;
  label: string;
  filename: string;
  description: string;
  configJson: string;
}

export interface TestScenario {
  toolName: string;
  scenario: string;
  sampleArgsJson: string;
  expectedBehavior: string;
}

export interface IntegrationOutput {
  summary: string;
  inspectorCommand: string;
  inspectorGuide: InspectorStep[];
  clientConfigs: ClientConfigSnippet[];
  testScenarios: TestScenario[];
  readmeMarkdown: string;
}

export interface PipelineOutputs {
  architect?: ArchitectOutput;
  schema?: SchemaOutput;
  engineer?: EngineerOutput;
  security?: SecurityOutput;
  integration?: IntegrationOutput;
}

export interface AgentMeta {
  id: number;
  key: AgentKey;
  shortTitle: string;
  fullTitle: string;
  roleLabel: string;
  summary: string;
}

export interface AgentRuntimeState {
  status: AgentStatus;
  durationMs?: number;
  error?: string;
}

export interface ApiSpecPreset {
  id: string;
  label: string;
  serverName: string;
  sdkLanguage: SdkLanguage;
  transport: TransportType;
  spec: string;
}

export type BuilderCommandTarget = 'auto' | AgentKey;

export interface BuilderConfigUpdates {
  serverName?: string;
  sdkLanguage?: SdkLanguage;
  transport?: TransportType;
  appendApiSpec?: string;
}

export interface BuilderCommandResponse {
  handledBy: AgentKey;
  summaryTitle: string;
  replyMarkdown: string;
  filePatches: ProjectFile[];
  configUpdates?: BuilderConfigUpdates | null;
  shouldRerunPipeline?: boolean;
}

export interface BuilderCommandTurn {
  id: string;
  target: BuilderCommandTarget;
  prompt: string;
  response?: BuilderCommandResponse;
  appliedFiles?: boolean;
  appliedConfig?: boolean;
  error?: string;
  durationMs?: number;
}
