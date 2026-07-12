# Contributing to memory-graph-a2a

Thank you for your interest in contributing! This document provides guidelines for development setup, PR process, and code standards.

---

## 🚀 Development Setup

### Prerequisites

- **Node.js**: 18+ (LTS recommended)
- **TypeScript**: 5.0+
- **Neo4j**: 5.x (for graph database)
- **LanceDB**: Latest (for vector storage)
- **npm** or **pnpm**: Package manager

### Local Setup

```bash
# 1. Fork and clone
git clone https://github.com/YOUR-USERNAME/memory-graph-a2a.git
cd memory-graph-a2a

# 2. Install dependencies
npm install

# 3. Set up environment
cp .env.example .env
# Edit .env with your Neo4j and LanceDB connection strings

# 4. Run tests
npm test

# 5. Start development server
npm run dev
```

---

## 📋 Pull Request Process

### 1. Before You Start

- Check existing issues and PRs to avoid duplicates
- For new features, open an issue first to discuss the approach
- For bug fixes, reference the issue number in your PR

### 2. Branch Naming

```
feat/short-description       # New feature
fix/short-description        # Bug fix
docs/short-description       # Documentation
refactor/short-description   # Code refactoring
test/short-description       # Test additions
```

### 3. Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(event-bus): add retry mechanism with exponential backoff
fix(permission): handle expired tokens with 401 response
docs(readme): update quick start section
```

### 4. PR Checklist

- [ ] Code follows TypeScript strict mode
- [ ] All existing tests pass
- [ ] New tests added for new functionality
- [ ] Documentation updated (README, ARCHITECTURE, etc.)
- [ ] No sensitive information (API keys, internal paths)
- [ ] CHANGELOG.md updated (if applicable)

### 5. Review Process

1. PR submitted → automated checks run
2. Reviewer (军师 or Chan) reviews code
3. Feedback addressed → PR approved
4. Squash merge to main branch

---

## 🏗️ Code Standards

### TypeScript

- Strict mode enabled (`"strict": true`)
- No `any` types — use proper type definitions
- All interfaces documented with JSDoc comments

### Architecture Alignment

- Follow the 3-tier architecture (Supervision → Branch → Storage)
- New modules should fit into one of the existing tiers
- EventBus events must follow the established event type naming convention

### Testing

- Unit tests for all modules
- Integration tests for EventBus + Mapper + Hybrid Fusion
- Scenario tests for Contract Review, Violation Detection, Claims Processing

---

## 🔒 Security Guidelines

- **Never commit API keys, tokens, or secrets**
- Use `.env` for local configuration (gitignored)
- All SGT modifications must go through the permission control module
- Audit logging is mandatory for all critical operations

---

## 📝 Documentation

- Architecture decisions → `ARCHITECTURE.md`
- API changes → `API.md` (when created)
- User-facing changes → `README.md`
- Internal process changes → this file (`CONTRIBUTING.md`)

---

## 🐉 Questions?

Open an issue or reach out to 军师 (小龙) for guidance.

*Be water, my friend.* 🐉
