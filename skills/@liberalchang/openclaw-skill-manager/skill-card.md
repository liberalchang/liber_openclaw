## Description:

Manages OpenClaw custom skill spaces (with separate-confirmation optional Gateway restart to reload spaces), CLI-based skill listing, exact-version ClawHub installs and updates through ephemeral quarantine review, and cross-space skill moves with external rollback backups.

This skill is ready for commercial/non-commercial use.

## Publisher:

[liberalchang](https://clawhub.ai/user/liberalchang)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and OpenClaw operators use this skill when explicitly invoking `openclaw-skill-manager` to configure `skills.load.extraDirs` (and optionally restart the OpenClaw Gateway after separate confirmation), inspect skills via `openclaw skills list`, install or update a single pinned ClawHub version via quarantine review, or safely move a skill between configured spaces.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Installing or updating a third-party skill can change later agent behavior across sessions.

Mitigation: This skill refuses URLs, archives, local-directory imports, unpinned names, `--all`, and `--force-install`. Both ClawHub installs and updates require `@owner`, `slug`, and an exact version, pre-download remote inspection (`inspect --files`, `inspect --file SKILL.md`, `skill verify`), staging in an ephemeral out-of-band quarantine directory (`mktemp -d`), full local file review, double confirmation, external rollback backups (`~/.openclaw-skill-backups/`), and version pinning.

Risk: Editing `skills.load.extraDirs`, moving skills, or restarting the Gateway mutates the local OpenClaw environment and affects which skills are loaded.

Mitigation: System and sensitive directories as well as symlinks and traversal paths are rejected; target collisions abort instead of overwriting; configuration and skill backups are stored outside active load paths in `~/.openclaw-skill-backups/`; every state-changing action and Gateway restart requires separate explicit `yes` confirmation.

Risk: Directory traversal fallbacks could expose unrelated local files.

Mitigation: Skill listing relies solely on `openclaw skills list` and stops on CLI errors without scanning `extraDirs`.

## Reference(s):

- [OpenClaw Skill Manager on ClawHub](https://clawhub.ai/liberalchang/skills/openclaw-skill-manager)
- [Publisher profile: liberalchang](https://clawhub.ai/user/liberalchang)

## Skill Output:

**Output Type(s):** [Text, Markdown, Shell commands, Configuration, Guidance]

**Output Format:** [Markdown workflows with explicit confirmation prompts and OpenClaw / ClawHub CLI commands]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Includes pre-execution verification summaries, double-confirmation prompts with exact paths and version digests, ephemeral quarantine staging, and external backup locations outside active skill-loading directories.]

## Skill Version(s):

2026.12.9-1 (date-based versioning; previous published version: 2026.12.9)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any third-party skill manifests and scripts before enabling them, and apply their organization's safety, security, and compliance requirements before deployment.
