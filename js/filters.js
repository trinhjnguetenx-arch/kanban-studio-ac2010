import { normalizeText, todayString } from './state.js';
export function matchesFilters(task, column, filters, now = new Date()) {
  const search = normalizeText(filters.search || '');
  if (search && !normalizeText([task.title, ...task.tags, task.description].join(' ')).includes(search)) return false;
  if (filters.priority !== 'all' && task.priority !== filters.priority) return false;
  const today = todayString(now);
  const end = new Date(now); end.setDate(end.getDate() + 6);
  switch (filters.due) {
    case 'overdue': return Boolean(task.dueDate && task.dueDate < today && !column.isDone);
    case 'open-today': return !column.isDone && task.dueDate === today;
    case 'done': return column.isDone;
    case 'today': return task.dueDate === today;
    case 'week': return Boolean(task.dueDate && task.dueDate >= today && task.dueDate <= todayString(end));
    case 'none': return task.dueDate === '';
    default: return true;
  }
}
export function debounce(callback, delay = 180) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => callback(...args), delay); };
}

// Group a filtered snapshot without reordering the underlying Kanban columns.
export function groupByDeadline(entries, today = todayString()) {
  const groups = ['Quá hạn', 'Hôm nay', 'Sắp tới', 'Chưa đặt hạn', 'Đã hoàn thành']
    .map(title => ({ title, items: [] }));
  const rank = { high: 0, medium: 1, low: 2 };
  for (const entry of entries) {
    const date = entry.task.dueDate;
    const index = entry.column.isDone ? 4 : !date ? 3 : date < today ? 0 : date === today ? 1 : 2;
    groups[index].items.push(entry);
  }
  for (const { items } of groups) {
    items.sort(({ task: a }, { task: b }) =>
      (a.dueDate || 'z').localeCompare(b.dueDate || 'z') || rank[a.priority] - rank[b.priority]);
  }
  return groups.filter(group => group.items.length);
}
