def request(db, body, admin, now, mid):
# JOJO WATCH PARTY MEGA PATCH 2026-12-05
    if str(body.get('action','')).startswith('community_jojo_watchparty_'):
        import jojo_watchparty
        return jojo_watchparty.request(db,body,admin,now,mid)
    a=body['action']
    return 200, {}
