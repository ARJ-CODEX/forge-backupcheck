# FORGE BackupCheck — Guide

Read-only backup verification for Linux.

## Scan a backup

- Choose a folder; every file is hashed with SHA-256. Nothing is modified.
- Symbolic links are skipped and reported. Scans cap at 20,000 files and
  depth 12, with a clear warning if a cap is hit.
- Findings: file count, total size, newest/oldest file, duplicate content,
  and empty files. A staleness warning fires when the newest file is older
  than your threshold.

## Manifest verify

- Export a manifest (paths, sizes, hashes) after a known-good backup.
- Verify later against any folder to list missing, changed, and added
  files exactly.
- Exported manifests always carry an explicit marker: `partial: true` /
  `complete: false` when the scan hit the file cap or skipped items, and
  `partial: false` / `complete: true` only for a clean, complete scan.
  Verifying against a partial manifest (or an older manifest with no
  marker) shows a warning, because such results cannot prove the whole
  backup. Starting a new scan or verification clears any previous
  comparison verdict immediately.
