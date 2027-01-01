"use strict";
(function initErikaSupabase() {
  const config = window.SITE_CONFIG || {};
  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error("Supabase JS CDN did not load.");
    window.supabaseInitError = "Không tải được thư viện Supabase. Kiểm tra kết nối mạng hoặc CDN.";
    return;
  }
  if (!config.supabaseUrl || !config.supabasePublishableKey) {
    window.supabaseInitError = "Thiếu Project URL hoặc Publishable Key.";
    return;
  }
  try {
    window.supabaseClient = window.supabase.createClient(
      config.supabaseUrl,
      config.supabasePublishableKey,
      {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
          storageKey: "erika_roblox_auth_v1"
        }
      }
    );
  } catch (error) {
    console.error("Supabase client initialization failed:", error);
    window.supabaseInitError = "Không khởi tạo được Supabase: " + (error.message || "Unknown error");
  }
})();
