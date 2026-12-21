/* ============================================================================
   claude-shim.example.js  –  MẪU THAM KHẢO cho IT (chưa chạy trên máy chủ thật)

   Phần mềm (app.js) hiện lấy kho dữ liệu và chức năng tải file từ nền tảng
   Claude qua 2 dòng:
       db = await window.claude.use('db');
       dl = await window.claude.use('downloads');

   File này giả lập đúng đối tượng window.claude đó, nhưng gọi về API của
   máy chủ trường. Nạp file này TRƯỚC app.js trong index.html:
       <script src="engine.js"></script>
       <script src="claude-shim.example.js"></script>
       <script src="app.js"></script>
   Như vậy không phải sửa app.js. IT có thể viết lại theo cách riêng; quan
   trọng là giữ đúng "hợp đồng" dưới đây.

   HỢP ĐỒNG API (máy chủ phải có), mọi đường dẫn đều cần đăng nhập:
     GET    /api/doc?path=<p>         -> 200 {"data": {...}}  | 404 nếu chưa có
     PUT    /api/doc?path=<p>  body = JSON tài liệu (ghi đè toàn bộ) -> 200
     DELETE /api/doc?path=<p>         -> 200 (không có cũng trả 200)
     GET    /api/collection?path=<p>  -> 200 [{"id": "...", "data": {...}}, ...]
   Trong đó <p> có dạng:
     cfg/{coSo}                       (coSo = FLC | HK | KM)
     cs/{coSo}/{bang}/{id}            (bang = hs, lichsu, kythu, kyhs, sothu,
                                       tienan, phatsinh, dongphuc)
   Máy chủ PHẢI tự kiểm tra quyền theo coSo trong path (xem README, mục 6).
   401 -> chuyển về trang đăng nhập.
   ============================================================================ */
(function () {
  const API = '/api';               // đổi nếu API đặt chỗ khác
  const POLL_MS = 15000;            // bao lâu hỏi lại máy chủ 1 lần (thay cho cập nhật tức thời)

  const listeners = new Set();      // các onSnapshot đang mở
  const enc = encodeURIComponent;

  async function call(method, url, body) {
    const r = await fetch(API + url, {
      method, credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (r.status === 401) { location.href = '/login'; throw Object.assign(new Error('Chưa đăng nhập'), { code: 'unauthenticated' }); }
    if (r.status === 403) throw Object.assign(new Error('Không có quyền'), { code: 'permission_denied' });
    if (r.status === 413) throw Object.assign(new Error('Dữ liệu quá lớn'), { code: 'quota_exceeded' });
    return r;
  }

  const docSnap = (path, data) => ({
    id: path.split('/').pop(), exists: data != null,
    data: () => (data == null ? undefined : JSON.parse(JSON.stringify(data))),
    metadata: { fromCache: false },
  });

  async function getDoc(path) {
    const r = await call('GET', '/doc?path=' + enc(path));
    if (r.status === 404) return docSnap(path, null);
    if (!r.ok) throw new Error('Lỗi máy chủ ' + r.status);
    return docSnap(path, (await r.json()).data);
  }
  async function getCol(path) {
    const r = await call('GET', '/collection?path=' + enc(path));
    if (!r.ok) throw new Error('Lỗi máy chủ ' + r.status);
    const rows = await r.json();
    return { docs: rows.map(x => ({ id: x.id, data: () => JSON.parse(JSON.stringify(x.data)) })), metadata: { fromCache: false } };
  }

  // Mở 1 "theo dõi": gọi cb ngay, rồi gọi lại mỗi POLL_MS và sau mỗi lần ghi.
  function watch(fetcher, cb, onErr) {
    const L = { alive: true, run: null, last: null };
    L.run = async () => {
      if (!L.alive) return;
      try {
        const s = await fetcher();
        const sig = JSON.stringify(s.docs ? s.docs.map(d => [d.id, d.data()]) : s.data());
        if (sig !== L.last) { L.last = sig; cb(s); }   // chỉ vẽ lại khi dữ liệu đổi
      } catch (e) { onErr && onErr(e); }
    };
    listeners.add(L); L.run();
    const t = setInterval(L.run, POLL_MS);
    return () => { L.alive = false; clearInterval(t); listeners.delete(L); };
  }
  const refreshAll = () => listeners.forEach(L => L.run());

  const db = {
    doc: path => ({
      get: () => getDoc(path),
      set: async data => { const r = await call('PUT', '/doc?path=' + enc(path), data); if (!r.ok) throw new Error('Không lưu được (' + r.status + ')'); refreshAll(); },
      delete: async () => { const r = await call('DELETE', '/doc?path=' + enc(path)); if (!r.ok) throw new Error('Không xóa được (' + r.status + ')'); refreshAll(); },
      onSnapshot: (cb, onErr) => watch(() => getDoc(path), cb, onErr),
    }),
    collection: path => ({
      onSnapshot: (cb, onErr) => watch(() => getCol(path), cb, onErr),
    }),
  };

  // Tải file về máy: data có thể là Blob, chuỗi, ArrayBuffer hoặc Uint8Array.
  const downloads = {
    save: async ({ filename, data }) => {
      const blob = data instanceof Blob ? data : new Blob([data]);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    },
  };

  window.claude = { use: async name => (name === 'db' ? db : name === 'downloads' ? downloads : null) };
})();
