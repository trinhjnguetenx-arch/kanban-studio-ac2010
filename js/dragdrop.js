// Listener chỉ gắn một lần lên board: render lại card không làm mất/gắn trùng sự kiện.
export function setupDragAndDrop(board, onMove, onError) {
  let draggedId = null;
  function clearHighlight() {
    board.querySelectorAll('.is-drop-target,.drop-before').forEach(node => node.classList.remove('is-drop-target', 'drop-before'));
  }
  board.addEventListener('dragstart', event => {
    const card = event.target.closest('.task-card');
    if (!card || !event.dataTransfer) return;
    draggedId = card.dataset.taskId;
    event.dataTransfer.setData('text/plain', draggedId);
    event.dataTransfer.effectAllowed = 'move';
    card.classList.add('is-dragging');
  });
  board.addEventListener('dragenter', event => {
    if (!draggedId) return;
    const column = event.target.closest('.column');
    if (column) column.classList.add('is-drop-target');
  });
  board.addEventListener('dragover', event => {
    const column = event.target.closest('.column');
    if (!column || !draggedId) return;
    event.preventDefault(); // Trình duyệt mặc định không cho thả. Phải cho phép ở dragover.
    event.dataTransfer.dropEffect = 'move';
    clearHighlight(); column.classList.add('is-drop-target');
    const card = event.target.closest('.task-card');
    if (card && card.dataset.taskId !== draggedId) card.classList.add('drop-before');
    const bounds = board.getBoundingClientRect();
    if (event.clientX > bounds.right - 55) board.scrollLeft += 20;
    if (event.clientX < bounds.left + 55) board.scrollLeft -= 20;
  });
  board.addEventListener('dragleave', event => {
    const column = event.target.closest('.column');
    if (column && !column.contains(event.relatedTarget)) column.classList.remove('is-drop-target');
  });
  board.addEventListener('drop', event => {
    const column = event.target.closest('.column');
    if (!column || !draggedId) return;
    event.preventDefault();
    const card = event.target.closest('.task-card');
    const taskId = event.dataTransfer.getData('text/plain');
    if (taskId === draggedId) {
      try { onMove(taskId, column.dataset.columnId, card?.dataset.taskId || null); }
      catch (error) { onError(error.message); }
    }
    draggedId = null; clearHighlight();
  });
  board.addEventListener('dragend', () => {
    draggedId = null; clearHighlight();
    board.querySelectorAll('.is-dragging').forEach(card => card.classList.remove('is-dragging'));
  });
}
