from __future__ import annotations

import json
from pathlib import Path

SKILL_DIR = Path(__file__).resolve().parent.parent
SKILL_MD = SKILL_DIR / "SKILL.md"
SKILL_CARD = SKILL_DIR / "skill-card.md"
TEST_PROMPTS = SKILL_DIR / "test-prompts.json"


def test_skill_md_frontmatter_and_security_contract() -> None:
    text = SKILL_MD.read_text(encoding="utf-8")

    # Core identity & metadata scope
    assert "name: openclaw-skill-manager" in text
    assert "version: 2026.12.9" in text
    assert "metadata:" in text
    assert "quarantineDir: ~/.openclaw/skill-quarantine" in text
    assert "backupDir: ~/.openclaw/skill-backups" in text
    assert "## Scope, Security Boundaries & Risks" in text

    # No personal paths or old broken patterns
    assert "/Users/liber" not in text
    assert "~/openclaw/skills" not in text
    assert "curl " not in text
    assert "| tar" not in text
    assert ".backup.*" not in text
    assert "已更新至最新版本" not in text
    assert "技能名称 或 `--all`" not in text

    # Out-of-band quarantine/backup and correct ClawHub global flag order
    assert "clawhub --workdir ~/.openclaw/skill-quarantine --dir" in text
    assert "clawhub inspect @<owner>/<slug> --version <exact-version> --files" in text
    assert "clawhub inspect @<owner>/<slug> --version <exact-version> --file SKILL.md" in text
    assert "clawhub skill verify <slug> --version <exact-version>" in text
    assert 'backup_dir="$HOME/.openclaw/skill-backups/' in text

    # Preserves source language in listing output (no forced locale)
    assert "保留 CLI 输出 `Description` 的原文语言" in text


def test_skill_card_aligned_with_release() -> None:
    card = SKILL_CARD.read_text(encoding="utf-8")
    assert "2026.12.9" in card
    assert "~/.openclaw/skill-quarantine/" in card
    assert "~/.openclaw/skill-backups/" in card
    assert "https://clawhub.ai/liberalchang/skills/openclaw-skill-manager" in card


def test_prompts_json_valid_and_explicitly_named() -> None:
    data = json.loads(TEST_PROMPTS.read_text(encoding="utf-8"))
    prompts = data.get("test_prompts")
    assert isinstance(prompts, list) and len(prompts) >= 4
    for item in prompts:
        assert "openclaw-skill-manager" in item["prompt"]
        assert "/Users/liber" not in item["prompt"]
