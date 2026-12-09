## Description:

skill-python-env provides an internal Python virtual environment helper for trusted OpenClaw skills, using a preinstalled `uv` binary to prepare validated environments under `~/.python_env/<version>` (or per-skill isolated `~/.python_env/<version>/<env-name>`) and install validated PyPI package specifiers.

This skill is ready for commercial/non-commercial use.

## Publisher:

[liberalchang](https://clawhub.ai/user/liberalchang)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and trusted skill authors use this internal utility to prepare reproducible, validated Python virtual environments without executing remote installer scripts.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Automatically executing live remote installer scripts could enable arbitrary code execution.

Mitigation: Automatic `uv` bootstrapping has been completely removed. The scripts fail closed when `uv` is absent and direct operators to install `uv` manually from a trusted package manager or official documentation.

Risk: Unvalidated version arguments or recursive deletion could target files outside `~/.python_env/`.

Mitigation: `python_version` is strictly validated against `^3\.[0-9]{1,2}(\.[0-9]{1,2})?$`, optional `--env-name` is validated as a plain safe segment, both active and dangling symlinks are unconditionally rejected before path resolution and mutation, path containment inside `~/.python_env/` is enforced, and incomplete directories are never removed unless `--recreate` is explicitly passed.

Risk: Unconstrained package arguments could inject pip flags, external URLs, or poison a shared environment across skills.

Mitigation: Callers can isolate environments via `--env-name <skill-slug>`, package arguments are restricted to standard PyPI package specifiers (blocking flags, URLs, VCS, and local paths), and `--` terminates option parsing before invoking `uv pip install`.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/liberalchang/skills/skill-python-env)
- [uv installation documentation](https://docs.astral.sh/uv/getting-started/installation/)

## Skill Output:

**Output Type(s):** [text, shell commands, configuration, guidance]

**Output Format:** [Plain text logs with machine-readable environment lines (`PYTHON_ENV_ACTIVATE`, `PYTHON_ENV_DIR`, `PYTHON_ENV_VERSION`) and Markdown usage guidance]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Creates or verifies virtual environments strictly inside `~/.python_env/` using preinstalled `uv`.]

## Skill Version(s):

2026.12.9-1 (date-based versioning; previous published version: 2026.12.9)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any requested third-party PyPI dependencies before installing them, and apply their organization's safety, security, and compliance requirements before deployment.
