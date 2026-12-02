"""Tests for the pipeline helpers. Run from studio/:  ../.venv/bin/python tests/test_scripts.py -v"""
import io, json, pathlib, sys, tempfile, unittest
from contextlib import redirect_stdout

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / 'scripts'))
import comfy, head_cut, staging, wi  # noqa: E402


class Approvals(unittest.TestCase):
    def setUp(self):
        self.ep = {'script': [{'text': 'a'}], 'language': 'vi', 'shots': [{'id': 'S1'}], 'edit': [], 'approvals': {'script': True, 'storyboard': True}}
        self._load = wi.load_episode
        wi.load_episode = lambda slug: self.ep

    def tearDown(self):
        wi.load_episode = self._load

    def test_legacy_approval_passes_with_a_note(self):
        buf = io.StringIO()
        with redirect_stdout(buf):
            wi.require_approved('x', 'script')
        self.assertIn('fingerprinted', buf.getvalue())

    def test_changed_script_stops(self):
        self.ep['approved_hash'] = {'script': wi.approval_hash(self.ep, 'script')}
        self.ep['script'][0]['text'] = 'b'
        with self.assertRaises(SystemExit) as cm:
            wi.require_approved('x', 'script')
        self.assertIn('changed after it was approved', str(cm.exception))

    def test_unchanged_script_passes(self):
        self.ep['approved_hash'] = {'script': wi.approval_hash(self.ep, 'script')}
        wi.require_approved('x', 'script')

    def test_script_edit_does_not_stale_the_storyboard(self):
        self.ep['approved_hash'] = {'storyboard': wi.approval_hash(self.ep, 'storyboard')}
        self.ep['script'][0]['text'] = 'b'
        wi.require_approved('x', 'storyboard')

    def test_not_approved_stops(self):
        self.ep['approvals']['script'] = False
        with self.assertRaises(SystemExit):
            wi.require_approved('x', 'script')


class ProjectStyleWarning(unittest.TestCase):
    def test_warns_inside_a_project_whose_style_is_not_approved(self):
        with tempfile.TemporaryDirectory() as d:
            proj = pathlib.Path(d) / 'projects' / 'demo'
            proj.mkdir(parents=True)
            (proj / 'project.json').write_text(json.dumps({'name': 'demo', 'approvals': {'style': False}}))
            self.assertIn('demo', comfy.unapproved_style(proj / 'cast', projects=pathlib.Path(d) / 'projects') or '')

    def test_silent_when_approved_or_outside_projects(self):
        with tempfile.TemporaryDirectory() as d:
            proj = pathlib.Path(d) / 'projects' / 'demo'
            proj.mkdir(parents=True)
            (proj / 'project.json').write_text(json.dumps({'name': 'demo', 'approvals': {'style': True}}))
            self.assertIsNone(comfy.unapproved_style(proj / 'cast', projects=pathlib.Path(d) / 'projects'))
            self.assertIsNone(comfy.unapproved_style(pathlib.Path(d) / 'out' / 'art', projects=pathlib.Path(d) / 'projects'))


class VoiceCache(unittest.TestCase):
    def test_ref_text_follows_the_language(self):
        self.assertNotEqual(wi.ref_text('vi'), wi.ref_text('en'))
        self.assertEqual(wi.ref_text(None), wi.ref_text('vi'))  # episodes without a language were made in Vietnamese

    def test_part_without_inputs_is_kept(self):
        self.assertFalse(wi.take_is_stale({'words': []}, {'ref': 'a', 'whisper': 'small', 'language': 'vi'}))

    def test_part_with_other_inputs_is_remade(self):
        saved = {'words': [], 'inputs': {'ref': 'a', 'whisper': 'small', 'language': 'vi'}}
        self.assertTrue(wi.take_is_stale(saved, {'ref': 'b', 'whisper': 'small', 'language': 'vi'}))
        self.assertTrue(wi.take_is_stale(saved, {'ref': 'a', 'whisper': 'medium', 'language': 'vi'}))
        self.assertFalse(wi.take_is_stale(saved, dict(saved['inputs'])))

    def test_ref_signature_changes_with_the_audio(self):
        with tempfile.TemporaryDirectory() as d:
            ref = pathlib.Path(d) / 'voice'
            self.assertIsNone(wi.ref_signature(ref))
            ref.with_suffix('.wav').write_bytes(b'one')
            a = wi.ref_signature(ref)
            ref.with_suffix('.wav').write_bytes(b'two')
            self.assertNotEqual(a, wi.ref_signature(ref))



class Staging(unittest.TestCase):
    PLAN = {'cafe': {'layout': 'facing', 'left': 'a', 'right': 'b', 'walls': {'a': 'w1', 'b': 'w2'}}}

    def errors(self, shot):
        return staging.problems({'render': 'puppet', 'cast': ['a', 'b'], 'blocking': self.PLAN, 'shots': [{'id': 'S1', 'scene': 'cafe', **shot}]})[0]

    def test_shots_that_fit_pass(self):
        self.assertEqual(self.errors({'front': ['a'], 'back': ['b'], 'wall': 'w1'}), [])

    def test_people_facing_each_other_cannot_both_face_the_camera(self):
        self.assertTrue(self.errors({'front': ['a', 'b']}))

    def test_each_direction_has_its_own_wall(self):
        self.assertTrue(self.errors({'front': ['a'], 'wall': 'w2'}))

    def test_a_walker_belongs_to_a_walking_scene(self):
        ep = {'render': 'puppet', 'cast': ['a'], 'blocking': {'road': {'layout': 'walking', 'who': 'a'}}, 'shots': [{'id': 'S1', 'scene': 'road', 'front': ['a'], 'moving': True, 'feet': False}]}
        self.assertEqual(staging.problems(ep), ([], []))

    def test_a_side_view_cannot_speak_on_screen(self):
        ep = {'render': 'puppet', 'cast': ['a'], 'blocking': {'road': {'layout': 'walking', 'who': 'a'}}, 'shots': [{'id': 'S1', 'scene': 'road', 'front': ['a'], 'speaker': 'a', 'moving': True, 'side_view': True}]}
        self.assertTrue(staging.problems(ep)[1])

    def test_a_moving_shot_hides_the_feet(self):
        self.assertTrue(self.errors({'front': ['a'], 'wall': 'w1', 'moving': True, 'feet': True}))


class HeadCut(unittest.TestCase):
    def setUp(self):
        import cv2
        import numpy as np
        self.np = np
        d = np.zeros((900, 600, 4), np.uint8)
        d[260:, 100:500] = (140, 90, 40, 255)  # clothes
        d[200:280, 270:330] = (231, 240, 249, 255)  # the neck
        d[205:262, 235:270] = d[205:262, 330:365] = (40, 40, 190, 255)  # a collar as high as the chin
        cv2.ellipse(d, (300, 120), (90, 100), 0, 0, 360, (231, 240, 249, 255), -1)
        cv2.ellipse(d, (300, 120), (90, 100), 0, 0, 360, (20, 15, 15, 255), 6)  # the jaw's outline parts the face from the neck
        self.drawing = d
        self.parts = {'neck': [300, 225], 'eyes': [{'cx': 260}, {'cx': 340}]}
        self.head = head_cut.head_alpha(d, self.parts)
        self.body = head_cut.body_of(d, self.head, self.parts)

    def test_the_collar_stays_out_of_the_moving_head(self):
        self.assertEqual(self.head[230, 250], 0)
        self.assertEqual(self.head[120, 300], 255)

    def test_the_neck_runs_on_behind_the_jaw(self):
        self.assertEqual(self.body[212, 300, 3], 255)  # above the jaw's line: still under the head
        self.assertEqual(self.head[260, 300], 0)

    def test_the_face_leaves_the_body(self):
        self.assertEqual(self.body[100, 300, 3], 0)
        self.assertEqual(self.body[230, 250, 3], 255)


if __name__ == '__main__':
    unittest.main()
