// Hồ sơ hiển thị cục bộ, không phải hệ thống đăng nhập/xác thực tài khoản.
import { createId } from './state.js';
export const PROFILE_KEY = 'kanban-studio:profile:v1';
export function defaultProfile() {
  return { version: 1, workspaceName: 'nqt', displayName: 'nqt', email: '', members: [] };
}
export function initials(name) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words.at(-1)[0] : words[0]?.slice(0, 3) || '?').toUpperCase();
}
export function normalizeProfile(input) {
  const cleanName = (value, label) => {
    if (typeof value !== 'string' || !value.trim() || value.trim().length > 40) throw new Error(`${label} phải có từ 1 đến 40 ký tự.`);
    return value.trim();
  };
  const cleanEmail = value => {
    if (typeof value !== 'string') throw new Error('Email không hợp lệ.');
    const email = value.trim();
    if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw new Error('Email cần đúng định dạng, ví dụ ten@example.com.');
    return email;
  };
  if (!input || input.version !== 1 || !Array.isArray(input.members) || input.members.length > 3) throw new Error('Nhóm hỗ trợ tối đa 4 người, gồm bạn.');
  const ids = new Set();
  return {
    version: 1,
    workspaceName: cleanName(input.workspaceName, 'Tên không gian'),
    displayName: cleanName(input.displayName, 'Tên hiển thị'),
    email: cleanEmail(input.email),
    members: input.members.map(member => {
      if (!member || typeof member.id !== 'string' || !member.id || member.id.length > 100 || ids.has(member.id)) throw new Error('Mã thành viên không hợp lệ hoặc bị trùng.');
      ids.add(member.id);
      return { id: member.id, name: cleanName(member.name, 'Tên thành viên'), email: cleanEmail(member.email) };
    })
  };
}
export function setupProfile({ storage, notify }) {
  const $ = selector => document.querySelector(selector);
  let profile = defaultProfile();
  try {
    const raw = storage.getItem(PROFILE_KEY);
    if (raw) profile = normalizeProfile(JSON.parse(raw));
  } catch { notify('Không đọc được hồ sơ đã lưu. Đang dùng tên mặc định nqt; dữ liệu công việc không bị thay đổi.'); }
  let draftMembers = [];
  let trigger;
  function renderProfile() {
    document.querySelectorAll('[data-profile-name]').forEach(node => { node.textContent = profile.displayName; });
    document.querySelectorAll('[data-workspace-name]').forEach(node => { node.textContent = profile.workspaceName; });
    document.querySelectorAll('[data-profile-email]').forEach(node => { node.textContent = profile.email || 'Chưa thêm email'; });
    document.querySelectorAll('[data-profile-initials]').forEach(node => { node.textContent = initials(profile.displayName); });
    document.querySelectorAll('[data-workspace-initial]').forEach(node => { node.textContent = initials(profile.workspaceName).slice(0, 1); });
    document.title = `${profile.workspaceName} — Kanban Studio`;
    const avatars = $('#team-avatars');
    avatars.replaceChildren();
    const people = [{ name: profile.displayName, email: profile.email }, ...profile.members];
    for (const person of people) {
      const avatar = document.createElement('span');
      avatar.className = 'avatar team-avatar';
      avatar.textContent = initials(person.name);
      avatar.title = `${person.name}${person.email ? ` (${person.email})` : ''}`;
      avatar.setAttribute('aria-label', avatar.title);
      avatars.appendChild(avatar);
    }
  }
  function collectDraftMembers() {
    draftMembers = [...$('#member-fields').children].map(row => ({
      id: row.dataset.memberId,
      name: row.querySelector('[data-member-name]').value,
      email: row.querySelector('[data-member-email]').value
    }));
  }
  function renderMembers() {
    const list = $('#member-fields'); list.replaceChildren();
    draftMembers.forEach((member, index) => {
      const row = document.createElement('div'); row.className = 'member-row'; row.dataset.memberId = member.id;
      const marker = document.createElement('span'); marker.className = 'member-number'; marker.textContent = String(index + 2).padStart(2, '0');
      row.appendChild(marker);
      for (const field of ['name', 'email']) {
        const wrapper = document.createElement('div');
        const label = document.createElement('label');
        const id = `member-${member.id}-${field}`;
        label.htmlFor = id; label.textContent = field === 'name' ? `Tên thành viên ${index + 2}` : `Email thành viên ${index + 2}`;
        const input = document.createElement('input'); input.id = id; input.type = field === 'email' ? 'email' : 'text';
        input.dataset[field === 'name' ? 'memberName' : 'memberEmail'] = '';
        input.maxLength = field === 'name' ? 40 : 254; input.value = member[field];
        input.required = field === 'name'; input.placeholder = field === 'name' ? 'Tên người cùng nhóm' : 'Email (không bắt buộc)';
        wrapper.append(label, input); row.appendChild(wrapper);
      }
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'icon-button remove-member';
      remove.dataset.profileAction = 'remove-member'; remove.textContent = '×';
      remove.setAttribute('aria-label', `Bỏ thành viên ${index + 2} khỏi biểu mẫu`); row.appendChild(remove);
      list.appendChild(row);
    });
    $('#empty-members').hidden = draftMembers.length > 0;
    $('[data-profile-action="add-member"]').disabled = draftMembers.length >= 3;
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-profile-action]'); if (!button || button.disabled) return;
    const action = button.dataset.profileAction;
    if (action === 'open' || action === 'members') {
      trigger = button;
      $('#profile-workspace').value = profile.workspaceName;
      $('#profile-name').value = profile.displayName; $('#profile-email').value = profile.email;
      $('#profile-preview').textContent = initials(profile.displayName);
      $('#profile-error').textContent = ''; draftMembers = structuredClone(profile.members); renderMembers();
      $('#profile-dialog').showModal();
      (action === 'members' ? $('[data-profile-action="add-member"]') : $('#profile-workspace')).focus();
    } else if (action === 'close') $('#profile-dialog').close();
    else if (action === 'add-member') {
      collectDraftMembers(); if (draftMembers.length >= 3) return;
      draftMembers.push({ id: createId(), name: '', email: '' }); renderMembers();
      $('#member-fields').lastElementChild.querySelector('[data-member-name]').focus();
    } else if (action === 'remove-member') {
      collectDraftMembers();
      draftMembers = draftMembers.filter(member => member.id !== button.closest('[data-member-id]').dataset.memberId);
      renderMembers(); $('[data-profile-action="add-member"]').focus();
    }
  });
  $('#profile-name').addEventListener('input', event => { $('#profile-preview').textContent = initials(event.target.value); });
  $('#profile-form').addEventListener('submit', event => {
    event.preventDefault(); collectDraftMembers();
    try {
      const next = normalizeProfile({ version: 1, workspaceName: $('#profile-workspace').value, displayName: $('#profile-name').value, email: $('#profile-email').value, members: draftMembers });
      let saved = true;
      try { storage.setItem(PROFILE_KEY, JSON.stringify(next)); } catch { saved = false; }
      profile = next; renderProfile(); $('#profile-dialog').close();
      notify(saved ? 'Đã cập nhật hồ sơ, email và thành viên.' : 'Đã cập nhật trong phiên này nhưng chưa lưu được. Trình duyệt đang chặn hoặc hết bộ nhớ.');
    } catch (error) { $('#profile-error').textContent = error.message; }
  });
  $('#profile-dialog').addEventListener('close', () => { if (trigger?.isConnected) trigger.focus({ preventScroll: true }); });
  renderProfile();
}
