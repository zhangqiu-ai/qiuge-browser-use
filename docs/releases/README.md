# Release Notes

Store one Markdown file per shipped version in this directory.

File naming convention:

```text
docs/releases/<version>.md
```

Examples:

```text
docs/releases/0.2.16.md
docs/releases/0.3.0.md
```

The release script creates the file automatically during `npm run release:patch`,
`npm run release:minor`, `npm run release:major`, or `npm run release:prepare -- <version>`.

Before publishing:

- Replace the `TODO` summary with shipped changes only
- Keep the verification checklist accurate
- Confirm the file matches the version in `package.json`
