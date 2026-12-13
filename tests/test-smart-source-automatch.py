import importlib.util
import unittest
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("jojo_sync_smart", ROOT / ".github" / "scripts" / "jojo_sync.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
monitor_spec = importlib.util.spec_from_file_location('root_monitor_smart', ROOT / 'monitor.py')
monitor_module = importlib.util.module_from_spec(monitor_spec)
monitor_spec.loader.exec_module(monitor_module)

NOW = datetime(2026, 12, 8, 12, 0, tzinfo=timezone.utc)


def profile():
    return {
        "id": "wwe-raw-source",
        "platform": "okru",
        "status": "active",
        "enabled": True,
        "smartMatch": {
            "enabled": True,
            "authorized": True,
            "targets": [{"company": "wwe", "show": "RAW"}],
            "minDurationSeconds": 2400,
            "lookbackDays": 3,
        },
    }


def raw_event():
    return {
        "id": "auto:wwe:2026-12-07:raw",
        "company": "wwe",
        "date": "2026-12-07",
        "title": "Monday Night RAW",
        "show": "RAW",
        "sources": [],
        "status": "awaiting_video",
    }


def candidate(**overrides):
    item = {
        "videoId": "18339568487008",
        "platform": "okru",
        "title": "WWE Monday Night RAW 2026.12.07 Full Show",
        "duration": "2:15:00",
        "durationSeconds": 8100,
        "videoKind": "full_show_candidate",
        "discoveredAt": "2026-12-08T10:00:00Z",
        "origin": "wwe-raw-source",
        "sourceProfiles": ["wwe-raw-source"],
        "review": "pendente",
    }
    item.update(overrides)
    return item


def run(items, source=None, event=None):
    return module.smart_auto_approvals(
        {"events": [event or raw_event()]},
        {"candidates": items},
        {"profiles": [source or profile()]},
        {"schemaVersion": 1, "approved": []},
        NOW,
    )


def test_smart_links_fresh_full_raw_to_yesterday_event():
    result = run([candidate()])
    assert len(result) == 1
    assert result[0]["eventId"] == "auto:wwe:2026-12-07:raw"
    assert result[0]["videoId"] == "18339568487008"
    assert result[0]["smartAuto"] is True
    assert result[0]["smartProfileId"] == "wwe-raw-source"


def test_smart_can_use_recent_discovery_date_when_episode_date_is_not_in_title():
    result = run([candidate(title="WWE Monday Night RAW Full Show", videoKind="full_show_candidate")])
    assert len(result) == 1
    assert result[0]["eventId"] == "auto:wwe:2026-12-07:raw"


def test_smart_refuses_clips_and_single_matches():
    clip = candidate(title="WWE RAW 2026.12.07 Highlights", videoKind="clip")
    match = candidate(title="WWE RAW 2026.12.07 Singles Match", videoKind="match_candidate")
    assert run([clip]) == []
    assert run([match]) == []


def test_smart_refuses_old_candidates_and_candidates_without_first_seen_time():
    old = candidate(discoveredAt="2026-11-20T10:00:00Z")
    unknown_age = candidate(discoveredAt=None)
    assert run([old]) == []
    assert run([unknown_age]) == []


def test_smart_requires_explicit_source_authorization():
    source = profile()
    source["smartMatch"]["authorized"] = False
    assert run([candidate()], source=source) == []


def test_smart_does_not_choose_between_two_uploads_for_the_same_episode():
    second = candidate(videoId="18339568487009", title="WWE RAW 2026.12.07 Complete Show")
    assert run([candidate(), second]) == []


def test_smart_does_not_attach_to_an_event_from_another_company_or_program():
    wrong = raw_event()
    wrong["show"] = "SmackDown"
    wrong["title"] = "Friday Night SmackDown"
    assert run([candidate()], event=wrong) == []


def test_dailymotion_smart_sources_have_canonical_public_links():
    approval = {
        "eventId": "aew:2026-12-02:dynamite",
        "videoId": "x9abcde",
        "platform": "dailymotion",
        "approvedAt": "2026-12-08T12:00:00Z",
    }
    source = module.approved_source(approval)
    assert source["type"] == "dailymotion"
    assert source["url"] == "https://www.dailymotion.com/video/x9abcde"
    assert module.source_key(source) == ("dailymotion", "x9abcde")


def test_source_form_and_scanner_expose_the_smart_metadata_contract():
    api = (ROOT / "api.py").read_text(encoding="utf-8")
    monitor = (ROOT / "monitor.py").read_text(encoding="utf-8")
    admin = (ROOT / "assets" / "push2fast" / "admin-panels.js").read_text(encoding="utf-8")
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    assert "def _monitor_smart_match(raw, platform):" in api
    assert "'smartMatch': _monitor_smart_match(item.get('smartMatch'), detail['platform'])" in api
    assert "discoveredAt': checked_at" in monitor
    assert "durationSeconds" in monitor
    assert "reviewSourceSmartEnabled" in admin
    assert "reviewSourceSmartAuthorized" in admin
    assert "reviewSourceSmartTargets" in index
    assert "Buscar posts novos agora" in index
    assert "Publicar aprovações e Smart" in index



def test_okru_discovery_retains_a_full_show_duration_for_smart_checks():
    rows = monitor_module.unique_rows([{
        "videoId": "18339568487008",
        "title": "WWE RAW 2026.12.07",
        "context": "WWE RAW 2026.12.07 · 2:15:00",
        "duration": "2:15:00",
        "durationSeconds": 8100,
    }])
    assert rows[0]["duration"] == "2:15:00"
    assert rows[0]["durationSeconds"] == 8100


def test_okru_context_duration_handles_tight_suffix_and_three_part_runtime():
    rows = monitor_module.unique_rows([
        {
            "videoId": "18339568487081",
            "title": "Top-10 моментов NXT [24.11.2026]",
            "context": "09:56Playback will start in 0 secTop-10 моментов NXT [24.11.2026]",
        },
        {
            "videoId": "18339568487082",
            "title": "The best of Cruz Montana in NXT",
            "context": "1:04:31Playback will start in 0 secThe best of Cruz Montana in NXT",
            "duration": "1:04",
            "durationSeconds": 64,
        },
    ])
    by_id = {row["videoId"]: row for row in rows}
    assert by_id["18339568487081"]["duration"] == "09:56"
    assert by_id["18339568487081"]["durationSeconds"] == 596
    assert by_id["18339568487082"]["duration"] == "1:04:31"
    assert by_id["18339568487082"]["durationSeconds"] == 3871


def test_monitor_classifies_editorial_titles_as_clips():
    assert monitor_module.classify_video_kind("Top-10 моментов NXT [24.11.2026]") == "clip"
    assert monitor_module.classify_video_kind("Хайлайты NXT [24.11.2026]") == "clip"
    assert monitor_module.classify_video_kind("The best of Cruz Montana in NXT") == "clip"
    assert monitor_module.classify_video_kind("Roxanne Perez vs. Cora Jade - Weapons Wild Match") == "match_candidate"


def test_smart_automatch_rejects_top_lists_highlight_reels_and_best_of():
    source = profile()
    source["smartMatch"]["targets"] = [{"company": "wwe", "show": "NXT"}]
    event = raw_event()
    event.update({
        "id": "auto:wwe:2026-11-24:nxt",
        "company": "wwe",
        "date": "2026-11-24",
        "title": "WWE NXT",
        "show": "NXT",
    })
    fixtures = [
        candidate(videoId="18339568487091", title="Top-10 моментов NXT [24.11.2026]",
                  duration="09:56", durationSeconds=596, videoKind="clip"),
        candidate(videoId="18339568487092", title="Хайлайты NXT [24.11.2026]",
                  duration="09:56", durationSeconds=596, videoKind="clip"),
        candidate(videoId="18339568487093", title="The best of Cruz Montana in NXT",
                  duration="1:04:31", durationSeconds=3871, videoKind="clip"),
    ]
    assert run(fixtures, source=source, event=event) == []


class TestFalsePositiveRegressions(unittest.TestCase):
    def test_okru_context_duration_handles_tight_suffix_and_three_part_runtime(self):
        test_okru_context_duration_handles_tight_suffix_and_three_part_runtime()

    def test_monitor_classifies_editorial_titles_as_clips(self):
        test_monitor_classifies_editorial_titles_as_clips()

    def test_smart_automatch_rejects_top_lists_highlight_reels_and_best_of(self):
        test_smart_automatch_rejects_top_lists_highlight_reels_and_best_of()
