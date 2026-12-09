## Description:

Bark notification assistant for sending text, links, images, and mixed content to one or more configured Bark users over HTTPS, with optional device alert parameters (`call`, `autoCopy`/`copy`, `ciphertext`), `zh`/`en` label localization, sanitized local history, updates, and confirmation-gated remote deletion (`--confirm-delete`).

This skill is ready for commercial/non-commercial use.

## Publisher:

[liberalchang](https://clawhub.ai/user/liberalchang)

### License/Terms of Use:

MIT

## Use Case:

External users and developers use this skill to send, update, delete, and review Bark push notifications across configured users or groups from an agent workflow.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Notification payloads and device keys are transmitted to the configured Bark endpoint.

Mitigation: `default_push_url` enforces `https://` (loopback HTTP allowed only for local tests), HTTP redirects are disabled, diagnostic errors redact `device_key` and `ciphertext`, untrusted working-directory `config.json` files are never auto-loaded, and credentials/endpoints can be pinned via `BARK_USERS`, `BARK_CIPHERTEXT`, and `BARK_PUSH_URL` environment variables.

Risk: Local push history could expose credentials, clipboard data, or private message content.

Mitigation: `history.json` never stores `device_keys`, `ciphertext`, `copy`, or full server responses, defaults `save_history_body` to `false`, restricts POSIX state directory/file permissions (`0700`/`0600`), and supports `--clear-history`.

Risk: Broadcast, clipboard/call alerts, or remote deletion commands can affect unintended recipients or devices.

Mitigation: Remote deletion is blocked unless `--confirm-delete` is explicitly passed and sends only a minimal deletion payload; users are prompted to confirm recipients before `--user all` and to use `--autoCopy`/`--call` only when explicitly requested.

## Reference(s):

- [Bark Official Website](https://bark.day.app)
- [Bark API Documentation](https://bark.day.app/#/tutorial)
- [ClawHub Skill Page](https://clawhub.ai/liberalchang/skills/barkpush)
- [Publisher Profile](https://clawhub.ai/user/liberalchang)

## Skill Output:

**Output Type(s):** [text, markdown, shell commands, configuration, API calls]

**Output Format:** [Markdown guidance with shell command examples and JSON configuration snippets; runtime output is plain text status summaries.]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Sends HTTPS POST requests only to the configured Bark endpoint with redirects disabled, and writes sanitized metadata history without device keys under `.bark-push/`.]

## Skill Version(s):

2026.12.9-1 (date-based versioning; previous published version: 2026.12.9)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
