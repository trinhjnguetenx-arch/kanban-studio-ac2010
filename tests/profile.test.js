import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultProfile, normalizeProfile, initials } from '../js/profile.js';

test('Hồ sơ mặc định dùng nqt, không tự bịa email hay thành viên', () => {
  const profile = defaultProfile();
  assert.equal(profile.workspaceName, 'nqt');
  assert.equal(profile.displayName, 'nqt');
  assert.equal(profile.email, '');
  assert.deepEqual(profile.members, []);
  assert.deepEqual(normalizeProfile(profile), profile);
});
test('Chuẩn hóa tên, email và danh sách thành viên', () => {
  const profile = normalizeProfile({
    ...defaultProfile(), workspaceName: ' Nhóm nqt ', displayName: ' NQT ', email: ' nqt@example.com ',
    members: [{ id: 'member-1', name: ' Minh ', email: ' minh@example.com ' }]
  });
  assert.equal(profile.workspaceName, 'Nhóm nqt');
  assert.equal(profile.email, 'nqt@example.com');
  assert.equal(profile.members[0].name, 'Minh');
  assert.equal(initials('Nguyễn Quốc Trung'), 'NT');
  assert.equal(initials('nqt'), 'NQT');
});
test('Từ chối tên rỗng, email sai, hơn 4 người hoặc ID thành viên trùng', () => {
  assert.throws(() => normalizeProfile({ ...defaultProfile(), displayName: '  ' }));
  assert.throws(() => normalizeProfile({ ...defaultProfile(), email: 'sai-email' }));
  const member = { id: 'member-1', name: 'Minh', email: '' };
  assert.throws(() => normalizeProfile({ ...defaultProfile(), members: [member, member] }));
  assert.throws(() => normalizeProfile({ ...defaultProfile(), members: [1, 2, 3, 4].map(id => ({ ...member, id: String(id) })) }));
});
test('Chuỗi HTML trong hồ sơ được giữ là dữ liệu văn bản', () => {
  const profile = normalizeProfile({ ...defaultProfile(), displayName: '<img src=x onerror=alert(1)>' });
  assert.equal(profile.displayName, '<img src=x onerror=alert(1)>');
});
