# 08. Git and release process

Status: draft for owner approval.

## Principles

- One small change per commit. Every commit can be reverted on its own.
- History is never rewritten once pushed: no force-push, no amend of pushed commits, no rebase of pushed commits, no reset over pushed work. To undo, use `git revert`.
- Hooks and signing are never skipped.
- Local research material, downloaded datasets and reference files are not committed. They are listed in `.gitignore`.

## Identity

All commits use the repository owner's configured name and email, as author and as committer. Check before the first commit in a clone:

    git config user.name
    git config user.email

## Commit messages

Short, conventional, imperative mood, no trailers:

    feat: add per-site coverage table
    fix: reject duplicate unit issue
    docs: describe ledger verification
    refactor: split estimate module
    test: cover retired unit transfer
    chore: pin Python dependencies

Commit text follows the same writing rules as the rest of the project: plain wording, no decorative symbols, no long dashes.

## Workflow

1. Create a branch from `main`: `feat/<topic>`, `fix/<topic>`, `docs/<topic>`.
2. Make one focused change.
3. Run the checks locally: lint, type check, tests, build.
4. Scan the staged diff for banned content (see below).
5. Commit and push the branch.
6. Open a pull request; checks must pass; the owner reviews and merges.
7. `main` is protected: no direct pushes, linear history, required checks.

## Checks in CI

- Lint and type check (TypeScript and Python).
- Unit and integration tests.
- Evaluation harness smoke run (full run on demand).
- Build of the web app and the modelling service.
- Secret scan and dependency audit.
- Style scan: no long dashes, no emoji, no placeholder text, no tool or model names in tracked files.
- Check that no file under a data or research folder is tracked.

## Staged diff scan before each commit

    git diff --cached -U0 | LC_ALL=C grep -nP '^\+.*(\xE2\x80\x94|\xE2\x80\x93)' || echo "no long dashes"
    git diff --cached -U0 | LC_ALL=C grep -nP '^\+.*\xF0\x9F' || echo "no emoji"

## After each push

    git log --format='%an <%ae> | %cn <%ce>' | sort | uniq -c
    git status -sb
    git grep -I -l -P '\x{2014}|\x{2013}' || echo none

The first command must show a single identity. The second must show the local branch level with its remote.

## Versions and releases

- Semantic versioning, tags on `main` (`v0.1.0` and so on).
- A changelog entry per release listing user-visible changes.
- Database migrations are forward-only files with a tested rollback note.
- Model versions are recorded with the training data identifiers and the commit that produced them.

## Environments and secrets

- Local, staging and production use separate configuration.
- `.env.example` lists variable names without values. Real values live in the hosting provider's secret store.
- A leaked secret is rotated first, then removed from the code.

## Data handling

- Datasets are fetched by scripts from their sources; the scripts and checksums are tracked, the files are not.
- Source licences and attribution text are tracked with the scripts.
