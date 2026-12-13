# 03. Architecture

Status: draft for owner approval. Technology names are proposals; decisions are recorded in `04-decisions.md`.

## Overview

```
Browser (Next.js, TypeScript)
   |  HTTPS
Application server (Node, TypeScript)
   |-- Auth and roles
   |-- Records API: plots, measurements, credits, consent, ledger
   |-- Assistant service (LangGraph.js agent, read-only tools)
   |-- Report and export service
   |
   |-- Modelling service (Python, FastAPI)
   |       estimation, conformal bounds, recalibration, sampling design
   |       Earth Engine reads for map layers
   |
PostgreSQL
   |-- relational records and the ledger
   |-- knowledge graph tables (entities, edges)
   |-- vector index for passages (pgvector)

Knowledge repository (files in this repo, versioned)
   |-- knowledge units in an open, portable format with provenance

External services
   |-- Language model provider (swappable)
   |-- Map tile provider
   |-- Earth Engine (noncommercial registration)
```

## Components

### Web client

Next.js with React and TypeScript. Views: map and plots, plot detail with evidence chain, recalibration, ledger, assistant, simulators, reports. Real maps via a vector map library with a tile provider. 3D scenes with Three.js.

### Application server

Owns identity, authorisation, records and the ledger. All writes to the ledger go through one module that enforces unit uniqueness and state transitions. The assistant never calls this module.

### Modelling service

Python. Loads datasets, fits the estimation model, performs leave-one-site-out calibration, serves point estimates and bounds, and runs the recalibration with newly measured plots. Pure Python and widely available libraries only; compiled dependencies that may be blocked on some machines are avoided where practical.

### Assistant service

A LangGraph.js graph with these nodes:

1. Route: decide whether the question needs the knowledge graph, passage search, a calculation tool or a refusal.
2. Retrieve: query graph tables and the vector index, return units with identifiers.
3. Act: call read-only tools (look up a plot, fetch a bound, verify a ledger range, compute a conversion).
4. Verify: check that each figure in the draft appears in a tool result and each claim has a citation; if not, regenerate or abstain.
5. Respond: answer in the language of the question with citations.

The graph is a lightweight implementation of knowledge-augmented generation: entities and relations extracted from curated sources, mutual links between graph nodes and source passages, and logical-form style queries for multi-step questions. Whether to adopt the full open-source KAG framework is an open decision (ADR-005).

### Knowledge base

Curated units stored as files in a documented open format. Each unit records: identifier, text, source, licence, retrieval date, version and reviewer. Units cover carbon accounting guidance, equations and parameters with sources, programme rules and platform documentation. Nothing enters the base without a source.

### Ledger

Each entry: unit identifier, plot identifier, quantity, method version, interval, state, consent reference, timestamp, previous hash, hash. Batches carry a Merkle root. Verification is a pure function over stored rows. There is no public chain in version 1.

## Data model (core tables)

- source(id, title, licence, url, retrieved_at, attribution)
- dataset(id, source_id, version, description)
- site(id, name, region, geometry)
- plot(id, site_id, geometry, attributes, dataset_id)
- measurement(id, plot_id, variable, value, unit, method, measured_at, dataset_id, origin)
- model_version(id, description, trained_on, created_at)
- estimate(id, plot_id, model_version_id, point, lower, level, created_at)
- calibration(id, site_id, model_version_id, coverage, haircut, n_plots, created_at)
- credit_unit(id, plot_id, state, quantity, estimate_id, consent_id)
- consent(id, plot_id, status, benefit_share, recorded_at, evidence_ref)
- ledger_entry(id, unit_id, payload, prev_hash, hash, batch_id)
- ledger_batch(id, merkle_root, created_at)
- kb_unit(id, text, source_id, version, reviewed_by)
- kb_edge(from_id, to_id, relation)
- simulation_run(id, kind, parameters, results, label)

Added for the workflow (migration 0003):

- app_user, user_role: accounts and their roles; test identities are flagged.
- audit_log: every change, hash-chained, with update and delete refused by the database.
- project, project_plot, consent (party, document hash, ledger), benefit_allocation.
- conversion_method: a cited carbon method and its parameters; required before any unit is in tCO2e.
- credit_unit gains code, ledger, project, point, level, verifier and issuer; ledger_entry and ledger_batch gain a ledger column so main and sandbox are separate chains.
- validation_report, field_check, recalibration, authorization_record.
- device, device_calibration, reading_message, reading, reading_rejection, alert, feed_key, feed_item.

`origin` on a measurement is one of: published_dataset, field_entry, simulation. Simulation rows are excluded from any credit calculation by a database constraint.

## Security

- Authentication with role claims; authorisation checks on the server for every action.
- Secrets from environment variables, never committed.
- The assistant uses a database role with read-only grants, and a tool list that contains no write tools.
- Retrieved passages and user messages are delimited and treated as data. Tool arguments are validated against schemas.
- Rate limits on the assistant and on exports.
- Personal data of real project owners, when any exists, is minimised before it reaches the language model.
- Dependency and secret scanning in CI.

## Identity

One function decides who is acting: `currentActor` in `apps/web/src/lib/server/identity.ts`. It returns the signed-in account when that account holds the workspace's role, otherwise a test identity when `ENABLE_TEST_ROLES` is "true" on a non-production deployment, otherwise nobody, so the workspace is read only. Sign-in is Google OpenID Connect (authorization code flow with PKCE, state and nonce) in `apps/web/src/app/(site)/api/auth/google`. A session is a random token in a `__Host-` cookie (HttpOnly, Secure, SameSite Lax); only its hash is stored (`user_session`), for 14 days, and the account is checked on every request, so disabling an account ends its access at once. A Google account is tied to a platform account by Google's stable subject id (`user_identity`), not by the address. Test identities cannot be signed into. Every write checks the actor's permission on the server and is written to the audit log in the same transaction.

### Who can sign in

- Auditors, registry officers, regulators and administrators are made only by an administrator, in the administrator workspace; nobody can ask for these roles. The administrator then signs in with the Google account of the same email, which links the two.
- The first administrator comes from `ADMIN_EMAILS`: an address on that list becomes an administrator when it signs in, whether or not it signed in before.
- A landowner or a buyer may sign in alone. The account starts with no role. The person says which of the two they are (`account_request`) and an administrator approves, or refuses with a reason the person reads. The role is given only on approval.
- Consent and benefit share per plot on public pages are shown only to a signed-in account that holds at least one role, not to anyone who merely signed in.
- Anyone can also sign up and sign in with an email and a password. Only a salted scrypt hash is stored. Five wrong passwords in fifteen minutes lock that address for fifteen minutes. A password account starts with an unconfirmed address, which is trusted for nothing: it never becomes an administrator through `ADMIN_EMAILS`, and when Google later confirms the same address, any password set before that is removed. An administrator can hand out a temporary password (shown once, must be replaced at the first sign-in, and nothing else works until then). Confirming an address and choosing a new password by email links work only when `RESEND_API_KEY` and `MAIL_FROM` are set. Changing a password ends every session.
- Sign-in, sign-out, linking, requests, decisions and password changes are written to the audit log.
- The account pages, sign-in, the landowner workspace and the workspace frame (top bar and side menu) are in Bangla and English (`apps/web/src/lib/messages/`, cookie `c671_lang`, otherwise the browser's first language). Messages from the domain rules are shown in Bangla through `plainError`; an unknown one keeps its English sentence. Other pages are moved over one by one.

## Deployment

- Web and application server on a managed platform.
- Modelling service in a container on a managed container host.
- Managed PostgreSQL (Neon through Vercel). On each Vercel build with a database attached, migrations run and the published survey is loaded once (`apps/web/scripts/deploy-database.mjs`).
- A daily scheduled job (`/api/cron/feed`) keeps feed stations supplied until field stations are installed.
- Environments: local, staging, production, each with its own configuration.
- A recorded walkthrough of the main flow is kept for training and for places with unreliable connectivity.

## Reproducibility

Every model and figure is produced by scripts in the repository from stored inputs. Random seeds are fixed. Model versions are recorded with training data identifiers.
