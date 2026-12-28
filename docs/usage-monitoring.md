# Render and Supabase Usage Monitoring

## Purpose

This guide covers the existing StudyMentor deployment:

- **Vercel:** public frontend; keep on the free plan while it remains within its limits.
- **Render:** backend service.
- **Supabase:** database, authentication, and backend data.

A frontend-only switch does **not** reduce Render or Supabase usage. Do not migrate between Supabase projects automatically.

## Review schedule

Review usage:

- Weekly.
- Before a deployment, demo, or expected traffic increase.
- When the backend becomes slow, sleeps unexpectedly, or returns errors.

The thresholds below are internal reminders, not official provider limits. Check the current plan limits in the Render and Supabase dashboards.

| Usage level | Action |
| --- | --- |
| Below 70% | Continue normal operation and record the check. |
| 70–84% | Review growth and plan the next check. |
| 85–94% | Prepare a backup and request a manual upgrade review. |
| 95% or higher, or service errors | Request owner approval and upgrade the affected backend service. |

## Manual usage check

1. Open the [Render dashboard](https://dashboard.render.com/) and select the StudyMentor backend service.
2. Record service status, instance usage, bandwidth, and any available CPU/memory or request metrics.
3. Open the [Supabase dashboard](https://supabase.com/dashboard/) and select the StudyMentor project.
4. Record database size, storage, bandwidth, API requests, connections, and other limits shown for the current plan.
5. Enter the values in the usage log below. Do not paste credentials, database dumps, or student records into this repository.

### Usage log

| Date | Render usage/status | Supabase usage | Action needed | Owner | Next review |
| --- | --- | --- | --- | --- | --- |
| _Example: YYYY-MM-DD_ | _Record status and metrics_ | _Record metrics_ | _None / review / upgrade_ | _Name_ | _YYYY-MM-DD_ |

## Manual backend-upgrade runbook

Follow this runbook only after the usage review or an owner request.

1. **Confirm the affected service.** Identify whether Render, Supabase, or both are approaching their limits.
2. **Back up Supabase.** Use the Supabase dashboard's backup/export process and store the backup securely. Do not commit it to GitHub.
3. **Request approval.** The repository owner must approve the plan change before it is made.
4. **Upgrade only what is needed.** Upgrade the affected Render and/or Supabase plan. Vercel can remain on its current plan unless its own limits require a change.
5. **Check the Render service.** Confirm that the backend is live and has no crash loop or deployment error.
6. **Check Supabase configuration.** Request the backend's `/api/supabase-status` endpoint. A successful response with `configured: true` and `status: active` confirms client configuration only; it does not prove database capacity or quota health.
7. **Test the application.** Verify the deployed frontend, sign-in, and a non-destructive data read. If JARVIS or Thambi integrations are enabled, test their read-only demo paths without using real student records.
8. **Record the result.** Add the date, new plan, test results, and next review date to the usage log.

If verification fails, stop and contact the repository owner. Do not delete data, force-push, or restore a backup without owner approval and the provider's documented recovery process.

## Security reminders

- Never commit `.env` files, service-role keys, passwords, database dumps, or student data.
- Keep privileged Supabase keys on the server only.
- Keep the public frontend separate from private student-performance data.
