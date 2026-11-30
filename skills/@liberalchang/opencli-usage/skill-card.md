## Description:

Discovers and invokes OpenCLI capabilities for websites and Chrome. Finds commands, inspects schemas, interprets JSON results, and chooses browser or adapter tools.

This skill is ready for commercial/non-commercial use.

## Publisher:

[liberalchang](https://clawhub.ai/user/liberalchang)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and agent users use this skill to discover OpenCLI commands with `opencli list`, read command help, run browser sessions, and manage adapters, plugins, auth, and the bridge daemon.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Install, plugin, and external CLI workflows may execute software from sources outside the skill artifact.

Mitigation: Install only from trusted sources and review OpenCLI plugins or external CLIs before installing or updating them.

Risk: Browser sessions and auth refresh can act through an already logged-in Chrome profile.

Mitigation: Confirm the selected profile and session before running commands, and use `opencli doctor` when the bridge connection is unclear.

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
