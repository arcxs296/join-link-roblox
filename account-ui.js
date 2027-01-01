"use strict";
const accountDialog = document.getElementById("accountDialog");
const accountTitles = {
  login: ["Đăng nhập", "Truy cập bộ sưu tập server cá nhân."],
  register: ["Tạo tài khoản", "Tạo hồ sơ cho bộ sưu tập Erika Roblox."],
  reset: ["Quên mật khẩu", "Nhập email để yêu cầu đặt lại mật khẩu."],
  updatePassword: ["Đặt mật khẩu mới", "Chọn mật khẩu mới cho tài khoản của bạn."],
  profile: ["Hồ sơ", "Thông tin tài khoản cá nhân."]
};
let currentAccountUser = null;
let lastAccountId = null;
let recoveryMode = false;
const supabaseClient = window.supabaseClient || null;
const $account = id => document.getElementById(id);
function accountNotice(message, type = "info") {
  const node = $account("accountNotice");
  if (!node) return;
  node.textContent = message;
  node.dataset.type = type;
}
function clearAccountPasswords() {
  accountDialog.querySelectorAll(".password-field input").forEach(input => {
    input.value = "";
    input.type = "password";
  });
  accountDialog.querySelectorAll("[data-reveal]").forEach(button => button.textContent = "Hiện");
}
function showAccountView(view) {
  if (!accountTitles[view]) return;
  clearAccountPasswords();
  accountDialog.querySelectorAll("[data-account-panel]").forEach(panel => {
    panel.hidden = panel.dataset.accountPanel !== view;
  });
  accountDialog.querySelectorAll(".account-tabs [data-account-view]").forEach(tab => {
    tab.setAttribute("aria-pressed", String(tab.dataset.accountView === view));
  });
  $account("accountTitle").textContent = accountTitles[view][0];
  $account("accountDescription").textContent = accountTitles[view][1];
  $account("accountEyebrow").textContent = view === "profile" ? "MY ACCOUNT" : "ACCOUNT";
  accountNotice(view === "login" ? "Đăng nhập để đồng bộ server giữa các thiết bị." : "", "info");
}
function setBusy(button, busy, label) {
  if (!button) return;
  if (busy) {
    button.dataset.originalText = button.textContent;
    button.disabled = true;
    button.textContent = label || "Đang xử lý…";
  } else {
    button.disabled = false;
    if (button.dataset.originalText) button.textContent = button.dataset.originalText;
  }
}
function showProfile(user) {
  currentAccountUser = user || null;
  const profile = $account("profileDetails");
  const logout = $account("logoutBtn");
  const accountButton = $account("accountBtn");
  profile.replaceChildren();
  const avatar = document.createElement("span");
  const content = document.createElement("div");
  const title = document.createElement("strong");
  const email = document.createElement("p");
  if (user) {
    const metadata = user.user_metadata || {};
    const username = metadata.username || (user.email ? user.email.split("@")[0] : "Người dùng");
    avatar.textContent = username.slice(0, 1).toUpperCase();
    title.textContent = username;
    email.textContent = user.email || "";
    accountButton.textContent = username;
    logout.hidden = false;
  } else {
    avatar.textContent = "◎";
    title.textContent = "Chưa đăng nhập";
    email.textContent = "Đăng nhập để xem hồ sơ của bạn.";
    accountButton.textContent = "Tài khoản";
    logout.hidden = true;
  }
  content.append(title, email);
  profile.append(avatar, content);
}
function showError(error, fallback) {
  accountNotice(error && error.message ? error.message : fallback, "error");
}
function redirectUrl() { return window.location.origin + window.location.pathname; }
async function handleRegister() {
  const button = $account("registerSubmit");
  const username = $account("registerUsername").value.trim();
  const email = $account("registerEmail").value.trim();
  const password = $account("registerPassword").value;
  const confirmation = $account("registerConfirmPassword").value;
  if (username.length < 2) return accountNotice("Username cần ít nhất 2 ký tự.", "error");
  if (!email) return accountNotice("Hãy nhập email hợp lệ.", "error");
  if (password.length < 8) return accountNotice("Mật khẩu cần ít nhất 8 ký tự.", "error");
  if (password !== confirmation) return accountNotice("Hai mật khẩu không trùng khớp.", "error");
  setBusy(button, true, "Đang tạo tài khoản…");
  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email, password,
      options: { data: { username }, emailRedirectTo: redirectUrl() }
    });
    if (error) throw error;
    if (data.session && data.user) {
      accountNotice("Đăng ký thành công. Tài khoản của bạn đã đăng nhập.", "success");
      showProfile(data.user); showAccountView("profile");
    } else {
      showAccountView("login");
      accountNotice("Đã tạo yêu cầu đăng ký. Hãy mở email để xác minh tài khoản rồi đăng nhập.", "success");
    }
  } catch (error) { showError(error, "Không thể tạo tài khoản."); }
  finally { setBusy(button, false); }
}
async function handleLogin() {
  const button = $account("loginSubmit");
  const email = $account("loginEmail").value.trim();
  const password = $account("loginPassword").value;
  if (!email || !password) return accountNotice("Hãy nhập email và mật khẩu.", "error");
  setBusy(button, true, "Đang đăng nhập…");
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    showProfile(data.user); showAccountView("profile");
    accountNotice("Đăng nhập thành công.", "success");
    window.ErikaApp?.toast("Đã đăng nhập Erika Roblox.");
  } catch (error) { showError(error, "Không thể đăng nhập."); }
  finally { setBusy(button, false); }
}
async function handleReset() {
  const button = $account("resetSubmit");
  const email = $account("resetEmail").value.trim();
  if (!email) return accountNotice("Hãy nhập email đã đăng ký.", "error");
  setBusy(button, true, "Đang gửi…");
  try {
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() });
    if (error) throw error;
    accountNotice("Nếu email tồn tại, Supabase sẽ gửi hướng dẫn đặt lại mật khẩu. Hãy kiểm tra hộp thư.", "success");
  } catch (error) { showError(error, "Không gửi được email đặt lại mật khẩu."); }
  finally { setBusy(button, false); }
}
async function handleUpdatePassword() {
  const button = $account("updatePasswordSubmit");
  const password = $account("recoveryPassword").value;
  if (password.length < 8) return accountNotice("Mật khẩu mới cần ít nhất 8 ký tự.", "error");
  setBusy(button, true, "Đang cập nhật…");
  try {
    const { error } = await supabaseClient.auth.updateUser({ password });
    if (error) throw error;
    recoveryMode = false;
    clearAccountPasswords();
    accountNotice("Đã cập nhật mật khẩu. Bạn có thể tiếp tục sử dụng tài khoản.", "success");
    showAccountView("profile");
  } catch (error) { showError(error, "Không thể cập nhật mật khẩu."); }
  finally { setBusy(button, false); }
}
async function handleLogout() {
  const button = $account("logoutBtn");
  setBusy(button, true, "Đang đăng xuất…");
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;
    currentAccountUser = null; showProfile(null); showAccountView("login");
    accountNotice("Bạn đã đăng xuất.", "success");
    window.ErikaApp?.toast("Đã đăng xuất.");
  } catch (error) { showError(error, "Không thể đăng xuất."); }
  finally { setBusy(button, false); }
}

$account("accountBtn").addEventListener("click", () => {
  clearAccountPasswords();
  showAccountView(currentAccountUser ? "profile" : "login");
  showProfile(currentAccountUser);
  accountDialog.showModal();
});
$account("closeAccount").addEventListener("click", () => accountDialog.close());
accountDialog.addEventListener("close", clearAccountPasswords);
accountDialog.querySelectorAll("[data-account-view]").forEach(button => {
  button.addEventListener("click", () => showAccountView(button.dataset.accountView));
});
accountDialog.querySelectorAll("[data-reveal]").forEach(button => {
  button.addEventListener("click", () => {
    const input = button.parentElement.querySelector("input");
    const reveal = input.type === "password";
    input.type = reveal ? "text" : "password";
    button.textContent = reveal ? "Ẩn" : "Hiện";
  });
});
$account("loginSubmit").addEventListener("click", handleLogin);
$account("registerSubmit").addEventListener("click", handleRegister);
$account("resetSubmit").addEventListener("click", handleReset);
$account("updatePasswordSubmit").addEventListener("click", handleUpdatePassword);
$account("logoutBtn").addEventListener("click", handleLogout);

if (!supabaseClient) {
  accountNotice(window.supabaseInitError || "Chưa khởi tạo được Supabase. Kiểm tra thư viện và cấu hình.", "error");
  ["loginSubmit", "registerSubmit", "resetSubmit", "updatePasswordSubmit"].forEach(id => { $account(id).disabled = true; });
  showProfile(null);
} else {
  accountNotice("Đang kết nối Supabase…", "info");
  supabaseClient.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;
      setTimeout(() => { showAccountView("updatePassword"); if (!accountDialog.open) accountDialog.showModal(); }, 0);
    }
    const user = session?.user || null;
    const id = user?.id || null;
    if (id !== lastAccountId) {
      lastAccountId = id;
      setTimeout(async () => {
        showProfile(user);
        if (window.ErikaApp) {
          try {
            await window.ErikaApp.setAccountUser(user);
            if (event === "INITIAL_SESSION") {
              accountNotice(user ? "Đã khôi phục phiên đăng nhập." : "Sẵn sàng. Đăng nhập để đồng bộ server giữa các thiết bị.", "info");
            }
          } catch (error) { accountNotice(error.message || "Không tải được dữ liệu tài khoản.", "error"); }
        }
      }, 0);
    }
    if (!user && event === "SIGNED_OUT") {
      showProfile(null);
      if (accountDialog.open) showAccountView("login");
    }
  });
  supabaseClient.auth.getSession().then(({ data, error }) => {
    if (error) accountNotice(error.message, "error");
    else if (!data.session) accountNotice("Sẵn sàng. Đăng nhập để đồng bộ server giữa các thiết bị.", "info");
  });
}
