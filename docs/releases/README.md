# Engineering Release Notes

Store one Markdown file per shipped version in this directory for internal release tracking.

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

- Replace the `TODO` summary with internal release details
- Keep the verification checklist accurate
- Confirm the file matches the version in `package.json`
- This file may include engineering context, validation notes, and commit-level details
