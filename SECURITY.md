# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 3.0.x (Beta) | ✅ Active |
| < 3.0 | ❌ Not supported |

## Reporting a Vulnerability

We take security vulnerabilities seriously. If you discover a security issue, please report it responsibly.

### How to Report

**Do NOT open a public GitHub issue for security vulnerabilities.**

Instead, please email the maintainers directly or use GitHub's private vulnerability reporting feature:

1. Go to the **Security** tab of the repository
2. Click **"Report a vulnerability"**
3. Provide a detailed description including:
   - Type of vulnerability
   - Steps to reproduce
   - Potential impact
   - Suggested fix (if any)

### What to Expect

- **Acknowledgment** within 48 hours
- **Assessment** within 1 week
- **Fix or mitigation** depending on severity:
  - **Critical**: Patch within 48 hours
  - **High**: Patch within 1 week
  - **Medium**: Patch within 2 weeks
  - **Low**: Included in next release

### Scope

The following areas are in scope for security reports:

- **API vulnerabilities** — Injection, authentication bypass, SSRF
- **Data exposure** — Unintended data leakage through API responses
- **File system access** — Path traversal in file upload handlers
- **Dependency vulnerabilities** — Known CVEs in direct dependencies
- **Model poisoning** — Ability to inject malicious training data

### Known Security Considerations

1. **CORS is set to `allow_origins=["*"]`** — This is intentional for development. In production, restrict to your domain.
2. **No authentication** — MLOps Guard is designed for internal/local use. Add authentication middleware before exposing to public networks.
3. **File uploads** — Only CSV files are processed. However, file size limits should be configured via a reverse proxy in production.
4. **Model serialization** — Joblib pickle files can execute arbitrary code. Only load models from trusted sources.

### Best Practices for Production Deployment

```python
# Restrict CORS origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://yourdomain.com"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
```

- Deploy behind a reverse proxy (Nginx, Caddy)
- Add rate limiting
- Add authentication (OAuth2, API keys)
- Set file upload size limits
- Use HTTPS
- Run with least-privilege user permissions

---

Thank you for helping keep MLOps Guard secure! 🔒
