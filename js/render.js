import { todayString } from './state.js';
import { matchesFilters, groupByDeadline } from './filters.js';
const priorityNames = { low: 'Ưu tiên thấp', medium: 'Ưu tiên vừa', high: 'Ưu tiên cao' };
function element(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text; // Không dùng innerHTML với dữ liệu người dùng.
  return node;
}
function actionButton(action, text, className, label, data = {}) {
  const button = element('button', className, text);
  button.type = 'button'; button.dataset.action = action;
  button.setAttribute('aria-label', label || text); button.title = label || text;
  Object.assign(button.dataset, data);
  return button;
}
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.classList.add('icon'); svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `assets/icons.svg#${name}`);
  svg.appendChild(use);
  return svg;
}
function editButton(task) {
  return actionButton('edit-task', 'Sửa', 'quick-edit', `Sửa ${task.title}`);
}
function taskCard(task, column, canComplete) {
  const card = element('article', 'task-card');
  card.dataset.priority = task.priority;
  card.dataset.taskId = task.id; card.draggable = true;
  card.setAttribute('aria-label', `Công việc: ${task.title}`);
  const tags = element('div', 'card-top');
  const labels = element('div', 'card-labels');
  task.tags.forEach(tag => labels.appendChild(element('span', 'tag', tag)));
  if (!task.tags.length) labels.appendChild(element('span', 'task-type', 'CÔNG VIỆC'));
  const menu = actionButton('task-actions', '⋯', 'card-menu-button', `Thao tác: ${task.title}`);
  menu.setAttribute('aria-haspopup', 'dialog'); menu.draggable = false;
  if (canComplete && !column.isDone) {
    const complete = actionButton('complete', '', 'complete-task', `Hoàn thành: ${task.title}`);
    complete.append(icon('check'));
    tags.append(complete);
  }
  tags.append(labels, editButton(task), menu); card.appendChild(tags);
  const heading = element('h3');
  const titleButton = actionButton('task-detail', task.title, 'task-title-button', `Xem chi tiết ${task.title}`);
  titleButton.draggable = false; heading.appendChild(titleButton); card.appendChild(heading);
  if (task.description) card.appendChild(element('p', 'task-description', task.description));
  const meta = element('div', 'card-meta');
  meta.appendChild(element('span', `priority priority-${task.priority}`, priorityNames[task.priority]));
  const overdue = Boolean(task.dueDate && task.dueDate < todayString() && !column.isDone);
  card.classList.toggle('task-overdue', overdue);
  const fullDate = task.dueDate ? task.dueDate.split('-').reverse().join('/') : 'Chưa đặt hạn';
  const dateText = task.dueDate && task.dueDate.startsWith(String(new Date().getFullYear())) ? fullDate.slice(0, 5) : fullDate;
  const date = element(task.dueDate ? 'time' : 'span', `task-date${overdue ? ' overdue' : ''}`);
  if (task.dueDate) date.dateTime = task.dueDate;
  date.setAttribute('aria-label', `${overdue ? 'Quá hạn. ' : ''}Hạn hoàn thành: ${fullDate}`);
  date.title = fullDate;
  date.append(icon('calendar'), element('span', '', `${overdue ? 'Quá hạn · ' : ''}${dateText}`));
  meta.appendChild(date); card.appendChild(meta);
  return card;
}
export function fillTaskMenu(found) {
  const list = document.querySelector('#task-menu-actions');
  const { task, column, index } = found;
  list.replaceChildren();
  list.append(actionButton('task-detail', 'Xem chi tiết', '', `Xem chi tiết ${task.title}`), actionButton('edit-task', 'Sửa công việc', '', `Sửa ${task.title}`), actionButton('move-task', 'Chuyển sang cột khác', '', `Chuyển ${task.title}`));
  const up = actionButton('task-up', 'Đưa lên một vị trí', '', `Đưa ${task.title} lên một vị trí`); up.disabled = index === 0;
  const down = actionButton('task-down', 'Đưa xuống một vị trí', '', `Đưa ${task.title} xuống một vị trí`); down.disabled = index === column.tasks.length - 1;
  list.append(up, down, actionButton('delete-task', 'Xóa công việc', 'delete-task', `Xóa ${task.title}`));
}
function renderAgenda(fragment, entries, hasTasks) {
  for (const { title, items } of groupByDeadline(entries)) {
    const group = element('section', 'deadline-group');
    const heading = element('h2', '', title);
    heading.append(element('span', 'column-count', String(items.length)));
    group.append(heading);
    for (const { task, column } of items) {
      const row = element('article', 'deadline-row');
      row.dataset.taskId = task.id;
      row.dataset.columnId = column.id;
      const date = element(task.dueDate ? 'time' : 'span', 'deadline-date',
        task.dueDate ? task.dueDate.split('-').reverse().join('/') : '—');
      if (task.dueDate) date.dateTime = task.dueDate;
      if (!column.isDone && task.dueDate && task.dueDate < todayString()) date.classList.add('late');
      const menu = actionButton('task-actions', '⋯', 'card-menu-button', `Thao tác: ${task.title}`);
      menu.setAttribute('aria-haspopup', 'dialog');
      row.append(date, actionButton('task-detail', task.title, 'task-title-button'),
        element('span', 'deadline-column', column.title),
        element('span', `priority priority-${task.priority}`, priorityNames[task.priority]), editButton(task), menu);
      group.append(row);
    }
    fragment.append(group);
  }
  if (!entries.length) {
    const empty = element('div', 'empty-board');
    empty.append(element('h2', '', hasTasks ? 'Không có việc khớp bộ lọc' : 'Chưa có công việc'),
      hasTasks ? actionButton('clear-filters', 'Xóa bộ lọc', 'button secondary')
        : actionButton('new-task', 'Tạo công việc', 'button primary'));
    fragment.append(empty);
  }
}

export function renderBoard(state, filters, view) {
  const board = document.querySelector('#board');
  const fragment = document.createDocumentFragment();
  const agenda = view === 'agenda';
  board.classList.toggle('agenda', agenda);
  board.setAttribute('aria-label', agenda ? 'Công việc theo hạn' : 'Bảng Kanban');
  document.querySelectorAll('[data-view]').forEach(button =>
    button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  document.querySelector('.board-footer span').textContent = agenda
    ? 'Bấm tên công việc để xem chi tiết · Dùng menu ⋯ để chuyển cột.'
    : 'Kéo thả để sắp xếp · Bấm tiêu đề để xem chi tiết · Menu ⋯ có các thao tác bằng bàn phím.';
  const canComplete = state.columns.filter(c => c.isDone).length === 1;
  const entries = [];
  let visibleCount = 0;
  state.columns.forEach(column => {
    const visibleTasks = column.tasks.filter(task => matchesFilters(task, column, filters));
    visibleCount += visibleTasks.length;
    if (agenda) {
      visibleTasks.forEach(task => entries.push({ task, column }));
      return;
    }
    const section = element('section', `column${column.isDone ? ' is-done' : ''}`);
    section.dataset.columnId = column.id;
    const headingId = `heading-${column.id}`;
    section.setAttribute('aria-labelledby', headingId);
    const header = element('header', 'column-header');
    const dot = element('span', 'column-dot'); dot.setAttribute('aria-hidden', 'true');
    const title = element('h2', '', column.title); title.id = headingId;
    const count = element('span', 'column-count', String(visibleTasks.length));
    count.setAttribute('aria-label', `${visibleTasks.length} công việc hiển thị trên ${column.tasks.length}`);
    const actions = element('details', 'board-tools');
    const toggle = element('summary', 'icon-button', '⋯');
    toggle.setAttribute('aria-label', `Tùy chọn cột ${column.title}`);
    const options = element('div', 'tools-menu');
    options.append(actionButton('edit-column', 'Thiết lập cột', ''),
      actionButton('delete-column', 'Xóa cột', ''));
    if (column.tasks.length) options.append(actionButton('clear-column', 'Xóa tất cả việc trong cột', ''));
    actions.append(toggle, options);
    const add = actionButton('new-task', '+', 'icon-button add-here', `Thêm công việc vào ${column.title}`);
    header.append(dot, title, count, add, actions);
    const list = element('div', 'task-list');
    list.tabIndex = 0;
    list.setAttribute('role', 'region');
    list.setAttribute('aria-label', `Danh sách công việc trong cột ${column.title}`);
    visibleTasks.forEach(task => list.appendChild(taskCard(task, column, canComplete)));
    if (!visibleTasks.length) {
      const empty = element('div', 'empty-column');
      const art = element('span', 'empty-art'); art.setAttribute('aria-hidden', 'true');
      art.append(icon(column.tasks.length ? 'search' : 'sparkle'));
      empty.append(art, element('p', '', column.tasks.length ? 'Không có việc khớp bộ lọc' : 'Chỗ cho ý tưởng tiếp theo'), element('small', '', column.tasks.length ? 'Thử đổi từ khóa hoặc bộ lọc.' : 'Thêm công việc hoặc thả thẻ vào đây.'));
      list.appendChild(empty);
    }
    section.append(header, list);
    fragment.appendChild(section);
  });
  if (!state.columns.length) {
    const empty = element('div', 'empty-board');
    empty.append(element('h2', '', 'Bắt đầu với một cột mới'), element('p', '', 'Tạo cột đầu tiên để sắp xếp ý tưởng và công việc của bạn.'), actionButton('new-column', '＋ Tạo cột đầu tiên', 'button primary'));
    fragment.appendChild(empty);
  }
  const allTasks = state.columns.flatMap(column => column.tasks);
  if (agenda && state.columns.length) renderAgenda(fragment, entries, allTasks.length > 0);
  board.replaceChildren(fragment);
  const doneCount = state.columns.filter(column => column.isDone).reduce((sum, c) => sum + c.tasks.length, 0);
  const overdueCount = state.columns.filter(column => !column.isDone).flatMap(column => column.tasks).filter(task => task.dueDate && task.dueDate < todayString()).length;
  const percent = allTasks.length ? Math.round(doneCount / allTasks.length * 100) : 0;
  const today = todayString();
  document.querySelector('#date-caption').textContent = new Date().toLocaleDateString('vi-VN',
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  document.querySelector('#today-count').textContent = state.columns.filter(c => !c.isDone)
    .flatMap(c => c.tasks).filter(task => task.dueDate === today).length;
  const quick = { all: 'total', 'open-today': 'today', overdue: 'overdue', done: 'done' };
  document.querySelectorAll('[data-quick]').forEach(button => {
    const active = !filters.search && filters.priority === 'all' && quick[filters.due] === button.dataset.quick;
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelector('#total-count').textContent = allTasks.length;
  document.querySelector('#done-count').textContent = doneCount;
  document.querySelector('#overdue-count').textContent = overdueCount;
  document.querySelector('#progress-text').textContent = `${percent}%`;
  document.querySelector('#progress').value = percent;
  document.querySelector('#filter-summary').textContent = `Hiển thị ${visibleCount} / ${allTasks.length} công việc${visibleCount === 0 && allTasks.length ? ' — thử thay đổi từ khóa hoặc bộ lọc.' : ''}`;
  document.querySelector('#column-summary').textContent = `${state.columns.length} cột · ${allTasks.length} công việc`;
  document.querySelector('#clear-filters').hidden = !filters.search && filters.priority === 'all' && filters.due === 'all';
}
export function fillColumnSelect(select, columns, selectedId = '') {
  select.replaceChildren();
  for (const column of columns) {
    const option = element('option', '', column.title);
    option.value = column.id; option.selected = column.id === selectedId;
    select.appendChild(option);
  }
}
