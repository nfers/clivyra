# GitHub Actions — Clivyra

## Target pipeline (implementation plan)

Full CI belt — lint + code standards, unit tests, integration tests, E2E, security, aggregate gate, then deploy:

- Plan: [`docs/ci/PIPELINE_IMPLEMENTATION_PLAN.md`](../docs/ci/PIPELINE_IMPLEMENTATION_PLAN.md)
- Checklist: [`docs/ci/CHECKLIST.md`](../docs/ci/CHECKLIST.md)

## Current workflows

| Workflow | File | When | Purpose |
| --- | --- | --- | --- |
| PR Quality Gate | `.github/workflows/pr-check.yml` | pull_request (+ manual) | Lint, typecheck, tests, security when Node workspace exists; otherwise bootstrap-aware skip |
| PR Reviewer Bot | `.github/workflows/pr-reviewer.yml` | Dono do repo adiciona a conta do bot em **Reviewers** | Revisão com Claude, em português, com comentários no PR |
| Deploy OCI | `.github/workflows/deploy-oci.yml` | tag `X.Y.Z-dev`→dev, tag `X.Y.Z`→prod, or manual | SSH + Docker Compose deploy to OCI VMs (when present on branch) |
| Deploy Demo | `.github/workflows/deploy-demo.yml` | tag `X.Y.Z-dev` | Deploy da demonstração no Render ([guia](../infra/render/README.md)) |

OCI setup (VMs, secrets, `.env`): see [`infra/oci/README.md`](../infra/oci/README.md) when that tree is merged.

After Sprint 0 bootstrap (`package.json` + `package-lock.json` on the default branch), the gate runs Node jobs automatically. The bootstrap PR may also introduce `ci.yml` (push + PR) and Dependabot.

## Why the quality gate was red

If job **Repository Readiness** fails in ~1–2s with **empty steps** and no runner name, Actions never started. On this repo the annotation was:

> The job was not started because your account is locked due to a billing issue.

That is an account billing lock on GitHub user `nfers`, not a bug in the workflow YAML and not “missing `package.json`”.

Dependent jobs (Lint, Security, Bootstrap Gate Status) show as **skipped** because `needs: readiness` failed — not because bootstrap detection ran.

## Unlock Actions (required)

Owner of the GitHub account must:

1. Open [GitHub Billing settings](https://github.com/settings/billing)
2. Clear any payment failure / locked account banner
3. Confirm Actions is allowed for public repos (Settings → Actions → General)
4. For private repos later: ensure spending limit / included minutes are available
5. Re-run failed workflows: PR → Checks → Re-run failed jobs

Until billing is unlocked, **no** workflow change will turn the gate green.

## Expected behavior after unlock

### Before monorepo bootstrap (no root `package.json`)

- Repository Readiness → success (`node_ready=false`)
- Bootstrap Gate Status → success (explains skip)
- Lint / Security → skipped
- Quality Gate Result → success (pre-bootstrap path)

### After bootstrap

- Repository Readiness → success (`node_ready=true`)
- Lint, Typecheck and Tests → runs `npm ci`, `lint`, `typecheck`, `test`
- Security Guardrails → `npm audit --audit-level=high`
- Quality Gate Result → success only if both pass

## Required checks (optional)

Ruleset `block-master` today does **not** require Actions checks. When enabling required status checks, prefer the aggregate job:

- **Quality Gate Result**

Do not require Lint/Security alone while the repo can still be pre-bootstrap, or skipped jobs will look like failed PR requirements.

## Manual run

Actions → PR Quality Gate → Run workflow (`workflow_dispatch`), useful after fixing billing.

## Local parity

When the Node workspace exists:

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm audit --audit-level=high
```

## PR Reviewer Bot

O bot só roda quando o dono do repositório adiciona a conta do bot em **Reviewers** no PR. Abrir PR, fazer push ou pedir revisão a outra pessoa não o aciona. Ele comenta nas linhas e publica um parecer, mas não aprova, não altera código e não faz merge.

### Configuração (uma vez)

1. Crie uma conta gratuita no GitHub para o bot. O campo Reviewers só aceita contas com acesso ao repositório.
2. Em Settings → Collaborators, convide essa conta e aceite o convite com ela.
3. Em Settings → Secrets and variables → Actions → **Variables**, crie `REVIEW_BOT_LOGIN` com o login da conta.
4. Na mesma página, em **Secrets**, crie **um** destes:
   - `CLAUDE_CODE_OAUTH_TOKEN`: usa os limites da assinatura do Claude, sem cobrança de API. Gere com `claude setup-token`.
   - `ANTHROPIC_API_KEY`: cobra por uso na Claude API.

### Uso e limites

- Para revisar de novo, adicione o bot outra vez. Ele sai de Reviewers quando termina.
- Os comentários aparecem como `github-actions[bot]`; a conta do bot serve só para acionar a revisão.
- PRs com conflito não disparam o workflow: resolva o conflito antes.
- PRs de fork não são revisados.
- Cada revisão para em 20 minutos ou 40 turnos.
