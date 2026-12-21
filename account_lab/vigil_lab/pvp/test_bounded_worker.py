import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from django.apps import apps


@unittest.skipUnless(os.name == "posix" and apps.is_installed("vigil_lab.pvp"),
                     "requires the disposable POSIX PvP app")
class BoundedWorkerTests(unittest.TestCase):
    def setUp(self):
        from . import battle

        self.battle = battle

    def run_child(self, script, body=b"input", timeout=3):
        return self.battle._bounded_exchange(
            [sys.executable, "-I", "-c", script], body, cwd=Path.cwd(), env={}, timeout=timeout,
        )

    def assert_reaped_refusal(self, script, body, timeout, reason):
        popen = self.battle.subprocess.Popen
        processes = []

        def observe(*args, **kwargs):
            child = popen(*args, **kwargs)
            processes.append(child)
            return child

        with patch.object(self.battle.subprocess, "Popen", side_effect=observe):
            with self.assertRaisesRegex(self.battle.BattleUnavailable, reason):
                self.run_child(script, body, timeout)
        self.assertEqual(len(processes), 1)
        self.assertIsNotNone(processes[0].returncode)
        self.assertTrue(processes[0].stdin.closed and processes[0].stdout.closed)

    def test_exact_caps_with_interleaved_exchange(self):
        actual = self.run_child(
            "import sys; sys.stdout.buffer.write(b'x' * 262144); "
            "assert len(sys.stdin.buffer.read()) == 524288",
            b"x" * self.battle.MAX_INPUT,
        )
        self.assertEqual(actual, b"x" * self.battle.MAX_OUTPUT)

    def test_oversized_input_refused_before_spawn(self):
        with patch.object(self.battle.subprocess, "Popen") as popen:
            with self.assertRaisesRegex(self.battle.BattleUnavailable, "input or runtime unavailable"):
                self.run_child("raise AssertionError()", b"x" * (self.battle.MAX_INPUT + 1))
            popen.assert_not_called()

    def test_overflow_refused_and_child_reaped(self):
        self.assert_reaped_refusal(
            "import sys,time; sys.stdout.buffer.write(b'x' * 262145); time.sleep(20)",
            b"", 3, "output too large",
        )

    def test_child_not_reading_cannot_extend_deadline(self):
        self.assert_reaped_refusal(
            "import time; time.sleep(20)", b"x" * self.battle.MAX_INPUT, 0.3, "timed out",
        )

    def test_child_closing_pipes_cannot_extend_wait(self):
        self.assert_reaped_refusal(
            "import os,time; os.close(0); os.close(1); time.sleep(20)",
            b"", 0.3, "timed out",
        )
