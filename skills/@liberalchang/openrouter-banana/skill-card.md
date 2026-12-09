## Description:

Generate and edit images through OpenRouter's unified Images API, defaulting to Google Nano Banana 3 (`google/gemini-nano-banana-3`) with configurable model switching for future releases. Supports text-to-image, multi-reference editing (up to 14 images), 1K/2K/4K resolution tiers, aspect ratios, and transparent PNG outputs.

This skill is ready for commercial/non-commercial use.

## Publisher:

[liberalchang](https://clawhub.ai/user/liberalchang)

### License/Terms of Use:

MIT-0

## Use Case:

External users, developers, and creative teams use this skill to generate new images or edit existing images through OpenRouter using prompt-driven workflows, while keeping future model upgrades configurable via `--model` or `OPENROUTER_IMAGE_MODEL`.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Prompts and attached reference images are transmitted over HTTPS to OpenRouter and the selected upstream model provider for processing.

Mitigation: A prominent Privacy & Data Scope notice warns users before execution; do not submit confidential, personal, or regulated content unless third-party processing by OpenRouter and its upstream provider is approved.

Risk: Improper credential handling could expose API keys in command-line arguments, chat logs, or error output.

Mitigation: Command-line API key flags have been removed. Credentials are read strictly from `OPENROUTER_API_KEY` (or fallback `OPENROUTER_KEY`) environment variables, redirects are disabled, and diagnostic errors redact bearer tokens.

Risk: Unconstrained output paths could overwrite unrelated local files.

Mitigation: Generated files are strictly confined to the skill's `output_images/` directory with plain-filename validation, relative `--subdir` containment checks, symlink rejection, and overwrite protection enabled by default.

## Reference(s):

- [OpenRouter unified Images API](https://openrouter.ai/api/v1/images)
- [OpenRouter Image Generation documentation](https://openrouter.ai/docs/guides/overview/multimodal/image-generation)
- [ClawHub skill page](https://clawhub.ai/liberalchang/skills/openrouter-banana)
- [Publisher profile](https://clawhub.ai/user/liberalchang)

## Skill Output:

**Output Type(s):** [text, markdown, files]

**Output Format:** [Saved PNG/JPEG/WebP image files inside the skill's `output_images/` directory plus stdout path metadata (`Image saved:` and `MEDIA:`)]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [All generated images are strictly contained inside `<skill_dir>/output_images/` (or a validated relative `--subdir` within it), preserve native alpha transparency for PNG/WebP, and refuse to overwrite existing files unless `--overwrite` is explicitly passed.]

## Skill Version(s):

2026.12.9 (date-based versioning; previous published version: 1.0.3)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
