import io
import json
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
# Oracle-side modules are deployed beside jojo_chat.py, not stored in this site repo.
for module_name in ('jojo_live_agenda', 'jojo_live_nv'):
    sys.modules.setdefault(module_name, types.ModuleType(module_name))
import jojo_chat


class FakeHandler:
    def __init__(self, body, action):
        self.body = body
        self.headers = {
            'Content-Length': str(len(body)),
            'Content-Type': 'application/json; charset=utf-8',
        }
        self.rfile = io.BytesIO(body)
        self.client_address = ('127.0.0.1', 12345)
        self.response = None
        self.action = action

    def origin_ok(self):
        return True

    def respond(self, status, payload):
        self.response = (status, payload)
        return self.response


class ChatBodyLimitTests(unittest.TestCase):
    def invoke(self, action):
        payload = json.dumps({
            'action': action,
            'records': [{'title': 'CAGEMATCH test row', 'padding': 'x' * 300} for _ in range(70)],
        }).encode('utf-8')
        handler = FakeHandler(payload, action)
        with patch.object(jojo_chat, 'ppv_service_authorized', return_value=False), \
             patch.object(jojo_chat, 'request', return_value=(200, {'accepted': True})):
            result = jojo_chat.handle(handler)
        return len(payload), result

    def test_large_cagematch_batch_is_allowed(self):
        size, result = self.invoke('community_mega21_ratings_cagematch_stats_scan')
        self.assertGreater(size, 16384)
        self.assertLessEqual(size, 524288)
        self.assertEqual(result[0], 200)

    def test_other_actions_keep_original_16k_limit(self):
        size, result = self.invoke('community_profile')
        self.assertGreater(size, 16384)
        self.assertEqual(result[0], 400)
        self.assertEqual(result[1]['message'], 'Pedido inválido')


    def test_inbox_message_accepts_multiline_formatted_text(self):
        value = chr(10).join((
            '🛍️ OFERTA: AEW',
            '💳 Compra única',
            'Acesso individual ao evento.',
        ))
        self.assertEqual(jojo_chat.inbox_clean_text(value, 1200, 'Mensagem'), value)

    def test_inbox_message_rejects_other_control_characters(self):
        with self.assertRaisesRegex(ValueError, 'Mensagem deve ter de 1 a 1200 caracteres'):
            jojo_chat.inbox_clean_text('Linha 1' + chr(0) + 'Linha 2', 1200, 'Mensagem')

if __name__ == '__main__':
    unittest.main()
