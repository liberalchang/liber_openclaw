## Description:

Use at the start of an OpenCLI session to understand what `opencli` can do, how to discover adapters, which flags and output formats are universal, and which specialized skill to load next.

This skill is ready for commercial/non-commercial use.

## Publisher:

[liberalchang](https://clawhub.ai/user/liberalchang)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and agent users use this skill as an orientation guide for OpenCLI sessions, including command discovery, adapter strategy selection, browser bridge prerequisites, plugin management, and external CLI passthrough.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Install, plugin, and external CLI workflows may execute software from sources outside the skill artifact.

Mitigation: Install only from trusted sources and review OpenCLI plugins or external CLIs before installing or updating them.

Risk: COOKIE, HEADER, INTERCEPT, UI, and Electron workflows can operate through an already logged-in browser or app session.

Mitigation: Use these workflows deliberately, confirm the target session context before running commands, and prefer PUBLIC or LOCAL strategies when authenticated browser access is not needed.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/liberalchang/skills/opencli-usage)
- [Publisher profile](https://clawhub.ai/user/liberalchang)

## Skill Output:

**Output Type(s):** [Guidance, Shell commands, Configuration]

**Output Format:** [Markdown with inline bash code blocks and tables]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Includes OpenCLI command examples, output-format guidance, environment-variable guidance, and adapter workflow pointers.]

## Skill Version(s):

1.0.0 (source: server release evidence)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
