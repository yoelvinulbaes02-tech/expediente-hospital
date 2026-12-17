# Security Summary

**Reviewed Files**: 9
**Issues Resolved**: 5

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Exposed Credentials | `src/lib/modelo-demo-bootstrap.ts` | 9-16 | A literal email address and password fallback were hardcoded directly in source code (`Company Email Password` alert on GitHub). | High | Fixed (Rotate Old Password) | Removed literal defaults; credentials are now read from `process.env` or provisioned hashed via Super Admin UI. |
| Exposed Passwords in Bootstraps | `src/lib/hemodialisis-bootstrap.ts`, `src/lib/cardiologia-bootstrap.ts` | 6 | Hardcoded fallback demo passwords (`Demo1234!`) were committed inside runtime bootstrap helpers. | High | Fixed | Moved password lookup to `process.env.DEMO_SEED_PASSWORD`; seeding skips safely if unset. |
| Plaintext Auth Check & Dev Secret Fallback | `src/auth.ts` | 83, 122, 136, 149 | Credentials `authorize()` compared passwords against hardcoded constants and used a static fallback JWT secret in non-production. | High | Fixed | Removed static secret fallback in favor of an in-memory `crypto.randomBytes(32)` secret and enforced `bcrypt.compare` against hashed DB records only. |
| Exposed UI Password & DB-Derived Cookie Key | `src/app/dashboard/plataforma/page.tsx`, `src/lib/modelo-demo-bootstrap.ts` | 155, 449 | The Super Admin UI rendered the hardcoded password in plaintext, and the demo cookie HMAC secret fell back to hashing `DATABASE_URL`. | Medium | Fixed | Replaced plaintext password display with an encrypted password rotation form; replaced the cookie fallback with an in-memory random 256-bit key. |
| Hardcoded Seed Script Password | `prisma/seed.ts` | 15 | Seed script used a hardcoded string literal when populating initial accounts. | Medium | Fixed | Switched to `process.env.SEED_DEFAULT_PASSWORD` with length validation and updated `.env.example`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Secrets & Environment Boundaries | `.env.example`, `src/lib/modelo-demo-bootstrap.ts` | All private keys, database strings, and optional demo/seed credentials are read from server-side `process.env` with no literals committed. |
| Password Storage & Verification | `src/auth.ts`, `src/app/dashboard/plataforma/actions.ts` | All passwords are hashed with `bcrypt` (cost 12) and verified strictly via `bcrypt.compare`; failed attempts are rate-limited and audited. |
| Access Control & Tenant Isolation | `src/lib/tenant.ts`, `src/app/dashboard/plataforma/actions.ts` | Super Admin mutations require active `SUPERADMIN` verification and server-side audit logging without recording sensitive credentials. |
| Dependency Audit | `bun.lock`, `package.json` | Audited with `bun audit`: 0 runtime vulnerabilities; 1 transitive build-tool advisory (`effect@3.20.0` via `prisma > @prisma/config`, not bundled into runtime handlers). |

## PoC Verification

### Removal of Hardcoded Company Credentials & Plaintext Auth Bypass

#### Summary
| Field | Value |
|---|---|
| Issue Type | Hardcoded Credentials / Plaintext Password Fallback |
| Impact | High |
| Affected File | `src/lib/modelo-demo-bootstrap.ts:9-16`, `src/auth.ts:118-157` |
| Test Scenario | Codebase scan for leaked password literals (`NexoDemo2026!`, `Demo1234!`, `nexo-dev-preview-secret`) and simulated login attempt when `NEXO_DEMO_MODEL_PASSWORD` is unset. |

#### How It Was Fixed
Removed every hardcoded credential and static secret fallback from source files, updated authentication to require `process.env` or hashed database records verified exclusively via `bcrypt.compare`, and added a Super Admin credential rotation form backed by `bcrypt.hash`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Login request submits credentials to `Credentials.authorize()` in `src/auth.ts:103` | Input enters server-side auth handler |
| 2 | `MODELO_DEMO_PASSWORD` / `DEMO_SEED_PASSWORD` evaluate to `""` unless explicitly set in `process.env`, skipping auto-bootstrap (`src/auth.ts:118-157`) and never comparing plaintext literals | No hardcoded password acceptance possible |
| 3 | Existing users are fetched via parameterized Prisma query (`src/auth.ts:114`) and checked strictly with `bcrypt.compare` (`src/auth.ts:177`) | **Handled Safely** |

#### Conclusion
**Fix Verified** - No company email password, hardcoded demo password, or static fallback secret remains in the repository source code.
