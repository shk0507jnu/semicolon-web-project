import { useState } from 'react';
import { generatePath, useNavigate } from 'react-router-dom';
import EmptyStateCard from '../../components/common/EmptyStateCard';
import { BellIcon } from '../../components/common/Icons';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import Checkbox from '../../components/common/Checkbox';
import PageHeading from '../../components/common/PageHeading';
import TextAreaField from '../../components/common/TextAreaField';
import TextField from '../../components/common/TextField';
import { useNotices } from '../../contexts/NoticeContext';
import { useRouteWorkspace } from '../../hooks/useRouteWorkspace';
import { PATHS } from '../../routes/paths';

// 15 공지 작성 (피그마: 15 공지 작성, 1:52) — 관리자 화면
export default function NoticeCreatePage() {
  const navigate = useNavigate();
  const { workspaceId, workspace, eyebrow } = useRouteWorkspace();
  const { addNotice, available } = useNotices(workspaceId);
  const [form, setForm] = useState({ title: '', body: '', pinned: false });

  const handleChange = (e) => {
    const { name, type, value, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    // TODO: 백엔드 공지 등록 API 연결
    addNotice({ title: form.title.trim(), body: form.body.trim(), pinned: form.pinned });
    navigate(generatePath(PATHS.notices, { workspaceId }));
  };

  if (!available || workspace?.role !== '관리자') return <div className="page-content">
    <PageHeading title="새 공지 작성" />
    <EmptyStateCard icon={BellIcon}
      title={available ? '관리자만 공지를 작성할 수 있어요' : '공지 기능을 준비하고 있어요'}
      description={available ? '공지를 올리려면 관리자에게 요청하세요.' : '연결 후 팀의 공지를 작성할 수 있어요.'}>
      <Button variant="secondary" onClick={() => navigate(generatePath(PATHS.notices, { workspaceId }))}>공지 목록으로 돌아가기</Button>
    </EmptyStateCard>
  </div>;

  return (
    <form onSubmit={handleSubmit} className="page-content">
      <PageHeading eyebrow={eyebrow} title="새 공지 작성" description="멤버에게 전달할 소식을 작성하세요." />

      <Card title="공지 내용">
        <TextField
          label="제목"
          labelSize="sm"
          name="title"
          placeholder="9월 스케줄 확인 요청"
          value={form.title}
          onChange={handleChange}
          maxLength={50}
          required
        />
        <TextAreaField
          label="본문"
          labelSize="sm"
          name="body"
          placeholder={'9월 근무 일정이 등록되었습니다.\n본인의 근무 날짜와 시간을 확인해주세요.'}
          value={form.body}
          onChange={handleChange}
          maxLength={2000}
          required
        />
        <Checkbox label="중요 공지로 상단에 고정" name="pinned" checked={form.pinned} onChange={handleChange} compact />
      </Card>

      <Card title="공개 범위" tone="soft">
        <p className="text-sm leading-[21px] text-muted">
          {workspace ? `${workspace.name} 워크스페이스의` : '이 워크스페이스의'} 모든 멤버
        </p>
      </Card>

      <Button type="submit" variant="primary">
        공지 등록
      </Button>
      <Button variant="soft" onClick={() => navigate(-1)}>
        취소
      </Button>
    </form>
  );
}
