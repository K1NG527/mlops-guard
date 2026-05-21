# Contributing to MLOps Guard

Thank you for considering contributing to MLOps Guard! We appreciate your time and effort. This document outlines the process for contributing to this project.

## 📋 Table of Contents

- [Code of Conduct](#code-of-conduct)
- [How Can I Contribute?](#how-can-i-contribute)
- [Development Setup](#development-setup)
- [Pull Request Process](#pull-request-process)
- [Coding Standards](#coding-standards)
- [Commit Message Convention](#commit-message-convention)

## Code of Conduct

This project adheres to a [Code of Conduct](CODE_OF_CONDUCT.md). By participating, you are expected to uphold this code.

## How Can I Contribute?

### 🐛 Reporting Bugs

Before creating a bug report, please check existing issues to avoid duplicates.

When filing a bug report, include:
- A clear, descriptive title
- Steps to reproduce the behavior
- Expected vs. actual behavior
- Screenshots (if applicable)
- Environment details (OS, Python version, Node.js version)

### 💡 Suggesting Features

Feature suggestions are welcome! Please include:
- A clear description of the feature
- The problem it solves
- Potential implementation approach
- Whether you're willing to implement it

### 🔧 Code Contributions

1. **Look for `good first issue` labels** for beginner-friendly tasks
2. **Check the roadmap** to align with project direction
3. **Discuss major changes** in an issue before starting work

## Development Setup

### Prerequisites

- Python 3.10+
- Node.js 18+
- Git

### Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate  # or venv\Scripts\activate on Windows
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend Setup

```bash
cd frontend/AI\ Drift\ Detection\ System
npm install
npm run dev
```

### Running Tests

```bash
# Backend smoke tests (requires running backend)
python smoke_test.py

# Backend stability tests
python test_backend_stability.py
```

## Pull Request Process

1. **Fork** the repository and create your branch from `main`
2. **Follow** the coding standards below
3. **Add tests** for new functionality
4. **Update documentation** if you change APIs or behavior
5. **Ensure** all tests pass
6. **Write** a clear PR description explaining:
   - What changes you made
   - Why you made them
   - How to test them

### PR Review Criteria

- Code quality and readability
- Test coverage
- Documentation updates
- Performance impact
- Security considerations

## Coding Standards

### Python (Backend)

- Follow **PEP 8** style guidelines
- Use **type hints** for function signatures
- Write **docstrings** for all public functions
- Keep functions focused and under 50 lines where possible
- Use meaningful variable names

```python
# Good
def should_retrain(
    current_metrics: Optional[dict],
    task_type: str = "regression",
    dataset_drift_detected: bool = False,
) -> dict:
    """Determine whether the model should be retrained based on metrics and drift signals."""
    ...

# Bad
def sr(m, t="r", d=False):
    ...
```

### JavaScript/React (Frontend)

- Use **functional components** with hooks
- Use **meaningful component names**
- Keep components focused (single responsibility)
- Use the existing **MUI theme** for styling
- Add **error boundaries** for crash protection

### General

- No hardcoded credentials or secrets
- No `console.log` in production code (use proper logging)
- Remove commented-out code before submitting
- Keep dependencies minimal

## Commit Message Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <description>

[optional body]

[optional footer]
```

### Types

| Type | Description |
|------|-------------|
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation changes |
| `style` | Code style changes (formatting, no logic change) |
| `refactor` | Code refactoring |
| `perf` | Performance improvement |
| `test` | Adding or updating tests |
| `build` | Build system changes |
| `ci` | CI/CD changes |
| `chore` | Other changes (dependencies, config) |

### Examples

```
feat(drift): add wasserstein distance as fourth drift method
fix(shap): handle multi-output models in TreeExplainer
docs(api): add request/response examples for /detect-drift-single
refactor(preprocessing): extract date parser into utility function
```

---

Thank you for making MLOps Guard better! 🛡️
