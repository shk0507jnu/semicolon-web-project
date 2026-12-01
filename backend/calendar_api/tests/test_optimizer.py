import json
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy

import pytest

from test_api import client, EDITOR, VIEWER
from test_notice_parser import offline, preview, fake_gemini, leave
from test_work_constraints import save
from optimizer import DEFAULT_SHIFTS, GenerateIn, prepare, validate_plan

START,END='2026-12-14','2026-12-20'


@pytest.fixture
def ready(client):
    import main
    from seed_demo import seed_members
    with main.connect() as conn: seed_members(conn)
    return client


def generate(client, **changes):
    return client.post('/api/optimizer/preview',headers=EDITOR,json=dict(start_date=START,end_date=END,shifts=DEFAULT_SHIFTS,**changes))


def confirm(client,plan,headers=EDITOR):
    return client.post(f'/api/optimizer/previews/{plan["id"]}/confirm',headers=headers)


def event_count():
    import main
    with main.connect() as conn: return conn.execute('SELECT COUNT(*) FROM events').fetchone()[0]


def test_real_schedule_preview_confirmation_and_idempotence(ready):
    before=event_count()
    response=generate(ready); assert response.status_code==200,response.text
    plan=response.json()
    assert plan['status']=='OPTIMAL' and plan['can_confirm']
    assert len(plan['generated'])==14 and event_count()==before
    assert all(c['assigned']==c['required']==2 for c in plan['validation']['coverage'])
    assert max(m['count'] for m in plan['workloads'])-min(m['count'] for m in plan['workloads'])<=1
    with ThreadPoolExecutor(max_workers=3) as pool:
        results=list(pool.map(lambda _:confirm(ready,plan),range(3)))
    assert all(r.status_code==200 for r in results)
    assert sum(not r.json()['already_saved'] for r in results)==1
    assert event_count()==before+14
    restored=ready.get(f'/api/optimizer/previews/{plan["id"]}',headers=EDITOR).json()
    assert restored['saved'] and len(restored['event_ids'])==14
    second=generate(ready).json()
    assert second['can_confirm'] and second['generated']==[] and len(second['existing'])==14
    assert confirm(ready,second).status_code==200
    assert event_count()==before+14


def test_parsed_conditions_drive_real_assignments(ready,monkeypatch):
    text='김수진 12월 14일부터 20일까지 최대 2회\n김수진 12월 14일 종일 근무 제외\n박서연 12월 14일부터 20일까지 최소 3회\n이민수 12월 14일 저녁 선호'
    draft=preview(ready,text).json(); assert save(ready,draft).status_code==200
    fake_gemini(monkeypatch,[leave(employee_name='정우진',start_date='2026-12-15',end_date='2026-12-15')])
    assert save(ready,preview(ready,'정우진 휴가 신청').json()).status_code==200
    plan=generate(ready).json(); assert plan['can_confirm'],plan
    assignments=plan['generated']
    assert sum(e['user_id']==1 for e in assignments)<=2
    assert sum(e['employee_name']=='박서연' for e in assignments)>=3
    assert not any(e['user_id']==1 and e['date']==START for e in assignments)
    assert not any(e['employee_name']=='정우진' and e['date']=='2026-12-15' for e in assignments)
    assert any(e['employee_name']=='이민수' and e['date']==START for e in assignments)
    assert plan['validation']['preference_satisfied']==1


def test_fixed_calendar_events_are_preserved_and_counted(ready):
    draft=preview(ready,'김수진 12월 14일 14시~22시 근무').json()
    eid=save(ready,draft).json()['event_ids'][0]
    before=ready.get(f'/api/events/{eid}',headers=EDITOR).json()
    plan=generate(ready).json()
    assert len(plan['existing'])==1 and len(plan['generated'])==13
    assert confirm(ready,plan).status_code==200
    assert ready.get(f'/api/events/{eid}',headers=EDITOR).json()==before


@pytest.mark.parametrize('mutation', ['rule','condition','event','member'])
def test_changed_snapshot_blocks_entire_save(ready,mutation):
    import main
    plan=generate(ready).json()
    with main.connect() as conn:
        if mutation=='rule': conn.execute('UPDATE staffing_rules SET min=1')
        elif mutation=='member': conn.execute("DELETE FROM workspace_members WHERE user_id=4")
        elif mutation=='event': conn.execute("INSERT INTO events(workspace_id,title,start_date,end_date,start_time,end_time,all_day,user_id) VALUES('cafe','회의',?,?, '12:00','13:00',0,1)",(START,START))
    if mutation=='condition': assert save(ready,preview(ready,'김수진 12월 14일 종일 근무 제외').json()).status_code==200
    before=event_count()
    assert confirm(ready,plan).status_code==409 and event_count()==before


def test_preview_read_and_confirm_require_workspace_admin(ready):
    import main
    body=dict(start_date=START,end_date=END,shifts=DEFAULT_SHIFTS)
    assert ready.post('/api/optimizer/preview',headers=VIEWER,json=body).status_code==403
    plan=generate(ready).json()
    assert confirm(ready,plan,VIEWER).status_code==403
    with main.connect() as conn:
        conn.execute("INSERT INTO workspaces(id,name) VALUES('other','다른 팀')")
        conn.execute("INSERT INTO workspace_members VALUES('other',2,'editor')")
    other={**EDITOR,'X-Workspace-Id':'other'}
    assert confirm(ready,plan,other).status_code==404
    assert ready.get(f'/api/optimizer/previews/{plan["id"]}',headers=other).status_code==404
    # A write in another workspace does not stale this one.
    assert ready.put('/api/staffing-rules',headers=other,json={'items':[{'days':['월'],'start':'09:00','end':'18:00','min':1}]}).status_code==200
    assert confirm(ready,plan).status_code==200


def test_real_shortages_have_no_save_path(ready):
    import main
    with main.connect() as conn: conn.execute('UPDATE staffing_rules SET min=5')
    plan=generate(ready).json()
    assert plan['status']=='INFEASIBLE' and not plan['can_confirm']
    assert plan['shortages'][0]['missing']==1
    assert confirm(ready,plan).status_code==422


def test_cross_scope_constraints_are_solved_together(ready):
    import main
    with main.connect() as conn:
        conn.execute("UPDATE staffing_rules SET start='09:00',end='22:00',min=1")
    draft=preview(ready,'김수진 12월 14일부터 20일까지 주간 최소 4회\n김수진 12월 14일부터 20일까지 저녁 최소 4회').json()
    assert save(ready,draft).status_code==200
    plan=generate(ready).json()
    assert plan['status']=='INFEASIBLE' and not plan['can_confirm']


def test_partial_count_period_is_not_silently_truncated(ready):
    assert save(ready,preview(ready,'김수진 12월 1일부터 31일까지 최대 10회').json()).status_code==200
    plan=generate(ready).json()
    assert plan['status']=='NEEDS_REVIEW' and '전체 기간' in plan['issues'][0]
    monthly=ready.post('/api/optimizer/preview',headers=EDITOR,json={'start_date':'2026-12-01','end_date':'2026-12-31','shifts':DEFAULT_SHIFTS}).json()
    assert monthly['can_confirm'],monthly


@pytest.mark.parametrize('body', [
    {'start_date':END,'end_date':START,'shifts':DEFAULT_SHIFTS},
    {'start_date':START,'end_date':'2027-02-01','shifts':DEFAULT_SHIFTS},
    {'start_date':START,'end_date':END,'shifts':[dict(s,key='DAY') for s in DEFAULT_SHIFTS]},
    {'start_date':START,'end_date':END,'shifts':[{**s,'start':'22:00','end':'06:00'} for s in DEFAULT_SHIFTS]},
    {'start_date':'2031-01-01','end_date':'2031-01-07','shifts':DEFAULT_SHIFTS},
])
def test_invalid_periods_and_windows_rejected(ready,body):
    assert ready.post('/api/optimizer/preview',headers=EDITOR,json=body).status_code==422


def test_expired_and_tampered_drafts_cannot_write(ready):
    import main
    plan=generate(ready).json()
    with main.connect() as conn: conn.execute('UPDATE optimizer_drafts SET created_at=0 WHERE id=?',(plan['id'],))
    assert confirm(ready,plan).status_code==409
    plan=generate(ready).json()
    with main.connect() as conn:
        bad=deepcopy(plan); bad['generated'][0]['user_id']=999
        conn.execute('UPDATE optimizer_drafts SET result_json=? WHERE id=?',(json.dumps(bad),plan['id']))
    assert confirm(ready,plan).status_code==409


def test_duplicate_names_are_safe_because_assignments_use_ids(ready):
    import main
    with main.connect() as conn: conn.execute("UPDATE users SET name='동명이인' WHERE id IN (1,3)")
    plan=generate(ready).json()
    assert plan['can_confirm']
    assert len({e['user_id'] for e in plan['generated']})==4


def test_clock_exclusions_and_uncovered_hours(ready):
    assert save(ready,preview(ready,'김수진 12월 14일 15시~16시 근무 제외').json()).status_code==200
    plan=generate(ready).json()
    assert not any(e['user_id']==1 and e['date']==START for e in plan['generated'])
    import main
    with main.connect() as conn: conn.execute("UPDATE staffing_rules SET start='08:00',end='09:00'")
    plan=generate(ready).json()
    assert plan['status']=='INFEASIBLE' and plan['shortages']


def test_unavailable_solver_keeps_other_apis_working(ready,monkeypatch):
    import optimizer
    monkeypatch.setattr(optimizer,'available',lambda:False)
    assert not ready.get('/api/optimizer/config',headers=EDITOR).json()['available']
    assert generate(ready).status_code==503
    assert ready.get('/api/members',headers=EDITOR).status_code==200
