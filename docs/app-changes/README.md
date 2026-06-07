# User-Facing Change Logs

Store one Markdown file per shipped version in this directory.

File naming convention:

```text
docs/app-changes/<version>.md
```

Examples:

```text
docs/app-changes/0.2.16.md
docs/app-changes/0.3.0.md
```

These files are user-facing and must be written in Chinese.

Before publishing:

- Only describe user-visible application changes
- Do not record development process details, release workflow adjustments, or internal engineering work unless users can directly perceive the change
- Keep the wording concise and easy for end users to scan

After publishing:

- Treat the published version file as a historical release record
- Do not append normal follow-up fixes or features to an already published version file
- Record later user-visible changes in the next unreleased version file, creating it when needed
