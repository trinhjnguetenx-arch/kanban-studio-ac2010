// Dữ liệu là nguồn sự thật duy nhất. Module này không thao tác DOM/storage.
export const VERSION = 1;
export const PRIORITIES = ['low', 'medium', 'high'];
export function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}
export function todayString(date = new Date()) {
  const year = date.getFullYear();
  return `${year}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function isValidDate(value) {
  if (value === '') return true;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1900) return false;
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}
export function normalizeText(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
}
export function validateBoard(data) {
  if (!data || data.version !== VERSION || !Array.isArray(data.columns) || data.columns.length > 50) return false;
  const ids = new Set();
  const columnNames = new Set();
  let totalTasks = 0;
  const uniqueId = id => typeof id === 'string' && id.length > 0 && id.length <= 100 && !ids.has(id) && Boolean(ids.add(id));
  for (const column of data.columns) {
    if (!column || !uniqueId(column.id) || typeof column.title !== 'string' || !column.title.trim() || column.title.length > 40 || typeof column.isDone !== 'boolean' || !Array.isArray(column.tasks)) return false;
    const normalizedName = normalizeText(column.title);
    if (columnNames.has(normalizedName)) return false;
    columnNames.add(normalizedName);
    totalTasks += column.tasks.length;
    if (totalTasks > 5000) return false;
    for (const task of column.tasks) {
      if (!task || !uniqueId(task.id) || typeof task.title !== 'string' || !task.title.trim() || task.title.length > 120 || typeof task.description !== 'string' || task.description.length > 4000 || !PRIORITIES.includes(task.priority) || typeof task.dueDate !== 'string' || !isValidDate(task.dueDate) || !Array.isArray(task.tags) || task.tags.length > 5 || task.tags.some(tag => typeof tag !== 'string' || !tag.trim() || tag.length > 24)) return false;
    }
  }
  return true;
}
export function findTask(state, taskId) {
  for (const column of state.columns) {
    const index = column.tasks.findIndex(task => task.id === taskId);
    if (index !== -1) return { column, index, task: column.tasks[index] };
  }
  return null;
}
export function validateColumnTitle(state, title, exceptId = '') {
  if (!title.trim() || title.trim().length > 40) throw new Error('Tên cột phải có từ 1 đến 40 ký tự.');
  if (state.columns.some(c => c.id !== exceptId && normalizeText(c.title) === normalizeText(title))) throw new Error('Tên cột đã tồn tại. Hãy chọn tên khác.');
}
export function addColumn(state, title, isDone = false) {
  validateColumnTitle(state, title);
  if (state.columns.length >= 50) throw new Error('Bảng hỗ trợ tối đa 50 cột.');
  state.columns.push({ id: createId(), title: title.trim(), isDone: Boolean(isDone), tasks: [] });
}
export function updateColumn(state, id, title, isDone) {
  validateColumnTitle(state, title, id);
  const column = state.columns.find(c => c.id === id);
  if (!column) throw new Error('Cột không còn tồn tại.');
  Object.assign(column, { title: title.trim(), isDone: Boolean(isDone) });
}
export function removeColumn(state, id) { state.columns = state.columns.filter(column => column.id !== id); }
export function clearColumn(state, id) {
  const column = state.columns.find(c => c.id === id);
  if (!column) throw new Error('Cột không còn tồn tại.');
  column.tasks = [];
}
export function parseTaskInput(input) {
  const title = String(input.title ?? '').trim();
  const description = String(input.description ?? '').trim();
  const priority = String(input.priority ?? 'medium');
  const dueDate = String(input.dueDate ?? '');
  const rawTags = String(input.tags ?? '').split(',').map(tag => tag.trim()).filter(Boolean);
  const tags = [...new Set(rawTags)];
  if (!title || title.length > 120) throw new Error('Tiêu đề phải có từ 1 đến 120 ký tự, không chỉ chứa khoảng trắng.');
  if (description.length > 4000) throw new Error('Mô tả không được quá 4.000 ký tự.');
  if (!PRIORITIES.includes(priority)) throw new Error('Mức ưu tiên không hợp lệ.');
  if (!isValidDate(dueDate)) throw new Error('Ngày không hợp lệ; hãy chọn ngày từ năm 1900 đến 9999.');
  if (tags.length > 5 || tags.some(tag => tag.length > 24)) throw new Error('Dùng tối đa 5 nhãn, mỗi nhãn không quá 24 ký tự.');
  return { title, description, priority, dueDate, tags };
}
export function saveTask(state, columnId, input, taskId = '') {
  const column = state.columns.find(c => c.id === columnId);
  if (!column) throw new Error('Hãy tạo hoặc chọn một cột trước.');
  const data = parseTaskInput(input);
  if (taskId) {
    const found = findTask(state, taskId);
    if (!found) throw new Error('Công việc không còn tồn tại.');
    Object.assign(found.task, data);
    if (found.column.id !== columnId) moveTask(state, taskId, columnId);
    return taskId;
  }
  if (state.columns.reduce((sum, c) => sum + c.tasks.length, 0) >= 5000) throw new Error('Bảng hỗ trợ tối đa 5.000 công việc.');
  const id = createId();
  column.tasks.push({ id, ...data });
  return id;
}
export function removeTask(state, taskId) {
  const found = findTask(state, taskId);
  if (found) found.column.tasks.splice(found.index, 1);
}
export function moveTask(state, taskId, targetColumnId, beforeTaskId = null) {
  const found = findTask(state, taskId);
  const target = state.columns.find(column => column.id === targetColumnId);
  if (!found || !target) throw new Error('Không tìm thấy công việc hoặc cột đích.');
  if (taskId === beforeTaskId) return;
  if (beforeTaskId && !target.tasks.some(task => task.id === beforeTaskId)) throw new Error('Vị trí thả không hợp lệ.');
  // Xóa trước rồi tìm vị trí mới để tránh sai chỉ số khi đổi thứ tự trong cùng cột.
  const [task] = found.column.tasks.splice(found.index, 1);
  const insertionIndex = beforeTaskId ? target.tasks.findIndex(item => item.id === beforeTaskId) : target.tasks.length;
  target.tasks.splice(insertionIndex, 0, task);
}
export function reorderTask(state, taskId, direction) {
  const found = findTask(state, taskId);
  if (!found) return;
  const targetIndex = found.index + direction;
  if (targetIndex < 0 || targetIndex >= found.column.tasks.length) return;
  const [task] = found.column.tasks.splice(found.index, 1);
  found.column.tasks.splice(targetIndex, 0, task);
}
export function createSampleBoard() {
  const offsetDate = days => { const date = new Date(); date.setDate(date.getDate() + days); return todayString(date); };
  const task = (title, description, priority, days, tags) => ({ id: createId(), title, description, priority, dueDate: days === null ? '' : offsetDate(days), tags });
  return { version: VERSION, columns: [
    { id: createId(), title: 'Ý tưởng', isDone: false, tasks: [task('Phác thảo hành trình người dùng', 'Liệt kê các thao tác chính khi tạo và quản lý công việc.', 'medium', 3, ['Thiết kế']), task('Nghiên cứu giao diện Kanban', 'Ghi lại những bố cục giúp nhóm theo dõi công việc dễ hơn.', 'low', null, ['Ý tưởng', 'UX'])] },
    { id: createId(), title: 'Đang thực hiện', isDone: false, tasks: [task('Xây dựng chức năng kéo thả', 'Di chuyển thẻ giữa các cột và làm nổi bật vị trí thả.', 'high', 0, ['JavaScript']), task('Thiết kế giao diện responsive', 'Đảm bảo bảng dễ sử dụng trên cả điện thoại và laptop.', 'medium', 2, ['HTML/CSS', 'UI']), task('Viết nội dung báo cáo', 'Mô tả chức năng, cấu trúc dữ liệu và phân công công việc.', 'high', -1, ['Tài liệu'])] },
    { id: createId(), title: 'Đang kiểm tra', isDone: false, tasks: [task('Kiểm thử lưu dữ liệu', 'Thêm task, tải lại trang và kiểm tra dữ liệu được giữ nguyên.', 'high', 1, ['Kiểm thử']), task('Rà soát tìm kiếm và bộ lọc', 'Kết hợp từ khóa, ưu tiên và hạn hoàn thành để kiểm tra kết quả.', 'medium', 4, ['Kiểm thử', 'JavaScript'])] },
    { id: createId(), title: 'Hoàn thành', isDone: true, tasks: [task('Thống nhất cấu trúc dự án', 'Tách module dữ liệu, giao diện và lưu trữ để dễ phối hợp.', 'low', -2, ['Nhóm']), task('Dựng khung HTML và CSS', 'Hoàn thiện bố cục ban đầu cho bảng công việc.', 'medium', -1, ['HTML/CSS'])] }
  ] };
}
