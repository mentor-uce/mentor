# QA CloudWatch logging verification

Jira: MEN-130.

I verified that the backend and Keycloak ECS containers send persisted events to CloudWatch Logs. The existing configuration already provides centralized logging, so no infrastructure change or service restart was required. Account-specific evidence is recorded privately in the Jira task.

## Retention

I retained the existing **three-day** QA retention policy to bound storage costs while preserving recent deployment diagnostics. Capture evidence needed for later sprint reviews before it expires. Increasing retention requires an explicit cost and evidence-retention decision.

## Repeat after a QA deployment

Use an authorized AWS console session and CloudShell. Obtain the account, region, cluster, service and log group from the private deployment configuration.

1. Confirm the account with `aws sts get-caller-identity`. Stop if it differs from the approved QA account.
2. Run `aws ecs describe-services` for the QA cluster and service. Confirm the expected desired/running counts and a completed rollout; record the active task-definition revision.
3. Run `aws ecs describe-task-definition` for that revision, querying only `taskDefinition.containerDefinitions[].{name:name,logs:logConfiguration}`. Confirm both `backend` and `keycloak` use `awslogs`, the intended region/group, and their separate stream prefixes.
4. Run `aws logs describe-log-groups` for the configured group. Match the exact group name and confirm `retentionInDays` is `3`.
5. Run `aws ecs list-tasks` and `aws ecs describe-tasks` to identify the running task IDs, revisions and start times. During a rolling deployment, the first running task may still be the old revision.
6. Run `aws logs describe-log-streams` for each current task and each container. With the existing prefix convention, stream names follow `<container>/<container>/<task-id>`; verify the convention against `logConfiguration` before reusing it elsewhere.
7. Run `aws logs get-log-events` for each stream with `--limit 5 --no-start-from-head --query 'events[].{timestamp:timestamp,ingestionTime:ingestionTime}'`. Require nonempty persisted events and correlate them with the task deployment.

Set `AWS_PAGER=""` when using these commands in CloudShell. Add `--region` explicitly to ECS and Logs commands. Query only the listed metadata: do not print task environment variables, log messages or secret values.

## Interpretation and scope

CloudWatch stream timestamps may update after an ingestion delay. A zero exit code with an empty result does not prove log delivery. A quiet container need not emit a line for every successful HTTP request. Logging verification does not certify application health or authentication behavior.

The existing deployment workflow preserves the task definition's logging configuration when it updates the backend image. This change records verification; it does not provision infrastructure or add a new automated deployment gate. No QA or production promotion was performed.

If a check fails, record the affected task, container, time and AWS error privately before changing infrastructure. Do not publish account-specific metadata, SSM parameters, tokens, passwords or raw authentication logs in public issues, PRs or CI output. The operational query guide and saved error filter remain scoped to MEN-131.
