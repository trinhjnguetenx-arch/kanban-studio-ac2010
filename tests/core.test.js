import test from 'node:test';
import assert from 'node:assert/strict';
import { createSampleBoard, validateBoard, addColumn, updateColumn, removeColumn, clearColumn, saveTask, removeTask, moveTask, reorderTask, findTask, isValidDate, parseTaskInput, todayString } from '../js/state.js';
import { matchesFilters } from '../js/filters.js';
import { loadBoard, persistBoard, STORAGE_KEY, BACKUP_KEY } from '../js/storage.js';
const empty = () => ({ version: 1, columns: [] });
function memoryStorage() { const values = new Map(); return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }; }
test('Bảng mẫu hợp lệ và tất cả ID duy nhất', () => { const board = createSampleBoard(); assert.ok(validateBoard(board)); assert.equal(board.columns.length, 4); });
test('CRUD cột, tên rỗng/trùng và cập nhật cột hoàn thành', () => {
  const board = empty(); addColumn(board, ' Đang làm '); assert.equal(board.columns[0].title, 'Đang làm');
  assert.throws(() => addColumn(board, '  ')); assert.throws(() => addColumn(board, 'dang lam'));
  updateColumn(board, board.columns[0].id, 'Xong', true); assert.equal(board.columns[0].isDone, true);
  removeColumn(board, board.columns[0].id); assert.equal(board.columns.length, 0);
});
test('CRUD task giữ nội dung HTML như văn bản, trim và nhãn không trùng', () => {
  const board = createSampleBoard(); const column = board.columns[0];
  const id = saveTask(board, column.id, { title: ' <script>alert(1)</script> ', tags: 'JS, JS, UI', priority: 'high' });
  assert.equal(findTask(board, id).task.title, '<script>alert(1)</script>'); assert.deepEqual(findTask(board, id).task.tags, ['JS', 'UI']);
  saveTask(board, board.columns[1].id, { title: 'Đã sửa', tags: '', priority: 'low', dueDate: '2028-02-29' }, id);
  assert.equal(findTask(board, id).column.id, board.columns[1].id); assert.equal(findTask(board, id).task.title, 'Đã sửa');
  removeTask(board, id); assert.equal(findTask(board, id), null);
});
test('Chặn task rỗng, nhãn quá dài, ngày không tồn tại và sai priority', () => {
  for (const input of [{ title: ' ' }, { title: 'a', priority: 'urgent' }, { title: 'a', dueDate: '2026-02-30' }, { title: 'a', tags: 'x'.repeat(25) }]) assert.throws(() => parseTaskInput(input));
  assert.equal(isValidDate('2028-02-29'), true); assert.equal(isValidDate('2026-02-29'), false); assert.equal(isValidDate('1899-12-31'), false);
});
test('Kéo vào cột rỗng, đổi thứ tự và vị trí không hợp lệ không làm mất task', () => {
  const board = createSampleBoard(); addColumn(board, 'Rỗng');
  const first = board.columns[0].tasks[0].id; const target = board.columns.at(-1);
  moveTask(board, first, target.id); assert.equal(target.tasks[0].id, first);
  const second = board.columns[0].tasks[0].id; moveTask(board, second, target.id, first);
  assert.deepEqual(target.tasks.map(t => t.id), [second, first]);
  moveTask(board, first, target.id, second); assert.deepEqual(target.tasks.map(t => t.id), [first, second]);
  const before = JSON.stringify(board); assert.throws(() => moveTask(board, first, target.id, 'missing')); assert.equal(JSON.stringify(board), before);
  moveTask(board, first, target.id, first); assert.equal(target.tasks[0].id, first);
  reorderTask(board, first, 1); assert.equal(target.tasks[1].id, first);
  clearColumn(board, target.id); assert.equal(target.tasks.length, 0);
});
test('Tìm bỏ dấu và kết hợp cả ưu tiên + hạn; cột done không quá hạn', () => {
  const task = { title: 'Thiết kế giao diện', tags: ['Nhóm'], priority: 'high', dueDate: '2026-12-10' };
  const now = new Date(2026, 11, 10, 12);
  assert.ok(matchesFilters(task, { isDone: false }, { search: 'thiet ke', priority: 'high', due: 'today' }, now));
  assert.equal(matchesFilters(task, { isDone: false }, { search: 'nhom', priority: 'low', due: 'today' }, now), false);
  const overdue = { ...task, dueDate: '2026-12-09' };
  assert.equal(matchesFilters(overdue, { isDone: true }, { search: '', priority: 'all', due: 'overdue' }, now), false);
  assert.equal(matchesFilters({ ...task, dueDate: '2026-12-16' }, {}, { search: '', priority: 'all', due: 'week' }, now), true);
  assert.equal(matchesFilters({ ...task, dueDate: '2026-12-17' }, {}, { search: '', priority: 'all', due: 'week' }, now), false);
});
test('Lưu/đọc chính xác cả sau di chuyển và lưu bảng rỗng', () => {
  const storage = memoryStorage(); const board = createSampleBoard();
  moveTask(board, board.columns[0].tasks[0].id, board.columns[3].id);
  assert.ok(persistBoard(board, storage)); assert.deepEqual(loadBoard(storage).state, board);
  persistBoard(empty(), storage); assert.deepEqual(loadBoard(storage).state.columns, []);
});
test('Phục hồi JSON hỏng, giữ raw và fallback về bảng rỗng khi không có bản sao', () => {
  const storage = memoryStorage(); const good = createSampleBoard(); persistBoard(good, storage);
  storage.setItem(STORAGE_KEY, '{bad'); const result = loadBoard(storage);
  assert.deepEqual(result.state, good); assert.equal(result.raw, '{bad'); assert.ok(result.warning);
  storage.setItem(BACKUP_KEY, '{}'); assert.deepEqual(loadBoard(storage).state.columns, []); assert.equal(storage.getItem(STORAGE_KEY), '{bad');
});
test('Storage bị chặn hoặc đầy không làm ứng dụng crash', () => {
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('quota'); } };
  assert.ok(loadBoard(blocked).warning); assert.equal(persistBoard(createSampleBoard(), blocked), false);
});
test('Schema chặn ID trùng và version không hỗ trợ', () => {
  const board = createSampleBoard(); board.columns[1].tasks[0].id = board.columns[0].tasks[0].id;
  assert.equal(validateBoard(board), false); assert.equal(validateBoard({ version: 2, columns: [] }), false);
});
test('Ngày địa phương không bị lệch do chuyển UTC', () => { assert.equal(todayString(new Date(2026, 11, 10, 0, 5)), '2026-12-10'); });
