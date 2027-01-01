"use strict";
const STORAGE_KEY = "roblox_vip_servers_v1";
const PREF_KEY = "site_preferences_v1";
const $ = id => document.getElementById(id);
function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; }
  catch { return fallback; }
}
const stored = readJson(STORAGE_KEY, []);
let servers = Array.isArray(stored) ? stored : [];
const savedPrefs = readJson(PREF_KEY, {});
let prefs = { favorites: [], theme: "dark", ...(savedPrefs && typeof savedPrefs === "object" ? savedPrefs : {}) };
if (!Array.isArray(prefs.favorites)) prefs.favorites = [];
if (!prefs.details || typeof prefs.details !== "object" || Array.isArray(prefs.details)) prefs.details = {};
const clone = value => JSON.parse(JSON.stringify(value));
// Preserve the pre-account local collection. Cloud data is never written over this legacy key.
const guestServersSnapshot = clone(servers);
const guestPrefsSnapshot = clone(prefs);
let accountUser = null;
let editingId = null;
let toastTimer;
function detailsFor(id) { return prefs.details[id] || {}; }
function toast(message) {
  const node = $("toast");
  if (!node) return;
  node.textContent = message;
  node.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("show"), 3500);
}
function savePrefs() {
  // Account-specific favorites/details live in Supabase. Keep this browser's guest settings intact.
  if (accountUser) guestPrefsSnapshot.theme = prefs.theme;
  const value = accountUser ? guestPrefsSnapshot : prefs;
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify(value));
    if (!accountUser) {
      Object.keys(guestPrefsSnapshot).forEach(key => delete guestPrefsSnapshot[key]);
      Object.assign(guestPrefsSnapshot, clone(prefs));
    }
  } catch { toast("Không thể lưu tùy chọn trên trình duyệt này."); }
}
function persist(next) {
  if (accountUser) { servers = next; return true; }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    servers = next;
    guestServersSnapshot.splice(0, guestServersSnapshot.length, ...clone(next));
    return true;
  } catch { toast("Không thể lưu server trên trình duyệt này."); return false; }
}
function getSupabase() { return window.supabaseClient || null; }
function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === "x" ? r : (r & 3 | 8)).toString(16);
  });
}
    function toRobloxUri(raw) {
      if (raw.startsWith("roblox://")) return raw;
      const placeMatch = raw.match(/\/games\/(\d+)/);
      const codeMatch = raw.match(/[?&](?:privateServerLinkCode|linkCode)=([^&]+)/);
      if (placeMatch && codeMatch) {
        return `roblox://placeId=${placeMatch[1]}&linkCode=${codeMatch[1]}`;
      }
      const shareMatch = raw.match(/\/share(?:-links)?\?[^#]*\bcode=([^&]+)/);
      if (shareMatch) {
        const typeMatch = raw.match(/[?&]type=([^&]+)/);
        const type = typeMatch ? typeMatch[1] : "Server";
        return `roblox://navigation/share_links?code=${shareMatch[1]}&type=${type}`;
      }
      return null;
    }

function kind(uri) {
  if (/placeId=\d+/.test(uri)) return "place";
  if (/share_links\?code=/.test(uri)) return "share";
  return "other";
}
function openForm(id = null) {
  const item = id === null ? null : servers.find(s => s.id === id);
  if (id !== null && !item) return;
  editingId = id;
  $("formTitle").textContent = item ? "Sửa server" : "Thêm server";
  $("nameInput").value = item ? item.name : "";
  const details = item ? detailsFor(item.id) : {};
  $("urlInput").value = item ? details.sourceUrl || item.uri : "";
  $("categoryInput").value = details.category || "";
  $("noteInput").value = details.note || "";
  $("msg").textContent = "";
  $("formDialog").showModal();
  $("nameInput").focus();
}
function closeForm() { $("formDialog").close(); editingId = null; }
async function saveServer(event) {
  event.preventDefault();
  const name = $("nameInput").value.trim();
  const rawUrl = $("urlInput").value.trim();
  const uri = toRobloxUri(rawUrl);
  if (!name || !uri) {
    $("msg").textContent = !name ? "Hãy nhập tên server." : "Link không hợp lệ.";
    return;
  }
  const isEditing = editingId !== null;
  const previous = isEditing ? servers.find(s => s.id === editingId) : null;
  if (isEditing && !previous) return;
  const id = isEditing ? editingId : (accountUser ? makeId() : Date.now().toString());
  const detail = {
    sourceUrl: rawUrl.startsWith("roblox://") ? "" : rawUrl,
    category: $("categoryInput").value.trim(),
    note: $("noteInput").value.trim()
  };
  if (accountUser) {
    const client = getSupabase();
    if (!client) { $("msg").textContent = "Supabase chưa được tải. Hãy tải lại trang."; return; }
    const payload = {
      name, uri,
      source_url: detail.sourceUrl || null,
      category: detail.category || null,
      note: detail.note || null,
      updated_at: new Date().toISOString()
    };
    let request = isEditing
      ? client.from("servers").update(payload).eq("id", id).eq("user_id", accountUser.id)
      : client.from("servers").insert({ id, user_id: accountUser.id, ...payload, is_favorite: false });
    const { error } = await request;
    if (error) { $("msg").textContent = supabaseError(error); return; }
    const next = isEditing
      ? servers.map(s => s.id === id ? { ...s, name, uri } : s)
      : [{ id, name, uri }, ...servers];
    servers = next;
  } else {
    const next = isEditing
      ? servers.map(s => s.id === id ? { ...s, name, uri } : s)
      : [{ id, name, uri }, ...servers];
    if (!persist(next)) return;
  }
  prefs.details[id] = detail;
  savePrefs();
  const message = isEditing ? "Đã cập nhật server." : "Đã thêm server.";
  closeForm(); render(); toast(message);
}
function supabaseError(error) {
  const message = String(error && error.message || "Lỗi không xác định");
  if (/relation .* does not exist|Could not find the table/i.test(message)) return "Chưa có bảng servers hoặc schema chưa được cập nhật. Hãy chạy supabase/schema.sql trong SQL Editor.";
  if (/row-level security|permission denied|violates row-level/i.test(message)) return "Supabase đã từ chối quyền truy cập. Hãy kiểm tra RLS policies trong Supabase.";
  if (/Failed to fetch|NetworkError/i.test(message)) return "Không kết nối được Supabase. Kiểm tra mạng và Project URL.";
  return message;
}
async function deleteServer(id) {
  const item = servers.find(s => s.id === id);
  if (!item || !confirm('Xóa "' + item.name + '"?')) return;
  if (accountUser) {
    const client = getSupabase();
    const { error } = await client.from("servers").delete().eq("id", id).eq("user_id", accountUser.id);
    if (error) { toast("Không xóa được server: " + supabaseError(error)); return; }
    servers = servers.filter(s => s.id !== id);
  } else if (!persist(servers.filter(s => s.id !== id))) return;
  prefs.favorites = prefs.favorites.filter(f => f !== id);
  delete prefs.details[id];
  savePrefs(); render(); toast("Đã xóa server.");
}
async function toggleFavorite(id, currentlyFavorite) {
  const nextFavorite = !currentlyFavorite;
  if (accountUser) {
    const { error } = await getSupabase().from("servers")
      .update({ is_favorite: nextFavorite, updated_at: new Date().toISOString() })
      .eq("id", id).eq("user_id", accountUser.id);
    if (error) { toast("Không cập nhật được yêu thích: " + supabaseError(error)); return; }
  }
  prefs.favorites = nextFavorite
    ? [...prefs.favorites, id]
    : prefs.favorites.filter(f => f !== id);
  if (accountUser) {
    // Do not let account-specific values overwrite this browser's guest preferences.
    render();
  } else {
    savePrefs(); render();
  }
}
async function copyUri(uri) {
  try {
    if (!navigator.clipboard) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(uri);
    toast("Đã sao chép URI.");
  } catch { toast("Không thể sao chép. Bạn có thể mở Sửa để lấy URI."); }
}
function button(label, className, action) {
  const b = document.createElement("button");
  b.type = "button"; b.className = className; b.textContent = label;
  b.addEventListener("click", action);
  return b;
}
function render() {
  $("count").textContent = $("heroCount").textContent = servers.length;
  const list = $("serverList");
  list.replaceChildren();
  const query = $("search").value.trim().toLocaleLowerCase("vi");
  const filter = $("filter").value;
  const categories = [...new Set(servers.map(s => detailsFor(s.id).category).filter(Boolean))].sort((a,b) => a.localeCompare(b, "vi"));
  const categoryFilter = $("categoryFilter");
  const selectedCategory = categoryFilter.value;
  categoryFilter.replaceChildren();
  const allOption = document.createElement("option"); allOption.value = ""; allOption.textContent = "Tất cả";
  categoryFilter.append(allOption);
  categories.forEach(category => {
    const option = document.createElement("option"); option.value = category; option.textContent = category;
    categoryFilter.append(option);
  });
  categoryFilter.value = categories.includes(selectedCategory) ? selectedCategory : "";
  let visible = servers.filter(s => [s.name, detailsFor(s.id).category || "", detailsFor(s.id).note || ""].join(" ").toLocaleLowerCase("vi").includes(query)
    && (filter === "all" || kind(String(s.uri)) === filter)
    && (!categoryFilter.value || detailsFor(s.id).category === categoryFilter.value)
    && (!$("favorites").checked || prefs.favorites.includes(s.id)));
  const sort = $("sort").value;
  if (sort !== "recent") visible.sort((a,b) => String(a.name).localeCompare(String(b.name), "vi") * (sort === "az" ? 1 : -1));
  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = servers.length ? "Không tìm thấy server phù hợp." : (accountUser ? "Tài khoản chưa có server. Chọn Thêm server để bắt đầu." : "Chưa có server nào. Chọn Thêm server để bắt đầu.");
    list.append(empty); return;
  }
  visible.forEach(item => {
    const card = document.createElement("article"); card.className = "server-card";
    const top = document.createElement("div"); top.className = "card-top";
    const icon = document.createElement("div"); icon.className = "card-icon"; icon.textContent = "◇";
    const isFavorite = prefs.favorites.includes(item.id);
    const star = button(isFavorite ? "★" : "☆", "icon-btn star", () => toggleFavorite(item.id, isFavorite));
    star.setAttribute("aria-label", isFavorite ? "Bỏ yêu thích" : "Yêu thích");
    star.setAttribute("aria-pressed", String(isFavorite));
    top.append(icon, star);
    const title = document.createElement("h3"); title.textContent = item.name;
    const badge = document.createElement("span"); badge.className = "badge";
    const match = String(item.uri).match(/placeId=(\d+)/);
    badge.textContent = match ? "Place ID " + match[1] : kind(String(item.uri)) === "share" ? "Share link" : "Link";
    const actions = document.createElement("div"); actions.className = "card-actions";
    const joinBtn = document.createElement("a");
    joinBtn.className = "btn btn-join";
    joinBtn.href = item.uri;
    joinBtn.textContent = "Vào";
    actions.append(joinBtn, button("Sao chép", "btn", () => copyUri(item.uri)),
      button("Sửa", "btn", () => openForm(item.id)), button("Xóa", "btn", () => deleteServer(item.id)));
    card.append(top, title, badge);
    const details = detailsFor(item.id);
    if (details.category) {
      const category = document.createElement("span"); category.className = "badge card-category";
      category.textContent = details.category; card.append(category);
    }
    if (details.note) {
      const note = document.createElement("p"); note.className = "card-note";
      note.textContent = details.note; card.append(note);
    }
    card.append(actions); list.append(card);
  });
}
async function loadCloudServers(user) {
  const client = getSupabase();
  if (!client) throw new Error("Supabase chưa được khởi tạo. Kiểm tra thư viện hoặc cấu hình.");
  const { data, error } = await client.from("servers")
    .select("id,user_id,name,uri,source_url,category,note,is_favorite,created_at")
    .eq("user_id", user.id).order("created_at", { ascending: false });
  if (error) throw error;
  servers = (data || []).map(row => ({ id: String(row.id), name: row.name, uri: row.uri }));
  const details = {};
  const favorites = [];
  (data || []).forEach(row => {
    details[String(row.id)] = {
      sourceUrl: row.source_url || "",
      category: row.category || "",
      note: row.note || ""
    };
    if (row.is_favorite) favorites.push(String(row.id));
  });
  prefs = { ...prefs, details, favorites };
  render();
}
async function importGuestServers() {
  if (!accountUser || !guestServersSnapshot.length) return;
  const client = getSupabase();
  const { data: existingRows, error: readError } = await client.from("servers")
    .select("uri").eq("user_id", accountUser.id);
  if (readError) throw readError;
  const known = new Set((existingRows || []).map(row => row.uri));
  const rows = [];
  for (const item of guestServersSnapshot) {
    if (!item || !item.uri || !item.name || known.has(item.uri)) continue;
    known.add(item.uri);
    const details = guestPrefsSnapshot.details?.[item.id] || {};
    rows.push({
      id: makeId(), user_id: accountUser.id, name: item.name, uri: item.uri,
      source_url: details.sourceUrl || null, category: details.category || null,
      note: details.note || null,
      is_favorite: Array.isArray(guestPrefsSnapshot.favorites) && guestPrefsSnapshot.favorites.includes(item.id)
    });
  }
  if (!rows.length) { toast("Không có server mới cần nhập lên tài khoản."); return; }
  const { error } = await client.from("servers").insert(rows);
  if (error) throw error;
  await loadCloudServers(accountUser);
  toast(`Đã nhập ${rows.length} server cũ lên tài khoản.`);
}
async function setAccountUser(user) {
  if (user) {
    if (accountUser && accountUser.id === user.id) return;
    accountUser = user;
    servers = [];
    prefs = { ...prefs, favorites: [], details: {} };
    render();
    try {
      await loadCloudServers(user);
      if (guestServersSnapshot.length && !window.__erikaMigrationPrompted) {
        window.__erikaMigrationPrompted = true;
        const importNow = confirm(`Tìm thấy ${guestServersSnapshot.length} server đã lưu trên thiết bị này. Bạn có muốn nhập các server chưa có vào tài khoản Erika Roblox không? Dữ liệu cũ trên thiết bị sẽ được giữ nguyên.`);
        if (importNow) {
          try { await importGuestServers(); }
          catch (error) { toast("Không nhập được server cũ: " + supabaseError(error)); }
        }
      }
    } catch (error) {
      servers = [];
      prefs = { ...prefs, favorites: [], details: {} };
      render();
      toast("Không tải được server từ Supabase: " + supabaseError(error));
    }
  } else if (accountUser) {
    accountUser = null;
    servers = clone(guestServersSnapshot);
    prefs = clone(guestPrefsSnapshot);
    render();
  }
}
window.ErikaApp = {
  setAccountUser,
  toast,
  getAccountUser: () => accountUser,
  refreshCloudServers: () => accountUser ? loadCloudServers(accountUser) : Promise.resolve()
};

$("addBtn").onclick = () => openForm();
$("closeForm").onclick = $("cancelForm").onclick = closeForm;
$("formDialog").addEventListener("close", () => { editingId = null; });
$("serverForm").addEventListener("submit", saveServer);
["search","filter","categoryFilter","sort","favorites"].forEach(id => $(id).addEventListener(id === "search" ? "input" : "change", render));
function applyTheme() {
  document.body.classList.toggle("light", prefs.theme === "light");
  $("themeBtn").setAttribute("aria-pressed", String(prefs.theme === "light"));
}
$("themeBtn").onclick = () => {
  prefs.theme = prefs.theme === "light" ? "dark" : "light";
  applyTheme(); savePrefs(); toast("Đã đổi giao diện.");
};
const config = window.SITE_CONFIG || {};
const accountNumber = String(config.accountNumber || "");
const bankId = String(config.bankId || "");
const qrParams = new URLSearchParams();
if (config.accountName) qrParams.set("accountName", config.accountName);
const qrImage = /^\d{6}$/.test(bankId) && /^\d+$/.test(accountNumber)
  ? `https://img.vietqr.io/image/${bankId}-${accountNumber}-compact2.png${qrParams.size ? "?" + qrParams.toString() : ""}`
  : "";
$("bankInfo").textContent = accountNumber ? `MB Bank · STK ${accountNumber}` : "";
$("copyAccount").disabled = !accountNumber;
$("copyAccount").onclick = async () => {
  try { await navigator.clipboard.writeText(accountNumber); toast("Đã sao chép số tài khoản."); }
  catch { toast("Không thể sao chép. Vui lòng chọn số tài khoản để sao chép."); }
};
if (qrImage) {
  const image = new Image();
  image.alt = "Mã QR Donate";
  image.onload = () => {
    $("qrFrame").replaceChildren(image);
    $("largeQr").src = image.src;
    $("zoomQr").disabled = false;
  };
  image.onerror = () => {
    $("qrFrame").textContent = "Không tải được VietQR.";
    toast("Không tải được QR. Vui lòng kiểm tra kết nối mạng.");
  };
  image.src = qrImage;
}
$("zoomQr").onclick = () => $("qrDialog").showModal();
$("closeQr").onclick = () => $("qrDialog").close();
applyTheme();
render();
