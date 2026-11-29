import os
import subprocess
import sys
from pathlib import Path
from django.test import SimpleTestCase


class UpgradeLegadoTests(SimpleTestCase):
    def test_atualizacao_preserva_dados_e_exige_mapa_para_campos_desconhecidos(self):
        script = Path(__file__).resolve().parents[1] / "scripts" / "validar_upgrade.py"
        result = subprocess.run(
            [sys.executable, str(script), "--sqlite-em-memoria"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            env={**os.environ, "PYTHONIOENCODING": "utf-8"},
            timeout=45,
        )
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("UPGRADE LEGADO OK", result.stdout)
