## Description:

Builds or improves an OpenCLI JavaScript adapter from observed site behavior, existing adapters, and browser or static API evidence. Ad-hoc browsing belongs in opencli-browser.

This skill is ready for commercial/non-commercial use.

## Publisher:

[liberalchang](https://clawhub.ai/user/liberalchang)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and engineers use this skill to author OpenCLI browser adapters for sites where target data is visible in the browser and available through HTTP, JSON, or HTML paths. It supports rapid adapter creation by organizing reconnaissance, endpoint validation, field mapping, output design, verification fixtures, and site-memory updates.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: The workflow can give an agent broad access to active browser sessions, cookies, tokens, and captured responses.

Mitigation: Use it only on sites and accounts the operator is authorized to inspect, supervise browser activity, and avoid sensitive personal, financial, or enterprise sessions unless the captured data can be controlled.

Risk: Adapter debugging can capture private response bodies or fixtures.

Mitigation: Sanitize fixtures, keep temporary captures in the documented local fixture paths or /tmp, and clear ~/.opencli caches and fixtures after use.

Risk: Adapters can appear to verify while still returning incorrect fields, units, or stale endpoint data.

Mitigation: Use verification fixtures with patterns and not-empty checks, compare returned field values against the visible page, and revalidate remembered endpoints before coding against them.

## Reference(s):

- [ClawHub skill page](https://clawhub.ai/liberalchang/skills/opencli-adapter-author)
- [Coverage Matrix](references/coverage-matrix.md)
- [Site Recon](references/site-recon.md)
- [API Discovery](references/api-discovery.md)
- [Field Conventions](references/field-conventions.md)
- [Field Decode Playbook](references/field-decode-playbook.md)
- [Output Design](references/output-design.md)
- [Adapter Template](references/adapter-template.md)
- [Site Memory](references/site-memory.md)
- [Success-Rate Pitfalls](references/success-rate-pitfalls.md)
- [Deep Recon](references/deep-recon.md)
- [Strategy Selection](references/strategy-selection.md)
- [Typed Errors](references/typed-errors.md)
- [jsdom Fixture Pattern](references/jsdom-fixture-pattern.md)

## Skill Output:

**Output Type(s):** [Guidance, Markdown, Code, Shell commands, Configuration]

**Output Format:** [Markdown guidance with checklists, command examples, JavaScript adapter patterns, and fixture/configuration conventions]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Outputs are intended for supervised adapter authoring and verification; generated adapters and fixtures should be reviewed before use.]

## Skill Version(s):

1.0.0 (source: evidence.release.version)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
