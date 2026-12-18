# SAAS FOUNDRY
## Implementation-Grade Blueprint
### Autonomous AI Software Product Creation & Engineering Operating System

**Document Version:** 1.0  
**Architecture:** Multi-Agent, Event-Driven, Specification-Driven Engineering  
**Primary Objective:** Automate the complete SaaS product lifecycle, from idea discovery to production deployment and continuous improvement.  
**Target Environment:** OpenCode, Hermes Agent, Gemini, DeepSeek, GitHub and external engineering tools.

---

# PART 1 — PRODUCT DEFINITION

## 1. What Are We Actually Building?

We are building a software platform that orchestrates an entire AI engineering organisation.

It is not another IDE, coding assistant, workflow automation tool or MCP manager.

It is a higher-level system that coordinates all of them.

The product should have four fundamental capabilities:

| Capability | Responsibility |
|---|---|
| Product Intelligence | Understand what needs to be built and why |
| Engineering Intelligence | Determine how it should be built |
| Autonomous Execution | Actually build, integrate and deploy it |
| Quality Intelligence | Independently verify whether the result works correctly |

The application should accept four kinds of input:

1. A completely new SaaS idea.
2. An existing GitHub repository.
3. A feature request for an existing application.
4. A problem requiring debugging, optimisation or modernisation.

It should produce:

- Market research.
- Product requirements.
- Architecture documentation.
- Design specifications.
- Functional source code.
- Database migrations.
- API implementations.
- Automated tests.
- Security reports.
- Performance reports.
- Deployment artifacts.
- Operational monitoring.
- Continuously updated engineering documentation.

### Core operating principle

**The user describes the desired outcome. The system determines, coordinates, executes and verifies the necessary engineering work.**

The user should not have to manually coordinate individual agents, configure every workflow, execute every test or inspect every technical file.

However, unrestricted autonomy is not a realistic or safe requirement. Production data deletion, financial operations, sensitive permission changes and irreversible deployments must have controlled authorisation.

The target is autonomous routine execution with human intervention limited primarily to exceptions and consequential decisions.

---

# PART 2 — SYSTEM ARCHITECTURE

## 2. The Overall Architecture

I recommend a modular architecture with a clear distinction between the Control Plane and Execution Plane.

This separation is critical.

The Control Plane decides what should happen.

The Execution Plane actually performs the work.

```text
                     SAAS FOUNDRY
                            |
              ┌─────────────┴──────────────┐
              |                            |
              ▼                            ▼
       CONTROL PLANE                EXECUTION PLANE
              |                            |
       PROJECT MANAGER              WORKSPACE MANAGER
              |                            |
       REQUIREMENT ENGINE           AGENT RUNTIME
              |                            |
       ORCHESTRATION ENGINE         ┌──────┼─────────┐
              |                    |      |         |
        TEMPORAL ENGINE          OPENCODE HERMES   MODEL
              |                           |         |
       ┌──────┼─────────┐                 |         |
       |      |         |                 |         |
       ▼      ▼         ▼                 ▼         ▼
    PRODUCT ARCH DESIGN                 CODING    REASONING
       |      |         |                 |         |
       └──────┴─────────┘                 └────┬────┘
                                               |
                                    SANDBOX EXECUTION
                                               |
                                   ┌───────────┴──────────┐
                                   |                      |
                                   ▼                      ▼
                               CODEBASE                MCP GATEWAY
                                   |                      |
                                   ▼                      ▼
                                GITHUB                EXTERNAL TOOLS
                                   |                      |
                                   └──────────┬───────────┘
                                              |
                                              ▼
                                       QUALITY ENGINE
                                              |
                                  ┌───────────┼───────────┐
                                  |           |           |
                                  ▼           ▼           ▼
                                 QA        SECURITY   PERFORMANCE
                                  |           |           |
                                  └───────────┴───────────┘
                                              |
                                              ▼
                                         EVIDENCE
                                              |
                                              ▼
                                        RELEASE ENGINE
                                              |
                                              ▼
                                          PRODUCTION
                                              |
                                              ▼
                                      OBSERVABILITY
                                              |
                                              ▼
                                    CONTINUOUS LEARNING
```

There should be nine principal subsystems.

| ID | Subsystem | Responsibility |
|---|---|---|
| SYS-01 | Project Control Centre | Project management and visibility |
| SYS-02 | Product Intelligence | Research, requirements and planning |
| SYS-03 | Specification Engine | Contracts, architecture and documentation |
| SYS-04 | Agent Orchestration | Specialist coordination and delegation |
| SYS-05 | Execution Infrastructure | Coding environments and tool execution |
| SYS-06 | Design Studio | UI/UX and live application editing |
| SYS-07 | Quality Intelligence | Testing, security and performance |
| SYS-08 | Release Engineering | CI/CD and deployment |
| SYS-09 | Project Intelligence | Project knowledge, evidence and improvement |

These should initially live in one deployable application with independently scalable workers, not nine separate microservices.

**Architecture decision: Start with a modular monolith and asynchronous workers.**

Split services only when scaling, security boundaries or operational requirements justify it.

This avoids prematurely introducing distributed-system complexity.

---

# PART 3 — TECHNOLOGY STACK

## 3. The Actual Technologies I Would Use

I would make the following technology decisions for Version 1.

| Layer | Selected technology | Purpose |
|---|---|---|
| Frontend | Next.js + React | Main application |
| Language | TypeScript | Shared implementation language |
| UI components | shadcn/ui | Application interface |
| Styling | Tailwind CSS | Design system |
| Backend | Node.js + Fastify | Application API |
| Database | PostgreSQL | Primary application data |
| ORM | Drizzle ORM | Database access and migrations |
| Workflow engine | Temporal | Durable orchestration |
| Background execution | Temporal Workers | Long-running operations |
| File storage | S3-compatible storage | Documents, screenshots and artifacts |
| Cache | Redis, when required | Cache and transient coordination |
| Source control | GitHub | Source code and pull requests |
| Coding harness | OpenCode SDK | Programmatic coding-agent integration |
| Secondary harness | Hermes Agent | Alternative agent runtime |
| AI providers | OpenAI, Anthropic, Gemini, DeepSeek | Model inference |
| Tool integration | MCP | External capabilities |
| Browser testing | Playwright | Browser automation |
| Unit testing | Vitest | Unit and integration tests |
| Security | Semgrep + CodeQL | Code security analysis |
| Application security standard | OWASP ASVS | Security verification requirements |
| CI/CD | GitHub Actions | Automated engineering pipeline |
| Automation | n8n | Cross-platform automation |
| Observability | OpenTelemetry + Sentry | System monitoring |
| Product analytics | PostHog | User behaviour |
| Dependency management | Renovate | Automated updates |
| Monorepo | pnpm + Turborepo | Shared code and packages |
| Sandbox | Docker + gVisor | Isolated code execution |

### Why these choices?

A few decisions deserve particular attention.

**Temporal**

The system will have workflows lasting minutes, hours or potentially days.

For example:

Research → Architecture → Design → Implementation → Testing → Approval.

A server restart must not destroy the progress of the workflow.

Temporal provides durable workflow execution, persisted history, retries and recovery after failures. Its documentation specifically describes these capabilities for long-running AI applications. [docs.temporal.io](https://docs.temporal.io/durable-execution?utm_source=chatgpt.com)

**OpenCode SDK**

OpenCode provides a TypeScript SDK for embedding and controlling its coding-agent environment programmatically.

This is particularly useful for building a custom development dashboard that can start sessions, send prompts and stream agent events. [OpenCode](https://opencode.ai/docs/build/sdk?utm_source=chatgpt.com)

**Hermes**

Hermes provides programmatic integration through an HTTP API, ACP and gateway interfaces.

Its API exposes operations for starting runs, streaming lifecycle events, obtaining run status and resolving approvals. [Hermes Agent](https://hermesagent.com/docs/developer-guide/programmatic-integration?utm_source=chatgpt.com)

**Gemini**

Use the Gemini API for programmatic model integration.

Google AI Studio Build mode is useful for rapid application prototyping and visual experimentation, but I would not make its UI the central execution infrastructure. Google provides a separate programmatic Interactions API for building agent applications. [Google AI](https://ai.google.dev/gemini-api/docs/aistudio-build-mode?authuser=467\&utm_source=chatgpt.com)

**Security**

Use gVisor or stronger VM isolation for untrusted code execution. Rootless Docker and seccomp are useful additional controls, but ordinary containers should not be treated as a complete security boundary for arbitrary multi-tenant code. [Docker Documentation](https://docs.docker.com/engine/security/rootless/?utm_source=chatgpt.com)

---

# PART 4 — APPLICATION MODULES

## 4. SYS-01: Project Control Centre

This is the primary interface.

### Required screens

| Screen | Functionality |
|---|---|
| Dashboard | Overall engineering overview |
| Projects | Create and manage applications |
| Project workspace | Complete project status |
| Agent monitor | Active agent execution |
| Workflow monitor | Running and completed workflows |
| Task manager | Development task management |
| Artifact explorer | Documentation and generated files |
| Quality dashboard | Verification results |
| Deployment manager | Environments and releases |
| Cost dashboard | Model and infrastructure expenses |
| Settings | Providers, MCPs, permissions and integrations |

### Main dashboard layout

```text
┌────────────────────────────────────────────────────────┐
│ SAAS FOUNDRY                         Settings   Profile │
├────────────┬───────────────────────────────────────────┤
│            │                                           │
│ Dashboard  │  ENGINEERING COMMAND CENTRE               │
│            │                                           │
│ Projects   │  Create a new SaaS product                │
│            │  ┌─────────────────────────────────────┐  │
│ Agents     │  │ Describe your product idea...       │  │
│            │  └─────────────────────────────────────┘  │
│ Workflows  │             [ START PROJECT ]              │
│            │                                           │
│ Design     │  ACTIVE PROJECTS                          │
│            │  ┌──────────────┐ ┌────────────────────┐  │
│ Testing    │  │ Project A    │ │ Project B          │  │
│            │  │ Development  │ │ Testing            │  │
│ Security   │  │ 12 tasks     │ │ 4 tasks            │  │
│            │  └──────────────┘ └────────────────────┘  │
│ Deploy     │                                           │
│            │  ENGINEERING HEALTH                       │
│ Settings   │  Active agents       08                  │
│            │  Running workflows   04                  │
│            │  Quality failures    02                  │
│            │  Pending approvals   01                  │
│            │                                           │
└────────────┴───────────────────────────────────────────┘
```

### Critical requirement

Project progress must be calculated from verified deliverables.

Do not let an agent decide its own completion percentage.

A feature counts as complete only when the configured completion conditions have been satisfied.

---

## 5. SYS-02: Product Intelligence Engine

This subsystem handles everything related to understanding the product.

### Functional modules

| Module | Function |
|---|---|
| Idea Analyzer | Understand initial product concept |
| Market Researcher | Investigate market demand |
| Competitor Analyzer | Identify competing products |
| Feature Intelligence | Discover product capabilities |
| Pricing Intelligence | Evaluate pricing opportunities |
| Feasibility Analyzer | Evaluate technical feasibility |
| Product Planner | Produce roadmap and specifications |

### Execution workflow

```text
IDEA INPUT
    |
    ▼
IDEA CLASSIFICATION
    |
    ▼
MARKET RESEARCH
    |
    ▼
COMPETITOR ANALYSIS
    |
    ▼
CUSTOMER PROBLEM ANALYSIS
    |
    ▼
FEATURE OPPORTUNITY ANALYSIS
    |
    ▼
TECHNICAL FEASIBILITY
    |
    ▼
PRODUCT REQUIREMENTS
    |
    ▼
PRODUCT ROADMAP
```

### Tools

- Exa.
- Firecrawl.
- Web search.
- GitHub.
- Context7.
- Research-specific skills.
- Structured AI model outputs.

### Implementation requirement

Every research finding must include:

```json
{
  "finding": "Competitor offers collaborative workspaces",
  "source": "https://example.com",
  "source_type": "official_product_page",
  "observed_at": "2026-12-18T10:00:00Z",
  "confidence": 0.93,
  "verification_status": "verified"
}
```

The example is illustrative.

Never allow the research agent to invent market statistics or present unverified assumptions as established facts.

---

## 6. SYS-03: Specification and Architecture Engine

This subsystem converts product requirements into executable engineering specifications.

It should create the following artifacts.

| Artifact | Output |
|---|---|
| Product requirements | PRD.md |
| Functional requirements | FUNCTIONAL-SPEC.md |
| Non-functional requirements | NFR.md |
| User journeys | USER-FLOWS.md |
| System architecture | SYSTEM-ARCHITECTURE.md |
| Database design | DATABASE-DESIGN.md |
| API contracts | OPENAPI.yaml |
| Design requirements | DESIGN-SPEC.md |
| Security model | THREAT-MODEL.md |
| Testing strategy | TEST-PLAN.md |
| Deployment plan | DEPLOYMENT-PLAN.md |
| Technical decisions | ADR documents |

### Mandatory architecture workflow

1. Inspect the existing repository if one exists.
2. Identify its framework, dependencies and current architecture.
3. Establish product requirements.
4. Identify missing information and assumptions.
5. Generate architecture alternatives.
6. Evaluate trade-offs.
7. Generate database and API designs.
8. Generate security requirements.
9. Create architecture decision records.
10. Submit the architecture for verification.

### Important addition: Requirements Traceability

Every requirement needs a permanent identifier.

Example:

```text
REQ-AUTH-001
    |
    ├── ACCEPT-AUTH-001
    |
    ├── API-AUTH-001
    |
    ├── DB-AUTH-001
    |
    ├── CODE-AUTH-001
    |
    ├── TEST-AUTH-001
    |
    └── RELEASE-AUTH-001
```

This makes it possible to determine whether every requested capability has actually been implemented and tested.

---

# PART 5 — AGENT ORCHESTRATION

## 7. SYS-04: The Autonomous Agent Management System

This subsystem coordinates all AI workers.

I would initially create seven core agent roles.

| Agent ID | Role | Responsibility |
|---|---|---|
| AG-01 | Orchestrator | Plans and coordinates workflows |
| AG-02 | Product Intelligence | Research and requirements |
| AG-03 | Architect | System and database design |
| AG-04 | Designer | UI/UX and design systems |
| AG-05 | Engineer | Frontend, backend and integrations |
| AG-06 | Quality Engineer | Testing and security verification |
| AG-07 | Reviewer | Independent review and release readiness |

These roles can delegate to specialised skills rather than requiring a separate permanent agent for every engineering discipline.

### Agent definition contract

Every agent must have:

```text
Agent ID
Agent Name
Description
Supported Tasks
Supported Languages
Supported Frameworks
Available Skills
Available MCP Tools
Allowed Files
Forbidden Files
Allowed Operations
Forbidden Operations
Model Preferences
Maximum Token Budget
Maximum Execution Time
Output Schema
Verification Requirements
Retry Policy
Escalation Conditions
```

### Example agent definition

```yaml
id: frontend-engineer

role: frontend_engineering

capabilities:
  - react
  - nextjs
  - typescript
  - tailwind
  - accessibility
  - component_testing

skills:
  - frontend-engineering
  - design-system
  - responsive-design
  - accessibility-review

permissions:
  repository_read: true
  frontend_write: true
  backend_write: false
  database_write: false
  production_access: false

required_checks:
  - lint
  - typecheck
  - unit_tests
  - visual_tests
  - independent_review

autonomy:
  mode: sandbox
  max_repair_attempts: 3
```

This configuration is a proposed product-level agent schema, not a native configuration file for OpenCode or Hermes.

The Control Plane should translate it into each runtime's supported configuration.

### Dynamic Agent Allocation

The Orchestrator must determine which agents are needed.

For example:

| Task | Agents |
|---|---|
| Add tooltip | Engineer, Quality |
| Add dashboard page | Designer, Engineer, Quality |
| Implement authentication | Architect, Engineer, Quality, Reviewer |
| Implement billing | Architect, Engineer, Security, Quality, Reviewer |
| Upgrade database architecture | Architect, Database Engineer, Security, Reviewer |

Do not run every agent on every task.

That would increase cost, context consumption and coordination overhead without necessarily improving results.

---

## 8. Agent Runtime Adapter Architecture

This is particularly important because you intend to use different AI platforms.

Do not tightly couple your application to OpenCode or Hermes.

Create a standard interface.

### Proposed runtime contract

```typescript
interface AgentRuntime {
  getCapabilities(): Promise<RuntimeCapabilities>;

  startRun(input: AgentRunInput): Promise<AgentRun>;

  getRun(runId: string): Promise<AgentRun>;

  streamEvents(
    runId: string
  ): AsyncIterable<AgentRuntimeEvent>;

  sendMessage(
    runId: string,
    message: string
  ): Promise<void>;

  approve(
    runId: string,
    approvalId: string
  ): Promise<void>;

  cancelRun(runId: string): Promise<void>;
}
```

Build separate adapters:

```text
agent-runtimes/
│
├── opencode/
│   ├── adapter.ts
│   ├── session-manager.ts
│   └── event-mapper.ts
│
├── hermes/
│   ├── adapter.ts
│   ├── api-client.ts
│   └── event-mapper.ts
│
├── gemini/
│   ├── adapter.ts
│   └── model-client.ts
│
└── deepseek/
    ├── adapter.ts
    └── model-client.ts
```

The adapter layer normalises the event stream and run status.

For example:

OpenCode session created → `RUN_STARTED`.

Hermes run started → `RUN_STARTED`.

OpenCode tool call → `TOOL_STARTED`.

Hermes tool call → `TOOL_STARTED`.

This means your dashboard does not need separate logic for every provider.

**Important:** Model APIs and coding harnesses are not interchangeable.

OpenCode and Hermes can provide coding-agent execution environments. Gemini and DeepSeek can also provide model inference, but direct model access does not automatically provide a secure repository workspace, filesystem operations or development lifecycle management.

---

# PART 6 — EXECUTION INFRASTRUCTURE

## 9. SYS-05: Isolated Coding Workspaces

This subsystem is responsible for executing actual engineering work.

It is one of the most security-sensitive components.

### Workflow

```text
TASK CREATED
     |
     ▼
WORKSPACE REQUEST
     |
     ▼
CREATE ISOLATED ENVIRONMENT
     |
     ▼
CLONE GITHUB REPOSITORY
     |
     ▼
CREATE TASK BRANCH
     |
     ▼
LOAD PROJECT CONTEXT
     |
     ▼
LOAD AGENT INSTRUCTIONS
     |
     ▼
EXECUTE AGENT
     |
     ▼
RUN VALIDATION
     |
     ▼
PUSH TASK BRANCH
     |
     ▼
CREATE PULL REQUEST
     |
     ▼
ARCHIVE EVIDENCE
     |
     ▼
DESTROY TEMPORARY WORKSPACE
```

### Workspace requirements

Every execution environment should have:

- A separate filesystem.
- A dedicated working directory.
- Resource limits.
- Execution time limits.
- Restricted network access.
- No unrestricted production credentials.
- No host Docker socket.
- No access to unrelated customer repositories.
- Explicitly scoped tool permissions.
- Audit logging.

For untrusted repository code, evaluate gVisor or microVM-based isolation.

The gVisor documentation explicitly discusses stronger isolation for running untrusted code and multi-tenant workloads. [gvisor.dev](https://gvisor.dev/docs/architecture_guide/intro/?utm_source=chatgpt.com)

### Parallel development

Use Git worktrees or isolated clones.

```text
PROJECT WORKSPACE
│
├── orchestration
│
├── frontend-task
│
├── backend-task
│
├── database-task
│
└── testing-task
```

Each task receives a defined scope and branch.

The integration workflow handles conflicts and merge verification.

Agents should never silently overwrite each other's work.

---

# PART 7 — DESIGN AND DEVELOPMENT STUDIO

## 10. SYS-06: Live Design and Development Environment

This should be one of the most important user-facing differentiators.

You previously described wanting a live Design Editor and code viewer where you can select elements and communicate changes to AI.

I would incorporate this directly into SaaS Foundry.

### Required interface

```text
┌───────────────────────────────────────────────────────────┐
│ PROJECT: KNOWLEDGE PLATFORM                               │
├──────────────┬─────────────────────────┬──────────────────┤
│              │                         │                  │
│ FILES        │ LIVE APPLICATION        │ AI DESIGNER      │
│              │                         │                  │
│ src/         │                         │ Selected: Card   │
│ components/  │     ACTUAL APP          │                  │
│ dashboard/   │                         │ Change spacing   │
│ settings/    │     HOT RELOAD          │ Improve layout   │
│              │                         │ Fix alignment    │
│              │                         │                  │
│              │                         │ [Apply]          │
├──────────────┴─────────────────────────┴──────────────────┤
│ CONSOLE | NETWORK | TESTS | SCREENSHOTS | CODE DIFF       │
└───────────────────────────────────────────────────────────┘
```

### Essential functionality

| Feature | Required behaviour |
|---|---|
| Live preview | Display actual running application |
| Element selection | Select elements from browser preview |
| DOM inspection | Identify element and component relationships |
| Code mapping | Locate relevant source component |
| AI editing | Generate targeted modifications |
| Hot reload | Reflect changes automatically |
| Code viewer | Inspect actual modifications |
| Diff viewer | Compare original and modified code |
| Visual comparison | Compare against approved designs |
| Responsive preview | Test desktop, tablet and mobile |
| Console | Inspect browser errors |
| Network inspector | Investigate API problems |
| Test integration | Rerun relevant tests |

### Implementation approach

Use Playwright for browser control and testing.

Use source maps and development-server metadata to help map UI elements to components.

Use a component-selection overlay for reliable selection.

Do not rely exclusively on guessing component locations from DOM class names.

Every modification should create a code diff that can be reviewed and reverted.

### Design workflow

Figma → Design specification → Component mapping → Implementation → Live preview → Visual comparison → Accessibility testing → Approval.

Playwright supports structured browser interaction through its MCP integration and repeatable automated browser tests. [Playwright](https://playwright.dev/docs/getting-started-mcp?trk=public_post_comment-text\&utm_source=chatgpt.com)

---

# PART 8 — QUALITY INTELLIGENCE

## 11. SYS-07: Independent Verification Engine

This is the quality-control department.

It should not merely ask an AI model whether generated code looks correct.

It should execute deterministic checks.

### Required verification layers

| Category | Tool |
|---|---|
| Formatting | Prettier |
| Linting | ESLint |
| Type checking | TypeScript |
| Unit testing | Vitest |
| Component testing | Testing Library |
| Integration testing | Vitest + test database |
| Browser automation | Playwright |
| Visual regression | Storybook + Chromatic |
| Accessibility | axe-core |
| SAST | Semgrep / CodeQL |
| Dependency security | Dependabot / Renovate integrations |
| Performance | Lighthouse / k6 |
| Error monitoring | Sentry |
| Security requirements | OWASP ASVS |

### Quality gate rules

Every pull request must satisfy the applicable checks.

```text
QUALITY GATE
     |
     ├── Requirements satisfied
     |
     ├── Code review passed
     |
     ├── Formatting passed
     |
     ├── Lint passed
     |
     ├── Type checking passed
     |
     ├── Unit tests passed
     |
     ├── Integration tests passed
     |
     ├── Production build passed
     |
     ├── Security checks passed
     |
     ├── E2E checks passed
     |
     └── Required visual checks passed
                 |
                 ▼
          MERGE ELIGIBLE
```

Not every change requires every test category. The gate should select tests based on the affected modules and risk, while retaining mandatory baseline checks.

### Repair loop

When a test fails:

1. Capture the failure.
2. Classify its origin.
3. Identify the root cause.
4. Produce a correction proposal.
5. Apply the correction in the isolated workspace.
6. Re-run the failing test.
7. Run relevant regression tests.
8. Obtain independent verification.

Set a maximum repair budget.

After the budget is exhausted, escalate rather than endlessly modifying code.

### Important security baseline

Adopt OWASP ASVS 5.0.0 as the initial verification standard.

It provides structured requirements for web application security testing and development. [OWASP ASVS](https://asvs.owasp.org/?utm_source=chatgpt.com)

---

# PART 9 — RELEASE AND OPERATIONS

## 12. SYS-08: Release Engineering

This subsystem coordinates delivery.

### Environments

Every project should support:

```text
LOCAL
   |
   ▼
DEVELOPMENT
   |
   ▼
PREVIEW
   |
   ▼
STAGING
   |
   ▼
PRODUCTION
```

### Deployment workflow

```text
PULL REQUEST
     |
     ▼
CI VALIDATION
     |
     ▼
INDEPENDENT REVIEW
     |
     ▼
MERGE APPROVAL
     |
     ▼
STAGING DEPLOYMENT
     |
     ▼
SMOKE TESTS
     |
     ▼
SECURITY VERIFICATION
     |
     ▼
PRODUCTION READINESS
     |
     ▼
RELEASE AUTHORISATION
     |
     ▼
PRODUCTION DEPLOYMENT
     |
     ▼
HEALTH CHECKS
     |
     ▼
RELEASE VERIFIED
```

Production deployment should support:

- Rollback.
- Database migration verification.
- Health checks.
- Feature flags.
- Deployment logs.
- Environment-specific secrets.
- Release records.

GitHub Actions supports deployment environments with configurable protection rules, including approval requirements. [GitHub Docs](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments?trk=article-ssr-frontend-pulse_little-text-block\&utm_source=chatgpt.com)

### Webhook integration

Create a dedicated webhook ingress service.

Initial integrations:

- GitHub.
- Stripe.
- Vercel.
- Sentry.
- PostHog.
- n8n.

Every webhook must have:

- Signature verification.
- Event ID deduplication.
- Payload validation.
- Idempotent processing.
- Retry handling.
- Audit records.

The webhook handler should persist the received event before scheduling its processing.

This avoids losing events when a downstream worker fails.

---

# PART 10 — PROJECT INTELLIGENCE

## 13. SYS-09: The Project Digital Twin

This is one of the strongest opportunities for making the application different from existing coding harnesses.

Every project should have a continuously refreshed structured model of its engineering state.

It should know:

| Knowledge area | Information |
|---|---|
| Product | Requirements and roadmap |
| Architecture | Components and relationships |
| Code | Actual implemented functionality |
| Database | Tables, policies and migrations |
| API | Contracts and endpoints |
| Design | Components and design tokens |
| Testing | Test status and coverage |
| Security | Findings and remediation |
| Deployment | Environments and releases |
| Operations | Errors, metrics and traces |
| Business | Product usage and conversion patterns |

### Implementation

Use a combination of:

1. Structured relational data.
2. Versioned project documentation.
3. GitHub repository metadata.
4. Static code analysis.
5. Database introspection.
6. Test execution data.
7. Deployment events.
8. Observability data.
9. Optional embeddings for semantic retrieval.

Do not make a vector database the primary source of truth.

The actual source of truth should be:

- GitHub for source code.
- PostgreSQL for application state.
- Artifact storage for generated evidence.
- Temporal for workflow execution history.

The digital twin is a derived model that references these sources.

### Example query

User:

"Is authentication production-ready?"

The system retrieves:

- Authentication requirements.
- Implemented files.
- Database policies.
- Security findings.
- Unit tests.
- Integration tests.
- Browser tests.
- Deployment status.

It returns a status supported by actual evidence.

---

# PART 11 — DATABASE ARCHITECTURE

## 14. Primary Database Schema

Use PostgreSQL as the central application database.

I would start with the following domain entities.

### Organisation and project management

```text
organizations
users
organization_members
projects
project_repositories
project_environments
```

### Product management

```text
ideas
research_findings
requirements
acceptance_criteria
features
roadmap_items
```

### Architecture and documentation

```text
architecture_documents
architecture_decisions
api_contracts
database_schemas
project_documents
```

### Agent management

```text
agent_definitions
agent_capabilities
agent_assignments
agent_runs
agent_run_events
agent_tool_calls
```

### Workflow management

```text
workflows
workflow_executions
tasks
task_dependencies
task_attempts
approvals
```

### Quality engineering

```text
quality_gates
quality_gate_results
test_runs
security_findings
performance_reports
code_reviews
```

### Evidence and artifacts

```text
artifacts
artifact_versions
evidence_packages
evidence_items
```

### Release and operations

```text
deployments
deployment_events
webhook_events
incidents
monitoring_alerts
```

### Platform intelligence

```text
project_snapshots
knowledge_entries
model_evaluations
skill_evaluations
usage_records
audit_logs
```

### Important database rules

Every tenant-owned record should include:

```text
id
organization_id
created_at
updated_at
```

Apply tenant isolation at the application and database levels.

Use explicit organisation membership checks and PostgreSQL Row-Level Security where appropriate.

Never let an agent submit unrestricted SQL against production.

Database inspection and migrations should go through controlled tools.

---

# PART 12 — APPLICATION API

## 15. Initial API Design

Use versioned REST endpoints for the Control Plane.

Use SSE for live run updates.

Use webhooks for external events.

### Project endpoints

```http
POST   /v1/projects
GET    /v1/projects
GET    /v1/projects/:id
PATCH  /v1/projects/:id
DELETE /v1/projects/:id
```

### Repository endpoints

```http
POST   /v1/projects/:id/repositories/connect
GET    /v1/projects/:id/repositories
POST   /v1/projects/:id/repositories/inspect
```

### Workflow endpoints

```http
POST   /v1/projects/:id/workflows
GET    /v1/workflows/:id
POST   /v1/workflows/:id/cancel
POST   /v1/workflows/:id/retry
GET    /v1/workflows/:id/events
```

### Agent endpoints

```http
GET    /v1/agents
GET    /v1/agents/:id
GET    /v1/agent-runs/:id
POST   /v1/agent-runs/:id/stop
GET    /v1/agent-runs/:id/events
```

### Task endpoints

```http
POST   /v1/tasks
GET    /v1/tasks
GET    /v1/tasks/:id
PATCH  /v1/tasks/:id
POST   /v1/tasks/:id/execute
```

### Approval endpoints

```http
GET    /v1/approvals
POST   /v1/approvals/:id/approve
POST   /v1/approvals/:id/reject
```

### Evidence endpoints

```http
GET    /v1/features/:id/evidence
GET    /v1/projects/:id/quality
GET    /v1/artifacts/:id
```

### Integration endpoints

```http
POST   /v1/integrations/github/connect
POST   /v1/integrations/mcp
GET    /v1/integrations
DELETE /v1/integrations/:id
```

### Webhook endpoints

```http
POST /v1/webhooks/github
POST /v1/webhooks/sentry
POST /v1/webhooks/stripe
POST /v1/webhooks/vercel
```

### API implementation requirements

Every write request must support:

- Authentication.
- Organisation-level authorisation.
- Input validation.
- Idempotency where applicable.
- Structured error responses.
- Audit logging.
- Correlation IDs.

Use OpenAPI to document the API.

Do not allow agent-generated code to directly update workflow state through unrestricted database queries.

The Control Plane owns state transitions.

---

# PART 13 — THE MASTER WORKFLOW ENGINE

## 16. Idea-to-Product Workflow

This is the main product creation workflow.

I would implement it as a Temporal workflow with separate activities.

```text
IDEA_RECEIVED
      |
      ▼
PROJECT_INITIALIZATION
      |
      ▼
MARKET_RESEARCH
      |
      ▼
COMPETITOR_ANALYSIS
      |
      ▼
PRODUCT_REQUIREMENTS
      |
      ▼
REQUIREMENT_VERIFICATION
      |
      ▼
ARCHITECTURE_DESIGN
      |
      ▼
ARCHITECTURE_VERIFICATION
      |
      ▼
DATABASE_DESIGN
      |
      ▼
API_DESIGN
      |
      ▼
UI_UX_DESIGN
      |
      ▼
DESIGN_VERIFICATION
      |
      ▼
TASK_DECOMPOSITION
      |
      ▼
PARALLEL_IMPLEMENTATION
      |
      ▼
INTEGRATION
      |
      ▼
AUTOMATED_TESTING
      |
      ▼
SECURITY_AUDIT
      |
      ▼
PERFORMANCE_VERIFICATION
      |
      ▼
INDEPENDENT_REVIEW
      |
      ▼
STAGING_DEPLOYMENT
      |
      ▼
DEPLOYMENT_VERIFICATION
      |
      ▼
PRODUCTION_READINESS
      |
      ▼
RELEASE AUTHORISATION
      |
      ▼
PRODUCTION
      |
      ▼
MONITORING
```

### Phase completion conditions

Every phase must have an exit gate.

For example:

**Requirements Gate**

- PRD exists.
- Requirements have unique identifiers.
- Acceptance criteria exist.
- Assumptions are identified.
- Requirements have a verification method.

**Architecture Gate**

- Architecture documentation exists.
- Main components are defined.
- Database design exists.
- APIs are specified.
- Security considerations are addressed.
- Major decisions are recorded.

**Development Gate**

- Required features are implemented.
- Required tests exist.
- Type checking passes.
- Build succeeds.
- No unresolved blocking implementation issues remain.

**Release Gate**

- Required tests pass.
- Security checks pass.
- Deployment artifacts are verified.
- Rollback strategy exists.
- Required approvals exist.

A failed gate must prevent dependent phases from advancing.

### Why Temporal?

A workflow can be paused for an approval, wait for a dependency, retry a transient failure or resume after a worker interruption.

That makes it substantially more appropriate for a long-running autonomous engineering pipeline than a sequence of ordinary HTTP requests. [docs.temporal.io](https://docs.temporal.io/durable-execution?utm_source=chatgpt.com)

---

# PART 14 — EVIDENCE-CARRYING DEVELOPMENT

## 17. Every Feature Must Produce a Verification Package

Create a mandatory artifact structure for completed features.

```text
FEATURE-001/
│
├── requirements/
│   └── ACCEPTANCE-CRITERIA.md
│
├── architecture/
│   └── IMPLEMENTATION-DESIGN.md
│
├── implementation/
│   └── CHANGE-SUMMARY.md
│
├── tests/
│   ├── UNIT-RESULTS.xml
│   ├── INTEGRATION-RESULTS.xml
│   ├── E2E-RESULTS.xml
│   └── TEST-SUMMARY.md
│
├── security/
│   └── SECURITY-REPORT.md
│
├── visual/
│   ├── DESKTOP.png
│   ├── TABLET.png
│   └── MOBILE.png
│
└── verification/
    ├── VERIFICATION.json
    └── EVIDENCE-MANIFEST.json
```

### Evidence manifest

```json
{
  "feature_id": "FEATURE-001",
  "commit_sha": "example_commit_sha",
  "verification": {
    "unit_tests": "passed",
    "integration_tests": "passed",
    "e2e_tests": "passed",
    "security_scan": "passed",
    "build": "passed"
  },
  "review": {
    "status": "approved"
  },
  "deployment": {
    "environment": "staging",
    "status": "verified"
  }
}
```

The actual implementation must also record:

- Test tool versions.
- Execution timestamps.
- Test run IDs.
- Artifact hashes.
- Failure details.
- References to raw evidence.

An AI-generated statement that tests passed must never be considered evidence.

Only actual tool execution and recorded results count.

---

# PART 15 — SECURITY AND GOVERNANCE

## 18. Central Policy Engine

This subsystem controls what every agent can do.

### Autonomy levels

| Level | Capabilities |
|---|---|
| A0 | Read and analyse |
| A1 | Propose changes |
| A2 | Modify isolated workspaces |
| A3 | Create branches and pull requests |
| A4 | Merge approved changes and deploy to permitted environments |
| A5 | Execute authorised production operations under specific policies |

A5 should never imply unrestricted production access.

The policy engine must evaluate the individual action, resource, environment and risk.

### Example risk classification

| Action | Default policy |
|---|---|
| Inspect source code | Automatic |
| Generate documentation | Automatic |
| Modify isolated frontend code | Automatic |
| Install approved dependencies | Automatic within policy |
| Create pull request | Automatic |
| Merge protected branch | Approval or required independent checks |
| Modify authentication logic | Security review |
| Run database migration in staging | Automatic after checks |
| Delete production records | Explicit approval |
| Change production access permissions | Explicit approval |
| Deploy to production | Configurable authorisation |

### Critical security requirements

1. Every organisation has isolated project access.
2. Every agent has scoped permissions.
3. Secrets are stored in a dedicated secret manager.
4. Agents receive temporary credentials where possible.
5. Production credentials are not exposed to ordinary coding agents.
6. Every sensitive tool call is audited.
7. Webhook signatures are verified.
8. External research content is treated as untrusted data.
9. Tool outputs cannot silently override system instructions.
10. Production operations require explicit policies.

For GitHub, use a GitHub App with minimal repository permissions rather than giving every agent a broad personal access token. GitHub recommends selecting only the permissions required by the integration. [GitHub Docs](https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/choosing-permissions-for-a-github-app?apiVersion=2022-11-28\&utm_source=chatgpt.com)

### Additional protection

Add:

- Prompt injection detection.
- Tool allowlists.
- Network egress restrictions.
- Rate limits.
- Spend limits.
- Workspace destruction after execution.
- Approval logs.
- Emergency stop.
- Global workflow pause.

---

# PART 16 — REPOSITORY STRUCTURE

## 19. Recommended Monorepo

This is the structure I would actually create.

```text
saas-foundry/
│
├── apps/
│   │
│   ├── web/
│   │   ├── app/
│   │   ├── components/
│   │   ├── modules/
│   │   └── lib/
│   │
│   ├── api/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── modules/
│   │   └── plugins/
│   │
│   ├── orchestrator/
│   │   ├── workflows/
│   │   ├── activities/
│   │   └── policies/
│   │
│   ├── agent-runtime/
│   │   ├── adapters/
│   │   ├── registry/
│   │   └── execution/
│   │
│   ├── workspace-manager/
│   │   ├── provisioning/
│   │   ├── isolation/
│   │   └── lifecycle/
│   │
│   ├── webhook-ingress/
│   │
│   └── mcp-gateway/
│
├── packages/
│   │
│   ├── contracts/
│   ├── database/
│   ├── domain/
│   ├── validation/
│   ├── permissions/
│   ├── agent-definitions/
│   ├── event-schemas/
│   ├── telemetry/
│   └── ui/
│
├── engineering-standard/
│   │
│   ├── AGENTS.md
│   ├── RULES/
│   ├── SKILLS/
│   ├── PROMPTS/
│   ├── AGENTS/
│   ├── QUALITY-GATES/
│   └── TEMPLATES/
│
├── integrations/
│   │
│   ├── github/
│   ├── context7/
│   ├── figma/
│   ├── playwright/
│   ├── supabase/
│   ├── sentry/
│   ├── posthog/
│   └── vercel/
│
├── infrastructure/
│   │
│   ├── docker/
│   ├── temporal/
│   ├── database/
│   ├── storage/
│   ├── monitoring/
│   └── deployment/
│
├── evaluation/
│   │
│   ├── agent-benchmarks/
│   ├── skill-benchmarks/
│   ├── prompt-benchmarks/
│   └── integration-tests/
│
├── scripts/
│
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── contract/
│   ├── security/
│   └── e2e/
│
├── docs/
│   ├── PRODUCT.md
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── SECURITY.md
│   └── IMPLEMENTATION-ROADMAP.md
│
├── .github/
│   └── workflows/
│
├── AGENTS.md
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
└── README.md
```

### Important skill compatibility decision

Keep portable skills in a canonical location such as:

`engineering-standard/SKILLS/`

Then publish or link them into the locations required by each runtime.

For OpenCode, current discovery supports `.agents/skills` and `.opencode/skills`. Hermes supports the Agent Skills format as well as its project instruction and context files. [OpenCode](https://opencode.ai/docs/skills/?utm_source=chatgpt.com)

Do not maintain four manually duplicated copies of the same skill.

Use one canonical source and platform-specific packaging.

---

# PART 17 — IMPLEMENTATION ROADMAP

## 20. The Seven Development Generations

This is the most important implementation section.

I would not attempt to build the entire platform simultaneously.

Each generation must deliver a working, testable product.

### Generation 0 — Engineering Foundation

**Objective:** Establish the platform's technical foundation.

Build:

- Monorepo.
- Next.js application.
- Backend API.
- PostgreSQL.
- Authentication.
- Organisation management.
- Project management.
- Object storage.
- GitHub App integration.
- CI/CD.
- Logging and telemetry.

Deliverable:

A functional dashboard where you can create a project and connect an existing GitHub repository.

Acceptance criteria:

- User can create an organisation.
- User can create a project.
- GitHub repository can be connected.
- Repository details can be retrieved.
- Project data is persisted.
- Tenant isolation is tested.
- CI pipeline works.

**Do not proceed until the application can reliably manage projects and repositories.**

### Generation 1 — Agent Execution Infrastructure

**Objective:** Make the platform capable of executing real coding work.

Build:

- Agent registry.
- Agent definitions.
- Runtime adapter interface.
- OpenCode SDK adapter.
- Hermes API adapter.
- Workspace manager.
- Isolated environments.
- Git branch creation.
- Run event streaming.
- Run cancellation.
- Execution logs.
- Permission engine.

First working workflow:

```text
CONNECT REPOSITORY
       |
       ▼
ENTER FEATURE REQUEST
       |
       ▼
CREATE TASK
       |
       ▼
START OPENCODE AGENT
       |
       ▼
GENERATE CODE
       |
       ▼
RUN LOCAL CHECKS
       |
       ▼
CREATE BRANCH
       |
       ▼
CREATE PULL REQUEST
```

Acceptance criteria:

- A user can request a code change.
- The system launches an isolated coding session.
- The agent can inspect the repository.
- The agent can modify permitted files.
- Changes are committed to a separate branch.
- A pull request is created.
- Execution logs are available.
- The workspace is cleaned up.

This is the first genuinely valuable vertical slice.

### Generation 2 — Autonomous Engineering Workflows

**Objective:** Make the coding process systematic.

Build:

- Temporal workflows.
- Task dependency management.
- Phase gates.
- Agent delegation.
- Specialist skills.
- Project context generation.
- Retry policies.
- Failure classification.
- Repair workflows.
- Human approval handling.

Acceptance criteria:

- A task can be decomposed into smaller tasks.
- Dependencies are enforced.
- Independent tasks can run concurrently.
- Failed workers do not destroy workflow progress.
- Agent retries follow defined limits.
- Workflows can pause and resume.
- Every task has a recorded result.

### Generation 3 — Quality and Evidence Infrastructure

**Objective:** Make autonomous work verifiable.

Build:

- Test orchestration.
- Playwright integration.
- Vitest integration.
- Security scanning.
- Code review agent.
- Evidence packages.
- Screenshot collection.
- Quality dashboard.
- Merge gates.

Acceptance criteria:

- Actual tests execute.
- Results are stored.
- Failures can trigger repair workflows.
- Repair attempts are bounded.
- Independent review is recorded.
- Failed mandatory checks block merge eligibility.
- Evidence can be traced to a commit SHA.

### Generation 4 — Idea-to-Product Factory

**Objective:** Build new applications from ideas.

Build:

- Idea intake.
- Research engine.
- Competitor intelligence.
- PRD generation.
- Architecture engine.
- Database planning.
- API planning.
- Design generation.
- Task decomposition.
- Application templates.

Acceptance criteria:

- An idea generates a structured PRD.
- Research findings have source references.
- Requirements have acceptance criteria.
- Architecture decisions are recorded.
- Tasks map to specific requirements.
- A project can be generated from an approved template.
- The system can produce a working staging preview.

### Generation 5 — Design Studio and Project Intelligence

**Objective:** Provide deep application visibility and live editing.

Build:

- Live preview.
- Source-code viewer.
- Component selection.
- DOM inspection.
- UI-to-source mapping.
- AI visual editing.
- Hot reload.
- Project Digital Twin.
- Requirements traceability.
- Architecture drift detection.

Acceptance criteria:

- User can select a live interface element.
- The system can identify its source component where supported.
- AI can modify the relevant code.
- Preview updates.
- Code diff is visible.
- Relevant tests can be rerun.
- Project intelligence reflects the verified change.

### Generation 6 — Autonomous Operations and Continuous Improvement

**Objective:** Make the platform useful throughout the application's lifetime.

Build:

- Production monitoring.
- Error investigation.
- Scheduled maintenance.
- Dependency updates.
- Incident workflows.
- Feature analytics.
- Progressive delivery.
- Knowledge capture.
- Agent benchmarking.
- Model routing.
- Engineering standard improvement.

Acceptance criteria:

- Production errors can generate investigation tasks.
- Dependency alerts can generate PRs.
- Maintenance tasks have verification evidence.
- Reusable engineering knowledge can be captured.
- Agent performance can be measured.
- Engineering standard changes are tested before publication.

---

# PART 18 — THE FIRST END-TO-END MVP

## 21. What Must Actually Work Before Expanding the Product?

I would deliberately limit the first MVP.

Do not start by implementing 20 agent roles, every MCP server, a full design studio and autonomous production deployment.

First prove that the underlying architecture works.

### MVP workflow

**Existing GitHub repository → Feature request → AI implementation → Automated tests → Pull request → Verified preview.**

This proves the most difficult infrastructure:

- Project connection.
- Runtime integration.
- Workspace isolation.
- Agent execution.
- Workflow persistence.
- Git operations.
- Quality gates.
- Evidence.
- User visibility.

### MVP screens

| Screen | Must-have functionality |
|---|---|
| Dashboard | Project list and activity |
| Project | Repository and project overview |
| New Task | Submit feature request |
| Execution | Monitor agent activity |
| Code Diff | Review changes |
| Tests | Inspect actual test results |
| Evidence | View execution artifacts |
| Pull Request | View GitHub PR status |
| Settings | Configure model and runtime |

### MVP agent roles

Start with four:

1. Orchestrator.
2. Coding Agent.
3. QA Agent.
4. Reviewer Agent.

### MVP integrations

Start with:

1. GitHub.
2. OpenCode.
3. Playwright.
4. Context7.
5. PostgreSQL.
6. Temporal.

Add Hermes as the second coding runtime once the first runtime adapter is stable.

This approach proves the core platform before adding substantial integration complexity.

---

# PART 19 — ACCEPTANCE AND BENCHMARK FRAMEWORK

## 22. How Do We Know the Platform Is Actually Good?

You need two different evaluation systems.

### A. Application Quality

Measures the software being built.

| Metric | Measurement |
|---|---|
| Functional correctness | Acceptance tests passed |
| Reliability | Error rate |
| Performance | Response latency |
| Security | Unresolved security findings |
| Accessibility | Accessibility violations |
| Maintainability | Complexity and architecture compliance |
| Regression | Previously working tests broken |

### B. Engineering Factory Quality

Measures the system that builds the software.

| Metric | Measurement |
|---|---|
| First-pass success | Tasks passing verification initially |
| Rework rate | Changes requiring substantial correction |
| Agent reliability | Successfully completed tasks |
| Tool reliability | Tool execution failures |
| Cost per accepted feature | Total cost for verified delivery |
| Workflow recovery | Successfully resumed interrupted tasks |
| Evidence completeness | Features with complete evidence packages |
| Escaped defects | Defects discovered after release |
| Human intervention | Manual interventions per workflow |
| False completion rate | Tasks marked complete without satisfying gates |

### Initial engineering targets

These should be treated as proposed operating targets, not industry benchmarks.

| Metric | Initial target |
|---|---:|
| Mandatory verification evidence | 100% |
| Successful workflow state recovery | 100% in tested failure scenarios |
| Secret exposure through agent outputs | 0 |
| Critical unresolved security findings at release | 0 |
| Required test execution | 100% |
| Unsupported completion claims | 0 |
| Unauthorised production operations | 0 |
| Task cost and execution visibility | 100% |

Avoid setting an arbitrary target such as 100% bug-free code or 100% autonomous success. Neither can be guaranteed.

---

# PART 20 — IMPLEMENTATION WORK PACKAGES

## 23. Convert the Blueprint into Engineering Tickets

I would organise the initial project into these work packages.

| Package | Epic | Deliverables |
|---|---|---|
| WP-01 | Platform Foundation | Monorepo, frontend, backend, database |
| WP-02 | Identity and Tenancy | Users, organisations, permissions |
| WP-03 | Project Management | Projects and GitHub connections |
| WP-04 | Agent Runtime | OpenCode adapter and run management |
| WP-05 | Workspace Infrastructure | Isolated environments and Git |
| WP-06 | Workflow Engine | Temporal workflows and task dependencies |
| WP-07 | AI Context | Repository inspection and context packages |
| WP-08 | MCP Gateway | Controlled external tool integration |
| WP-09 | Quality Engine | Tests, scanners and verification |
| WP-10 | Evidence System | Reports, screenshots and artifact manifests |
| WP-11 | Pull Request Automation | GitHub PR creation and status tracking |
| WP-12 | Agent Orchestration | Specialist delegation and dynamic allocation |
| WP-13 | Product Intelligence | Research, PRD and requirements |
| WP-14 | Architecture Engine | Architecture, schema and API design |
| WP-15 | Design Studio | Live preview and UI editing |
| WP-16 | Project Intelligence | Traceability and project digital twin |
| WP-17 | Release Engineering | Deployment and rollback |
| WP-18 | Operations Intelligence | Error monitoring and incident management |
| WP-19 | Continuous Improvement | Evaluations and knowledge capture |
| WP-20 | Cost Intelligence | Model routing, budgets and usage reporting |

Each epic should be decomposed into:

```text
EPIC
  |
  ├── Technical Specification
  |
  ├── Database Changes
  |
  ├── Backend Implementation
  |
  ├── Frontend Implementation
  |
  ├── Integration
  |
  ├── Unit Tests
  |
  ├── Integration Tests
  |
  ├── E2E Tests
  |
  ├── Security Verification
  |
  └── Acceptance Evidence
```

The Orchestrator should be able to generate and manage these tasks.

---

# PART 21 — HOW TO USE YOUR EXISTING AI PLATFORMS

## 24. OpenCode, Hermes, AI Studio and DeepSeek

I would use each platform for a defined purpose.

| Platform | Responsibility in development |
|---|---|
| OpenCode | Main repository engineering and coding runtime |
| Hermes | Secondary coding runtime, agent delegation and automation |
| Gemini API | Research, multimodal reasoning and product intelligence |
| Google AI Studio | Visual prototyping and testing Gemini-powered application ideas |
| DeepSeek | Additional model and coding provider |

### Important implementation rule

SaaS Foundry must remain independent of any one coding harness.

For example, a task could be assigned to OpenCode today and Hermes tomorrow.

The project should not care which runtime was used.

It should receive a standard result:

```json
{
  "task_id": "TASK-101",
  "runtime": "opencode",
  "status": "completed",
  "branch": "feature/authentication",
  "commit": "example_sha",
  "artifacts": [],
  "verification_status": "pending"
}
```

The Quality Engine then evaluates the result independently.

This prevents vendor lock-in and gives you flexibility to benchmark different agents.

---

# PART 22 — IMPLEMENTATION ORDER: THE DECISIONS I WOULD NOT CHANGE

## 25. Ten Architectural Rules

I would establish these as permanent engineering principles.

**Rule 1 — The Orchestrator owns workflow state.**

Agents cannot independently declare entire phases complete.

**Rule 2 — The source repository is authoritative for code.**

Generated architecture summaries cannot override actual source code.

**Rule 3 — Every task executes in a controlled workspace.**

No unrestricted modifications to shared or production environments.

**Rule 4 — Every integration has explicit permissions.**

No agent receives every available MCP tool automatically.

**Rule 5 — Every consequential result has supporting evidence.**

Claims must be traceable to actual execution.

**Rule 6 — Quality verification is independent.**

The implementation agent cannot be its own final approver.

**Rule 7 — Workflows are durable.**

A failed server must not lose project progress.

**Rule 8 — Skills and standards are reusable.**

Improve the central engineering standard instead of repeatedly editing every project.

**Rule 9 — Agent autonomy is risk-based.**

Routine engineering is automated. Irreversible operations are controlled.

**Rule 10 — The system continuously measures its own quality.**

No agent, model, prompt or skill should be considered superior without benchmark evidence.

---

# PART 23 — THE FIRST DEVELOPMENT SPRINT

## 26. What Should the Coding Agents Build First?

I would give the development team the following exact implementation order.

| Order | Development task | Completion condition |
|---|---|---|
| 1 | Create pnpm/Turborepo monorepo | All applications and packages build |
| 2 | Configure TypeScript standards | Strict checking works |
| 3 | Create Next.js frontend | Dashboard loads |
| 4 | Create Fastify backend | Health endpoint responds |
| 5 | Configure PostgreSQL and Drizzle | Migrations run successfully |
| 6 | Implement authentication | Login and session tests pass |
| 7 | Implement organisations | Tenant separation verified |
| 8 | Implement projects | Project CRUD works |
| 9 | Create GitHub App integration | Repository installation works |
| 10 | Implement webhook ingress | Signed events are validated |
| 11 | Implement OpenCode adapter | Coding session can start |
| 12 | Implement workspace manager | Isolated workspace is created |
| 13 | Implement task execution | Agent can modify a branch |
| 14 | Integrate Temporal | Workflows survive worker interruption |
| 15 | Implement event streaming | Dashboard shows live events |
| 16 | Integrate Playwright | Browser tests execute |
| 17 | Implement evidence collection | Results are stored and accessible |
| 18 | Implement PR creation | GitHub PR can be created |
| 19 | Implement independent review | Review result is recorded |
| 20 | Implement verified preview | Successful feature appears in preview |

### Definition of Done for Sprint 1

The sprint should not be considered complete until this scenario works end to end:

1. A user logs in.
2. The user creates a project.
3. The user connects a GitHub repository.
4. The user submits a feature request.
5. SaaS Foundry creates an engineering task.
6. Temporal starts the workflow.
7. OpenCode receives the task.
8. An isolated workspace is provisioned.
9. The agent inspects the codebase.
10. The agent implements the feature.
11. Automated checks execute.
12. Evidence is collected.
13. A pull request is generated.
14. An independent reviewer evaluates the changes.
15. The user can see the complete execution history.

This is the first milestone that proves the application is genuinely an engineering operating system rather than another AI chat interface.

---

# PART 24 — FINAL IMPLEMENTATION STRATEGY

## 27. What I Would Build First, Second and Last

The most important implementation decision is avoiding unnecessary complexity in the beginning.

| Priority | Build | Why |
|---|---|---|
| P0 | Project control plane | Foundation for everything |
| P0 | GitHub integration | Source-code management |
| P0 | OpenCode runtime | Actual engineering execution |
| P0 | Isolated workspaces | Safe execution |
| P0 | Temporal | Durable workflows |
| P0 | Automated testing | Verifiable results |
| P0 | Evidence engine | Proof of completion |
| P1 | Hermes adapter | Runtime flexibility |
| P1 | Dynamic agent delegation | Specialised execution |
| P1 | MCP gateway | External integrations |
| P1 | Product intelligence | Idea-to-PRD |
| P1 | Architecture engine | Specification generation |
| P2 | Live design studio | Integrated visual editing |
| P2 | Project Digital Twin | Project-wide intelligence |
| P2 | Autonomous deployment | Verified delivery |
| P3 | Production self-healing | Continuous operations |
| P3 | AI benchmark laboratory | System improvement |
| P3 | Model optimisation | Cost and quality optimisation |

---

# 28. Final Product Acceptance Criteria

SaaS Foundry should ultimately meet these requirements.

| ID | Requirement | Priority |
|---|---|---|
| FR-001 | Accept a raw SaaS idea | Critical |
| FR-002 | Research competitors and markets | Critical |
| FR-003 | Generate product requirements | Critical |
| FR-004 | Generate architecture and technical specifications | Critical |
| FR-005 | Generate development tasks | Critical |
| FR-006 | Allocate specialist agents | Critical |
| FR-007 | Execute repository modifications | Critical |
| FR-008 | Support multiple coding runtimes | High |
| FR-009 | Support MCP integrations | High |
| FR-010 | Execute isolated coding sessions | Critical |
| FR-011 | Manage parallel development | High |
| FR-012 | Generate and execute tests | Critical |
| FR-013 | Investigate and repair failures | Critical |
| FR-014 | Produce evidence packages | Critical |
| FR-015 | Conduct independent code review | Critical |
| FR-016 | Provide a live application preview | High |
| FR-017 | Support visual editing | High |
| FR-018 | Generate and verify deployments | Critical |
| FR-019 | Monitor production applications | High |
| FR-020 | Maintain project intelligence | High |
| FR-021 | Capture verified engineering knowledge | High |
| FR-022 | Benchmark models and agents | High |
| FR-023 | Support autonomous maintenance | High |
| FR-024 | Provide a central engineering dashboard | Critical |
| FR-025 | Enforce risk-based permissions | Critical |

---

# 29. My Final Architectural Decision

I would build SaaS Foundry around this specific combination:

| Component | Final selection |
|---|---|
| Product interface | Next.js |
| Application backend | Fastify + TypeScript |
| Database | PostgreSQL |
| Workflow engine | Temporal |
| Agent execution | OpenCode SDK |
| Additional runtime | Hermes Agent |
| Model layer | Provider-independent adapters |
| Google integration | Gemini API |
| Coding provider | DeepSeek API |
| Integration protocol | MCP |
| External tools | Official vendor integrations |
| Code repository | GitHub |
| Code isolation | Docker + gVisor |
| Design environment | Figma + custom live editor |
| Browser automation | Playwright |
| Testing | Vitest + Playwright |
| Security | Semgrep + CodeQL + OWASP ASVS |
| Deployment | GitHub Actions + hosting adapters |
| Monitoring | OpenTelemetry + Sentry |
| Product intelligence | PostHog |
| Automation | Temporal + n8n |
| Evidence storage | S3-compatible storage |
| Engineering standards | Central reusable repository |
| Quality control | Independent deterministic verification |

## The single most important decision

Do not build SaaS Foundry as a collection of disconnected AI agents.

Build it as a **stateful, policy-controlled, evidence-driven engineering workflow platform.**

The AI agents are replaceable execution workers.

The engineering standards, project knowledge, workflow state, verification requirements and permissions belong to SaaS Foundry itself.

That is what makes the system reusable across OpenCode, Hermes, Gemini, DeepSeek and future AI platforms.

---

## 30. The First Concrete Deliverable

Before implementing all 25 functional requirements, establish these six foundation deliverables:

| Deliverable | Document |
|---|---|
| Product requirements | `docs/PRD.md` |
| System architecture | `docs/architecture/SYSTEM-ARCHITECTURE.md` |
| Database architecture | `docs/architecture/DATABASE-DESIGN.md` |
| Agent and orchestration specification | `docs/architecture/AGENT-ORCHESTRATION.md` |
| Security and permissions specification | `docs/security/SECURITY-ARCHITECTURE.md` |
| Implementation roadmap | `docs/IMPLEMENTATION-ROADMAP.md` |

These six documents become the initial development contract.

The coding agents should implement against them, not independently invent the application's architecture while coding.

**My recommended starting milestone is Generation 0 followed immediately by Generation 1: a functioning Control Plane that can connect a GitHub repository, launch an isolated OpenCode session, implement a feature, execute tests and create a verifiable pull request.**

Once that works reliably, you have the foundation upon which the entire autonomous SaaS Engineering Factory can be built.

---

### Technical references

The architecture above uses the following current technical documentation:

- [OpenCode SDK](https://opencode.ai/docs/build/sdk)
- [OpenCode MCP and permissions](https://opencode.ai/docs/mcp-servers/)
- [Hermes programmatic integration](https://hermesagent.com/docs/developer-guide/programmatic-integration)
- [Hermes MCP integration](https://hermesagent.com/docs/user-guide/features/mcp)
- [Temporal durable execution](https://docs.temporal.io/durable-execution)
- [MCP specification](https://github.com/modelcontextprotocol/modelcontextprotocol/tree/main/docs)
- [Gemini Interactions API](https://ai.google.dev/gemini-api/docs/get-started)
- [Playwright testing](https://playwright.dev/docs/intro)
- [OWASP ASVS](https://asvs.owasp.org/)
- [gVisor security architecture](https://gvisor.dev/docs/architecture_guide/security/)
- [GitHub App permissions](https://docs.github.com/en/apps/creating-github-apps/registering-github-apps/choosing-permissions-for-a-github-app)

---

**The next development artifact should be the complete Generation 0 + Generation 1 implementation specification, including database migrations, API schemas, Temporal workflow definitions, OpenCode runtime adapter, agent contracts, GitHub App integration, permissions and executable acceptance tests.** That is the right starting point for turning this blueprint into working software.