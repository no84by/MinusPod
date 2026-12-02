"""precise_cut_edges in the pipeline: the reviewer edge check request, the cross-pass render, stored spans."""
import json

from tests.app_bootstrap import bootstrap

bootstrap('precise_cut_edges_pipeline_test_')

import pytest

from main_app.pipeline import cuts, recut, verify

SETTINGS = {'review_prompt': 'review', 'resurrect_prompt': 'resurrect',
            'review_max_boundary_shift': '60'}


def test_cross_pass_render_places_edges_in_the_analyzer_spans(monkeypatch):
    words = [{'word': 'one.', 'start': 99.0, 'end': 99.4},
             {'word': 'two', 'start': 100.6, 'end': 101.2},
             {'word': 'three', 'start': 101.3, 'end': 101.8}]
    segments = [{'start': 99.0, 'end': 101.8, 'text': 'one. two three', 'words': words}]
    spans = [{'start': 99.45, 'end': 100.55, 'duration': 1.1}]
    rendered = []

    class Audio:
        def process_episode(self, path, segments, **kwargs):
            rendered.extend(segments)
            return None

    cut = {'start': 100.6, 'end': 160.0, 'action_applied': 'remove'}
    verify._rerender_crosspass_from_original('slug', 'ep', 'missing.mp3', 'pass1.mp3', [cut], Audio(), [],
                                             segments=segments, silence_spans=spans,
                                             precise_cut_edges=True)
    assert 99.45 < rendered[0]['start'] < 100.55


def test_reviewer_text_is_stored_as_the_model_wrote_it():
    from ad_reviewer import ReviewVerdict, stamp_reviewer_fields
    text = 'Sentence B1 is a self_promo lead-in found in pass 1.'
    ad = {'start': 1.0, 'end': 30.0}
    stamp_reviewer_fields(ad, ReviewVerdict(pool='accepted', pass_num=1, verdict='confirmed',
                                            original_start=1.0, original_end=30.0, reasoning=text))
    assert ad['reviewer_reasoning'] == text


def test_recut_reads_the_stored_silence_spans(monkeypatch):
    spans = [{'start': 99.2, 'end': 99.8, 'duration': 0.6}]
    stored = {'ep': json.dumps({'signals': [], 'silence_spans': spans}), 'none': None, 'bad': '{'}
    monkeypatch.setattr(recut.db, 'get_episode_audio_analysis', lambda slug, ep: stored[ep])
    assert recut._stored_silence_spans('slug', 'ep') == spans
    assert recut._stored_silence_spans('slug', 'none') is None
    assert recut._stored_silence_spans('slug', 'bad') is None
