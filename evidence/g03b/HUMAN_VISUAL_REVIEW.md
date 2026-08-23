# G03B human visual review

Status: `PENDING_OWNER_REVIEW`

Commit under review: the enclosing Git commit

## Evidence to inspect

- `01-connected-ready.png`
- `02-stale-revision-rejected.png`
- `03-disconnected-frozen-preview.png`
- `04-runtime-restart-new-epoch.png`

## Owner checklist

- [ ] The read-only Authority boundary is immediately visible.
- [ ] Contract version, state, Epoch, SourceBinding and revisions are readable.
- [ ] Capability availability is visible without relying on color alone.
- [ ] Duplicate rejection keeps the last accepted Preview visibly unchanged.
- [ ] Disconnect clearly marks the retained Preview as frozen and stale.
- [ ] Runtime restart clearly exposes the new Epoch and missing fresh binding.
- [ ] Mock controls read as diagnostics, not World or Command authority.
- [ ] The Hybrid shell remains usable at 1920×1080.

## Owner decision

```text
OWNER VISUAL DECISION G03B

Evidence:
ACCEPT_EVIDENCE / REJECT_EVIDENCE

Accepted commit:
<sha>

Reason:
<owner rationale>

Architecture decision:
NOT_FINAL / <explicit later decision>

Explicitly authorized next gate:
<bounded gate or NONE>
```

Technical gates may report `TECHNICAL_ACCEPT_VISUAL_PENDING`. They do not fill
in or infer the Owner decision.
