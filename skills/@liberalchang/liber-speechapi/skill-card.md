## Description:

Liber SpeechAPI is an advanced / ops / batch toolkit for Liber Speech backends: health/models/help discovery, batch ASR with SRT/VTT, fine-grained TTS (11 Chatterbox packs), and VC voice conversion (Chatterbox VC / Seed-VC). Daily chat dictation and spoken replies belong to the OpenClaw `liber-speech` provider plugin; this skill does not replace that path.

This skill is ready for commercial/non-commercial use.

## Publisher:

[liberalchang](https://clawhub.ai/user/liberalchang)

### License/Terms of Use:

MIT-0

## Use Case:

Developers and operators use this skill for server diagnostics, batch subtitle export, advanced ASR/TTS tuning, and explicit VC voice conversion against Liber SpeechAPI (`/api/v2` preferred, `/api/v1` fallback). Telegram-compatible OGG/Opus replies remain available for non-plugin fallback scripts.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Audio, text, and optional voice-clone samples may be sent to the configured Liber SpeechAPI backend.

Mitigation: Install only when the backend is trusted and prefer HTTPS for service communication.

Risk: Credential handling depends on environment variables and .env files readable by the skill.

Mitigation: The client copies only `LIBER_API_BASE_URL`, `LIBER_API_KEY`, and `LIBER_API_VERSION` from `~/.openclaw/.env` or the skill directory `.env`. It does not read the current working directory `.env` and does not load unrelated keys. Legacy `hf_token` warnings redact the value. Avoid using the bundled .env as production configuration.

Risk: Speech language could be mistaken for a Chinese-only lock.

Mitigation: Shipped defaults omit `language`. Callers choose `zh`, `en`, `ja`, or another code with `--language` or config. Examples that pass `--language zh` are samples, not a fixed locale.

Risk: Absolute audio download URLs could leak Authorization to a non-origin host.

Mitigation: Client now rejects cross-origin absolute `audio_url` downloads so Authorization is never sent off-origin.

## Reference(s):

- [Liber SpeechAPI ClawHub listing](https://clawhub.ai/liberalchang/skills/liber-speechapi)
- [Liber SpeechAPI 后端仓库](https://github.com/liberalchang/Liber_SpeechAPI)
- [维护镜像仓 liber_openclaw（子模块 Liber_SpeechAPI/）](https://github.com/liberalchang/liber_openclaw)
- [Liber SpeechAPI Reference](references/api.md)
- [Configuration](references/config.md)
- [Parameters](references/parameters.md)
- [Workflows](references/workflow.md)
- [faster-whisper](https://github.com/SYSTRAN/faster-whisper)
- [Qwen3-ASR](https://github.com/QwenLM/Qwen3-ASR)
- [chatterbox](https://github.com/resemble-ai/chatterbox)
- [Seed-VC](https://github.com/Plachtaa/seed-vc)

## Skill Output:

**Output Type(s):** [text, json, files, shell commands, configuration, guidance]

**Output Format:** [Plain text, structured JSON, Markdown guidance, shell commands, and audio URLs or saved file paths.]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [May shorten long replies for voice playback; direct ASR defaults to JSON and direct TTS defaults to WAV, while Telegram-compatible voice replies use OGG/Opus saved as `.ogg`.]

## Skill Version(s):

1.2.3

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
