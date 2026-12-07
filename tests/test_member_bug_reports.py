#!/usr/bin/env python3
import sys
import tempfile
import types
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

# Member bug reports do not use these live-only modules.
sys.modules.setdefault('jojo_live_agenda', types.ModuleType('jojo_live_agenda'))
sys.modules.setdefault('jojo_live_nv', types.ModuleType('jojo_live_nv'))

import jojo_chat


class MemberBugReportTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        jojo_chat.DIR = Path(self.temp.name)
        jojo_chat.DB = jojo_chat.DIR / 'live_chat.sqlite3'
        self.db = jojo_chat.connect()
        self.now = 1800000000
        self.owner_id, _ = jojo_chat.create_member(self.db, 'JOJO Owner', 'owner')
        self.member_id, _ = jojo_chat.create_member(self.db, 'Tester', 'member')
        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.temp.cleanup()

    def call(self, action, admin=False, member_id=None, member_name=None, **extra):
        body = {'action': action}
        body.update(extra)
        return jojo_chat.member_request_action(
            self.db, body, admin, self.now,
            member_id or self.member_id,
            member_name or ('JOJO Owner' if admin else 'Tester')
        )

    def create_report(self, **extra):
        data = {
            'title': 'Player não carrega na Biblioteca',
            'area': 'Biblioteca',
            'details': 'Ao abrir o vídeo, o player fica carregando e não inicia.',
            'screenshotUrl': 'https://i.ibb.co/example/bug.png'
        }
        data.update(extra)
        return self.call('community_bug_report_create', **data)

    def test_member_can_create_and_only_see_own_reports(self):
        with self.db:
            status, created = self.create_report()
            self.assertEqual(status, 201)
            self.assertRegex(created['id'], r'^[a-f0-9]{24}$')

            status, mine = self.call('community_bug_report_mine')
            self.assertEqual(status, 200)
            self.assertEqual(len(mine['reports']), 1)
            report = mine['reports'][0]
            self.assertEqual(report['title'], 'Player não carrega na Biblioteca')
            self.assertEqual(report['area'], 'Biblioteca')
            self.assertEqual(report['status'], 'open')
            self.assertEqual(report['screenshot_url'], 'https://i.ibb.co/example/bug.png')

            status, owner_mine = self.call(
                'community_bug_report_mine', member_id=self.owner_id,
                member_name='JOJO Owner'
            )
            self.assertEqual(status, 200)
            self.assertEqual(owner_mine['reports'], [])

    def test_report_fields_and_screenshot_url_are_validated(self):
        with self.db:
            cases = [
                ({'title': 'x'}, 'Informe um resumo'),
                ({'area': 'Área inventada'}, 'Selecione onde'),
                ({'details': 'curto'}, 'Descreva o problema'),
                ({'screenshotUrl': 'http://example.com/bug.png'}, 'link HTTPS'),
                ({'screenshotUrl': 'javascript:alert(1)'}, 'link HTTPS'),
                ({'screenshotUrl': 'https://user:pass@example.com/bug.png'}, 'link HTTPS'),
            ]
            for changes, expected in cases:
                status, result = self.create_report(**changes)
                self.assertEqual(status, 400)
                self.assertIn(expected, result['message'])


    def test_member_and_elite_see_only_active_online_members(self):
        with self.db:
            self.db.execute('UPDATE members SET seen=? WHERE id=?', (self.now, self.member_id))
            offline_id, _ = jojo_chat.create_member(self.db, 'Offline Member', 'member')
            self.db.execute('UPDATE members SET seen=? WHERE id=?', (self.now - 120, offline_id))
            inactive_id, _ = jojo_chat.create_member(self.db, 'Inactive Member', 'member')
            self.db.execute('UPDATE members SET active=0,seen=? WHERE id=?', (self.now, inactive_id))
            payload = {'members': [
                {'id': self.member_id, 'active': True, 'online': True},
                {'id': offline_id, 'active': True, 'online': False},
                {'id': inactive_id, 'active': False, 'online': True}
            ]}
            visible = jojo_chat.community_member_list_visibility(payload, False)
            self.assertEqual([m['id'] for m in visible['members']], [self.member_id])
            # Elite is a member role, not an admin privilege: it gets the same filter.
            visible_elite = jojo_chat.community_member_list_visibility(payload, False)
            self.assertEqual([m['id'] for m in visible_elite['members']], [self.member_id])
            admin_payload = jojo_chat.community_member_list_visibility(payload, True)
            self.assertEqual(len(admin_payload['members']), 3)

    def test_member_cannot_open_offline_profile_but_admin_can(self):
        with self.db:
            self.db.execute('UPDATE members SET seen=? WHERE id=?', (self.now, self.member_id))
            online_id, _ = jojo_chat.create_member(self.db, 'Online Member', 'member')
            self.db.execute('UPDATE members SET seen=? WHERE id=?', (self.now, online_id))
            offline_id, _ = jojo_chat.create_member(self.db, 'Offline Member', 'member')
            self.db.execute('UPDATE members SET seen=? WHERE id=?', (self.now - 120, offline_id))
            self.assertTrue(jojo_chat.community_profile_is_visible(
                self.db, self.member_id, self.member_id, False, self.now))
            self.assertTrue(jojo_chat.community_profile_is_visible(
                self.db, online_id, self.member_id, False, self.now))
            self.assertFalse(jojo_chat.community_profile_is_visible(
                self.db, offline_id, self.member_id, False, self.now))
            self.assertTrue(jojo_chat.community_profile_is_visible(
                self.db, offline_id, self.member_id, True, self.now))

    def test_pending_limit_is_enforced(self):
        with self.db:
            for number in range(10):
                status, result = self.create_report(
                    title='Problema de teste ' + str(number),
                    screenshotUrl=''
                )
                self.assertEqual(status, 201, result)
            status, result = self.create_report(title='Décimo primeiro problema')
            self.assertEqual(status, 429)
            self.assertIn('10 relatos', result['message'])

    def test_only_admin_can_list_and_update_reports(self):
        with self.db:
            status, created = self.create_report(screenshotUrl='')
            self.assertEqual(status, 201)

            status, denied = self.call('community_bug_report_list', admin=False)
            self.assertEqual(status, 403)

            status, denied = self.call(
                'community_bug_report_update', admin=False,
                id=created['id'], status='resolved'
            )
            self.assertEqual(status, 403)

            status, listing = self.call('community_bug_report_list', admin=True)
            self.assertEqual(status, 200)
            self.assertEqual(len(listing['reports']), 1)
            self.assertEqual(listing['reports'][0]['member_name'], 'Tester')

            status, updated = self.call(
                'community_bug_report_update', admin=True,
                id=created['id'], status='resolved',
                adminNote='Corrigido na última atualização.'
            )
            self.assertEqual(status, 200)

            status, mine = self.call('community_bug_report_mine')
            self.assertEqual(mine['reports'][0]['status'], 'resolved')
            self.assertEqual(mine['reports'][0]['admin_note'],
                             'Corrigido na última atualização.')

    def test_delete_member_cleans_member_data_and_keeps_invited_accounts(self):
        with self.db:
            parent_id = self.member_id
            child_id, _ = jojo_chat.create_member(self.db, 'Tester 2', 'member')
            jojo_chat.create_referral_code(self.db, parent_id, 6, self.now)
            self.db.execute(
                'INSERT INTO member_referral_uses(owner_id,member_id,created_at) VALUES(?,?,?)',
                (parent_id, child_id, self.now)
            )
            self.db.execute(
                'INSERT INTO member_sessions(hash,member_id,expires) VALUES(?,?,?)',
                ('session-for-tester', parent_id, self.now + 3600)
            )
            self.db.execute(
                'INSERT INTO messages(name,text,at,member_id) VALUES(?,?,?,?)',
                ('Tester', 'mensagem de teste', self.now, parent_id)
            )
            self.create_report(screenshotUrl='')
            self.db.execute(
                'INSERT INTO historical_submitted_candidates(candidate_key,platform,video_id,url,title,submitted_by,created_at,updated_at) '
                'VALUES(?,?,?,?,?,?,?,?)',
                ('a' * 64, 'okru', '12345678', 'https://ok.ru/video/12345678',
                 'Show enviado pelo Tester', parent_id, self.now, self.now)
            )

            jojo_chat.delete_member_data(self.db, parent_id)

            self.assertIsNone(self.db.execute('SELECT id FROM members WHERE id=?', (parent_id,)).fetchone())
            self.assertIsNotNone(self.db.execute('SELECT id FROM members WHERE id=?', (child_id,)).fetchone())
            self.assertEqual(self.db.execute('SELECT COUNT(*) FROM member_referral_uses').fetchone()[0], 0)
            self.assertEqual(self.db.execute('SELECT COUNT(*) FROM member_referral_codes WHERE owner_id=?', (parent_id,)).fetchone()[0], 0)
            self.assertEqual(self.db.execute('SELECT COUNT(*) FROM member_sessions WHERE member_id=?', (parent_id,)).fetchone()[0], 0)
            self.assertEqual(self.db.execute('SELECT COUNT(*) FROM member_bug_reports WHERE member_id=?', (parent_id,)).fetchone()[0], 0)
            self.assertEqual(self.db.execute('SELECT COUNT(*) FROM messages WHERE member_id=?', (parent_id,)).fetchone()[0], 0)
            self.assertEqual(self.db.execute('SELECT COUNT(*) FROM historical_submitted_candidates WHERE submitted_by=?', (parent_id,)).fetchone()[0], 0)

    def test_admin_update_rejects_unknown_status_and_bad_id(self):
        with self.db:
            status, result = self.call(
                'community_bug_report_update', admin=True,
                id='not-an-id', status='resolved'
            )
            self.assertEqual(status, 400)
            status, result = self.call(
                'community_bug_report_update', admin=True,
                id='a' * 24, status='invented'
            )
            self.assertEqual(status, 400)


if __name__ == '__main__':
    unittest.main()
