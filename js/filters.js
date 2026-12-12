import { normalizeText, todayString } from './state.js';
export function matchesFilters(task, column, filters, now = new Date()) {
  const search = normalizeText(filters.search || '');
  if (search && !normalizeText([task.title, ...task.tags].join(' ')).includes(search)) return false;
  if (filters.priority !== 'all' && task.priority !== filters.priority) return false;
  const today = todayString(now);
  const end = new Date(now); end.setDate(end.getDate() + 6);
  switch (filters.due) {
    case 'overdue': return Boolean(task.dueDate && task.dueDate < today && !column.isDone);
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
