# Contributing & 4-Member GitHub Collaboration Guide

This guide explains how all **4 team members** collaborate cleanly on [https://github.com/VinitRao882/BeyondCampus](https://github.com/VinitRao882/BeyondCampus) without overwriting each other's work.

---

## 1. Repository & Collaborator Setup (One-Time by `@VinitRao882`)

1. **Add all 4 members as collaborators** on GitHub:
   - Open `https://github.com/VinitRao882/BeyondCampus/settings/access`
   - Click **Add people** and invite the other 3 teammates' GitHub usernames.
2. **Update `.github/CODEOWNERS`**:
   - Replace `@member2-github`, `@member3-github`, and `@member4-github` with your teammates' actual `@username` handles.
3. **Protect `main` branch** (`Settings -> Branches -> Add branch ruleset`):
   - Require a pull request before merging (at least **1 approval**).
   - Require status checks to pass (`CI / build-and-test` from `.github/workflows/ci.yml`).
   - Disable direct force-pushes to `main`.
4. **Create a shared `dev` integration branch**:
   - All feature PRs merge into `dev` first; once tested together, merge `dev` → `main` for submission/demo checkpoints.

---

## 2. Connecting This Local Folder to GitHub (If Downloaded as ZIP)

If this workspace folder does not have a `.git` directory yet (e.g. downloaded from GitHub as `BeyondCampus-main.zip`), run these commands in PowerShell inside the project root after installing [Git for Windows](https://git-scm.com/download/win):

```powershell
# Verify git is installed
git --version

# Initialize repo on main and link remote
git init -b main
git remote add origin https://github.com/VinitRao882/BeyondCampus.git

# Fetch remote history first so you don't conflict with existing commits
git fetch origin

# Option A: If the GitHub repo is empty or you want to push these updates on a feature branch:
git checkout -b feat/full-mvp-setup
git add .
git commit -m "feat: complete MVP workflows, tests, and 4-member GitHub setup"
git push -u origin feat/full-mvp-setup
```

Then open a Pull Request from `feat/full-mvp-setup` → `main` on GitHub so all 4 members can review and merge cleanly!

---

## 3. Daily Workflow for Each Team Member

1. **Start from the latest `dev` (or `main`) branch**:
   ```bash
   git checkout dev
   git pull origin dev
   ```
2. **Create a scoped feature branch** using your name and module:
   - `feat/vinit-shared-state`
   - `feat/member2-workspace-pwa`
   - `feat/member3-viva-proofcard`
   - `feat/member4-reviewer-recruiter`
3. **Edit only your track's files when possible** (see `README.md` and `.github/CODEOWNERS`).
   - If you need a shared translation key in `src/hooks/useI18n.js` or state field in `src/hooks/useBeyondCampusState.js`, coordinate briefly in the team chat and keep additions localized.
4. **Verify locally before pushing**:
   ```bash
   npm test
   npm run build
   ```
5. **Commit with clear Conventional Commit messages**:
   - `feat: add 2-minute viva countdown and PII redaction`
   - `fix: guard ZeroDivisionError check in runHiddenTests`
   - `docs: update 4-member branch workflow`
6. **Push and open a Pull Request**:
   ```bash
   git push -u origin feat/<your-branch>
   ```
   Fill out `.github/pull_request_template.md`, request review from at least 1 teammate, and wait for the green `CI` check before merging.

---

## 4. Resolving Merge Conflicts Safely

```bash
git checkout feat/<your-branch>
git fetch origin
git merge origin/dev
# Fix any conflict markers in your editor, then test & commit:
npm test
npm run build
git add .
git commit -m "chore: merge dev and resolve conflicts"
git push
```
