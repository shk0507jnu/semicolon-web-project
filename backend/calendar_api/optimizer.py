"""Web adapter of ShiftOptBackend_1129's OR-Tools CP-SAT scheduler.

Preserves hard conditions, one shift/day, preference then workload fairness.
Adds workspace/ID scoping, explicit clock definitions, dynamic coverage, fixed
calendar events, independent validation and transactional preview confirmation.
The supplied CLI database is never used by the web application.
"""
import hashlib
import importlib.util
import json
import threading
import time
import uuid
from collections import Counter
from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator

DEFAULT_SHIFTS = [dict(key='DAY', start='09:00', end='14:00'),
                  dict(key='EVENING', start='14:00', end='22:00'),
                  dict(key='NIGHT', start='22:00', end='24:00')]
WEEKDAYS = '월화수목금토일'
SOLVERS = threading.BoundedSemaphore(2)


def available():
    return importlib.util.find_spec('ortools') is not None


def init_optimizer_db(conn):
    conn.execute('''CREATE TABLE IF NOT EXISTS optimizer_drafts (
        id TEXT PRIMARY KEY,workspace_id TEXT NOT NULL REFERENCES workspaces(id),
        created_by INTEGER NOT NULL REFERENCES users(id), input_json TEXT NOT NULL,
        snapshot_hash TEXT NOT NULL,result_json TEXT NOT NULL,created_at INTEGER NOT NULL,
        saved_event_ids TEXT)''')
    conn.commit()


class ShiftWindow(BaseModel):
    key: Literal['DAY', 'EVENING', 'NIGHT']
    start: str = Field(pattern=r'^([01]\d|2[0-3]):[0-5]\d$')
    end: str = Field(pattern=r'^(([01]\d|2[0-3]):[0-5]\d|24:00)$')


class GenerateIn(BaseModel):
    start_date: date
    end_date: date
    shifts: list[ShiftWindow] = Field(min_length=3, max_length=3)

    @model_validator(mode='after')
    def validate_period(self):
        if not 0 <= (self.end_date-self.start_date).days <= 30:
            raise ValueError('생성 기간은 1~31일로 선택해 주세요.')
        if {s.key for s in self.shifts} != {'DAY','EVENING','NIGHT'}:
            raise ValueError('주간·저녁·야간 시간대를 각각 설정해 주세요.')
        ordered = sorted(self.shifts, key=lambda s:s.start)
        if any(s.start >= s.end for s in ordered) or any(a.end > b.start for a,b in zip(ordered,ordered[1:])):
            raise ValueError('시간대는 겹치지 않게 설정하고 자정을 넘으면 날짜별로 나눠 주세요.')
        return self


def minutes(value):
    h,m = map(int,value.split(':'))
    return h*60+m


def days_between(start,end):
    a,b = date.fromisoformat(start),date.fromisoformat(end)
    return [(a+timedelta(days=i)).isoformat() for i in range((b-a).days+1)]


def snapshot(conn, wid, body):
    start,end = str(body.start_date),str(body.end_date)
    if conn.execute('SELECT COUNT(*) FROM calendar WHERE date BETWEEN ? AND ?', (start,end)).fetchone()[0] != len(days_between(start,end)):
        raise HTTPException(422,'달력 DB 범위 안에서 생성 기간을 선택해 주세요.')
    return dict(
        members=[dict(r) for r in conn.execute('''SELECT u.id,u.name,m.role FROM users u JOIN workspace_members m
            ON m.user_id=u.id WHERE m.workspace_id=? ORDER BY u.id''',(wid,))],
        conditions=[dict(r) for r in conn.execute('''SELECT * FROM work_constraints WHERE workspace_id=? AND active=1
            AND start_date<=? AND end_date>=? ORDER BY id''',(wid,end,start))],
        events=[dict(r) for r in conn.execute('''SELECT e.*,c.name AS category FROM events e LEFT JOIN categories c
            ON e.category_id=c.id WHERE e.workspace_id=? AND e.start_date<=? AND e.end_date>=? ORDER BY e.id''',(wid,end,start))],
        rules=[{**dict(r),'days':json.loads(r['days'])} for r in conn.execute('SELECT * FROM staffing_rules WHERE workspace_id=? ORDER BY id',(wid,))])


def digest(data):
    return hashlib.sha256(json.dumps(data,sort_keys=True,ensure_ascii=False).encode()).hexdigest()


def matches(condition, assignment, shifts):
    if condition.get('start_time'):
        a,b = condition['start_time'],condition['end_time']
    elif condition['shift'] == 'ALL':
        return True
    else:
        window=shifts[condition['shift']]
        a,b=window['start'],window['end']
    return max(a,assignment['start']) < min(b,assignment['end'])


def prepare(data, body):
    start,end=str(body.start_date),str(body.end_date)
    days=days_between(start,end)
    shifts={s.key:s.model_dump() for s in body.shifts}
    names={m['id']:m['name'] for m in data['members']}
    issues=[]
    if not 1 <= len(names) <= 50:
        issues.append('자동 배치는 워크스페이스 멤버 1~50명을 지원해요.')
    for c in data['conditions']:
        if c['user_id'] not in names:
            issues.append('탈퇴한 멤버의 근무 조건을 정리한 뒤 다시 생성해 주세요.')
        if c['kind'] in {'MIN_SHIFT','MAX_SHIFT'} and (c['start_date']<start or c['end_date']>end):
            issues.append(f"횟수 조건 #{c['id']}의 전체 기간 {c['start_date']}~{c['end_date']}를 포함해 생성해 주세요. 기간 일부에 전체 횟수를 적용하지 않아요.")
    fixed=[]
    blocked=[]
    for e in data['events']:
        # Keep events intact. Overnight work is not silently split/count-mapped.
        if e['category']=='근무' and (e['all_day'] or e['start_date']!=e['end_date'] or e['user_id'] not in names):
            issues.append(f"기존 근무 #{e['id']}의 담당자와 하루 단위 시간을 먼저 확인해 주세요.")
            continue
        for day in days:
            if not e['start_date']<=day<=e['end_date']:
                continue
            a='00:00' if e['all_day'] or day>e['start_date'] else e['start_time']
            b='24:00' if e['all_day'] or day<e['end_date'] else e['end_time']
            if not a or not b or a>=b:
                continue
            event=dict(id=e['id'],date=day,user_id=e['user_id'],employee_name=names.get(e['user_id'],''),start=a,end=b,existing=True)
            blocked.append(event)
            if e['category']=='근무':
                fixed.append(event)
    fixed_days=Counter((e['user_id'],e['date']) for e in fixed)
    if any(n>1 for n in fixed_days.values()):
        issues.append('하루에 확정 근무가 여러 건인 멤버가 있어요. 하루 1회 배치 기준에 맞게 기존 근무를 확인해 주세요.')
    if any(e['id']!=b['id'] and e['user_id']==b['user_id'] and e['date']==b['date']
           and max(e['start'],b['start'])<min(e['end'],b['end']) for e in fixed for b in blocked):
        issues.append('기존 확정 근무와 휴가·개인 일정이 겹쳐요. 기존 일정을 먼저 확인해 주세요.')
    candidates=[]
    coverage=[]
    for day in days:
        rules=[r for r in data['rules'] if WEEKDAYS[date.fromisoformat(day).weekday()] in r['days']]
        for uid,name in names.items():
            for shift in shifts.values():
                a,b=shift['start'],shift['end']
                # Only offer shifts during the workspace's staffing windows.
                if not any(max(a,r['start'])<min(b,r['end']) for r in rules):
                    continue
                item=dict(date=day,user_id=uid,employee_name=name,start=a,end=b,shift=shift['key'],existing=False)
                if fixed_days[(uid,day)] or any(e['user_id']==uid and e['date']==day and max(a,e['start'])<min(b,e['end']) for e in blocked):
                    continue
                if any(c['kind']=='FORBIDDEN_SHIFT' and c['user_id']==uid and c['start_date']<=day<=c['end_date']
                       and matches(c,item,shifts) for c in data['conditions']):
                    continue
                candidates.append(item)
        edges=sorted({t for r in rules for t in (r['start'],r['end'])} |
                     {t for s in shifts.values() for t in (s['start'],s['end'])} |
                     {t for e in fixed if e['date']==day for t in (e['start'],e['end'])})
        for a,b in zip(edges,edges[1:]):
            required=max([r['min'] for r in rules if r['start']<=a and r['end']>=b] or [0])
            if required:
                coverage.append(dict(date=day,start=a,end=b,required=required))
    if not coverage:
        issues.append('선택한 기간에 적용할 최소 근무 인원 규칙을 등록해 주세요.')
    return dict(days=days,shifts=shifts,names=names,fixed=fixed,blocked=blocked,candidates=candidates,coverage=coverage,issues=list(dict.fromkeys(issues)))


def covers(item, segment):
    return item['date']==segment['date'] and item['start']<=segment['start'] and item['end']>=segment['end']


def condition_assignments(c, assignments, shifts):
    return [e for e in assignments if e['user_id']==c['user_id'] and c['start_date']<=e['date']<=c['end_date'] and matches(c,e,shifts)]


def validate_plan(data,p,generated):
    """Recheck the concrete result without trusting solver status or the client."""
    errors=[]
    allowed={(e['user_id'],e['date'],e['start'],e['end']) for e in p['candidates']}
    keys=[(e['user_id'],e['date'],e['start'],e['end']) for e in generated]
    if len(set(keys))!=len(keys) or any(k not in allowed for k in keys):
        errors.append('배치안에 유효하지 않거나 중복된 근무가 있어요.')
    all_items=p['fixed']+generated
    if any(n>1 for n in Counter((e['user_id'],e['date']) for e in all_items).values()):
        errors.append('하루 1회 근무 기준을 만족하지 못해요.')
    coverage=[]
    for segment in p['coverage']:
        count=len({e['user_id'] for e in all_items if covers(e,segment)})
        coverage.append({**segment,'assigned':count})
        if count<segment['required']:
            errors.append(f"{segment['date']} {segment['start']}~{segment['end']} 최소 인원이 부족해요.")
    preferred=total=0
    for c in data['conditions']:
        selected=condition_assignments(c,all_items,p['shifts'])
        count=len({e['date'] for e in selected})
        kind=c['kind']
        if (kind=='FORBIDDEN_SHIFT' and count) or (kind=='MAX_SHIFT' and count>c['value']) or (kind=='MIN_SHIFT' and count<c['value']):
            errors.append(f"근무 조건 #{c['id']}를 만족하지 못해요.")
        if kind=='PREFERRED_SHIFT':
            total+=sum(c['start_date']<=d<=c['end_date'] for d in p['days'])
            preferred+=count
    return dict(valid=not errors,errors=errors,coverage=coverage,preference_satisfied=preferred,preference_total=total)


def optimize(data,body):
    from ortools.sat.python import cp_model
    p=prepare(data,body)
    base=dict(days=p['days'],generated=[],existing=p['fixed'],condition_count=len(data['conditions']),issues=p['issues'])
    if p['issues']:
        return {**base,'status':'NEEDS_REVIEW','can_confirm':False}
    model=cp_model.CpModel()
    variables=[model.new_bool_var(f'x_{i}') for i in range(len(p['candidates']))]
    pairs=list(zip(p['candidates'],variables))
    for uid in p['names']:
        for day in p['days']:
            model.add(sum(v for e,v in pairs if e['user_id']==uid and e['date']==day)<=1)
    shortages=[]
    for seg in p['coverage']:
        fixed=len({e['user_id'] for e in p['fixed'] if covers(e,seg)})
        eligible=[(e,v) for e,v in pairs if covers(e,seg)]
        model.add(sum(v for _,v in eligible)+fixed>=seg['required'])
        possible=fixed+len({e['user_id'] for e,_ in eligible})
        if possible<seg['required']:
            shortages.append({**seg,'available':possible,'missing':seg['required']-possible})
    preferences=[]
    for c in data['conditions']:
        selected=[v for e,v in pairs if e in condition_assignments(c,[e],p['shifts'])]
        fixed=len({e['date'] for e in condition_assignments(c,p['fixed'],p['shifts'])})
        if c['kind']=='MAX_SHIFT': model.add(sum(selected)+fixed<=c['value'])
        elif c['kind']=='MIN_SHIFT': model.add(sum(selected)+fixed>=c['value'])
        elif c['kind']=='FORBIDDEN_SHIFT' and fixed: model.add(False)
        elif c['kind']=='PREFERRED_SHIFT': preferences.extend(selected)
    max_minutes=len(p['days'])*1440
    loads=[]
    for uid in p['names']:
        load=model.new_int_var(0,max_minutes,f'load_{uid}')
        model.add(load==sum((minutes(e['end'])-minutes(e['start']))*v for e,v in pairs if e['user_id']==uid)
                  +sum(minutes(e['end'])-minutes(e['start']) for e in p['fixed'] if e['user_id']==uid))
        loads.append(load)
    high=model.new_int_var(0,max_minutes,'max_load'); low=model.new_int_var(0,max_minutes,'min_load')
    model.add_max_equality(high,loads); model.add_min_equality(low,loads)
    # Do not create unnecessary shifts merely to increase preference rewards.
    pref_weight=max_minutes+1
    count_weight=(len(preferences)+1)*pref_weight
    model.minimize(count_weight*sum(variables)-pref_weight*sum(preferences)+(high-low))
    solver=cp_model.CpSolver()
    solver.parameters.max_time_in_seconds=15
    solver.parameters.num_search_workers=2
    solver.parameters.random_seed=1129
    status=solver.solve(model)
    base.update(status=solver.status_name(status),elapsed=round(solver.wall_time,3),shortages=shortages,can_confirm=False)
    if status not in (cp_model.OPTIMAL,cp_model.FEASIBLE):
        base['issues']=['필수 조건과 최소 인원을 동시에 만족하는 배치안이 없어요. 근무 조건·근무 시간대·최소 인원을 확인해 주세요.'] if status==cp_model.INFEASIBLE else ['제한 시간 안에 배치안을 찾지 못했어요. 기간을 줄이거나 다시 시도해 주세요.']
        return base
    generated=[{**e,'id':f'new-{i}'} for i,(e,v) in enumerate(pairs) if solver.value(v)]
    validation=validate_plan(data,p,generated)
    workload=[dict(user_id=uid,name=name,count=sum(e['user_id']==uid for e in p['fixed']+generated),
                   minutes=sum(minutes(e['end'])-minutes(e['start']) for e in p['fixed']+generated if e['user_id']==uid)) for uid,name in p['names'].items()]
    return {**base,'generated':generated,'validation':validation,'workloads':workload,
            'issues':validation['errors'],'can_confirm':validation['valid']}


def create_optimizer_router(get_conn,current_member,require_editor):
    router=APIRouter(prefix='/api/optimizer',tags=['자동 근무 배치'])

    @router.get('/config')
    def config(user=Depends(current_member)):
        return dict(available=available(),shifts=DEFAULT_SHIFTS,max_days=31,max_shifts_per_day=1)

    @router.post('/preview')
    def preview(body:GenerateIn,user=Depends(require_editor),conn=Depends(get_conn)):
        if not available(): raise HTTPException(503,'최적화 라이브러리 설치가 필요해요. 백엔드 의존성을 설치해 주세요.')
        if not SOLVERS.acquire(blocking=False): raise HTTPException(429,'다른 배치안을 생성 중이에요. 잠시 후 다시 시도해 주세요.')
        try:
            conn.execute('BEGIN')
            data=snapshot(conn,user['workspace_id'],body)
            conn.commit()
            result=optimize(data,body)
        finally:
            SOLVERS.release()
        result.update(id=uuid.uuid4().hex,start_date=str(body.start_date),end_date=str(body.end_date),shifts=[s.model_dump() for s in body.shifts],saved=False)
        with conn:
            conn.execute('INSERT INTO optimizer_drafts VALUES(?,?,?,?,?,?,?,NULL)',
                         (result['id'],user['workspace_id'],user['id'],body.model_dump_json(),digest(data),json.dumps(result,ensure_ascii=False),int(time.time())))
        return result

    def owned(conn,plan_id,user):
        row=conn.execute('SELECT * FROM optimizer_drafts WHERE id=? AND workspace_id=? AND created_by=?',
                         (plan_id,user['workspace_id'],user['id'])).fetchone()
        if not row: raise HTTPException(404,'배치안을 찾을 수 없어요.')
        return row

    @router.get('/previews/{plan_id}')
    def read(plan_id:str,user=Depends(require_editor),conn=Depends(get_conn)):
        row=owned(conn,plan_id,user)
        return {**json.loads(row['result_json']),'saved':row['saved_event_ids'] is not None,
                'event_ids':json.loads(row['saved_event_ids'] or '[]'),
                'expired':row['saved_event_ids'] is None and time.time()-row['created_at']>3600}

    @router.post('/previews/{plan_id}/confirm')
    def confirm(plan_id:str,user=Depends(require_editor),conn=Depends(get_conn)):
        with conn:
            conn.execute('BEGIN IMMEDIATE')
            row=owned(conn,plan_id,user)
            if row['saved_event_ids'] is not None:
                return dict(event_ids=json.loads(row['saved_event_ids']),already_saved=True)
            if time.time()-row['created_at']>3600: raise HTTPException(409,'배치안이 만료됐어요. 다시 생성해 주세요.')
            result=json.loads(row['result_json'])
            if not result['can_confirm']: raise HTTPException(422,'필수 조건 검증을 통과한 배치안만 저장할 수 있어요.')
            body=GenerateIn.model_validate_json(row['input_json'])
            data=snapshot(conn,user['workspace_id'],body)
            if digest(data)!=row['snapshot_hash']:
                raise HTTPException(409,'생성 후 일정·멤버·근무 조건 또는 최소 인원이 바뀌었어요. 최신 조건으로 다시 생성해 주세요.')
            p=prepare(data,body)
            if p['issues'] or not validate_plan(data,p,result['generated'])['valid']:
                raise HTTPException(409,'배치안 검증에 실패했어요. 최신 조건으로 다시 생성해 주세요.')
            conn.execute("INSERT OR IGNORE INTO categories(name,color) VALUES('근무','#17658F')")
            category=conn.execute("SELECT id FROM categories WHERE name='근무'").fetchone()['id']
            ids=[]
            for e in result['generated']:
                cur=conn.execute('''INSERT INTO events(workspace_id,title,description,start_date,end_date,start_time,end_time,all_day,category_id,user_id)
                    VALUES(?,?,?,?,?,?,?,0,?,?)''',(user['workspace_id'],f"{e['employee_name']} 근무",f'자동 배치 {plan_id}',e['date'],e['date'],e['start'],e['end'],category,e['user_id']))
                ids.append(cur.lastrowid)
            conn.execute('UPDATE optimizer_drafts SET saved_event_ids=? WHERE id=?',(json.dumps(ids),plan_id))
        return dict(event_ids=ids,already_saved=False)

    return router
