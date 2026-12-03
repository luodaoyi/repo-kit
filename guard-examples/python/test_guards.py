import subprocess
import unittest


class RepositoryGuard(unittest.TestCase):
    def test_repository_guard(self):
        result = subprocess.run(
            ["node", "scripts/checks/check-all.mjs"],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main()
