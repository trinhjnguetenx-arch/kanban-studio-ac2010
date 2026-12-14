import { validateBoard, createSampleBoard } from './state.js';
export const STORAGE_KEY = 'kanban-studio:board:v1';
export const BACKUP_KEY = 'kanban-studio:last-good:v1';
export function loadBoard(storage = globalThis.localStorage) {
  let raw = null;
  try {
    raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return { state: createSampleBoard(), warning: '', raw: null };
    const data = JSON.parse(raw);
    if (!validateBoard(data)) throw new Error('Dữ liệu không đúng cấu trúc hoặc phiên bản.');
    return { state: data, warning: '', raw: null };
  } catch {
    try {
      const backup = JSON.parse(storage.getItem(BACKUP_KEY));
      if (validateBoard(backup)) return { state: backup, warning: 'Bản lưu chính bị lỗi. Đã phục hồi từ bản sao hợp lệ gần nhất. Hãy xuất JSON để sao lưu.', raw };
    } catch { /* Không có bản sao hợp lệ: giữ dữ liệu gốc để người dùng tải xuống. */ }
    return { state: { version: 1, columns: [] }, warning: 'Không đọc được dữ liệu lưu. Dữ liệu gốc chưa bị ghi đè; hãy tải bản gốc nếu có trước khi tạo bảng mới. Nếu trình duyệt chặn lưu, các thay đổi chỉ tồn tại trong phiên này.', raw };
  }
}
export function persistBoard(state, storage = globalThis.localStorage) {
  try {
    if (!validateBoard(state)) throw new Error('Invalid state');
    const serialized = JSON.stringify(state);
    storage.setItem(STORAGE_KEY, serialized);
    // Bản sao giữ snapshot hợp lệ mới nhất, không phải lịch sử hoàn tác.
    try { storage.setItem(BACKUP_KEY, serialized); } catch { /* Bản chính đã lưu thành công. */ }
    return true;
  } catch { return false; }
}
