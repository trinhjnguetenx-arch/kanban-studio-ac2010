import { VERSION, validateBoard, createSampleBoard, findTask, addColumn, updateColumn, removeColumn, clearColumn, saveTask, removeTask, moveTask, reorderTask } from './state.js';
import { loadBoard, persistBoard, STORAGE_KEY } from './storage.js';
import { debounce } from './filters.js';
import { renderBoard, fillColumnSelect, fillTaskMenu } from './render.js';
import { setupDragAndDrop } from './dragdrop.js';
import { setupProfile } from './profile.js';
const $ = selector => document.querySelector(selector);
// Đọc localStorage ngay cả khi quyền truy cập bị chặn.
let storage;
try { storage = window.localStorage; } catch { storage = { getItem() { throw new Error('Storage blocked'); }, setItem() { throw new Error('Storage blocked'); } }; }
const loaded = loadBoard(storage);
let state = loaded.state;
let rawRecoveryData = loaded.raw;
let view = 'kanban';
try {
  if (localStorage.getItem('kanban.view') === 'agenda') view = 'agenda';
} catch { /* Storage is optional. */ }
const filters = { search: '', priority: 'all', due: 'all' };
let editingTaskId = '';
let editingColumnId = '';
let movingTaskId = '';
let lastDialogTrigger = null;
let toastTimer;
let foreignChange = false;
let undoSnapshot = null;
let undoTimer;
let taskDetailId = '';
function notify(message, allowUndo = false) {
  clearTimeout(toastTimer); $('#toast-message').textContent = message; $('#toast').hidden = false;
  $('#undo-button').hidden = !allowUndo;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, allowUndo ? 10000 : 4500);
}
function warning(message) {
  $('#storage-warning').hidden = false; $('#storage-warning-text').textContent = message;
  $('#export-raw').hidden = rawRecoveryData === null;
}
function render() {
  const board = $('#board');
  const horizontalScroll = board.scrollLeft;
  const columnScroll = new Map([...board.querySelectorAll('.column')].map(column => [column.dataset.columnId, column.querySelector('.task-list').scrollTop]));
  renderBoard(state, filters, view);
  board.scrollLeft = horizontalScroll;
  board.querySelectorAll('.column').forEach(column => { column.querySelector('.task-list').scrollTop = columnScroll.get(column.dataset.columnId) || 0; });
}
function restoreCardFocus(taskId, action = 'edit-task') {
  const card = [...$('#board').querySelectorAll('[data-task-id]')].find(node => node.dataset.taskId === taskId);
  const preferred = card?.querySelector(`[data-action="${action}"]`);
  const target = preferred && !preferred.disabled ? preferred : card?.querySelector('[data-action="task-detail"]');
  (target || $('#board')).focus({ preventScroll: true });
}
function commit(mutator, message = 'Đã cập nhật bảng.', allowUndo = false) {
  // Tab khác đang thay đổi: không ghi đè âm thầm. Người dùng xuất bản sao rồi tải lại.
  if (foreignChange) { notify('Dữ liệu đã đổi ở tab khác. Xuất JSON bảng này rồi tải lại trước khi sửa tiếp.'); return false; }
  const next = structuredClone(state);
  mutator(next);
  if (!validateBoard(next)) throw new Error('Dữ liệu cập nhật không hợp lệ.');
  clearTimeout(undoTimer);
  undoSnapshot = allowUndo ? structuredClone(state) : null;
  if (allowUndo) undoTimer = setTimeout(() => { undoSnapshot = null; $('#undo-button').hidden = true; }, 10000);
  state = next;
  const saved = persistBoard(state, storage);
  $('#save-status').textContent = saved ? '✓ Đã lưu trên máy' : '⚠ Chưa lưu được';
  $('#save-status').classList.toggle('failed', !saved);
  if (!saved) warning('Không lưu được dữ liệu: bộ nhớ có thể đầy hoặc bị chặn. Hãy xuất JSON ngay; tải lại trang có thể làm mất thay đổi chưa lưu.');
  render(); notify(saved ? message : `${message} Chưa lưu được — hãy xuất JSON.`, allowUndo);
  return true;
}
function openDialog(id) {
  lastDialogTrigger = document.activeElement;
  $(id).showModal();
  $(id).querySelector('input:not([type="checkbox"]), select, button')?.focus();
}
function closeDialog(dialog) { dialog.close(); }
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('close', () => {
    if (document.querySelector('dialog[open]')) return;
    if (lastDialogTrigger?.isConnected) lastDialogTrigger.focus({ preventScroll: true });
    else $('#board').focus({ preventScroll: true });
  });
}
function openTaskMenu(taskId, button) {
  const found = findTask(state, taskId); if (!found) return;
  fillTaskMenu(found);
  const dialog = $('#task-menu-dialog');
  dialog.dataset.menuTaskId = taskId;
  const anchor = button.getBoundingClientRect();
  openDialog('#task-menu-dialog');
  const bounds = dialog.getBoundingClientRect();
  dialog.style.left = `${Math.max(12, Math.min(anchor.right - bounds.width, window.innerWidth - bounds.width - 12))}px`;
  dialog.style.top = `${Math.max(12, Math.min(anchor.bottom + 6, window.innerHeight - bounds.height - 12))}px`;
}
function openTaskDetail(taskId) {
  const found = findTask(state, taskId); if (!found) return;
  taskDetailId = taskId;
  $('#detail-title').textContent = found.task.title;
  $('#detail-description').textContent = found.task.description || 'Chưa có mô tả cho công việc này.';
  $('#detail-column').textContent = found.column.title;
  $('#detail-priority').textContent = { high: 'Ưu tiên cao', medium: 'Ưu tiên vừa', low: 'Ưu tiên thấp' }[found.task.priority];
  $('#detail-priority').className = `priority priority-${found.task.priority}`;
  $('#detail-date').textContent = found.task.dueDate ? found.task.dueDate.split('-').reverse().join('/') : 'Chưa đặt hạn';
  $('#detail-tags').textContent = found.task.tags.length ? found.task.tags.join(', ') : 'Chưa có nhãn';
  openDialog('#task-detail-dialog');
}
async function confirmAction(message, label = 'Xác nhận') {
  $('#confirm-message').textContent = message; $('#confirm-button').textContent = label;
  const dialog = $('#confirm-dialog');
  lastDialogTrigger = document.activeElement;
  dialog.returnValue = 'cancel'; dialog.showModal();
  return new Promise(resolve => dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true }));
}
function openTask(columnId, taskId = '') {
  if (!state.columns.length) { notify('Hãy tạo cột đầu tiên trước khi thêm công việc.'); openColumn(); return; }
  $('#task-form').reset(); $('#task-error').textContent = '';
  editingTaskId = taskId;
  const found = taskId ? findTask(state, taskId) : null;
  fillColumnSelect($('#task-column'), state.columns, found?.column.id || columnId || state.columns[0].id);
  $('#task-dialog-title').textContent = found ? 'Sửa công việc' : 'Tạo công việc';
  if (found) {
    $('#task-title').value = found.task.title; $('#task-description').value = found.task.description;
    $('#task-priority').value = found.task.priority; $('#task-date').value = found.task.dueDate;
    $('#task-tags').value = found.task.tags.join(', ');
  }
  openDialog('#task-dialog'); $('#task-title').focus();
}
function openColumn(columnId = '') {
  $('#column-form').reset(); $('#column-error').textContent = ''; editingColumnId = columnId;
  const column = state.columns.find(item => item.id === columnId);
  $('#column-dialog-title').textContent = column ? 'Thiết lập cột' : 'Thêm cột mới';
  if (column) { $('#column-title').value = column.title; $('#column-done').checked = column.isDone; }
  openDialog('#column-dialog'); $('#column-title').focus();
}
function download(content, name, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportBoard() { download(JSON.stringify(state, null, 2), 'kanban-studio-backup.json'); notify('Đã xuất bản sao JSON.'); }
const actions = {
  complete: ({ taskId }) => {
    const targets = state.columns.filter(c => c.isDone);
    if (targets.length !== 1 || findTask(state, taskId)?.column.isDone) return;
    if (commit(next => moveTask(next, taskId, targets[0].id), 'Đã hoàn thành công việc.', true)) {
      $('#undo-button').focus({ preventScroll: true });
    }
  },
  'task-actions': ({ taskId, button }) => openTaskMenu(taskId, button),
  'task-detail': ({ taskId }) => openTaskDetail(taskId),
  'detail-edit': () => { $('#task-detail-dialog').close(); openTask('', taskDetailId); },
  undo: () => {
    if (!undoSnapshot) { notify('Thời gian hoàn tác đã hết.'); return; }
    const previous = undoSnapshot;
    if (commit(next => { next.columns = previous.columns; next.version = previous.version; }, 'Đã hoàn tác thay đổi.')) $('#board').focus();
  },
  'new-task': ({ columnId }) => openTask(columnId),
  'edit-task': ({ taskId }) => openTask('', taskId),
  'new-column': () => openColumn(),
  'edit-column': ({ columnId }) => openColumn(columnId),
  'delete-column': async ({ columnId }) => {
    const column = state.columns.find(item => item.id === columnId);
    if (column && await confirmAction(`Xóa cột “${column.title}” và toàn bộ ${column.tasks.length} công việc trong cột này?`, 'Xóa cột')) { commit(next => removeColumn(next, columnId), 'Đã xóa cột.', true); $('#board').focus(); }
  },
  'clear-column': async ({ columnId }) => {
    const column = state.columns.find(item => item.id === columnId);
    if (column && await confirmAction(`Xóa toàn bộ ${column.tasks.length} công việc trong cột “${column.title}”, kể cả công việc đang bị bộ lọc ẩn?`, 'Xóa toàn bộ')) { commit(next => clearColumn(next, columnId), 'Đã xóa sạch công việc trong cột.', true); $('#board').focus(); }
  },
  'delete-task': async ({ taskId }) => {
    const found = findTask(state, taskId);
    if (found && await confirmAction(`Xóa công việc “${found.task.title}”?`, 'Xóa công việc')) { commit(next => removeTask(next, taskId), 'Đã xóa công việc.', true); $('#board').focus(); }
  },
  'move-task': ({ taskId }) => {
    const found = findTask(state, taskId); if (!found) return;
    movingTaskId = taskId; fillColumnSelect($('#move-column'), state.columns, found.column.id); openDialog('#move-dialog');
  },
  'task-up': ({ taskId }) => { commit(next => reorderTask(next, taskId, -1), 'Đã đưa công việc lên.'); restoreCardFocus(taskId, 'task-up'); },
  'task-down': ({ taskId }) => { commit(next => reorderTask(next, taskId, 1), 'Đã đưa công việc xuống.'); restoreCardFocus(taskId, 'task-down'); },
  'close-dialog': ({ button }) => closeDialog(button.closest('dialog')),
  'clear-filters': () => {
    applyQuickFilter('total'); $('#search').focus();
  },
  help: () => openDialog('#help-dialog'),
  export: exportBoard,
  'export-raw': () => { if (rawRecoveryData !== null) download(rawRecoveryData, 'kanban-original-recovery.txt', 'text/plain'); },
  import: () => $('#import-file').click(),
  sample: async () => {
    if (await confirmAction('Thay toàn bộ bảng hiện tại bằng bảng minh họa? Hãy xuất JSON trước nếu muốn giữ dữ liệu cũ.', 'Nạp bảng minh họa')) { commit(next => { next.columns = createSampleBoard().columns; next.version = VERSION; }, 'Đã nạp bảng minh họa.'); $('#board').focus(); }
  }
};
// Event delegation: chỉ một listener xử lý các nút được tạo động.
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const taskId = button.closest('[data-task-id]')?.dataset.taskId || button.closest('#task-menu-dialog')?.dataset.menuTaskId;
  const columnId = button.closest('[data-column-id]')?.dataset.columnId;
  if (button.closest('#task-menu-dialog')) $('#task-menu-dialog').close();
  try { await actions[button.dataset.action]?.({ button, taskId, columnId }); }
  catch (error) { notify(error.message); }
  if (button.closest('.tools-menu')) button.closest('details').open = false;
});
$('#task-menu-dialog').addEventListener('click', event => {
  if (event.target !== event.currentTarget) return;
  const bounds = event.currentTarget.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close();
});
window.addEventListener('resize', () => { if ($('#task-menu-dialog').open) $('#task-menu-dialog').close(); });
$('#task-form').addEventListener('submit', event => {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(event.currentTarget));
  try {
    let savedId;
    if (commit(next => { savedId = saveTask(next, values.columnId, values, editingTaskId); }, editingTaskId ? 'Đã cập nhật công việc.' : 'Đã tạo công việc.')) {
      $('#task-dialog').close(); restoreCardFocus(savedId);
    }
  } catch (error) { $('#task-error').textContent = error.message; }
});
$('#column-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const title = $('#column-title').value; const done = $('#column-done').checked;
    if (commit(next => editingColumnId ? updateColumn(next, editingColumnId, title, done) : addColumn(next, title, done), 'Đã lưu cột.')) { $('#column-dialog').close(); $('#board').focus(); }
  } catch (error) { $('#column-error').textContent = error.message; }
});
$('#move-form').addEventListener('submit', event => {
  event.preventDefault();
  try { if (commit(next => moveTask(next, movingTaskId, $('#move-column').value), 'Đã chuyển công việc.')) { $('#move-dialog').close(); restoreCardFocus(movingTaskId, 'move-task'); } }
  catch (error) { notify(error.message); }
});
document.querySelectorAll('[data-view]').forEach(button => {
  button.addEventListener('click', () => {
    if (view === button.dataset.view) return;
    view = button.dataset.view;
    try { localStorage.setItem('kanban.view', view); } catch { /* Session only. */ }
    render();
    $('#board').scrollTo(0, 0);
  });
});
function applyQuickFilter(key) {
  const due = key === 'total' ? 'all' : key === 'today' ? 'open-today' : key;
  $('#search').value = '';
  $('#priority-filter').value = 'all';
  $('#due-filter').value = due;
  Object.assign(filters, { search: '', priority: 'all', due });
  if (view !== 'agenda' && key !== 'total') {
    // Show all matches together, including those in off-screen columns.
    $('[data-view="agenda"]').click();
  } else render();
  $('#board').scrollTo(0, 0);
}
document.querySelectorAll('[data-quick]').forEach(button => {
  button.addEventListener('click', () => applyQuickFilter(button.dataset.quick));
});
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.repeat || event.isComposing ||
      document.querySelector('dialog[open]') || event.target.isContentEditable ||
      event.target.closest?.('input,textarea,select')) return;
  if (event.key === '/') {
    event.preventDefault();
    $('#search').focus();
    $('#search').select();
  }
  if (event.key.toLowerCase() === 'n') {
    event.preventDefault();
    $('.hero-actions [data-action="new-task"]').click();
  }
});
const updateSearch = debounce(() => { filters.search = $('#search').value; render(); });
$('#search').addEventListener('input', updateSearch);
$('#priority-filter').addEventListener('change', event => { filters.priority = event.target.value; render(); });
$('#due-filter').addEventListener('change', event => { filters.due = event.target.value; render(); });
$('#import-file').addEventListener('change', async event => {
  const file = event.target.files[0]; event.target.value = '';
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) { notify('Chỉ nhập file JSON tối đa 5 MB.'); return; }
  try {
    const imported = JSON.parse(await file.text());
    if (!validateBoard(imported)) throw new Error('File không đúng cấu trúc Kanban Studio phiên bản 1; kiểm tra ID trùng, ngày và độ dài dữ liệu.');
    const total = imported.columns.reduce((sum, column) => sum + column.tasks.length, 0);
    if (await confirmAction(`Thay bảng hiện tại bằng ${imported.columns.length} cột và ${total} công việc từ bản sao?`, 'Nhập dữ liệu')) commit(next => { next.columns = imported.columns; next.version = imported.version; }, 'Đã nhập dữ liệu.');
  } catch (error) { notify(`Không thể nhập: ${error.message}`); }
});
setupDragAndDrop($('#board'), (taskId, columnId, beforeId) => commit(next => moveTask(next, taskId, columnId, beforeId), 'Đã di chuyển công việc.'), notify);
window.addEventListener('storage', event => {
  if (event.key === STORAGE_KEY || event.key === null) {
    foreignChange = true;
    warning('Dữ liệu lưu đã thay đổi hoặc bị xóa ở tab khác. Để tránh ghi đè, bảng này tạm ngừng chỉnh sửa. Xuất JSON bảng hiện tại nếu cần, rồi tải lại trang.');
  }
});
// Cập nhật hạn quá ngày khi người dùng quay lại tab, không sửa/lưu state.
window.addEventListener('focus', render);
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
setupProfile({ storage, notify });
render();
if (loaded.warning) { warning(loaded.warning); $('#save-status').textContent = '⚠ Cần kiểm tra dữ liệu lưu'; }
else {
  const saved = persistBoard(state, storage);
  $('#save-status').textContent = saved ? '✓ Đã lưu trên máy' : '⚠ Chưa lưu được';
  if (!saved) warning('Trình duyệt không cho lưu dữ liệu. Hãy xuất JSON trước khi đóng trang.');
}

// Đóng menu cột và công cụ khi chuyển sang thao tác khác.
document.addEventListener('click', event => {
  document.querySelectorAll('.board-tools[open]').forEach(menu => {
    if (!menu.contains(event.target)) menu.open = false;
  });
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const menu = document.querySelector('.board-tools[open]');
  if (menu) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
