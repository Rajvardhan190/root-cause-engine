# Roadmap

Small, real improvements, one at a time. Each item is a self-contained change with its own commit
(tests run before every commit). Ticked items are done.

## Security (from SECURITY-AUDIT.md, the remaining Low items)
- [x] L1: sign-up doesn't reveal whether an email is already registered (when email is set up)
- [x] L3: at most 3 live-update connections per user (oldest closes; 25 for the shared demo; 2000 in total)
- [x] L4: limit Razorpay order creation (10 per user per hour)
- [x] L6: demo shop (`demo/demo-shop.js`) listens on 127.0.0.1 only
- [x] L7: remove unused code (21 files nothing imported: old panels, mock data, unused UI pieces)
- [x] L8: BCrypt cost 12 (old hashes upgraded at the next login)
- [x] L9: random suffix for status-page links (10 characters, plus a "New link" button that retires the old link)
- [x] L10: rate limit for "Explore the live demo" (30 per address and 600 in total per 15 minutes)
- [ ] Spring Boot 4.x upgrade plan (investigate, then upgrade)

## Tests
- [x] Load test up to 2,000 simultaneous users (load-test/LOAD-TEST.md), with the fixes it found
- [ ] Attack simulation (penetration test) against the running app
- [ ] Incident response plan (INCIDENT-RESPONSE.md)
- [ ] Unit tests for `SampleData` (ids per account, remove/add back)
- [ ] Tests for `PlanService` limits with sample services
- [ ] Frontend: first component tests (Vitest) for `PricingPage` and `PlansPage`
- [ ] Integration test: email-verification flow with a fake mail sender

## Features
- [ ] Light / dark theme switch
- [ ] CSV export on the Incidents page
- [ ] Incident timeline export (Markdown) for post-mortems
- [ ] Better mobile layout for the Services table
- [ ] Weekly uptime summary email (when SMTP is set up)
- [ ] Status page: show the last 90 days as bars
- [ ] Keyboard shortcuts help (`?`)

## Docs
- [ ] Architecture diagram in the README
- [ ] API reference page (all `/api` endpoints)
- [ ] Deployment guide (hosting, HTTPS, Razorpay webhook, SMTP)
- [ ] Screenshots / GIF of the live demo in the README
