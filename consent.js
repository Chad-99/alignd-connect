// ALIGND sign-in and consent page for Supabase Auth's OAuth 2.1 server.
// Holds only the project's public address and public anon key. The decision is made by
// Supabase Auth for the signed-in person; this page never sees an access token for Claude.
(function () {
  "use strict";
  var PROJECT_URL = "https://qcmjepgpojbffezxdrfc.supabase.co";
  var ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFjbWplcGdwb2piZmZlenhkcmZjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIyNzM4OTYsImV4cCI6MjEwNzg0OTg5Nn0.LsZsKSgjoSgQ55NRGbpuu6CQC8zBtcpfyy_mtE66HhM";
  var $ = function (id) { return document.getElementById(id); };
  var status = function (t) { $("status").textContent = t || ""; };
  var show = function (id) { ["signin", "consent"].forEach(function (s) { $(s).hidden = s !== id; }); };

  var authorizationId = new URLSearchParams(location.search).get("authorization_id");
  if (!authorizationId) { status("Start from Claude: add the ALIGND connector there."); return; }

  var sb = window.supabase.createClient(PROJECT_URL, ANON_KEY, { auth: { persistSession: true, detectSessionInUrl: false } });

  function go(url) {
    try {
      var u = new URL(url);
      if (u.protocol !== "https:" && !(u.protocol === "http:" && (u.hostname === "localhost" || u.hostname === "127.0.0.1"))) throw new Error("bad");
      location.replace(u.toString());
    } catch (e) { status("Something went wrong. Try connecting again from Claude."); }
  }

  async function load() {
    status("");
    var s = await sb.auth.getSession();
    if (!s.data.session) { show("signin"); $("email").focus(); return; }
    var res = await sb.auth.oauth.getAuthorizationDetails(authorizationId);
    if (res.error) { show(null); status("This link has expired. Try connecting again from Claude."); return; }
    if (!("authorization_id" in res.data)) { go(res.data.redirect_url); return; }
    var d = res.data;
    var host = "";
    try { host = new URL(d.redirect_uri).host; } catch (e) { host = d.redirect_uri; }
    $("client").textContent = (d.client && (d.client.name || d.client.client_name)) || "An app";
    $("who").textContent = d.user.email;
    $("host").textContent = host;
    $("warn").hidden = host === "claude.ai";
    show("consent");
  }

  $("signin-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    status("Signing in…");
    var r = await sb.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
    $("password").value = "";
    if (r.error) { status("Email or password not recognised."); return; }
    load();
  });

  async function decide(allow) {
    $("allow").disabled = $("deny").disabled = true;
    var fn = allow ? sb.auth.oauth.approveAuthorization : sb.auth.oauth.denyAuthorization;
    var r = await fn.call(sb.auth.oauth, authorizationId, { skipBrowserRedirect: true });
    if (r.error) { status("Something went wrong. Try connecting again from Claude."); return; }
    go(r.data.redirect_url);
  }
  $("allow").addEventListener("click", function () { decide(true); });
  $("deny").addEventListener("click", function () { decide(false); });
  $("switch").addEventListener("click", async function () { await sb.auth.signOut(); load(); });

  load();
})();
