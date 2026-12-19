export function avatarInitial(name) {
  const text = String(name ?? '').trim();
  return Array.from(text)[0]?.toLocaleUpperCase('ko-KR') || '?';
}

export const SWAP_STATUS = {
  pending: '모집 중', accepted: '수락 완료', rejected: '거절됨',
  cancelled: '취소됨', expired: '모집 마감',
};

export function eventHeading(event) {
  const title = event.display_title || event.title;
  const person = event.user?.name;
  if (!person) return `${title} · 담당자 미지정`;
  return title === person || title.startsWith(`${person} `) ? title : `${title} · ${person}`;
}

// The DB also stores a seed marker and an internal plan identifier in this field.
export function eventNote(description) {
  if (description === '[demo]') return '';
  return /^자동 배치 [\da-f-]{32,36}$/i.test(description) ? '자동 배치로 등록' : description;
}
