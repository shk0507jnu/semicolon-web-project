import test from 'node:test';
import assert from 'node:assert/strict';
import { avatarInitial, eventHeading, eventNote, SWAP_STATUS } from './display.mjs';
import { isCalendarDate } from './calendarModel.mjs';

test('근무 제목과 담당자 이름은 한 번만 표시한다', () => {
  const user = { name: '이민수' };
  assert.equal(eventHeading({ title: '이민수 근무', user }), '이민수 근무');
  assert.equal(eventHeading({ title: '박서연 근무', display_title: '근무', user }), '근무 · 이민수');
  assert.equal(eventHeading({ title: '포스 교육', user }), '포스 교육 · 이민수');
  assert.equal(eventHeading({ title: '오픈 준비' }), '오픈 준비 · 담당자 미지정');
});

test('내부 표시용 메모만 정리하고 개인 메모는 보존한다', () => {
  assert.equal(eventNote('[demo]'), '');
  assert.equal(eventNote('자동 배치 9c1e265f-7ff9-49df-9f23-3eb33bb5a816'), '자동 배치로 등록');
  assert.equal(eventNote('자동 배치 가능 시간 확인'), '자동 배치 가능 시간 확인');
});

test('아바타와 대타 상태를 구별한다', () => {
  assert.equal(avatarInitial('  박서연'), '박');
  assert.equal(avatarInitial(''), '?');
  assert.equal(SWAP_STATUS.expired, '모집 마감');
  assert.equal(new Set(Object.values(SWAP_STATUS)).size, Object.keys(SWAP_STATUS).length);
});

test('달력과 공지 기준일에 실제로 존재하는 지원 날짜만 사용한다', () => {
  for (const day of ['2026-01-01', '2028-02-29', '2030-12-31']) assert.ok(isCalendarDate(day));
  for (const day of [null, '2027-02-29', '2026-11-31', '2026-13-01', '2031-01-01', '2025-12-31']) {
    assert.equal(isCalendarDate(day), false);
  }
});
