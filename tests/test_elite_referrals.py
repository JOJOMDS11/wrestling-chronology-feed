#!/usr/bin/env python3
import sys
import tempfile
import types
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

# These modules are used only by the live-calendar routes, not by referral tests.
sys.modules.setdefault('jojo_live_agenda', types.ModuleType('jojo_live_agenda'))
sys.modules.setdefault('jojo_live_nv', types.ModuleType('jojo_live_nv'))

import jojo_chat


class EliteReferralTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        jojo_chat.DIR = Path(self.temp.name)
        jojo_chat.DB = jojo_chat.DIR / 'live_chat.sqlite3'
        self.db = jojo_chat.connect()
        now = 1_800_000_000
        self.now = now
        _, _ = jojo_chat.create_member(self.db, 'Jojo Owner', 'owner')
        self.member_id, _ = jojo_chat.create_member(self.db, 'Tester', 'member')
        self.db.execute('UPDATE members SET member_elite=1 WHERE id=?', (self.member_id,))
        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.temp.cleanup()

    def test_member_session_public_data_includes_own_elite_flag(self):
        row = self.db.execute('SELECT * FROM members WHERE id=?', (self.member_id,)).fetchone()
        member = jojo_chat.public(row, self.now)
        self.assertIs(member['elite'], True)
        self.assertNotIn('referral', member)
        self.assertNotIn('createdAccounts', member)

        self.db.execute('UPDATE members SET member_elite=0 WHERE id=?', (self.member_id,))
        self.db.commit()
        row = self.db.execute('SELECT * FROM members WHERE id=?', (self.member_id,)).fetchone()
        member = jojo_chat.public(row, self.now)
        self.assertIs(member['elite'], False)

    def test_incremental_grants_preserve_code_usage_and_created_accounts(self):
        with self.db:
            initial = jojo_chat.grant_referral_slots(self.db, self.member_id, 2, self.now)
            original_code = initial['code']
            for name, login_code in (
                ('Convidado Um', 'guest-password-001'),
                ('Convidado Dois', 'guest-password-002'),
            ):
                status, payload = jojo_chat.register_member(
                    self.db,
                    {'name': name, 'code': login_code, 'referralCode': original_code},
                    '127.0.0.1',
                    self.now + 1,
                )
                self.assertEqual(status, 201, payload)

            exhausted = jojo_chat.referral_info(self.db, self.member_id)
            self.assertEqual(exhausted['remaining'], 0)
            self.assertEqual(exhausted['used'], 2)
            self.assertEqual(len(exhausted['createdAccounts']), 2)

            updated = jojo_chat.grant_referral_slots(self.db, self.member_id, 2, self.now + 2)
            self.assertEqual(updated['code'], original_code)
            self.assertEqual(updated['total'], 4)
            self.assertEqual(updated['used'], 2)
            self.assertEqual(updated['remaining'], 2)
            member_data = jojo_chat.referral_info(self.db, self.member_id)
            self.assertEqual(
                [item['name'] for item in member_data['createdAccounts']],
                ['Convidado Um', 'Convidado Dois'],
            )
            self.assertTrue(all(item['active'] for item in member_data['createdAccounts']))
            self.assertEqual(
                [item['createdAt'] for item in member_data['createdAccounts']],
                [self.now + 1, self.now + 1],
            )

            row = self.db.execute('SELECT * FROM members WHERE id=?', (self.member_id,)).fetchone()
            admin_data = jojo_chat.admin_public(row, self.now + 2, self.db)
            self.assertEqual(
                [item['name'] for item in admin_data['referral']['createdAccounts']],
                ['Convidado Um', 'Convidado Dois'],
            )
            self.assertEqual(admin_data['referral']['used'], 2)

    def test_only_active_elite_members_can_receive_slots(self):
        self.db.execute('UPDATE members SET member_elite=0 WHERE id=?', (self.member_id,))
        self.db.commit()
        with self.assertRaisesRegex(ValueError, 'Somente membros Elite'):
            jojo_chat.grant_referral_slots(self.db, self.member_id, 2, self.now)

    def test_cumulative_limit_is_enforced_without_changing_existing_total(self):
        with self.db:
            initial = jojo_chat.grant_referral_slots(self.db, self.member_id, 100, self.now)
            self.assertEqual(initial['total'], 100)
            with self.assertRaisesRegex(ValueError, 'limite acumulado'):
                jojo_chat.grant_referral_slots(self.db, self.member_id, 1, self.now + 1)
            current = jojo_chat.referral_info(self.db, self.member_id)
            self.assertEqual(current['total'], 100)
            self.assertEqual(current['used'], 0)


if __name__ == '__main__':
    unittest.main()
