## Description:

Automatically fixes broken OpenCLI adapters when commands fail by collecting a trace artifact, patching the adapter named in that trace, retrying the command, and preparing an upstream issue after a verified fix.

This skill is ready for commercial/non-commercial use.

## Publisher:

[liberalchang](https://clawhub.ai/user/liberalchang)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and engineers use this skill when an OpenCLI command fails because an adapter no longer matches a site's DOM, API, or response schema. It guides diagnosis, constrained code repair, validation retries, and optional upstream issue preparation.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The skill edits local OpenCLI adapter files on disk, which can introduce incorrect adapter behavior or unwanted code changes.

Mitigation: Use it only when comfortable with agent file edits, constrain changes to the adapterSourcePath recorded in the trace summary.md front matter, and review the adapter diff before keeping it.

Risk: The upstream issue workflow can expose unredacted diagnostic text or pass diagnostic content through unsafe shell argument handling.

Mitigation: Require user approval before filing, redact the issue draft, and use a safe body-file or equivalent argument-passing method.

Risk: Authentication, browser connectivity, CAPTCHA, rate limits, and soft blocks can be mistaken for adapter defects.

Mitigation: Stop on AUTH_REQUIRED, BROWSER_CONNECT, CAPTCHA, and rate limiting; retry alternative queries and inspect browser state before patching.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/liberalchang/skills/opencli-autofix)
- [ClawHub publisher profile](https://clawhub.ai/user/liberalchang)

## Skill Output:

**Output Type(s):** [Guidance, Shell commands, Code, Markdown]

**Output Format:** [Markdown guidance with inline shell commands, diagnostic JSON handling, targeted code edits, and issue-draft text]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May edit only the adapter source file identified by adapterSourcePath in the trace summary and uses a maximum of three repair rounds per failure.]

## Skill Version(s):

1.0.0 (source: server release metadata)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
