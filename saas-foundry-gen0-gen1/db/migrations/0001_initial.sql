-- SaaS Foundry Generation 0 + 1 initial schema
-- PostgreSQL 16+. Apply with a migration role. Never apply manually to production.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION app_current_organization_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.organization_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION app_current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid
$$;

CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 160),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,50}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oidc_issuer text NOT NULL,
  oidc_subject text NOT NULL,
  email text,
  display_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (oidc_issuer, oidc_subject)
);

CREATE TABLE organization_members (
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner','admin','developer','viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, user_id)
);

CREATE OR REPLACE FUNCTION app_is_org_member(target_org uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM organization_members m WHERE m.organization_id = target_org AND m.user_id = app_current_user_id())
$$;


-- Call this SECURITY DEFINER function after setting app.user_id from a verified OIDC identity.
-- It is the only supported organisation bootstrap path for a normal API role.
CREATE OR REPLACE FUNCTION create_organization_for_current_user(org_name text, org_slug text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE new_org_id uuid;
BEGIN
  IF app_current_user_id() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  INSERT INTO organizations(name, slug) VALUES (org_name, org_slug) RETURNING id INTO new_org_id;
  INSERT INTO organization_members(organization_id, user_id, role)
    VALUES (new_org_id, app_current_user_id(), 'owner');
  RETURN new_org_id;
END;
$$;

CREATE TABLE github_installations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  installation_id bigint NOT NULL UNIQUE,
  account_login text NOT NULL,
  account_type text NOT NULL CHECK (account_type IN ('User','Organization')),
  repository_selection text NOT NULL CHECK (repository_selection IN ('all','selected')),
  suspended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, installation_id),
  UNIQUE (installation_id, organization_id)
);

CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  project_key text NOT NULL CHECK (project_key ~ '^[a-z][a-z0-9-]{1,30}$'),
  description text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  created_by uuid NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, project_key),
  UNIQUE (id, organization_id)
);

CREATE TABLE project_repositories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  installation_id bigint NOT NULL,
  repository_id bigint NOT NULL,
  owner text NOT NULL,
  name text NOT NULL,
  full_name text NOT NULL,
  default_branch text NOT NULL,
  is_private boolean NOT NULL DEFAULT true,
  html_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (project_id, organization_id) REFERENCES projects(id, organization_id) ON DELETE CASCADE,
  FOREIGN KEY (installation_id, organization_id) REFERENCES github_installations(installation_id, organization_id) ON DELETE CASCADE,
  UNIQUE (organization_id, repository_id),
  UNIQUE (project_id, repository_id),
  UNIQUE (id, project_id, organization_id)
);

CREATE TABLE tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL,
  repository_link_id uuid NOT NULL REFERENCES project_repositories(id),
  created_by uuid NOT NULL REFERENCES users(id),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 160),
  instruction text NOT NULL CHECK (char_length(instruction) BETWEEN 20 AND 20000),
  acceptance_criteria jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(acceptance_criteria) = 'array'),
  check_profile text NOT NULL DEFAULT 'default' CHECK (check_profile IN ('default','frontend','backend','docs')),
  base_ref text,
  base_sha text,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','authorizing','provisioning','running','checking','publishing','pr_opened','completed','blocked','failed','cancel_requested','cancelled')),
  failure_code text,
  failure_message_redacted text,
  idempotency_key text,
  workflow_id text UNIQUE,
  branch_name text,
  pull_request_number integer,
  pull_request_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (project_id, organization_id) REFERENCES projects(id, organization_id) ON DELETE CASCADE,
  FOREIGN KEY (repository_link_id, project_id, organization_id) REFERENCES project_repositories(id, project_id, organization_id) ON DELETE CASCADE,
  UNIQUE (organization_id, idempotency_key),
  UNIQUE (id, organization_id)
);
CREATE INDEX tasks_project_created_idx ON tasks(project_id, created_at DESC);
CREATE INDEX tasks_org_status_idx ON tasks(organization_id, status, created_at DESC);

CREATE TABLE task_dependencies (
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  task_id uuid NOT NULL,
  depends_on_task_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, depends_on_task_id),
  FOREIGN KEY (task_id, organization_id) REFERENCES tasks(id, organization_id) ON DELETE CASCADE,
  FOREIGN KEY (depends_on_task_id, organization_id) REFERENCES tasks(id, organization_id) ON DELETE CASCADE,
  CHECK (task_id <> depends_on_task_id)
);

CREATE TABLE workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id uuid NOT NULL UNIQUE REFERENCES tasks(id) ON DELETE CASCADE,
  temporal_workflow_id text NOT NULL UNIQUE,
  temporal_run_id text,
  workflow_type text NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','waiting','completed','failed','cancelled')),
  current_step text,
  last_error_code text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE agent_definitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  agent_key text NOT NULL,
  version text NOT NULL,
  definition jsonb NOT NULL,
  definition_sha256 text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, agent_key, version)
);

CREATE TABLE agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  attempt_number integer NOT NULL CHECK (attempt_number > 0),
  agent_key text NOT NULL,
  agent_version text NOT NULL,
  runtime_key text NOT NULL,
  runtime_version text,
  model_provider text,
  model_name text,
  workspace_id text,
  runtime_session_id text,
  status text NOT NULL CHECK (status IN ('created','starting','running','completed','failed','cancelled','interrupted')),
  started_at timestamptz,
  completed_at timestamptz,
  summary_redacted text,
  output jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (task_id, attempt_number)
);
CREATE INDEX agent_runs_task_idx ON agent_runs(task_id, attempt_number DESC);

CREATE TABLE agent_run_events (
  id bigserial PRIMARY KEY,
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  agent_run_id uuid NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
  source text NOT NULL,
  source_event_id text,
  event_type text NOT NULL,
  payload_redacted jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agent_run_id, source, source_event_id)
);
CREATE INDEX agent_run_events_task_idx ON agent_run_events(task_id, id);

CREATE TABLE artifacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id uuid REFERENCES tasks(id) ON DELETE SET NULL,
  agent_run_id uuid REFERENCES agent_runs(id) ON DELETE SET NULL,
  artifact_type text NOT NULL,
  object_key text NOT NULL UNIQUE,
  content_type text NOT NULL,
  byte_size bigint NOT NULL CHECK (byte_size >= 0),
  sha256 text NOT NULL CHECK (sha256 ~ '^[a-f0-9]{64}$'),
  metadata_redacted jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  task_id uuid REFERENCES tasks(id) ON DELETE CASCADE,
  action text NOT NULL,
  target jsonb NOT NULL DEFAULT '{}'::jsonb,
  policy_version text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','expired','cancelled')),
  requested_by uuid REFERENCES users(id),
  decided_by uuid REFERENCES users(id),
  decision_comment text,
  expires_at timestamptz,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  delivery_id text NOT NULL,
  event_name text NOT NULL,
  installation_id bigint,
  repository_id bigint,
  payload_sha256 text NOT NULL,
  payload_redacted jsonb,
  processing_status text NOT NULL DEFAULT 'received' CHECK (processing_status IN ('received','queued','processed','ignored','failed')),
  received_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  UNIQUE (provider, delivery_id)
);


CREATE TABLE outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  aggregate_type text NOT NULL,
  aggregate_id uuid NOT NULL,
  event_type text NOT NULL,
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','published','failed')) ,
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  available_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  claimed_by text,
  published_at timestamptz,
  last_error_redacted text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX outbox_pending_idx ON outbox_events(status, available_at) WHERE status IN ('pending','failed');

CREATE TABLE audit_logs (
  id bigserial PRIMARY KEY,
  organization_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
  actor_type text NOT NULL CHECK (actor_type IN ('user','agent','system','github')),
  actor_id text,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text,
  decision text NOT NULL CHECK (decision IN ('allowed','denied','completed','failed')),
  policy_version text,
  correlation_id text,
  metadata_redacted jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_org_created_idx ON audit_logs(organization_id, created_at DESC);

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['organizations','users','github_installations','projects','project_repositories','tasks','workflows'] LOOP
    EXECUTE format('CREATE TRIGGER %I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t, t);
  END LOOP;
END $$;

-- Enable RLS on tenant-owned operational tables. The API sets this GUC inside a transaction
-- only after authenticating the principal and validating membership.
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_repositories ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_dependencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_run_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE artifacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE github_installations ENABLE ROW LEVEL SECURITY;

CREATE POLICY organizations_member_read ON organizations
  FOR SELECT USING (app_is_org_member(organizations.id));
CREATE POLICY memberships_current_org_read ON organization_members
  FOR SELECT USING (organization_id = app_current_organization_id() AND app_is_org_member(organization_id));

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['projects','project_repositories','tasks','task_dependencies','workflows','agent_runs','agent_run_events','artifacts','approvals','github_installations'] LOOP
    EXECUTE format('CREATE POLICY %I_tenant_isolation ON %I USING (organization_id = app_current_organization_id()) WITH CHECK (organization_id = app_current_organization_id())', t, t);
  END LOOP;
END $$;

-- Internal-only tables (webhook inbox and audit logs) must be accessed through restricted
-- service repositories and must never be exposed to workspace agents.
REVOKE ALL ON webhook_deliveries FROM PUBLIC;
REVOKE ALL ON audit_logs FROM PUBLIC;
REVOKE ALL ON outbox_events FROM PUBLIC;
REVOKE ALL ON FUNCTION create_organization_for_current_user(text, text) FROM PUBLIC;
-- app_is_org_member is intentionally executable by the application role because it is used by
-- RLS policies. It reveals membership only for the verified app.user_id transaction context.
-- Grant EXECUTE on create_organization_for_current_user to the API role in deployment migrations.
