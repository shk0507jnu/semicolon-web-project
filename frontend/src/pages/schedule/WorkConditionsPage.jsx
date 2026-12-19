import { useState } from 'react';
import { generatePath, useNavigate } from 'react-router-dom';
import { calendarRequest } from '../../api/calendar';
import { useCalendarApi } from '../../hooks/useCalendarApi';
import { useRouteWorkspace } from '../../hooks/useRouteWorkspace';
import { useChat } from '../../contexts/ChatContext';
import ApiState from '../../components/calendar/ApiState';
import EmptyStateCard from '../../components/common/EmptyStateCard';
import { ChatIcon } from '../../components/common/Icons';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import PageHeading from '../../components/common/PageHeading';
import { Workflow, Notice, ConditionRow, ConditionEditor, ChangeSummary } from '../../components/schedule/ConditionUI';
import { editableItem } from '../../utils/workConditions.mjs';
import { PATHS } from '../../routes/paths';

export default function WorkConditionsPage(){
  const {workspaceId}=useRouteWorkspace();
  return <Conditions key={workspaceId} workspaceId={workspaceId} />;
}
function Conditions({workspaceId}){
  const navigate=useNavigate();
  const {setOpen,setSelectedRoomId}=useChat();
  const state=useCalendarApi(workspaceId,['/work-constraints','/members','/me']);
  const [editing,setEditing]=useState(null),[value,setValue]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [conditions,members,me]=state.data||[];
  function edit(item){setEditing(item);setValue(editableItem(item));setError('');}
  async function save(deactivate=false){
    setBusy(true);setError('');
    try{
      await calendarRequest(`/work-constraints/${editing.id}${deactivate?'/deactivate':''}`,{workspaceId,method:deactivate?'POST':'PUT',body:{revision:editing.revision,...(!deactivate?{item:value}:{})}});
      setEditing(null);state.reload();
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  const readOnly = me && !me.can_edit;
  const chatButton = me?.can_edit && <Button variant="secondary" onClick={() => {
    setSelectedRoomId(workspaceId);
    setOpen(true);
  }}>공지 채팅 열기</Button>;
  return <Workflow stepKey={editing?.id||'list'} action={editing?<Button disabled={busy} onClick={()=>save()}>{busy?'저장 중…':'수정한 조건 저장'}</Button>:<Button variant={readOnly ? 'secondary' : 'primary'} disabled={!me} onClick={()=>navigate(generatePath(readOnly ? PATHS.calendar : PATHS.automaticSchedule,{workspaceId}))}>{readOnly ? '달력으로 돌아가기' : '자동 근무 배치'}</Button>}>
    <PageHeading title={editing?'저장한 조건 수정':'저장된 근무 조건'} description={readOnly ? '팀의 필수·선호 조건을 확인하세요.' : '공지에서 확인한 필수·선호 조건을 관리해요.'} />
    <ApiState {...state} />
    {error&&<Notice tone="error" title="저장하지 못했어요"><p role="alert">{error}</p></Notice>}
    {editing?<>
      <Button variant="secondary" disabled={busy} onClick={()=>setEditing(null)}>조건 목록으로 돌아가기</Button>
      <Card><ConditionEditor value={value} onChange={setValue} members={members?.items||[]} busy={busy} constraintsOnly /></Card>
      <ChangeSummary before={editing} after={value} />
      <Card title="출처 공지"><p className="whitespace-pre-wrap text-xs leading-5 text-muted">{editing.source_text}</p></Card>
      <Button variant="secondary" disabled={busy} onClick={()=>save(true)}>이 조건을 배치 대상에서 제외</Button>
    </>:conditions?.items.length?<Card title={`사용 중인 조건 · ${conditions.items.length}건`}><div className="divide-y divide-line">{conditions.items.map(item=><ConditionRow key={item.id} item={item} onClick={me?.can_edit?()=>edit(item):undefined} />)}</div></Card>:state.data&&
      <EmptyStateCard icon={ChatIcon} title="저장된 조건이 없어요"
        description={readOnly ? '관리자가 저장한 조건이 여기에 표시돼요.' : '공지 채팅에서 근무 조건을 입력하고 분석 결과를 저장하세요.'}>
        {chatButton}
      </EmptyStateCard>}
    {!editing && !!conditions?.items.length && chatButton}
  </Workflow>;
}
