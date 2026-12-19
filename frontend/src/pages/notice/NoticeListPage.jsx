import { useState } from 'react';
import { generatePath, useNavigate } from 'react-router-dom';
import Button from '../../components/common/Button';
import Card from '../../components/common/Card';
import EmptyState from '../../components/common/EmptyState';
import CalendarEmptyCard from '../../components/common/CalendarEmptyCard';
import { BellIcon } from '../../components/common/Icons';
import ListRow from '../../components/common/ListRow';
import PageHeading from '../../components/common/PageHeading';
import TextField from '../../components/common/TextField';
import { sortForList, useNotices } from '../../contexts/NoticeContext';
import { useRouteWorkspace } from '../../hooks/useRouteWorkspace';
import { PATHS } from '../../routes/paths';
import { formatDotDateTime } from '../../utils/date';

// 13 공지 목록 (피그마: 13 공지 목록, 1:52)
export default function NoticeListPage() {
  const navigate = useNavigate();
  const { workspaceId, workspace, eyebrow } = useRouteWorkspace();
  const { notices, available } = useNotices(workspaceId);
  const [query, setQuery] = useState('');

  if (!available) {
    return <div className="page-content">
      <PageHeading title="워크스페이스 공지" />
      <CalendarEmptyCard workspaceId={workspaceId} icon={BellIcon} title="공지 기능을 준비하고 있어요"
        description="연결 후 팀의 공지를 볼 수 있어요." />
    </div>;
  }

  // 제목·본문에 검색어가 들어간 공지만 (대소문자 무시)
  const q = query.trim().toLowerCase();
  const filtered = sortForList(notices).filter(
    (n) => !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q),
  );

  return (
    <div className="page-content">
      <PageHeading eyebrow={eyebrow} title="워크스페이스 공지" description="팀의 새로운 소식을 확인하세요." />

      <TextField
        label="공지 검색"
        labelSize="sm"
        type="search"
        placeholder="제목 또는 내용을 입력하세요"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <Card title={q ? `검색 결과 · ${filtered.length}` : `전체 공지 · ${filtered.length}`}>
        {filtered.length === 0 ? (
          <EmptyState icon={BellIcon} title={q ? '검색 결과가 없어요' : '아직 등록된 공지가 없어요'} description={q ? '다른 검색어로 다시 찾아보세요.' : '새 공지가 등록되면 이곳에 표시돼요.'} />
        ) : (
          filtered.map((n) => (
            <ListRow
              key={n.id}
              title={`${n.pinned ? '[필독] ' : ''}${n.title}`}
              summary={`${n.authorName} · ${formatDotDateTime(n.createdAt)} · ${n.read ? '확인 완료' : '미확인'}`}
              onClick={() => navigate(generatePath(PATHS.noticeDetail, { workspaceId, noticeId: n.id }))}
            />
          ))
        )}
      </Card>

      {workspace?.role === '관리자' && <Button variant="primary" onClick={() => navigate(generatePath(PATHS.noticeNew, { workspaceId }))}>
        + 공지 작성
      </Button>}
      <Button variant="soft" onClick={() => navigate(generatePath(PATHS.calendar, { workspaceId }))}>달력으로 돌아가기</Button>
    </div>
  );
}
