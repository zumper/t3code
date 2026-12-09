// src/dpop.ts
var e = "keys", t = "dpop-es256-v1", n = (e) => {
	let t = "";
	for (let n = 0; n < e.length; n++) t += String.fromCharCode(e[n]);
	return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}, r = (e) => n(new TextEncoder().encode(JSON.stringify(e))), i = () => new Promise((t, n) => {
	let r = indexedDB.open("t3-browser-host-keys", 1);
	r.onupgradeneeded = () => {
		r.result.objectStoreNames.contains(e) || r.result.createObjectStore(e);
	}, r.onsuccess = () => t(r.result), r.onerror = () => n(r.error ?? /* @__PURE__ */ Error("Failed to open IndexedDB"));
}), a = async () => {
	let n = await i();
	try {
		return await new Promise((r, i) => {
			let a = n.transaction(e, "readonly").objectStore(e).get(t);
			a.onsuccess = () => r(a.result ?? null), a.onerror = () => i(a.error ?? /* @__PURE__ */ Error("Failed to read DPoP key"));
		});
	} finally {
		n.close();
	}
}, o = async (n) => {
	let r = await i();
	try {
		await new Promise((i, a) => {
			let o = r.transaction(e, "readwrite");
			o.objectStore(e).put(n, t), o.oncomplete = () => i(), o.onerror = () => a(o.error ?? /* @__PURE__ */ Error("Failed to persist DPoP key"));
		});
	} finally {
		r.close();
	}
}, s = null, c = () => (s ??= (async () => {
	let e = await a();
	if (e) return e;
	let t = await crypto.subtle.generateKey({
		name: "ECDSA",
		namedCurve: "P-256"
	}, !1, ["sign", "verify"]), n = await crypto.subtle.exportKey("jwk", t.publicKey);
	if (n.kty !== "EC" || n.crv !== "P-256" || !n.x || !n.y) throw Error("Generated key is not a valid P-256 JWK.");
	let r = {
		privateKey: t.privateKey,
		publicJwk: {
			kty: "EC",
			crv: "P-256",
			x: n.x,
			y: n.y
		}
	};
	return await o(r), r;
})().catch((e) => {
	throw s = null, e;
}), s), l = async () => {
	let { publicJwk: e } = await c(), t = JSON.stringify({
		crv: e.crv,
		kty: e.kty,
		x: e.x,
		y: e.y
	}), r = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
	return n(new Uint8Array(r));
}, u = (e) => {
	let t = new URL(e);
	return t.protocol === "ws:" && (t.protocol = "http:"), t.protocol === "wss:" && (t.protocol = "https:"), t.search = "", t.hash = "", t.toString();
}, d = async (e) => {
	let { privateKey: t, publicJwk: i } = await c(), a = r({
		typ: "dpop+jwt",
		alg: "ES256",
		jwk: i
	}), o;
	if (e.accessToken) {
		let t = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(e.accessToken));
		o = n(new Uint8Array(t));
	}
	let s = `${a}.${r({
		htm: e.method.toUpperCase(),
		htu: u(e.url),
		jti: crypto.randomUUID(),
		iat: Math.floor(Date.now() / 1e3),
		...o === void 0 ? {} : { ath: o }
	})}`, l = await crypto.subtle.sign({
		name: "ECDSA",
		hash: "SHA-256"
	}, t, new TextEncoder().encode(s));
	return `${s}.${n(new Uint8Array(l))}`;
}, f = /* @__PURE__ */ new Set([
	"app.t3.codes",
	"chromewebstore.google.com",
	"chrome.google.com"
]), p = (e) => {
	let t = e.trim().toLowerCase().replace(/^\[|\]$/g, "");
	return t === "localhost" || /^127(?:\.\d{1,3}){3}$/.test(t) || /^::ffff:(?:127(?:\.\d{1,3}){3}|7f[0-9a-f]{2}:[0-9a-f]{1,4})$/.test(t) || t === "::1" || t === "0.0.0.0" || t === "::ffff:0:0" || t.endsWith(".localhost");
}, m = (e) => {
	let t = e.trim().toLowerCase().replace(/^\[|\]$/g, "");
	if (p(t) || /^10\.\d+\.\d+\.\d+$/.test(t) || /^192\.168\.\d+\.\d+$/.test(t) || /^169\.254\.\d+\.\d+$/.test(t)) return !0;
	let n = /^172\.(\d+)\.\d+\.\d+$/.exec(t);
	return !!(n && Number(n[1]) >= 16 && Number(n[1]) <= 31 || /^::ffff:(?:a[0-9a-f]{2}|ac1[0-9a-f]|c0a8|a9fe):[0-9a-f]{1,4}$/.test(t) || /^::ffff:(?:10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(t) || t.includes(":") && /^(fe[89ab][0-9a-f]|f[cd][0-9a-f]{2}):/i.test(t));
}, h = (e) => {
	try {
		let t = new URL(e);
		return t.protocol !== "http:" && t.protocol !== "https:" ? null : {
			origin: t.origin,
			url: t
		};
	} catch {
		return null;
	}
}, g = (e) => {
	let t = e.trim();
	return t === "about:blank" || /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `${p(t.split("/")[0]?.split(":")[0] ?? "") ? "http" : "https"}://${t}`;
}, _ = (e, t) => {
	if (e === "about:blank") return null;
	let n;
	try {
		n = new URL(e);
	} catch {
		return "Invalid URL.";
	}
	if (n.protocol !== "http:" && n.protocol !== "https:") return "Only http(s) URLs are allowed in T3 agent tabs.";
	let r = n.hostname.toLowerCase();
	return f.has(r) || t.blockedOrigins.has(n.origin) ? "T3 Code control origins cannot be opened inside a T3 agent tab." : !t.loopbackShared && m(r) ? "This environment does not share loopback/LAN with your browser. Use T3's built-in preview for local dev servers." : null;
}, v = async (e, t) => {
	if (!chrome.declarativeNetRequest?.updateSessionRules) return;
	let n = /* @__PURE__ */ "||localhost^,||127.*,||0.0.0.0^,||169.254.*,||10.*,||192.168.*,||[::1]^,||[::ffff:7f*,||[::ffff:0:0]^,||[::ffff:a*,||[::ffff:ac1*,||[::ffff:c0a8*,||[::ffff:a9fe*,||[fe80:*,||[fc*,||[fd*,||172.16.*,||172.17.*,||172.18.*,||172.19.*,||172.20.*,||172.21.*,||172.22.*,||172.23.*,||172.24.*,||172.25.*,||172.26.*,||172.27.*,||172.28.*,||172.29.*,||172.30.*,||172.31.*".split(","), r = 1e4 + e % 5e4 * 64, i = n.map((e, t) => r + t);
	t ? await chrome.declarativeNetRequest.updateSessionRules({
		removeRuleIds: i,
		addRules: n.map((t, n) => ({
			id: r + n,
			priority: 1,
			action: { type: chrome.declarativeNetRequest.RuleActionType.BLOCK },
			condition: {
				tabIds: [e],
				urlFilter: t
			}
		}))
	}).catch(() => {}) : await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: i }).catch(() => {});
}, y = "browser-host:serve", b = "/api/preview/external/ws", ee = [
	"status",
	"open",
	"navigate",
	"snapshot",
	"click",
	"hover",
	"type",
	"press",
	"scroll",
	"select",
	"evaluate",
	"waitFor",
	"setColorScheme",
	"dialog",
	"handoff",
	"close"
], x = "t3_paired_environments_v1", S = "t3_extension_settings_v1", te = () => {
	let e = navigator.userAgent;
	return /Ardia\//i.test(e) ? "Ardia" : /Dia\//i.test(e) ? "Dia" : e.includes("Edg/") ? "Edge" : e.includes("Vivaldi/") ? "Vivaldi" : e.includes("OPR/") ? "Opera" : navigator.brave === void 0 ? e.includes("Chrome/") ? "Chrome" : "Chromium" : "Brave";
}, ne = async () => {
	try {
		let e = await chrome.runtime.getPlatformInfo();
		switch (e.os) {
			case "mac": return "macOS";
			case "win": return "Windows";
			case "linux": return "Linux";
			default: return e.os;
		}
	} catch {
		return "unknown";
	}
}, C = async () => {
	let e = (await chrome.storage.local.get(S))[S];
	if (e?.clientId) return {
		clientId: e.clientId,
		deviceLabel: e.deviceLabel ?? `${te()} Extension`,
		browserName: e.browserName ?? te(),
		incognito: e.incognito ?? !1,
		paused: e.paused ?? !1
	};
	let t = await ne(), n = te(), r = {
		clientId: `ext:${crypto.randomUUID().slice(0, 12)}`,
		deviceLabel: `${n} (${t})`,
		browserName: n,
		incognito: !1,
		paused: !1
	};
	return await chrome.storage.local.set({ [S]: r }), r;
}, w = async (e) => {
	let t = {
		...await C(),
		...e
	};
	return await chrome.storage.local.set({ [S]: t }), t;
}, T = async () => {
	let e = (await chrome.storage.local.get(x))[x];
	return Array.isArray(e) ? e : [];
}, E = async (e) => {
	await chrome.storage.local.set({ [x]: [...e] });
}, re = (e) => {
	try {
		let t = new URL(e);
		return p(t.hostname) ? 0 : t.protocol === "https:" && t.hostname.endsWith(".ts.net") ? 1 : t.protocol === "https:" ? 2 : 3;
	} catch {
		return 9;
	}
}, D = (e) => Array.from(new Set(e.map((e) => e.trim().replace(/\/+$/g, "")).filter((e) => e.length > 0))).sort((e, t) => re(e) - re(t)), O = (e) => {
	try {
		let t = e.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(e.length / 4) * 4, "="), n = atob(t), r = new Uint8Array(n.length);
		for (let e = 0; e < n.length; e += 1) r[e] = n.charCodeAt(e);
		let i = JSON.parse(new TextDecoder().decode(r));
		return i && typeof i == "object" ? i : null;
	} catch {
		return null;
	}
}, k = (e) => {
	let t = new URLSearchParams(e.replace(/^#/, "")).get("t3-browser-pair");
	if (!t) return null;
	let n = O(t);
	if (!n) return null;
	let r = typeof n.t == "string" ? n.t.trim() : "", i = Array.isArray(n.r) ? n.r.filter((e) => typeof e == "string") : [];
	return !r || i.length === 0 ? null : {
		routes: D(i),
		token: r,
		...typeof n.e == "string" ? { expectedEnvironmentId: n.e } : {},
		...typeof n.l == "string" ? { label: n.l } : {},
		...typeof n.b == "boolean" ? { loopbackShared: n.b } : {}
	};
}, A = (e, t) => {
	let n = e.trim();
	if (n.startsWith("{")) {
		let e = JSON.parse(n), r = typeof e.token == "string" ? e.token.trim() : typeof e.credential == "string" ? e.credential.trim() : "", i = Array.isArray(e.routes) ? e.routes.filter((e) => typeof e == "string") : typeof e.url == "string" ? [e.url] : t ? [t] : [];
		if (!r || i.length === 0) throw Error("Pairing bundle must include a server URL and pairing token.");
		return {
			routes: D(i),
			token: r,
			...typeof e.environmentId == "string" ? { expectedEnvironmentId: e.environmentId } : {},
			...typeof e.label == "string" ? { label: e.label } : {},
			...typeof e.loopbackShared == "boolean" ? { loopbackShared: e.loopbackShared } : {}
		};
	}
	if (/^https?:\/\//i.test(n)) {
		let e = new URL(n), t = k(e.hash);
		if (t) return t;
		let r = new URLSearchParams(e.hash.replace(/^#/, "")), i = r.get("token") ?? r.get("credential") ?? e.searchParams.get("token") ?? e.searchParams.get("credential") ?? "", a = e.searchParams.get("backend") ?? e.searchParams.get("url") ?? r.get("backend") ?? e.origin;
		if (!i) throw Error("Could not find a pairing token in that link.");
		return {
			routes: D([a]),
			token: i,
			...e.searchParams.get("environmentId") ? { expectedEnvironmentId: e.searchParams.get("environmentId") } : {}
		};
	}
	if (!t?.trim()) throw Error("Paste a pairing link from T3 Code Settings → Browser.");
	return {
		routes: D([t]),
		token: n
	};
}, j = async (e, t, n = !1) => {
	let r = new URL(e);
	if (n && r.protocol !== "https:") throw Error(`Refusing insecure HTTP route ${e} for an HTTPS-paired environment.`);
	let i = `${r.origin}/.well-known/t3/environment`, a;
	try {
		a = await fetch(i, {
			method: "GET",
			headers: { Accept: "application/json" },
			cache: "no-store",
			credentials: "omit"
		});
	} catch (e) {
		let t = e instanceof Error ? e.message : String(e), n = r.protocol === "http:" ? " Check that HTTPS-Only Mode or a VPN is not upgrading/blocking this http:// address." : "";
		throw Error(`Could not reach ${r.origin} (${t}).${n}`, { cause: e });
	}
	if (!a.ok) throw Error(`Environment probe failed on ${r.origin} (${a.status}).`);
	let o = await a.json();
	if (typeof o.environmentId != "string" || o.environmentId.trim().length === 0) throw Error(`Invalid environment descriptor from ${r.origin}.`);
	if (t && o.environmentId !== t) throw Error(`Route ${r.origin} answered as environment ${o.environmentId}, expected ${t}.`);
	return {
		environmentId: o.environmentId,
		label: typeof o.label == "string" && o.label.trim().length > 0 ? o.label : r.host,
		route: r.origin
	};
}, M = async (e) => {
	let t = D(e.routes), n;
	for (let r of t) try {
		return await j(r, e.environmentId, e.requireHttps);
	} catch (e) {
		n = e;
	}
	throw n instanceof Error ? n : /* @__PURE__ */ Error("No reachable environment route.");
}, N = async (e, t) => {
	let n = null, r;
	for (let t of D(e.routes)) try {
		n = await j(t, e.expectedEnvironmentId, !1);
		break;
	} catch (e) {
		r = e;
	}
	if (!n) throw r instanceof Error ? r : /* @__PURE__ */ Error("Could not reach any environment route.");
	let i = await ne(), a = `${n.route}/oauth/token`, o = await d({
		method: "POST",
		url: a
	}), s = new URLSearchParams({
		grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
		subject_token: e.token,
		subject_token_type: "urn:t3:params:oauth:token-type:environment-bootstrap",
		requested_token_type: "urn:ietf:params:oauth:token-type:access_token",
		scope: y,
		client_label: t.deviceLabel,
		client_device_type: "desktop",
		client_os: i
	}), c = await fetch(a, {
		method: "POST",
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
			DPoP: o
		},
		body: s.toString(),
		credentials: "omit"
	});
	if (!c.ok) {
		let e = await c.text().catch(() => "");
		throw Error(`Pairing failed (${c.status}): ${e.slice(0, 200)}`);
	}
	let l = await c.json(), u = new URL(n.route), f = await T(), m = f.find((e) => e.environmentId === n.environmentId), h = {
		environmentId: n.environmentId,
		label: e.label ?? n.label,
		routes: D([
			...m?.routes ?? [],
			...e.routes,
			n.route
		]),
		activeRoute: n.route,
		requireHttps: u.protocol === "https:",
		loopbackShared: e.loopbackShared ?? p(u.hostname),
		accessToken: l.access_token,
		tokenType: l.token_type,
		expiresAtMs: Date.now() + Math.max(60, l.expires_in) * 1e3,
		enabled: !0,
		allowedOrigins: m?.allowedOrigins ?? [],
		allowAllOrigins: m?.allowAllOrigins ?? !0,
		needsRepair: !1
	};
	return await E([...f.filter((e) => e.environmentId !== h.environmentId), h]), h;
}, P = class extends Error {
	constructor(e = "Session expired or revoked. Pair this environment again.") {
		super(e), this.name = "EnvironmentSessionExpiredError";
	}
}, F = async (e, t) => {
	if (e.tokenType !== "DPoP" || Date.now() < e.expiresAtMs - 6e5) return e;
	let n = `${t}/oauth/token`, r = await d({
		method: "POST",
		url: n
	}), i = new URLSearchParams({
		grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
		subject_token: e.accessToken,
		subject_token_type: "urn:ietf:params:oauth:token-type:access_token",
		requested_token_type: "urn:ietf:params:oauth:token-type:access_token"
	}), a = await fetch(n, {
		method: "POST",
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
			DPoP: r
		},
		body: i.toString(),
		credentials: "omit"
	});
	if (!a.ok) {
		if (a.status === 401 || a.status === 403 || Date.now() >= e.expiresAtMs) throw new P(`Session expired (${a.status}). Pair ${e.label} again.`);
		return e;
	}
	let o = await a.json(), s = {
		...e,
		activeRoute: t,
		accessToken: o.access_token,
		tokenType: o.token_type,
		expiresAtMs: Date.now() + Math.max(60, o.expires_in) * 1e3,
		needsRepair: !1
	};
	return await E((await T()).map((e) => e.environmentId === s.environmentId ? s : e)), s;
}, I = async (e, t) => {
	let n = await F(e, t), r = `${t}/api/auth/websocket-ticket/media`, i = { Authorization: `${n.tokenType} ${n.accessToken}` };
	n.tokenType === "DPoP" && (i.DPoP = await d({
		method: "POST",
		url: r,
		accessToken: n.accessToken
	}));
	let a = await fetch(r, {
		method: "POST",
		headers: i,
		credentials: "omit"
	});
	if (!a.ok) {
		let e = await a.text().catch(() => "");
		throw Error(`Failed to mint WebSocket ticket (${a.status}): ${e.slice(0, 120)}`);
	}
	let o = await a.json();
	if (!o.ticket) throw Error("Server returned an empty WebSocket ticket.");
	let s = new URL(t), c = `${s.protocol === "https:" ? "wss:" : "ws:"}//${s.host}${b}`, l = new URLSearchParams({ wsTicket: o.ticket });
	if (n.tokenType === "DPoP") {
		let e = await d({
			method: "GET",
			url: `${s.origin}${b}`,
			accessToken: o.ticket
		});
		l.set("dpop", e);
	}
	return {
		wsUrl: `${c}?${l.toString()}`,
		env: n
	};
};
// src/annotator.ts
function ie(e) {
	let t = "__t3_annotator_host__", n = "data-t3-annotator-active", r = document.getElementById(t);
	r && r.remove(), document.documentElement.setAttribute(n, "1");
	let i = document.createElement("div");
	i.id = t, i.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:auto;font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',system-ui,sans-serif;line-height:1.35;direction:ltr;-webkit-font-smoothing:antialiased;";
	let a = i.attachShadow({ mode: "closed" }), o = "http://www.w3.org/2000/svg", s = (e = 12) => {
		let t = document.createElementNS(o, "svg");
		t.setAttribute("viewBox", "0 0 12 12"), t.setAttribute("width", String(e)), t.setAttribute("height", String(e)), t.setAttribute("fill", "none"), t.setAttribute("aria-hidden", "true");
		let n = document.createElementNS(o, "path");
		return n.setAttribute("d", "M3 3l6 6M9 3l-6 6"), n.setAttribute("stroke", "currentColor"), n.setAttribute("stroke-width", "1.5"), n.setAttribute("stroke-linecap", "round"), t.appendChild(n), t;
	}, c = document.createElement("style");
	c.textContent = "\n    :host {\n      color-scheme: dark;\n      --t3-font: -apple-system, BlinkMacSystemFont, \"Inter\", \"Segoe UI\", system-ui, sans-serif;\n      --t3-bg: #000000;\n      --t3-surface: #0d0d0d;\n      --t3-hover: rgba(255, 255, 255, 0.05);\n      --t3-active: rgba(255, 255, 255, 0.09);\n      --t3-border: rgba(255, 255, 255, 0.08);\n      --t3-input: rgba(255, 255, 255, 0.14);\n      --t3-fg: #f5f5f5;\n      --t3-muted: #a3a3a3;\n      --t3-faint: #808080;\n      --t3-primary: oklch(0.571 0.21 264);\n      --t3-primary-hover: oklch(0.61 0.21 264);\n      --t3-primary-wash: oklch(0.571 0.21 264 / 0.12);\n      --t3-danger: #f87171;\n      --t3-danger-bg: rgba(239, 68, 68, 0.14);\n      --t3-radius: 8px;\n      --t3-radius-sm: 6px;\n      --t3-shadow: 0 0 0 1px rgba(0, 0, 0, 0.42), 0 8px 24px rgba(0, 0, 0, 0.52);\n      --t3-ease: cubic-bezier(0.22, 1, 0.36, 1);\n      font-family: var(--t3-font);\n      font-size: 12px;\n      line-height: 1.35;\n      color: var(--t3-fg);\n      direction: ltr;\n      unicode-bidi: isolate;\n    }\n    :host > *, button, input {\n      direction: ltr;\n      unicode-bidi: isolate;\n      font-family: var(--t3-font);\n      letter-spacing: normal;\n      text-transform: none;\n      font-style: normal;\n      line-height: 1.35;\n    }\n    * { box-sizing: border-box; }\n    button:focus-visible {\n      outline: 2px solid var(--t3-primary);\n      outline-offset: 1px;\n    }\n    .backdrop { position: fixed; inset: 0; cursor: crosshair; }\n    .backdrop.mode-pick { cursor: default; }\n    .svg-layer { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; overflow: visible; }\n    .hover-box {\n      position: fixed; pointer-events: none; border: 1.5px solid var(--t3-primary);\n      background: var(--t3-primary-wash); border-radius: 4px; display: none;\n    }\n    .hover-tip {\n      position: fixed; pointer-events: none; display: none;\n      background: var(--t3-surface); color: var(--t3-fg); border: 1px solid var(--t3-input);\n      border-radius: var(--t3-radius-sm); padding: 3px 7px; font-size: 11px;\n      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;\n      white-space: nowrap; max-width: 320px; overflow: hidden; text-overflow: ellipsis;\n      box-shadow: var(--t3-shadow);\n    }\n    .pin-box {\n      position: fixed; pointer-events: none; border: 1.5px solid var(--t3-primary);\n      background: oklch(0.571 0.21 264 / 0.06); border-radius: 4px;\n    }\n    .pin-box.selected, .region-box.selected {\n      border-width: 1.5px; border-color: var(--t3-primary);\n      outline: 2px solid var(--t3-primary); outline-offset: 2px;\n      box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5);\n    }\n    .region-box .pin-badge { left: 10px; }\n    .region-box .pin-del { right: 10px; }\n    .region-box {\n      position: fixed; pointer-events: auto; cursor: move; border: 1.5px dashed var(--t3-primary);\n      background: oklch(0.571 0.21 264 / 0.08); border-radius: 4px;\n    }\n    .resize-handle {\n      position: absolute; width: 9px; height: 9px; border-radius: 999px;\n      background: #ffffff; border: 1.5px solid var(--t3-primary); pointer-events: auto;\n      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.45);\n    }\n    .resize-nw { top: -5px; left: -5px; cursor: nwse-resize; }\n    .resize-ne { top: -5px; right: -5px; cursor: nesw-resize; }\n    .resize-sw { bottom: -5px; left: -5px; cursor: nesw-resize; }\n    .resize-se { bottom: -5px; right: -5px; cursor: nwse-resize; }\n    .stroke-move {\n      position: fixed; height: 20px; padding: 0 6px; border-radius: var(--t3-radius-sm);\n      background: var(--t3-surface); color: var(--t3-fg); border: 1px solid var(--t3-input);\n      font-size: 10.5px; font-weight: 500; display: inline-flex; align-items: center; gap: 4px;\n      cursor: move; pointer-events: auto; transform: translate(-50%, -100%);\n      box-shadow: var(--t3-shadow);\n    }\n    .stroke-move.selected { border-color: var(--t3-primary); background: var(--t3-primary); color: #ffffff; }\n    .stroke-move.selected .ann-chip-x { color: rgba(255, 255, 255, 0.8); }\n    .stroke-move.selected .ann-chip-x:hover,\n    .stroke-move.selected .ann-chip-x:focus-visible { color: #ffffff; }\n    .pin-badge {\n      position: absolute; top: -9px; left: -9px; min-width: 18px; height: 18px; padding: 0 5px;\n      border-radius: 999px; background: var(--t3-primary); color: #ffffff;\n      border: 1.5px solid var(--t3-surface);\n      font-size: 10px; font-weight: 600;\n      display: flex; align-items: center; justify-content: center;\n      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45); pointer-events: auto; cursor: pointer;\n    }\n    .pin-badge:hover { background: var(--t3-primary-hover); }\n    .pin-del {\n      position: absolute; top: -9px; right: -9px; width: 18px; height: 18px;\n      border-radius: 999px; background: var(--t3-surface); color: var(--t3-muted);\n      border: 1px solid var(--t3-input);\n      display: flex; align-items: center; justify-content: center;\n      pointer-events: none; cursor: pointer; padding: 0;\n      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45);\n      opacity: 0; transition: opacity 100ms ease, background-color 100ms ease, color 100ms ease;\n    }\n    .pin-box.selected .pin-del,\n    .region-box.selected .pin-del,\n    .region-box:hover .pin-del,\n    .pin-del:hover,\n    .pin-del:focus-visible { opacity: 1; pointer-events: auto; }\n    .pin-del:hover, .pin-del:focus-visible { background: var(--t3-danger); border-color: var(--t3-danger); color: #ffffff; }\n    .pin-note {\n      position: absolute; left: 0; top: calc(100% + 7px);\n      max-width: min(240px, calc(100vw - 24px));\n      background: var(--t3-surface); color: var(--t3-fg); border: 1px solid var(--t3-input);\n      border-radius: var(--t3-radius-sm); padding: 3px 8px; font-size: 11px; line-height: 1.3;\n      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;\n      pointer-events: auto; cursor: pointer; box-shadow: var(--t3-shadow);\n    }\n    .pin-note.above { top: auto; bottom: calc(100% + 12px); }\n    .chips-row {\n      display: none; flex-wrap: wrap; gap: 4px; max-height: 56px; overflow-y: auto;\n      scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, 0.16) transparent;\n    }\n    .ann-chip {\n      display: inline-flex; align-items: center; gap: 2px;\n      background: var(--t3-hover); border: 1px solid var(--t3-border);\n      border-radius: var(--t3-radius-sm); padding: 1px 4px 1px 2px; font-size: 11px; color: var(--t3-muted);\n      transition: border-color 100ms ease, background-color 100ms ease, color 100ms ease;\n    }\n    .ann-chip:hover { color: var(--t3-fg); background: var(--t3-active); }\n    .ann-chip.selected {\n      background: var(--t3-primary-wash); border-color: var(--t3-primary); color: var(--t3-fg);\n    }\n    .ann-chip.selected .ann-chip-x { color: var(--t3-muted); }\n    .ann-chip-body {\n      appearance: none; border: none; background: transparent; color: inherit;\n      font: inherit; padding: 1px 3px; border-radius: 4px;\n      display: inline-flex; align-items: center; gap: 5px; cursor: pointer;\n    }\n    .chip-num {\n      min-width: 14px; height: 14px; padding: 0 3px; border-radius: 999px;\n      background: var(--t3-primary); color: #ffffff;\n      font-size: 9.5px; font-weight: 600;\n      display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0;\n    }\n    .chip-label {\n      max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;\n    }\n    .ann-chip-x {\n      appearance: none; border: none; background: transparent; color: var(--t3-faint);\n      cursor: pointer; padding: 0; width: 14px; height: 14px;\n      display: inline-flex; align-items: center; justify-content: center; border-radius: 3px;\n    }\n    .ann-chip-x:hover, .ann-chip-x:focus-visible { color: var(--t3-danger); }\n    .dock {\n      position: fixed; bottom: 16px; left: 50%;\n      width: min(520px, calc(100vw - 24px));\n      background: var(--t3-surface); color: var(--t3-fg);\n      border: 1px solid var(--t3-input); border-radius: var(--t3-radius);\n      box-shadow: var(--t3-shadow);\n      padding: 8px; display: flex; flex-direction: column; gap: 6px;\n      pointer-events: auto;\n      opacity: 0; transform: translate(-50%, 6px);\n      transition: opacity 110ms var(--t3-ease), transform 110ms var(--t3-ease);\n    }\n    .dock.ready { opacity: 1; transform: translate(-50%, 0); }\n    .dock.dock-top { top: 16px; bottom: auto; transform: translate(-50%, -6px); }\n    .dock.dock-top.ready { opacity: 1; transform: translate(-50%, 0); }\n    .row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }\n    .group { display: flex; align-items: center; gap: 4px; }\n    .seg-group {\n      display: inline-flex; align-items: center; gap: 2px;\n      padding: 2px; border-radius: var(--t3-radius-sm);\n      background: rgba(255, 255, 255, 0.04); border: 1px solid var(--t3-border);\n    }\n    .seg-btn {\n      appearance: none; border: none; background: transparent; color: var(--t3-muted);\n      border-radius: 4px; height: 22px; padding: 0 9px; font-size: 11.5px; font-weight: 500;\n      cursor: pointer; transition: background-color 100ms ease, color 100ms ease;\n    }\n    .seg-btn:hover { color: var(--t3-fg); }\n    .seg-btn.active { background: var(--t3-active); color: var(--t3-fg); }\n    .tool-btn {\n      appearance: none; border: 1px solid var(--t3-input); background: transparent;\n      color: var(--t3-fg); border-radius: var(--t3-radius-sm); height: 28px; padding: 0 10px;\n      font-size: 11.5px; font-weight: 500; cursor: pointer; white-space: nowrap;\n      display: inline-flex; align-items: center; justify-content: center;\n      transition: background-color 100ms ease, color 100ms ease, border-color 100ms ease;\n    }\n    .tool-btn:hover:not(:disabled) { background: var(--t3-hover); }\n    .tool-btn.ghost {\n      border-color: transparent; color: var(--t3-muted); height: 24px; padding: 0 7px;\n    }\n    .tool-btn.ghost:hover:not(:disabled) { background: var(--t3-hover); color: var(--t3-fg); }\n    .tool-btn.icon-close {\n      border-color: transparent; color: var(--t3-muted); width: 24px; height: 24px; padding: 0;\n      margin-right: -4px;\n    }\n    .tool-btn.icon-close:hover { background: var(--t3-hover); color: var(--t3-fg); }\n    .tool-btn.primary { background: var(--t3-primary); border-color: var(--t3-primary); color: #ffffff; }\n    .tool-btn.primary:hover:not(:disabled) { background: var(--t3-primary-hover); border-color: var(--t3-primary-hover); }\n    .tool-btn:disabled { opacity: 0.45; cursor: default; }\n    .tool-btn.primary:disabled {\n      background: var(--t3-hover); border-color: transparent; color: var(--t3-faint); opacity: 1;\n    }\n    .swatch {\n      width: 14px; height: 14px; border-radius: 999px; border: none;\n      cursor: pointer; padding: 0;\n    }\n    .swatch.active { box-shadow: 0 0 0 2px var(--t3-surface), 0 0 0 3px var(--t3-fg); }\n    .status-note {\n      font-size: 11px; color: var(--t3-muted); display: none;\n      max-width: 210px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;\n    }\n    .input-row { display: flex; align-items: center; gap: 6px; }\n    .comment {\n      flex: 1; min-width: 0; height: 28px; background: var(--t3-bg); color: var(--t3-fg);\n      border: 1px solid var(--t3-input); border-radius: var(--t3-radius-sm);\n      padding: 0 9px; font-size: 12px; font-family: inherit; outline: none;\n    }\n    .comment:focus, .comment:focus-visible { border-color: var(--t3-primary); outline: none; }\n    .comment::placeholder { color: var(--t3-faint); }\n    @media (prefers-reduced-motion: reduce) {\n      *, *::before, *::after { transition-duration: 0.01ms !important; }\n    }\n  ";
	let l = document.createElement("div");
	l.className = "backdrop mode-pick";
	let u = document.createElementNS(o, "svg");
	u.setAttribute("class", "svg-layer");
	let d = document.createElement("div"), f = document.createElement("div");
	f.className = "hover-box";
	let p = document.createElement("div");
	p.className = "hover-tip";
	let m = document.createElement("div");
	m.className = "dock";
	let h = document.createElement("div");
	h.className = "row";
	let g = document.createElement("div");
	g.className = "group";
	let _ = document.createElement("div");
	_.className = "seg-group", _.setAttribute("role", "tablist");
	let v = document.createElement("button");
	v.type = "button", v.className = "seg-btn active", v.setAttribute("role", "tab"), v.setAttribute("aria-selected", "true"), v.textContent = "Pick";
	let y = document.createElement("button");
	y.type = "button", y.className = "seg-btn", y.setAttribute("role", "tab"), y.setAttribute("aria-selected", "false"), y.textContent = "Box";
	let b = document.createElement("button");
	b.type = "button", b.className = "seg-btn", b.setAttribute("role", "tab"), b.setAttribute("aria-selected", "false"), b.textContent = "Draw";
	let ee = [
		{
			hex: "#ef4444",
			name: "Red"
		},
		{
			hex: "#5b7cfa",
			name: "Blue"
		},
		{
			hex: "#f59e0b",
			name: "Amber"
		},
		{
			hex: "#22c55e",
			name: "Green"
		}
	], x = ee[0].hex, S = document.createElement("div");
	S.className = "group", S.style.display = "none", S.style.marginLeft = "4px", S.style.gap = "6px";
	let te = [];
	for (let e of ee) {
		let t = document.createElement("button");
		t.type = "button";
		let n = e.hex === x;
		t.className = n ? "swatch active" : "swatch", t.style.background = e.hex, t.title = e.name, t.setAttribute("aria-label", `${e.name} ink`), t.setAttribute("aria-pressed", String(n)), t.addEventListener("click", (n) => {
			n.stopPropagation(), x = e.hex;
			for (let e of te) {
				let n = e === t;
				e.classList.toggle("active", n), e.setAttribute("aria-pressed", String(n));
			}
		}), te.push(t), S.appendChild(t);
	}
	_.append(v, y, b), g.append(_, S);
	let ne = document.createElement("div");
	ne.className = "group";
	let C = document.createElement("span");
	C.className = "status-note";
	let w = document.createElement("button");
	w.type = "button", w.className = "tool-btn ghost", w.textContent = "Undo", w.disabled = !0;
	let T = document.createElement("button");
	T.type = "button", T.className = "tool-btn ghost", T.textContent = "Clear", T.disabled = !0;
	let E = document.createElement("button");
	E.type = "button", E.className = "tool-btn icon-close", E.setAttribute("aria-label", "Cancel (Esc)"), E.title = "Cancel (Esc)", E.appendChild(s()), ne.append(C, w, T, E), h.append(g, ne);
	let re = document.createElement("div");
	re.className = "chips-row";
	let D = document.createElement("div");
	D.className = "input-row";
	let O = document.createElement("input");
	O.type = "text", O.className = "comment", O.placeholder = "Describe what to change…";
	let k = document.createElement("button");
	k.type = "button", k.className = "tool-btn", k.textContent = "Attach", k.title = "Attach to draft", k.disabled = !0;
	let A = document.createElement("button");
	A.type = "button", A.className = "tool-btn primary", A.textContent = "Send", A.title = "Send to T3 (⌘↵)", A.disabled = !0, D.append(O, k, A), m.append(h, re, D), a.append(c, l, u, d, f, p, m);
	let j = "pick", M = [], N = [], P = [], F = [], I = null, ie = "", ae = (e) => {
		let t = e.node, n = (t.getAttribute("aria-label") || t.getAttribute("title") || t.placeholder || t.getAttribute("alt") || t.innerText || t.textContent || e.element.tagName).replace(/\s+/g, " ").trim() || e.element.tagName;
		return {
			full: n,
			short: n.length > 20 ? `${n.slice(0, 19).trimEnd()}…` : n
		};
	}, oe = (e) => {
		if (!e) return null;
		if (e.kind === "element") {
			let t = M.findIndex((t) => t.id === e.id);
			if (t < 0) return null;
			let n = M[t];
			return {
				mark: n,
				rect: n.rect,
				label: ae(n).short
			};
		}
		if (e.kind === "region") {
			let t = N.findIndex((t) => t.id === e.id);
			return t >= 0 ? {
				mark: N[t],
				rect: N[t].rect,
				label: `Box ${t + 1}`
			} : null;
		}
		let t = P.findIndex((t) => t.id === e.id);
		return t >= 0 ? {
			mark: P[t],
			rect: P[t].bounds,
			label: `Draw ${t + 1}`
		} : null;
	}, se = () => {
		if (Oe) return;
		let e = M.length + N.length + P.length > 0 || ie.trim().length > 0;
		k.disabled = !e, A.disabled = !e;
	}, L = () => {
		let e = [
			...M.map((e) => ({
				rect: e.rect,
				selected: I?.kind === "element" && I.id === e.id
			})),
			...N.map((e) => ({
				rect: e.rect,
				selected: I?.kind === "region" && I.id === e.id
			})),
			...P.map((e) => ({
				rect: e.bounds,
				selected: I?.kind === "stroke" && I.id === e.id
			}))
		];
		if (e.length === 0) {
			m.classList.remove("dock-top");
			return;
		}
		let t = window.innerWidth, n = window.innerHeight, r = m.offsetWidth || Math.min(520, t - 24), i = (m.offsetHeight || 96) + 16 + 8, a = (t - r) / 2, o = a + r, s = (t, n) => {
			let r = 0;
			for (let i of e) {
				let e = i.rect, s = e.x < o + 8 && e.x + e.width > a - 8, c = e.y < n && e.y + e.height > t;
				s && c && (r += i.selected ? 10 : 1);
			}
			return r;
		}, c = s(n - i, n), l = s(0, i);
		m.classList.toggle("dock-top", c > 0 && l < c);
	}, R = () => {
		let e = oe(I);
		e ? (O.value = e.mark.note, O.placeholder = `Note for ${e.label}…`) : (I = null, O.value = ie, O.placeholder = "Describe what to change…");
	}, z = (e, t = !1) => {
		I = e, e && (f.style.display = "none", p.style.display = "none"), R(), L(), ye(), t && O.focus();
	};
	O.addEventListener("input", () => {
		let e = oe(I);
		e ? (e.mark.note = O.value, ye()) : ie = O.value, se();
	});
	let B = null, V = null, H = null, U = null, ce = () => {
		if (B = null, V &&= (V.remove(), null), U &&= (U.poly.remove(), null), H !== null) {
			try {
				l.releasePointerCapture(H);
			} catch {}
			H = null;
		}
	}, le = (e) => {
		ce(), j = e, l.className = e === "pick" ? "backdrop mode-pick" : "backdrop", v.classList.toggle("active", e === "pick"), y.classList.toggle("active", e === "box"), b.classList.toggle("active", e === "draw"), v.setAttribute("aria-selected", String(e === "pick")), y.setAttribute("aria-selected", String(e === "box")), b.setAttribute("aria-selected", String(e === "draw")), S.style.display = e === "draw" ? "flex" : "none", e !== "pick" && (f.style.display = "none", p.style.display = "none");
	}, ue = [
		{
			btn: v,
			mode: "pick"
		},
		{
			btn: y,
			mode: "box"
		},
		{
			btn: b,
			mode: "draw"
		}
	];
	_.addEventListener("keydown", (e) => {
		if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && e.key !== "Home" && e.key !== "End") return;
		let t = ue.findIndex((e) => e.mode === j);
		if (t < 0) return;
		e.preventDefault(), e.stopPropagation();
		let n = e.key === "Home" ? 0 : e.key === "End" ? ue.length - 1 : (t + (e.key === "ArrowRight" ? 1 : ue.length - 1)) % ue.length, r = ue[n];
		le(r.mode), r.btn.focus();
	}), v.addEventListener("click", (e) => {
		e.stopPropagation(), le("pick");
	}), y.addEventListener("click", (e) => {
		e.stopPropagation(), le("box");
	}), b.addEventListener("click", (e) => {
		e.stopPropagation(), le("draw");
	});
	let de = (e) => typeof CSS < "u" && typeof CSS.escape == "function" ? CSS.escape(e) : e.replace(/([^\w-])/g, "\\$1"), fe = (e) => {
		if (e.id) return `#${de(e.id)}`;
		let t = e.getAttribute("data-testid") || e.getAttribute("data-test-id");
		if (t) return `[data-testid="${t.replace(/"/g, "\\\"")}"]`;
		let n = [], r = e;
		for (let e = 0; r && e < 5 && r.tagName !== "BODY" && r.tagName !== "HTML"; e++) {
			let e = r.tagName.toLowerCase();
			if (r.id) {
				n.unshift(`#${de(r.id)}`);
				break;
			}
			let t = `${e}${Array.from(r.classList).filter((e) => e.length > 0 && e.length < 36 && !/[:[\]()]/.test(e)).slice(0, 2).map((e) => `.${de(e)}`).join("")}`, i = r.parentElement;
			if (i) {
				let e = Array.from(i.children).filter((e) => e.tagName === r.tagName);
				e.length > 1 && (t += `:nth-of-type(${e.indexOf(r) + 1})`);
			}
			n.unshift(t), r = i;
		}
		return n.join(" > ") || e.tagName.toLowerCase();
	}, pe = (e) => {
		let t = e, n = Object.keys(t).find((e) => e.startsWith("__reactFiber$") || e.startsWith("__reactInternalInstance$"));
		if (!n) return null;
		let r = t[n];
		for (let e = 0; e < 20 && r; e++) {
			let e = r.type;
			if (e && typeof e != "string") {
				let t = e.displayName || e.name;
				if (t && /^[A-Z]/.test(t)) return t;
			}
			r = r.return ?? null;
		}
		return null;
	}, me = (e) => {
		let t = e.getBoundingClientRect(), n = getComputedStyle(e), r = [
			`display:${n.display}`,
			`position:${n.position}`,
			`size:${Math.round(t.width)}x${Math.round(t.height)}`,
			`color:${n.color}`,
			`bg:${n.backgroundColor}`,
			`font:${n.fontWeight} ${n.fontSize}`,
			n.padding === "0px" ? "" : `padding:${n.padding}`,
			n.borderRadius === "0px" ? "" : `radius:${n.borderRadius}`
		].filter(Boolean).join("; "), i = e.tagName.toLowerCase(), a = (e.textContent || "").replace(/\s+/g, " ").trim().slice(0, 140), o = Array.from(e.attributes).filter((e) => [
			"id",
			"class",
			"href",
			"role",
			"type",
			"name",
			"aria-label",
			"data-testid"
		].includes(e.name)).map((e) => `${e.name}="${e.value.slice(0, 80)}"`).join(" "), s = `<${i}${o ? " " + o : ""}>${a}</${i}>`.slice(0, 400);
		return {
			rect: {
				x: Math.round(t.left),
				y: Math.round(t.top),
				width: Math.round(t.width),
				height: Math.round(t.height)
			},
			element: {
				pageUrl: location.href,
				pageTitle: document.title || null,
				tagName: i,
				selector: fe(e),
				htmlPreview: s,
				componentName: pe(e),
				source: null,
				stack: [],
				styles: r,
				pickedAt: (/* @__PURE__ */ new Date()).toISOString()
			}
		};
	}, W = (e, t) => {
		if (e === "element") {
			let e = M.findIndex((e) => e.id === t);
			e >= 0 && M.splice(e, 1);
		} else if (e === "region") {
			let e = N.findIndex((e) => e.id === t);
			e >= 0 && N.splice(e, 1);
		} else {
			let e = P.findIndex((e) => e.id === t);
			e >= 0 && P.splice(e, 1);
		}
		let n = F.findIndex((n) => n.kind === e && n.id === t);
		if (n >= 0 && F.splice(n, 1), I?.kind === e && I.id === t) {
			let e = F[F.length - 1] ?? null;
			I = e ? {
				kind: e.kind,
				id: e.id
			} : null, R();
		}
		L(), ye();
	}, G = null, he = (e) => {
		if (G) {
			e.preventDefault();
			let t = Math.round(e.clientX - G.startX), n = Math.round(e.clientY - G.startY), r = window.scrollX, i = window.scrollY;
			if (G.kind === "move-region") {
				let e = {
					...G.origDocRect,
					x: G.origDocRect.x + t,
					y: G.origDocRect.y + n
				};
				G.region.docRect = e, G.region.rect = {
					...e,
					x: Math.round(e.x - r),
					y: Math.round(e.y - i)
				}, ye();
				return;
			}
			if (G.kind === "resize-region") {
				let e = G.origDocRect, a = e.x, o = e.y, s = e.x + e.width, c = e.y + e.height;
				(G.corner === "nw" || G.corner === "sw") && (a = Math.min(s - 18, e.x + t)), (G.corner === "ne" || G.corner === "se") && (s = Math.max(a + 18, e.x + e.width + t)), (G.corner === "nw" || G.corner === "ne") && (o = Math.min(c - 18, e.y + n)), (G.corner === "sw" || G.corner === "se") && (c = Math.max(o + 18, e.y + e.height + n));
				let l = {
					x: a,
					y: o,
					width: s - a,
					height: c - o
				};
				G.region.docRect = l, G.region.rect = {
					...l,
					x: Math.round(l.x - r),
					y: Math.round(l.y - i)
				}, ye();
				return;
			}
			if (G.kind === "move-stroke") {
				let e = G.origDocPoints.map((e) => ({
					x: e.x + t,
					y: e.y + n
				})), a = 1e400, o = 1e400, s = -1e400, c = -1e400, l = e.map((e) => {
					let t = Math.round(e.x - r), n = Math.round(e.y - i);
					return t < a && (a = t), n < o && (o = n), t > s && (s = t), n > c && (c = n), {
						x: t,
						y: n
					};
				});
				G.stroke.docPoints = e, G.stroke.points = l, G.stroke.bounds = {
					x: a,
					y: o,
					width: Math.max(4, s - a),
					height: Math.max(4, c - o)
				}, ye();
			}
		} else (B || U) && (e.preventDefault(), Te(e.clientX, e.clientY));
	}, ge = (e) => {
		G ? (G = null, L(), ye()) : (B || U) && Ee(e.clientX, e.clientY);
	}, _e = () => {
		G && (G = null, L(), ye()), ce();
	}, ve = (e, t) => {
		let n = e.offsetWidth;
		if (n <= 0) return;
		let r = window.innerWidth - 8 - n, i = Math.max(8, Math.min(r, t));
		e.style.left = `${Math.round(i - t)}px`;
	}, ye = () => {
		d.textContent = "", u.textContent = "", re.textContent = "";
		let e = [], t = [], n = !m.classList.contains("dock-top"), r = (m.offsetHeight || 96) + 24, i = n ? window.innerHeight - r : window.innerHeight - 36;
		M.forEach((t, n) => {
			let r = I?.kind === "element" && I.id === t.id, a = document.createElement("div");
			a.className = r ? "pin-box selected" : "pin-box", a.style.left = `${t.rect.x}px`, a.style.top = `${t.rect.y}px`, a.style.width = `${t.rect.width}px`, a.style.height = `${t.rect.height}px`;
			let o = document.createElement("button");
			o.type = "button", o.className = "pin-badge", o.title = "Click to edit note for this element", o.textContent = String(n + 1), t.rect.y < 14 && (o.style.top = "2px"), t.rect.x < 14 && (o.style.left = "2px"), o.addEventListener("pointerdown", (e) => e.stopPropagation()), o.addEventListener("click", (e) => {
				e.stopPropagation(), z({
					kind: "element",
					id: t.id
				}, !0);
			});
			let c = document.createElement("button");
			if (c.type = "button", c.className = "pin-del", c.title = "Remove this element", c.setAttribute("aria-label", `Remove element #${n + 1}`), t.rect.y < 14 && (c.style.top = "2px"), t.rect.x + t.rect.width > window.innerWidth - 14 && (c.style.right = "2px"), c.appendChild(s(10)), c.addEventListener("pointerdown", (e) => e.stopPropagation()), c.addEventListener("click", (e) => {
				e.stopPropagation(), W("element", t.id);
			}), a.append(o, c), t.note.trim()) {
				let n = document.createElement("div");
				n.className = t.rect.y + t.rect.height + 34 > i ? "pin-note above" : "pin-note", n.textContent = t.note.trim(), n.addEventListener("pointerdown", (e) => e.stopPropagation()), n.addEventListener("click", (e) => {
					e.stopPropagation(), z({
						kind: "element",
						id: t.id
					}, !0);
				}), a.appendChild(n), e.push({
					el: n,
					boxLeft: t.rect.x
				});
			}
			d.appendChild(a);
			let l = ae(t), u = document.createElement("span");
			u.className = r ? "ann-chip selected" : "ann-chip";
			let f = document.createElement("button");
			f.type = "button", f.className = "ann-chip-body", f.title = l.full, f.setAttribute("aria-pressed", String(r)), f.addEventListener("click", (e) => {
				e.stopPropagation(), z({
					kind: "element",
					id: t.id
				}, !0);
			}), f.addEventListener("keydown", (e) => {
				(e.key === "Backspace" || e.key === "Delete") && (e.preventDefault(), e.stopPropagation(), W("element", t.id));
			});
			let p = document.createElement("span");
			p.className = "chip-num", p.textContent = String(n + 1);
			let m = document.createElement("span");
			m.className = "chip-label", m.textContent = l.short, f.append(p, m);
			let h = document.createElement("button");
			h.type = "button", h.className = "ann-chip-x", h.setAttribute("aria-label", `Remove ${l.full}`), h.title = `Remove ${l.full}`, h.appendChild(s(10)), h.addEventListener("click", (e) => {
				e.stopPropagation(), W("element", t.id);
			}), u.append(f, h), re.appendChild(u);
		}), N.forEach((t, n) => {
			let r = I?.kind === "region" && I.id === t.id, a = document.createElement("div");
			a.className = r ? "region-box selected" : "region-box", a.style.left = `${t.rect.x}px`, a.style.top = `${t.rect.y}px`, a.style.width = `${t.rect.width}px`, a.style.height = `${t.rect.height}px`, a.addEventListener("pointerdown", (e) => {
				e.button === 0 && (e.stopPropagation(), e.preventDefault(), z({
					kind: "region",
					id: t.id
				}, !1), G = {
					kind: "move-region",
					region: t,
					startX: e.clientX,
					startY: e.clientY,
					origDocRect: { ...t.docRect }
				});
			});
			let o = document.createElement("button");
			o.type = "button", o.className = "pin-badge", o.title = "Click to edit note for this box", o.textContent = `R${n + 1}`, t.rect.y < 14 && (o.style.top = "4px"), o.addEventListener("pointerdown", (e) => e.stopPropagation()), o.addEventListener("click", (e) => {
				e.stopPropagation(), z({
					kind: "region",
					id: t.id
				}, !0);
			});
			let c = document.createElement("button");
			c.type = "button", c.className = "pin-del", c.title = "Remove this box", c.setAttribute("aria-label", `Remove Box ${n + 1}`), t.rect.y < 14 && (c.style.top = "4px"), c.appendChild(s(10)), c.addEventListener("pointerdown", (e) => e.stopPropagation()), c.addEventListener("click", (e) => {
				e.stopPropagation(), W("region", t.id);
			});
			for (let e of [
				"nw",
				"ne",
				"sw",
				"se"
			]) {
				let n = document.createElement("div");
				n.className = `resize-handle resize-${e}`, n.addEventListener("pointerdown", (n) => {
					n.button === 0 && (n.stopPropagation(), n.preventDefault(), z({
						kind: "region",
						id: t.id
					}, !1), G = {
						kind: "resize-region",
						region: t,
						corner: e,
						startX: n.clientX,
						startY: n.clientY,
						origDocRect: { ...t.docRect }
					});
				}), a.appendChild(n);
			}
			if (a.append(o, c), t.note.trim()) {
				let n = document.createElement("div");
				n.className = t.rect.y + t.rect.height + 34 > i ? "pin-note above" : "pin-note", n.textContent = t.note.trim(), n.addEventListener("pointerdown", (e) => e.stopPropagation()), n.addEventListener("click", (e) => {
					e.stopPropagation(), z({
						kind: "region",
						id: t.id
					}, !0);
				}), a.appendChild(n), e.push({
					el: n,
					boxLeft: t.rect.x
				});
			}
			d.appendChild(a);
			let l = document.createElement("span");
			l.className = r ? "ann-chip selected" : "ann-chip";
			let u = document.createElement("button");
			u.type = "button", u.className = "ann-chip-body", u.setAttribute("aria-pressed", String(r)), u.addEventListener("click", (e) => {
				e.stopPropagation(), z({
					kind: "region",
					id: t.id
				}, !0);
			}), u.addEventListener("keydown", (e) => {
				(e.key === "Backspace" || e.key === "Delete") && (e.preventDefault(), e.stopPropagation(), W("region", t.id));
			});
			let f = document.createElement("span");
			f.className = "chip-num", f.textContent = `R${n + 1}`;
			let p = document.createElement("span");
			p.className = "chip-label", p.textContent = `Box ${n + 1}`, u.append(f, p);
			let m = document.createElement("button");
			m.type = "button", m.className = "ann-chip-x", m.setAttribute("aria-label", `Remove Box ${n + 1}`), m.title = `Remove Box ${n + 1}`, m.appendChild(s(10)), m.addEventListener("click", (e) => {
				e.stopPropagation(), W("region", t.id);
			}), l.append(u, m), re.appendChild(l);
		}), P.forEach((e, n) => {
			let r = I?.kind === "stroke" && I.id === e.id, i = document.createElementNS(o, "polyline");
			i.setAttribute("fill", "none"), i.setAttribute("stroke", e.color), i.setAttribute("stroke-width", String(r ? e.width + 1.5 : e.width)), i.setAttribute("stroke-linecap", "round"), i.setAttribute("stroke-linejoin", "round"), i.setAttribute("points", e.points.map((e) => `${e.x},${e.y}`).join(" ")), u.appendChild(i);
			let a = e.points[0];
			if (a) {
				let i = document.createElement("div");
				i.className = r ? "stroke-move selected" : "stroke-move", i.style.left = `${a.x}px`, i.style.top = `${Math.max(24, a.y - 6)}px`, i.title = "Drag to move or click to edit note";
				let o = document.createElement("span");
				o.textContent = e.note.trim() ? `D${n + 1}: ${e.note.trim().slice(0, 20)}` : `D${n + 1}`, i.addEventListener("pointerdown", (t) => {
					t.button === 0 && (t.stopPropagation(), t.preventDefault(), z({
						kind: "stroke",
						id: e.id
					}, !1), G = {
						kind: "move-stroke",
						stroke: e,
						startX: t.clientX,
						startY: t.clientY,
						origDocPoints: e.docPoints.map((e) => ({ ...e }))
					});
				}), i.addEventListener("click", (t) => {
					t.stopPropagation(), z({
						kind: "stroke",
						id: e.id
					}, !0);
				});
				let c = document.createElement("button");
				c.type = "button", c.className = "ann-chip-x", c.title = "Remove this drawing", c.setAttribute("aria-label", `Remove Draw ${n + 1}`), c.appendChild(s(10)), c.addEventListener("pointerdown", (e) => e.stopPropagation()), c.addEventListener("click", (t) => {
					t.stopPropagation(), W("stroke", e.id);
				}), i.append(o, c), d.appendChild(i), t.push({
					el: i,
					anchorX: a.x
				});
			}
			let c = document.createElement("span");
			c.className = r ? "ann-chip selected" : "ann-chip";
			let l = document.createElement("button");
			l.type = "button", l.className = "ann-chip-body", l.setAttribute("aria-pressed", String(r)), l.addEventListener("click", (t) => {
				t.stopPropagation(), z({
					kind: "stroke",
					id: e.id
				}, !0);
			}), l.addEventListener("keydown", (t) => {
				(t.key === "Backspace" || t.key === "Delete") && (t.preventDefault(), t.stopPropagation(), W("stroke", e.id));
			});
			let f = document.createElement("span");
			f.style.cssText = `width:8px;height:8px;border-radius:999px;background:${e.color};display:inline-block;flex-shrink:0;`;
			let p = document.createElement("span");
			p.className = "chip-label", p.textContent = `Draw ${n + 1}`, l.append(f, p);
			let m = document.createElement("button");
			m.type = "button", m.className = "ann-chip-x", m.setAttribute("aria-label", `Remove Draw ${n + 1}`), m.title = `Remove Draw ${n + 1}`, m.appendChild(s(10)), m.addEventListener("click", (t) => {
				t.stopPropagation(), W("stroke", e.id);
			}), c.append(l, m), re.appendChild(c);
		});
		let a = M.length + N.length + P.length;
		re.style.display = a > 0 ? "flex" : "none";
		let c = a > 0;
		w.disabled = !c, T.disabled = !c, se(), L();
		for (let t of e) ve(t.el, t.boxLeft);
		let l = window.innerWidth;
		for (let e of t) {
			let t = Math.ceil((e.el.offsetWidth || 40) / 2), n = Math.max(t + 8, Math.min(l - t - 8, e.anchorX));
			e.el.style.left = `${n}px`;
		}
	}, be = (e, t) => {
		i.style.pointerEvents = "none";
		let n = document.elementsFromPoint(e, t);
		i.style.pointerEvents = "auto";
		for (let e of n) if (!(e === i || e.hasAttribute("data-t3-agent-hud") || e.id === "__t3_agent_hud_host__" || e.tagName === "HTML" || e.tagName === "BODY")) return e;
		return null;
	}, xe = null, Se = null, Ce = 0, we = (e) => {
		if (Se = e, !e || j !== "pick" || M.some((t) => t.node === e)) {
			f.style.display = "none", p.style.display = "none";
			return;
		}
		let t = e.getBoundingClientRect();
		if (t.width <= 0 || t.height <= 0) {
			f.style.display = "none", p.style.display = "none";
			return;
		}
		f.style.display = "block", f.style.left = `${t.left}px`, f.style.top = `${t.top}px`, f.style.width = `${t.width}px`, f.style.height = `${t.height}px`;
		let n = fe(e);
		p.style.display = "block", p.textContent = `${n} · ${Math.round(t.width)}×${Math.round(t.height)}`;
		let r = p.offsetWidth || 220;
		p.style.left = `${Math.max(8, Math.min(window.innerWidth - r - 8, t.left))}px`;
		let i = t.top >= 36 ? t.top - 28 : Math.min(window.innerHeight - 32, t.bottom + 8);
		p.style.top = `${Math.max(8, i)}px`;
	};
	m.addEventListener("pointerenter", () => we(null));
	let K = () => {
		Ce ||= requestAnimationFrame(() => {
			Ce = 0;
			let e = !1;
			for (let t of M) {
				if (!t.node.isConnected) continue;
				let n = t.node.getBoundingClientRect(), r = {
					x: Math.round(n.left),
					y: Math.round(n.top),
					width: Math.round(n.width),
					height: Math.round(n.height)
				};
				(r.x !== t.rect.x || r.y !== t.rect.y || r.width !== t.rect.width || r.height !== t.rect.height) && (t.rect = r, e = !0);
			}
			let t = window.scrollX, n = window.scrollY;
			for (let r of N) {
				let i = Math.round(r.docRect.x - t), a = Math.round(r.docRect.y - n);
				(i !== r.rect.x || a !== r.rect.y) && (r.rect = {
					...r.docRect,
					x: i,
					y: a
				}, e = !0);
			}
			for (let r of P) {
				let i = 1e400, a = 1e400, o = -1e400, s = -1e400, c = r.docPoints.map((e) => {
					let r = Math.round(e.x - t), c = Math.round(e.y - n);
					return r < i && (i = r), c < a && (a = c), r > o && (o = r), c > s && (s = c), {
						x: r,
						y: c
					};
				});
				c[0] && r.points[0] && (c[0].x !== r.points[0].x || c[0].y !== r.points[0].y) && (r.points = c, r.bounds = {
					x: i,
					y: a,
					width: Math.max(4, o - i),
					height: Math.max(4, s - a)
				}, e = !0);
			}
			if (e ? (L(), ye()) : L(), j === "pick") {
				let e = xe ? be(xe.x, xe.y) : Se;
				we(e);
			}
		});
	}, Te = (e, t) => {
		if (j === "box" && B && V) {
			let n = Math.min(B.x, e), r = Math.min(B.y, t), i = Math.abs(e - B.x), a = Math.abs(t - B.y);
			return V.style.left = `${n}px`, V.style.top = `${r}px`, V.style.width = `${i}px`, V.style.height = `${a}px`, !0;
		}
		if (j === "draw" && U) {
			let n = U.points[U.points.length - 1];
			return (!n || Math.hypot(e - n.x, t - n.y) >= 2.5) && (U.points.push({
				x: Math.round(e),
				y: Math.round(t)
			}), U.poly.setAttribute("points", U.points.map((e) => `${e.x},${e.y}`).join(" "))), !0;
		}
		return !1;
	};
	l.addEventListener("pointermove", (e) => {
		xe = {
			x: e.clientX,
			y: e.clientY
		}, j === "pick" ? we(be(e.clientX, e.clientY)) : Te(e.clientX, e.clientY);
	}), l.addEventListener("pointerdown", (e) => {
		if (e.button === 0) {
			if (e.preventDefault(), j === "pick") {
				let t = be(e.clientX, e.clientY);
				if (!t) return;
				let n = M.findIndex((e) => e.node === t);
				if (n >= 0) {
					let e = M[n];
					we(null), z({
						kind: "element",
						id: e.id
					}, !0);
				} else {
					let e = me(t), n = `el-${Date.now().toString(36)}-${M.length + 1}`;
					M.push({
						id: n,
						node: t,
						element: e.element,
						rect: e.rect,
						note: ""
					}), F.push({
						kind: "element",
						id: n
					}), we(null), z({
						kind: "element",
						id: n
					}, !0);
				}
			} else if (j === "box") {
				ce(), B = {
					x: e.clientX,
					y: e.clientY
				}, V = document.createElement("div"), V.className = "region-box", V.style.pointerEvents = "none", V.style.left = `${e.clientX}px`, V.style.top = `${e.clientY}px`, V.style.width = "0px", V.style.height = "0px", d.appendChild(V), H = e.pointerId;
				try {
					l.setPointerCapture(e.pointerId);
				} catch {}
			} else if (j === "draw") {
				ce();
				let t = document.createElementNS(o, "polyline");
				t.setAttribute("fill", "none"), t.setAttribute("stroke", x), t.setAttribute("stroke-width", "3"), t.setAttribute("stroke-linecap", "round"), t.setAttribute("stroke-linejoin", "round");
				let n = {
					x: Math.round(e.clientX),
					y: Math.round(e.clientY)
				};
				t.setAttribute("points", `${n.x},${n.y}`), u.appendChild(t), U = {
					color: x,
					points: [n],
					poly: t
				}, H = e.pointerId;
				try {
					l.setPointerCapture(e.pointerId);
				} catch {}
			}
		}
	});
	let Ee = (e, t) => {
		if (H !== null) {
			try {
				l.releasePointerCapture(H);
			} catch {}
			H = null;
		}
		if (j === "box" && B) {
			let n = Math.round(Math.min(B.x, e)), r = Math.round(Math.min(B.y, t)), i = Math.round(Math.abs(e - B.x)), a = Math.round(Math.abs(t - B.y));
			if (B = null, V &&= (V.remove(), null), i >= 10 && a >= 10) {
				let e = `reg-${Date.now().toString(36)}-${N.length + 1}`;
				N.push({
					id: e,
					docRect: {
						x: n + window.scrollX,
						y: r + window.scrollY,
						width: i,
						height: a
					},
					rect: {
						x: n,
						y: r,
						width: i,
						height: a
					},
					note: ""
				}), F.push({
					kind: "region",
					id: e
				}), z({
					kind: "region",
					id: e
				}, !0);
			}
		} else if (j === "draw" && U) {
			let e = U.points, t = U.color;
			if (U = null, e.length >= 2) {
				let n = 1e400, r = 1e400, i = -1e400, a = -1e400;
				for (let t of e) t.x < n && (n = t.x), t.y < r && (r = t.y), t.x > i && (i = t.x), t.y > a && (a = t.y);
				let o = `stk-${Date.now().toString(36)}-${P.length + 1}`, s = window.scrollX, c = window.scrollY;
				P.push({
					id: o,
					color: t,
					width: 3,
					docPoints: e.map((e) => ({
						x: e.x + s,
						y: e.y + c
					})),
					points: e,
					bounds: {
						x: n,
						y: r,
						width: Math.max(4, i - n),
						height: Math.max(4, a - r)
					},
					note: ""
				}), F.push({
					kind: "stroke",
					id: o
				}), z({
					kind: "stroke",
					id: o
				}, !0);
				return;
			}
			ye();
		}
	};
	l.addEventListener("pointerup", (e) => Ee(e.clientX, e.clientY)), l.addEventListener("wheel", (e) => {
		if (e.ctrlKey) return;
		let t = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1, n = e.deltaX * t, r = e.deltaY * t, i = be(e.clientX, e.clientY), a = !1;
		for (; i && i !== document.documentElement && i !== document.body;) {
			let e = window.getComputedStyle(i), t = Math.abs(r) > 0 && /(auto|scroll|overlay)/.test(e.overflowY) && i.scrollHeight > i.clientHeight + 1, o = Math.abs(n) > 0 && /(auto|scroll|overlay)/.test(e.overflowX) && i.scrollWidth > i.clientWidth + 1;
			if (t || o) {
				let e = i.scrollTop, t = i.scrollLeft;
				if (i.scrollBy({
					left: n,
					top: r,
					behavior: "instant"
				}), i.scrollTop !== e || i.scrollLeft !== t) {
					a = !0;
					break;
				}
			}
			i = i.parentElement;
		}
		a || window.scrollBy({
			left: n,
			top: r,
			behavior: "instant"
		}), e.preventDefault(), K();
	}, { passive: !1 }), w.addEventListener("click", (e) => {
		e.stopPropagation();
		let t = F.pop();
		t && W(t.kind, t.id);
	}), T.addEventListener("click", (e) => {
		e.stopPropagation(), M.length = 0, N.length = 0, P.length = 0, F.length = 0, I = null, ie = "", R(), L(), ye();
	});
	let q = (t = !1) => {
		if (Ce && cancelAnimationFrame(Ce), window.removeEventListener("keydown", Ae, !0), window.removeEventListener("scroll", K, !0), window.removeEventListener("resize", K), window.removeEventListener("pointermove", he, !0), window.removeEventListener("pointerup", ge, !0), window.removeEventListener("pointercancel", _e, !0), ce(), document.documentElement.removeAttribute(n), t && e.mode === "cdp" && e.bindingName && e.nonce) {
			let t = window[e.bindingName];
			typeof t == "function" && t(JSON.stringify({
				nonce: e.nonce,
				action: "annotation-cancel"
			}));
		} else t && e.mode === "runtime" && e.nonce && chrome.runtime.sendMessage({
			type: "cancelAnnotation",
			nonce: e.nonce
		}, () => {
			chrome.runtime.lastError;
		});
		i.remove();
	}, De = (e) => {
		let t = Math.max(1, window.innerWidth), n = Math.max(1, window.innerHeight);
		if (!e) return {
			x: 0,
			y: 0,
			width: t,
			height: n
		};
		let r = Math.max(0, Math.floor(e.x - 48)), i = Math.max(0, Math.floor(e.y - 48)), a = Math.min(t, Math.ceil(e.x + e.width + 48)), o = Math.min(n, Math.ceil(e.y + e.height + 48));
		return {
			x: r,
			y: i,
			width: Math.max(64, a - r),
			height: Math.max(64, o - i)
		};
	}, Oe = !1, ke = (t) => {
		if (Oe) return;
		if (M.length + N.length + P.length === 0 && !ie.trim()) {
			O.focus();
			return;
		}
		Oe = !0, k.disabled = !0, A.disabled = !0;
		let n = (/* @__PURE__ */ new Date()).toISOString(), r = Math.max(1, window.innerWidth), i = Math.max(1, window.innerHeight), a = Math.max(1, window.devicePixelRatio || 1), o = `ext-ann-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, s = [];
		for (let e of M) s.push({
			comment: e.note.trim(),
			elements: [{
				id: e.id,
				element: e.element,
				rect: e.rect
			}],
			regions: [],
			strokes: [],
			cropRect: De(e.rect)
		});
		for (let e of N) s.push({
			comment: e.note.trim(),
			elements: [],
			regions: [{
				id: e.id,
				rect: e.rect
			}],
			strokes: [],
			cropRect: De(e.rect)
		});
		for (let e of P) s.push({
			comment: e.note.trim(),
			elements: [],
			regions: [],
			strokes: [{
				id: e.id,
				color: e.color,
				width: e.width,
				points: e.points,
				bounds: e.bounds
			}],
			cropRect: De(e.bounds)
		});
		s.length === 0 && s.push({
			comment: ie.trim(),
			elements: [],
			regions: [],
			strokes: [],
			cropRect: De(null)
		});
		let c = s.map((e, c) => ({
			id: s.length === 1 ? o : `${o}-${c + 1}`,
			pageUrl: location.href,
			pageTitle: document.title || null,
			comment: e.comment,
			elements: e.elements,
			regions: e.regions,
			strokes: e.strokes,
			styleChanges: [],
			viewportWidth: r,
			viewportHeight: i,
			devicePixelRatio: a,
			cropRect: e.cropRect,
			submission: c === s.length - 1 ? t : "attach",
			createdAt: n
		}));
		m.style.display = "none", f.style.display = "none", p.style.display = "none";
		let l = (e, t) => {
			m.style.display = "flex", w.style.display = "none", T.style.display = "none", C.style.display = "inline", C.textContent = t, C.style.color = e ? "#34d399" : "#f87171", setTimeout(() => {
				e ? q(!1) : (w.style.display = "", T.style.display = "", C.style.display = "none", se());
			}, e ? 550 : 1800);
		}, u = c.length > 1 ? t === "send" ? `Sent ${c.length} to T3 ✓` : `Attached ${c.length} to T3 ✓` : t === "send" ? "Sent to T3 ✓" : "Attached to T3 ✓";
		requestAnimationFrame(() => {
			if (e.mode === "cdp" && e.bindingName && e.nonce) {
				let t = window[e.bindingName];
				typeof t == "function" ? (t(JSON.stringify({
					nonce: e.nonce,
					action: "annotation-submit",
					drafts: c
				})), setTimeout(() => l(!0, u), 260)) : (Oe = !1, k.disabled = !1, A.disabled = !1, l(!1, "Reopen Annotate from the T3 toolbar icon."));
			} else chrome.runtime.sendMessage({
				type: "submitAnnotation",
				nonce: e.nonce,
				environmentId: e.environmentId,
				threadId: e.threadId,
				tabId: e.tabId,
				drafts: c
			}, (e) => {
				chrome.runtime.lastError;
				let t = e;
				t?.ok ? l(!0, u) : (Oe = !1, k.disabled = !1, A.disabled = !1, l(!1, t?.error ?? "Not connected to T3."));
			});
		});
	};
	k.addEventListener("click", (e) => {
		e.stopPropagation(), ke("attach");
	}), A.addEventListener("click", (e) => {
		e.stopPropagation(), ke("send");
	}), E.addEventListener("click", (e) => {
		e.stopPropagation(), q(!0);
	});
	let Ae = (e) => {
		if (!e.isTrusted || e.isComposing) return;
		let t = a.activeElement === O || e.composedPath().includes(O);
		if (e.key === "Escape") e.preventDefault(), e.stopPropagation(), q(!0);
		else if ((e.metaKey || e.ctrlKey) && e.key === "Enter") e.preventDefault(), e.stopPropagation(), ke("send");
		else if (!t && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
			let t = F.pop();
			t && (e.preventDefault(), e.stopPropagation(), W(t.kind, t.id));
		} else e.key === "Enter" && t && (e.preventDefault(), e.stopPropagation(), M.length + N.length + P.length > 0 && I ? O.blur() : ke("attach"));
	};
	window.addEventListener("keydown", Ae, !0), window.addEventListener("scroll", K, !0), window.addEventListener("resize", K), window.addEventListener("pointermove", he, !0), window.addEventListener("pointerup", ge, !0), window.addEventListener("pointercancel", _e, !0), document.documentElement.appendChild(i), requestAnimationFrame(() => m.classList.add("ready"));
}
var ae = (e, t) => {
	let n = atob(e), r = new Uint8Array(n.length);
	for (let e = 0; e < n.length; e++) r[e] = n.charCodeAt(e);
	return new Blob([r], { type: t });
}, oe = (e) => {
	let t = new Uint8Array(e), n = "", r = 32768;
	for (let e = 0; e < t.length; e += r) n += String.fromCharCode(...t.subarray(e, e + r));
	return btoa(n);
}, se = async (e, t) => {
	let n = e.replace(/^data:image\/png;base64,/i, "");
	if (!n) return null;
	let r = {
		dataUrl: `data:image/png;base64,${n}`,
		width: Math.max(1, Math.round(t.viewportWidth)),
		height: Math.max(1, Math.round(t.viewportHeight)),
		cropRect: t.cropRect
	};
	try {
		if (typeof createImageBitmap != "function" || typeof OffscreenCanvas != "function") return r;
		let e = await createImageBitmap(ae(n, "image/png"));
		try {
			let n = e.width / Math.max(1, t.viewportWidth), i = e.height / Math.max(1, t.viewportHeight), a = Math.max(0, Math.min(e.width - 1, Math.floor(t.cropRect.x * n))), o = Math.max(0, Math.min(e.height - 1, Math.floor(t.cropRect.y * i))), s = Math.max(1, Math.min(e.width - a, Math.ceil(t.cropRect.width * n))), c = Math.max(1, Math.min(e.height - o, Math.ceil(t.cropRect.height * i))), l = Math.min(1, 1600 / Math.max(s, c)), u = Math.max(1, Math.round(s * l)), d = Math.max(1, Math.round(c * l)), f = new OffscreenCanvas(u, d), p = f.getContext("2d");
			return p ? (p.drawImage(e, a, o, s, c, 0, 0, u, d), {
				dataUrl: `data:image/png;base64,${oe(await (await f.convertToBlob({ type: "image/png" })).arrayBuffer())}`,
				width: u,
				height: d,
				cropRect: t.cropRect
			}) : r;
		} finally {
			e.close();
		}
	} catch {
		return r;
	}
}, L = (e, t) => ({
	id: e.id,
	pageUrl: e.pageUrl,
	pageTitle: e.pageTitle,
	comment: e.comment,
	elements: e.elements,
	regions: e.regions,
	strokes: e.strokes,
	styleChanges: e.styleChanges,
	screenshot: t,
	createdAt: e.createdAt
}), R = "__t3HudAction", z = "t3-agent-hud", B = "data-t3-agent-hud", V = "data-t3-annotator-active", H = "__t3AgentHudCtrl", U = (e) => {
	let t = JSON.stringify(e);
	return `(() => {
    try {
      const rootEl = document.documentElement;
      if (!rootEl) return;
      const KEY = ${JSON.stringify(H)};
      const ATTR = ${JSON.stringify(B)};
      const ANN_ATTR = ${JSON.stringify(V)};
      const BINDING = ${JSON.stringify(R)};
      let ctrl = window[KEY];
      if (!ctrl || !ctrl.host || !ctrl.host.isConnected) {
        document.querySelectorAll("[" + ATTR + "]").forEach((n) => n.remove());
        const host = document.createElement("div");
        host.setAttribute(ATTR, "1");
        host.style.cssText = "all:initial;direction:ltr;position:fixed;inset:0;z-index:2147483646;pointer-events:none;overflow:visible;contain:layout style;";
        const shadow = host.attachShadow({ mode: "closed" });

        const style = document.createElement("style");
        style.textContent = \`
          :host {
            color-scheme: dark;
            --t3-font: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", system-ui, sans-serif;
            --t3-bg: #000000;
            --t3-surface: #0d0d0d;
            --t3-hover: rgba(255, 255, 255, 0.05);
            --t3-border: rgba(255, 255, 255, 0.08);
            --t3-input: rgba(255, 255, 255, 0.14);
            --t3-fg: #f5f5f5;
            --t3-muted: #a3a3a3;
            --t3-faint: #808080;
            --t3-primary: oklch(0.571 0.21 264);
            --t3-primary-hover: oklch(0.61 0.21 264);
            --t3-ok: #34d399;
            --t3-warn: #fbbf24;
            --t3-danger: #f87171;
            --t3-danger-bg: rgba(239, 68, 68, 0.12);
            --t3-radius: 8px;
            --t3-radius-sm: 6px;
            --t3-shadow: 0 0 0 1px rgba(0, 0, 0, 0.42), 0 8px 24px rgba(0, 0, 0, 0.52);
            --t3-ease: cubic-bezier(0.22, 1, 0.36, 1);
            direction: ltr;
            unicode-bidi: isolate;
            font-family: var(--t3-font);
            -webkit-font-smoothing: antialiased;
          }
          :host > *, button {
            direction: ltr;
            unicode-bidi: isolate;
            font-family: var(--t3-font);
            letter-spacing: normal;
            text-transform: none;
            font-style: normal;
            line-height: 1.35;
          }
          * { box-sizing: border-box; }
          .frame {
            position: fixed; inset: 0; pointer-events: none;
            box-shadow: inset 0 0 0 1.5px oklch(0.571 0.21 264 / 0.48);
            transition: box-shadow 140ms ease;
          }
          .frame.paused { box-shadow: inset 0 0 0 1.5px rgba(251, 191, 36, 0.56); }
          .frame.done { box-shadow: inset 0 0 0 1.5px rgba(52, 211, 153, 0.34); }
          .scan-bar {
            position: fixed; left: 0; right: 0; top: 0; height: 2px;
            background: linear-gradient(90deg, transparent 0%, var(--t3-primary) 50%, transparent 100%);
            opacity: 0; transform: translateX(-100%); pointer-events: none;
          }
          .box {
            position: fixed; left: 0; top: 0; width: 0; height: 0;
            border: 1.5px solid var(--t3-primary);
            background: oklch(0.571 0.21 264 / 0.1);
            border-radius: 6px; opacity: 0; pointer-events: none;
            transition: opacity 140ms ease, transform 140ms var(--t3-ease), width 140ms ease, height 140ms ease;
          }
          .ripple {
            position: fixed; left: 0; top: 0; width: 26px; height: 26px;
            margin-left: -13px; margin-top: -13px; border-radius: 999px;
            border: 1.5px solid var(--t3-primary);
            background: oklch(0.571 0.21 264 / 0.18);
            opacity: 0; pointer-events: none;
          }
          .cursor {
            position: fixed; left: 0; top: 0; opacity: 0; pointer-events: none;
            will-change: transform;
            transition: transform 240ms var(--t3-ease), opacity 140ms ease;
            display: flex; align-items: flex-start; gap: 4px;
          }
          .cursor-tag {
            margin-top: 22px; margin-left: -4px; max-width: 200px;
            overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
            padding: 3px 8px; border-radius: var(--t3-radius-sm);
            background: var(--t3-surface); border: 1px solid var(--t3-input);
            color: var(--t3-fg); font-size: 11px; font-weight: 500; line-height: 1.3;
            box-shadow: var(--t3-shadow);
          }
          .dock {
            position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%);
            display: flex; flex-direction: column; align-items: center; gap: 8px;
            pointer-events: none;
          }
          .popover {
            width: 308px; max-width: calc(100vw - 24px);
            background: var(--t3-surface);
            border: 1px solid var(--t3-input);
            border-radius: var(--t3-radius);
            color: var(--t3-fg);
            box-shadow: var(--t3-shadow);
            overflow: hidden;
            display: flex; flex-direction: column;
            opacity: 0; transform: translateY(4px);
            visibility: hidden; pointer-events: none;
            transition: opacity 120ms var(--t3-ease), transform 120ms var(--t3-ease), visibility 0s linear 120ms;
          }
          .popover.open {
            opacity: 1; transform: translateY(0);
            visibility: visible; pointer-events: auto;
            transition: opacity 120ms var(--t3-ease), transform 120ms var(--t3-ease), visibility 0s;
          }
          .pop-head {
            display: flex; align-items: center; justify-content: space-between; gap: 8px;
            padding: 9px 12px; border-bottom: 1px solid var(--t3-border);
          }
          .pop-title-wrap {
            display: flex; align-items: center; gap: 7px; min-width: 0; flex: 1;
          }
          .pop-title-stack {
            display: flex; align-items: baseline; gap: 5px; min-width: 0; flex: 1;
          }
          .pop-env {
            font-size: 12px; font-weight: 500; color: var(--t3-fg);
            white-space: nowrap; flex-shrink: 0;
          }
          .pop-host {
            font-size: 11px; color: var(--t3-faint);
            white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
            font-variant-numeric: tabular-nums;
          }
          .pop-mode {
            font-size: 10.5px; font-weight: 500; color: var(--t3-faint);
            white-space: nowrap; flex-shrink: 0;
          }
          .pop-handoff {
            display: none; padding: 8px 12px;
            background: rgba(251, 191, 36, 0.1);
            border-bottom: 1px solid rgba(251, 191, 36, 0.24);
            color: #fde68a; font-size: 11.5px; line-height: 1.4;
          }
          .pop-list {
            padding: 9px 12px; display: flex; flex-direction: column; gap: 5px;
            max-height: 128px; overflow-y: auto;
            scrollbar-width: thin; scrollbar-color: rgba(255, 255, 255, 0.16) transparent;
          }
          .pop-row {
            display: flex; align-items: center; justify-content: space-between; gap: 8px;
            font-size: 11.5px; line-height: 1.4; color: var(--t3-muted);
          }
          .pop-row-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .pop-row-verb { color: var(--t3-faint); }
          .pop-row-target { color: var(--t3-muted); }
          .pop-row-time { font-size: 10.5px; color: var(--t3-faint); flex-shrink: 0; font-variant-numeric: tabular-nums; }
          .pop-footer {
            display: flex; align-items: center; justify-content: space-between; gap: 4px;
            padding: 5px 6px; border-top: 1px solid var(--t3-border);
          }
          .pop-footer-left { display: flex; align-items: center; gap: 4px; }
          .pop-btn {
            appearance: none; height: 26px; padding: 0 6px; border-radius: var(--t3-radius-sm);
            border: 1px solid transparent; background: transparent; color: var(--t3-muted);
            font: 500 11.5px/1 -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", system-ui, sans-serif;
            white-space: nowrap; cursor: pointer;
            display: inline-flex; align-items: center; justify-content: center;
            transition: background-color 100ms ease, color 100ms ease, border-color 100ms ease;
          }
          .pop-btn:hover { background: var(--t3-hover); color: var(--t3-fg); }
          .pop-btn:focus-visible { outline: 2px solid var(--t3-primary); outline-offset: 1px; }
          .pop-btn.primary { background: var(--t3-primary); color: #ffffff; padding: 0 9px; }
          .pop-btn.primary:hover { background: var(--t3-primary-hover); }
          .pop-btn.danger:hover, .pop-btn.danger:focus-visible {
            background: var(--t3-danger-bg); color: var(--t3-danger);
          }
          .pill {
            position: relative;
            overflow: hidden;
            pointer-events: auto; cursor: pointer;
            display: inline-flex; align-items: center; gap: 8px;
            height: 32px; max-width: min(360px, calc(100vw - 32px));
            padding: 0 13px 0 8px; border-radius: 999px;
            background: var(--t3-surface); border: 1px solid var(--t3-input);
            color: var(--t3-fg);
            font: 500 12px/1.2 var(--t3-font);
            box-shadow: var(--t3-shadow);
            transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
          }
          .pill.working {
            border-color: rgba(129, 140, 248, 0.78);
            box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.35), 0 0 22px rgba(99, 102, 241, 0.42), var(--t3-shadow);
          }
          .pill.working .pill-verb { color: rgba(255, 255, 255, 0.84); text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5); }
          .pill.working .pill-target { color: #ffffff; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5); }
          .pill.paused {
            border-color: rgba(251, 191, 36, 0.52);
          }
          .pill.done {
            border-color: rgba(52, 211, 153, 0.44);
          }
          .pill-hue {
            position: absolute;
            inset: -2px;
            width: 300%;
            left: -100%;
            pointer-events: none;
            opacity: 0;
            background: linear-gradient(
              105deg,
              rgba(37, 99, 235, 0.48) 0%,
              rgba(139, 92, 246, 0.68) 24%,
              rgba(236, 72, 153, 0.58) 42%,
              rgba(56, 189, 248, 0.72) 56%,
              rgba(99, 102, 241, 0.66) 76%,
              rgba(37, 99, 235, 0.48) 100%
            );
            will-change: transform;
            transition: opacity 200ms ease;
          }
          .pill.working .pill-hue {
            opacity: 0.92;
            animation: t3-pill-hue 2.4s ease-in-out infinite;
          }
          @keyframes t3-pill-hue {
            0% { transform: translate3d(-33%, 0, 0); }
            50% { transform: translate3d(33%, 0, 0); }
            100% { transform: translate3d(-33%, 0, 0); }
          }
          .pill:hover { border-color: rgba(255, 255, 255, 0.28); }
          .pill:focus-visible { outline: 2px solid var(--t3-primary); outline-offset: 2px; }
          .pill.open { border-color: rgba(255, 255, 255, 0.26); }
          .badge {
            position: relative; z-index: 1;
            width: 18px; height: 18px; border-radius: 5px; overflow: hidden;
            border: 1px solid var(--t3-input); background: #000000;
            display: inline-grid; place-items: center; flex-shrink: 0;
          }
          .dot {
            width: 6px; height: 6px; border-radius: 999px;
            background: var(--t3-primary); flex-shrink: 0;
          }
          .dot.connected { background: var(--t3-ok); }
          .dot.paused { background: var(--t3-warn); }
          .dot.done { background: var(--t3-ok); }
          .pill-text { position: relative; z-index: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .pill-verb { color: var(--t3-muted); }
          .pill-target { color: var(--t3-fg); }
          @media (prefers-reduced-motion: reduce) {
            *, *::before, *::after { transition-duration: 0.01ms !important; animation: none !important; }
          }
        \`;
        shadow.appendChild(style);

        const frame = document.createElement("div");
        frame.className = "frame";
        frame.setAttribute("aria-hidden", "true");

        const scanBar = document.createElement("div");
        scanBar.className = "scan-bar";
        scanBar.setAttribute("aria-hidden", "true");

        const box = document.createElement("div");
        box.className = "box";
        box.setAttribute("aria-hidden", "true");

        const ripple = document.createElement("div");
        ripple.className = "ripple";
        ripple.setAttribute("aria-hidden", "true");

        const cursor = document.createElement("div");
        cursor.className = "cursor";
        cursor.setAttribute("aria-hidden", "true");

        const svgNS = "http://www.w3.org/2000/svg";
        const arrow = document.createElementNS(svgNS, "svg");
        arrow.setAttribute("width", "22");
        arrow.setAttribute("height", "22");
        arrow.setAttribute("viewBox", "0 0 24 24");
        arrow.style.cssText = "display:block;flex-shrink:0;filter:drop-shadow(0 2px 4px rgba(0,0,0,0.45));transform:translate(-2px,-2px);";
        const arrowPath = document.createElementNS(svgNS, "path");
        arrowPath.setAttribute("d", "M4.5 3.5L19.5 11.2L12.6 13.1L9.6 19.6L4.5 3.5Z");
        arrowPath.setAttribute("fill", "oklch(0.571 0.21 264)");
        arrowPath.setAttribute("stroke", "#ffffff");
        arrowPath.setAttribute("stroke-width", "1.7");
        arrowPath.setAttribute("stroke-linejoin", "round");
        arrow.appendChild(arrowPath);

        const cursorTag = document.createElement("div");
        cursorTag.className = "cursor-tag";
        cursorTag.textContent = "T3";
        cursor.append(arrow, cursorTag);

        const dock = document.createElement("div");
        dock.className = "dock";

        const popover = document.createElement("div");
        popover.className = "popover";
        popover.id = "t3-hud-pop";
        popover.setAttribute("role", "region");
        popover.setAttribute("aria-label", "T3 Agent controls");

        const popHead = document.createElement("div");
        popHead.className = "pop-head";

        const popTitleWrap = document.createElement("div");
        popTitleWrap.className = "pop-title-wrap";
        const popDot = document.createElement("span");
        popDot.className = "dot connected";
        const popTitleStack = document.createElement("div");
        popTitleStack.className = "pop-title-stack";
        const popEnv = document.createElement("span");
        popEnv.className = "pop-env";
        popEnv.textContent = "T3 Code";
        const popHost = document.createElement("span");
        popHost.className = "pop-host";
        popTitleStack.append(popEnv, popHost);
        popTitleWrap.append(popDot, popTitleStack);

        const popModeTag = document.createElement("span");
        popModeTag.className = "pop-mode";
        popModeTag.textContent = "Auto";
        popHead.append(popTitleWrap, popModeTag);

        const popHandoff = document.createElement("div");
        popHandoff.className = "pop-handoff";

        const popList = document.createElement("div");
        popList.className = "pop-list";

        const popFooter = document.createElement("div");
        popFooter.className = "pop-footer";
        const popFooterLeft = document.createElement("div");
        popFooterLeft.className = "pop-footer-left";

        const btnAnnotate = document.createElement("button");
        btnAnnotate.type = "button";
        btnAnnotate.className = "pop-btn";
        btnAnnotate.textContent = "Annotate";

        const btnControl = document.createElement("button");
        btnControl.type = "button";
        btnControl.className = "pop-btn";
        btnControl.textContent = "Take control";

        const btnStop = document.createElement("button");
        btnStop.type = "button";
        btnStop.className = "pop-btn danger";
        btnStop.textContent = "Close tab";

        popFooterLeft.append(btnAnnotate, btnControl);
        popFooter.append(popFooterLeft, btnStop);
        popover.append(popHead, popHandoff, popList, popFooter);

        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = "pill working";
        pill.setAttribute("aria-expanded", "false");
        pill.setAttribute("aria-controls", "t3-hud-pop");

        const pillHue = document.createElement("span");
        pillHue.className = "pill-hue";
        pillHue.setAttribute("aria-hidden", "true");

        const badge = document.createElement("span");
        badge.className = "badge";
        const logoSvg = document.createElementNS(svgNS, "svg");
        logoSvg.setAttribute("viewBox", "0 0 128 128");
        logoSvg.setAttribute("width", "16");
        logoSvg.setAttribute("height", "16");
        logoSvg.setAttribute("aria-hidden", "true");
        const logoPath = document.createElementNS(svgNS, "path");
        logoPath.setAttribute(
          "d",
          "M33.4509 93V47.56H15.5309V37H64.3309V47.56H46.4109V93H33.4509ZM86.7253 93.96C82.832 93.96 78.9653 93.4533 75.1253 92.44C71.2853 91.3733 68.032 89.88 65.3653 87.96L70.4053 78.04C72.5386 79.5867 75.0186 80.8133 77.8453 81.72C80.672 82.6267 83.5253 83.08 86.4053 83.08C89.6586 83.08 92.2186 82.44 94.0853 81.16C95.952 79.88 96.8853 78.12 96.8853 75.88C96.8853 73.7467 96.0586 72.0667 94.4053 70.84C92.752 69.6133 90.0853 69 86.4053 69H80.4853V60.44L96.0853 42.76L97.5253 47.4H68.1653V37H107.365V45.4L91.8453 63.08L85.2853 59.32H89.0453C95.9253 59.32 101.125 60.8667 104.645 63.96C108.165 67.0533 109.925 71.0267 109.925 75.88C109.925 79.0267 109.099 81.9867 107.445 84.76C105.792 87.48 103.259 89.6933 99.8453 91.4C96.432 93.1067 92.0586 93.96 86.7253 93.96Z",
        );
        logoPath.setAttribute("fill", "#ffffff");
        logoSvg.appendChild(logoPath);
        badge.appendChild(logoSvg);

        const pillText = document.createElement("span");
        pillText.className = "pill-text";
        pillText.textContent = "T3 Agent";

        pill.append(pillHue, badge, pillText);
        dock.append(popover, pill);
        shadow.append(frame, scanBar, box, ripple, cursor, dock);
        rootEl.appendChild(host);

        let nonce = "";
        let mode = "active";
        let handedOver = false;
        let currentStatusRaw = "T3 Agent";
        let history = [];
        let pinned = false;
        let hovered = false;
        let hoverCloseTimer = 0;
        let hiddenForCapture = false;

        const renderActionText = (targetEl, raw, verbCls, targetCls) => {
          targetEl.textContent = "";
          const m = raw.match(/^([A-Za-z]+(?:\\s+(?:into|to|on))?)\\s+["“](.+)["”]$/);
          if (m) {
            const verb = document.createElement("span");
            verb.className = verbCls;
            verb.textContent = m[1] + " ";
            const target = document.createElement("span");
            target.className = targetCls;
            target.textContent = m[2];
            targetEl.append(verb, target);
          } else {
            targetEl.textContent = raw;
          }
        };

        const setPillStatus = (raw) => {
          currentStatusRaw = raw;
          renderActionText(pillText, raw, "pill-verb", "pill-target");
          if (pinned || hovered) renderHistory();
        };

        const syncHostVisibility = () => {
          const annotating = rootEl.hasAttribute(ANN_ATTR);
          host.style.display = hiddenForCapture || annotating ? "none" : "";
        };

        const fmtAgo = (atMs) => {
          const sec = Math.max(0, Math.round((Date.now() - atMs) / 1000));
          if (sec < 3) return "now";
          if (sec < 60) return sec + "s";
          return Math.round(sec / 60) + "m";
        };

        const filterHistory = (entries) => {
          const hostName = location.host || "";
          const settled =
            Boolean(currentStatusRaw) &&
            currentStatusRaw !== "T3 Agent" &&
            !currentStatusRaw.startsWith("Opening ");
          const out = [];
          for (let i = 0; i < entries.length; i++) {
            const entry = entries[i];
            const txt = (entry && typeof entry.text === "string" ? entry.text : "").trim();
            if (!txt || txt === "T3 Agent") continue;
            if (out.length === 0 && txt === currentStatusRaw) continue;
            const prev = out[out.length - 1];
            if (prev && prev.text === txt) continue;
            if (hostName && txt === "Viewing " + hostName) continue;
            if (settled && hostName && txt.startsWith("Opening " + hostName)) continue;
            out.push(entry);
            if (out.length >= 5) break;
          }
          return out;
        };

        const renderHistory = () => {
          const hostName = location.host || location.href;
          popHost.textContent = hostName ? "· " + hostName : "";
          popList.textContent = "";
          const filtered = filterHistory(history);
          if (!filtered.length) {
            popList.style.display = "none";
            return;
          }
          popList.style.display = "flex";
          for (let i = 0; i < filtered.length; i++) {
            const entry = filtered[i];
            const item = document.createElement("div");
            item.className = "pop-row";
            const left = document.createElement("span");
            left.className = "pop-row-text";
            renderActionText(left, entry.text, "pop-row-verb", "pop-row-target");
            const time = document.createElement("span");
            time.className = "pop-row-time";
            time.textContent = fmtAgo(entry.atMs);
            item.append(left, time);
            popList.appendChild(item);
          }
        };

        const syncOpen = () => {
          const open = pinned || hovered;
          popover.classList.toggle("open", open);
          pill.classList.toggle("open", open);
          pill.setAttribute("aria-expanded", String(open));
          if (open) renderHistory();
        };

        const scheduleHoverClose = () => {
          clearTimeout(hoverCloseTimer);
          hoverCloseTimer = setTimeout(() => {
            hovered = false;
            syncOpen();
          }, 160);
        };

        const cancelHoverClose = () => {
          clearTimeout(hoverCloseTimer);
          hovered = true;
          syncOpen();
        };

        pill.addEventListener("mouseenter", cancelHoverClose);
        pill.addEventListener("mouseleave", scheduleHoverClose);
        popover.addEventListener("mouseenter", cancelHoverClose);
        popover.addEventListener("mouseleave", scheduleHoverClose);

        pill.addEventListener("click", (e) => {
          e.stopPropagation();
          pinned = !pinned;
          syncOpen();
        });

        const dispatchAction = (action) => {
          const fn = window[BINDING];
          if (typeof fn === "function" && nonce) {
            fn(JSON.stringify({ nonce, action }));
          }
        };

        btnAnnotate.addEventListener("click", (e) => {
          if (!e.isTrusted) return;
          e.stopPropagation();
          pinned = false;
          hovered = false;
          syncOpen();
          dispatchAction("annotate");
        });

        btnControl.addEventListener("click", (e) => {
          if (!e.isTrusted) return;
          e.stopPropagation();
          dispatchAction(mode === "paused" ? "resume" : "take-control");
        });

        btnStop.addEventListener("click", (e) => {
          if (!e.isTrusted) return;
          e.stopPropagation();
          pinned = false;
          hovered = false;
          syncOpen();
          dispatchAction("stop");
        });

        // Self-heal if an SPA removes documentElement children, and hide while Annotator is active.
        const guardObserver = new MutationObserver(() => {
          syncHostVisibility();
          if (hiddenForCapture) return;
          const el = document.documentElement;
          if (el && host.parentNode !== el) {
            el.appendChild(host);
          }
        });
        guardObserver.observe(rootEl, {
          childList: true,
          attributes: true,
          attributeFilter: [ANN_ATTR],
        });
        syncHostVisibility();

        const onDocClick = (e) => {
          if (pinned && !e.composedPath().includes(dock)) {
            pinned = false;
            syncOpen();
          }
        };
        const onKeyDown = (e) => {
          if (e.key === "Escape" && (pinned || hovered)) {
            const focusInsidePop = shadow.activeElement && popover.contains(shadow.activeElement);
            pinned = false;
            hovered = false;
            syncOpen();
            if (focusInsidePop) pill.focus();
          }
        };
        document.addEventListener("click", onDocClick, true);
        document.addEventListener("keydown", onKeyDown, true);

        ctrl = {
          host,
          frame,
          scanBar,
          box,
          ripple,
          cursor,
          cursorTag,
          popDot,
          popEnv,
          popModeTag,
          popHandoff,
          btnControl,
          btnStop,
          pillText,
          setPillStatus,
          boxTimer: 0,
          cursorTimer: 0,
          hasPos: false,
          setCaptureHidden: (hidden) => {
            hiddenForCapture = hidden;
            syncHostVisibility();
          },
          cleanup: () => {
            guardObserver.disconnect();
            document.removeEventListener("click", onDocClick, true);
            document.removeEventListener("keydown", onKeyDown, true);
          },
          applyMeta: (meta) => {
            nonce = meta.nonce;
            handedOver = meta.handedOverByUser;
            history = Array.isArray(meta.history) ? meta.history : history;
            popEnv.textContent = meta.envLabel ? meta.envLabel : "T3 Agent";
            popModeTag.textContent = meta.handedOverByUser
              ? "Shared"
              : meta.autoAllowOrigins
                ? "Auto"
                : "Ask";
            btnStop.textContent = handedOver ? "Take back" : "Close tab";
            if (typeof meta.handoffReason === "string" && meta.handoffReason.trim().length > 0) {
              popHandoff.textContent =
                "Agent needs you: " +
                meta.handoffReason.trim() +
                ". Resumes automatically once signed in, or click Hand back.";
              popHandoff.style.display = "block";
              pinned = true;
              syncOpen();
            } else {
              popHandoff.textContent = "";
              popHandoff.style.display = "none";
            }
            if (pinned || hovered) renderHistory();
          },
          applyMode: (nextMode) => {
            mode = nextMode;
            frame.classList.toggle("paused", nextMode === "paused");
            frame.classList.toggle("done", nextMode === "done");
            pill.classList.toggle("working", nextMode === "active");
            pill.classList.toggle("paused", nextMode === "paused");
            pill.classList.toggle("done", nextMode === "done");
            popDot.classList.toggle("paused", nextMode === "paused");
            popDot.classList.toggle("connected", nextMode !== "paused");
            if (nextMode === "paused") {
              cursor.style.opacity = "0";
              box.style.opacity = "0";
              btnControl.textContent = "Hand back";
              btnControl.classList.add("primary");
            } else if (nextMode === "done") {
              cursor.style.opacity = "0";
              box.style.opacity = "0";
              btnControl.textContent = "Take control";
              btnControl.classList.remove("primary");
            } else {
              btnControl.textContent = "Take control";
              btnControl.classList.remove("primary");
            }
          },
        };
        window[KEY] = ctrl;
      }

      const data = ${t};
      if (typeof data.status === "string" && data.status.length > 0) {
        ctrl.setPillStatus(data.status);
      }
      if (data.meta) ctrl.applyMeta(data.meta);
      if (data.mode) ctrl.applyMode(data.mode);

      if (data.scan) {
        ctrl.scanBar.getAnimations().forEach((a) => a.cancel());
        ctrl.scanBar.animate(
          [
            { opacity: 0.9, transform: "translateX(-100%)" },
            { opacity: 1, transform: "translateX(0%)" },
            { opacity: 0, transform: "translateX(100%)" },
          ],
          { duration: 480, easing: "cubic-bezier(0.22,1,0.36,1)", iterations: 1 },
        );
      }

      if (data.clearHighlight) {
        clearTimeout(ctrl.boxTimer);
        ctrl.box.style.opacity = "0";
      }

      if (data.highlight) {
        const r = data.highlight;
        clearTimeout(ctrl.boxTimer);
        ctrl.box.style.transform = "translate3d(" + Math.round(r.x - 2) + "px," + Math.round(r.y - 2) + "px,0)";
        ctrl.box.style.width = Math.max(8, Math.round(r.width + 4)) + "px";
        ctrl.box.style.height = Math.max(8, Math.round(r.height + 4)) + "px";
        ctrl.box.style.opacity = "1";
        ctrl.boxTimer = setTimeout(() => {
          ctrl.box.style.opacity = "0";
        }, 1200);
      }

      if (data.cursor) {
        const cx = Math.round(data.cursor.x);
        const cy = Math.round(data.cursor.y);
        clearTimeout(ctrl.cursorTimer);
        if (!ctrl.hasPos) {
          ctrl.hasPos = true;
          ctrl.cursor.style.transition = "opacity 140ms ease";
          ctrl.cursor.style.transform = "translate3d(" + Math.max(20, cx - 90) + "px," + Math.max(20, cy - 60) + "px,0)";
          ctrl.cursor.style.opacity = "1";
          void ctrl.cursor.offsetWidth;
          ctrl.cursor.style.transition = "transform 240ms cubic-bezier(0.22,1,0.36,1),opacity 140ms ease";
        }
        ctrl.cursor.style.opacity = "1";
        ctrl.cursor.style.transform = "translate3d(" + cx + "px," + cy + "px,0)";
        ctrl.cursorTag.textContent = data.cursor.label ? "T3 · " + data.cursor.label : "T3";
        ctrl.cursorTag.style.transform = "";
        const tagW = ctrl.cursorTag.offsetWidth || 120;
        const tagH = ctrl.cursorTag.offsetHeight || 22;
        const finalLeft = cx + 22;
        const finalTop = cy + 22;
        let dx = 0;
        let dy = 0;
        if (finalLeft + tagW > window.innerWidth - 8) {
          dx = window.innerWidth - 8 - (finalLeft + tagW);
        }
        if (finalLeft + dx < 8) {
          dx = 8 - finalLeft;
        }
        if (finalTop + tagH > window.innerHeight - 8) {
          dy = -(tagH + 28);
        }
        if (dx !== 0 || dy !== 0) {
          ctrl.cursorTag.style.transform = "translate3d(" + Math.round(dx) + "px," + Math.round(dy) + "px,0)";
        }

        if (data.cursor.click) {
          ctrl.ripple.getAnimations().forEach((a) => a.cancel());
          ctrl.ripple.style.transform = "translate3d(" + cx + "px," + cy + "px,0) scale(0.4)";
          ctrl.ripple.animate(
            [
              { opacity: 0.9, transform: "translate3d(" + cx + "px," + cy + "px,0) scale(0.45)" },
              { opacity: 0, transform: "translate3d(" + cx + "px," + cy + "px,0) scale(2.0)" },
            ],
            { duration: 360, easing: "cubic-bezier(0.22,1,0.36,1)", iterations: 1 },
          );
        }

        ctrl.cursorTimer = setTimeout(() => {
          ctrl.cursor.style.opacity = "0.55";
        }, 2400);
      }
    } catch {
      // Ignore on pages without a writable document
    }
  })()`;
}, ce = (e) => `(() => {
  try {
    const ctrl = window[${JSON.stringify(H)}];
    if (ctrl && typeof ctrl.setCaptureHidden === "function") {
      ctrl.setCaptureHidden(${e ? "false" : "true"});
    } else if (ctrl && ctrl.host) {
      ctrl.host.style.display = ${e ? "\"\"" : "\"none\""};
    }
  } catch {}
})()`, le = () => `(() => {
  try {
    const ctrl = window[${JSON.stringify(H)}];
    if (ctrl) {
      if (typeof ctrl.cleanup === "function") ctrl.cleanup();
      if (ctrl.host) ctrl.host.remove();
    }
    delete window[${JSON.stringify(H)}];
    document.querySelectorAll("[${B}]").forEach((n) => n.remove());
  } catch {}
})()`, ue = "t3_owned_tabs_v1", de = "__t3_shared__", fe = 200, pe = 2e4, me = 1280, W = 700, G = 8, he = 18, ge = 200, _e = 3e4, ve = 9e4, ye = 1500, be = {
	showInfo: !1,
	showStyles: !1,
	showRulers: !1,
	showAccessibilityInfo: !1,
	contentColor: {
		r: 68,
		g: 114,
		b: 255,
		a: .16
	},
	paddingColor: {
		r: 68,
		g: 114,
		b: 255,
		a: .06
	},
	borderColor: {
		r: 68,
		g: 114,
		b: 255,
		a: .92
	}
}, xe = {
	r: 68,
	g: 114,
	b: 255,
	a: .98
}, Se = {
	r: 255,
	g: 255,
	b: 255,
	a: .98
}, Ce = {
	a: "selectAll",
	c: "copy",
	v: "paste",
	x: "cut",
	z: "undo"
}, we = (e) => e.replace(/data:[^;\s"')]+;base64,[A-Za-z0-9+/=]{32,}/g, "data:<redacted>"), K = (e, t, n) => ({
	_tag: e,
	message: t,
	...n === void 0 ? {} : { detail: n }
}), Te = /* @__PURE__ */ new Map(), Ee = (e, t) => {
	let n = Te.get(e);
	if (!n) return;
	Te.delete(e);
	let r = /* @__PURE__ */ Error(`Debugger detached (${t})`);
	for (let e of n) e(r);
}, q = (e, t, n, r = 6e3) => new Promise((i, a) => {
	let o = !1, s = Te.get(e);
	s || (s = /* @__PURE__ */ new Set(), Te.set(e, s));
	let c = (e) => {
		o || (o = !0, clearTimeout(u), a(e));
	};
	s.add(c);
	let l = () => {
		s?.delete(c), s && s.size === 0 && Te.delete(e);
	}, u = setTimeout(() => {
		o || (o = !0, l(), a(/* @__PURE__ */ Error(`CDP ${t} timed out after ${r}ms`)));
	}, r);
	chrome.debugger.sendCommand({ tabId: e }, t, n ?? {}, (e) => {
		let n = chrome.runtime.lastError;
		o || (o = !0, clearTimeout(u), l(), n ? a(Error(n.message ?? `CDP ${t} failed`)) : i(e ?? {}));
	});
}), De = (e, t = 5e3) => new Promise((n, r) => {
	let i = !1, a = setTimeout(() => {
		i || (i = !0, r(/* @__PURE__ */ Error(`chrome.debugger.attach timed out after ${t}ms`)));
	}, t);
	chrome.debugger.attach({ tabId: e }, "1.3", () => {
		let e = chrome.runtime.lastError;
		i || (i = !0, clearTimeout(a), e ? r(Error(e.message ?? "chrome.debugger.attach failed")) : n());
	});
}), Oe = (e) => new Promise((t) => {
	chrome.debugger.detach({ tabId: e }, () => {
		chrome.runtime.lastError, t();
	});
}), ke = async (e, t, n) => {
	let r = atob(e), i = new Uint8Array(r.length);
	for (let e = 0; e < r.length; e++) i[e] = r.charCodeAt(e);
	let a = new Blob([i], { type: t }), o = await createImageBitmap(a);
	try {
		let r = o.width > n ? n / o.width : 1, i = Math.max(1, Math.round(o.width * r)), a = Math.max(1, Math.round(o.height * r));
		if (r === 1) return {
			dataBase64: e,
			width: i,
			height: a
		};
		let s = new OffscreenCanvas(i, a), c = s.getContext("2d");
		if (!c) return {
			dataBase64: e,
			width: o.width,
			height: o.height
		};
		c.drawImage(o, 0, 0, i, a);
		let l = await s.convertToBlob({
			type: t,
			...t === "image/jpeg" ? { quality: .82 } : {}
		}), u = new Uint8Array(await l.arrayBuffer()), d = "";
		for (let e = 0; e < u.length; e++) d += String.fromCharCode(u[e]);
		return {
			dataBase64: btoa(d),
			width: i,
			height: a
		};
	} finally {
		o.close();
	}
}, Ae = /* @__PURE__ */ new Set([
	"button",
	"link",
	"textbox",
	"searchbox",
	"combobox",
	"listbox",
	"option",
	"checkbox",
	"radio",
	"switch",
	"slider",
	"spinbutton",
	"tab",
	"menuitem",
	"menuitemcheckbox",
	"menuitemradio",
	"treeitem"
]), je = /* @__PURE__ */ new Set([
	"RootWebArea",
	"heading",
	"navigation",
	"main",
	"banner",
	"contentinfo",
	"form",
	"dialog",
	"alertdialog",
	"alert",
	"status",
	"table",
	"row",
	"cell",
	"img",
	"list",
	"listitem",
	"StaticText"
]), Me = class {
	callbacks;
	tabsByExternalId = /* @__PURE__ */ new Map();
	tabsByChromeId = /* @__PURE__ */ new Map();
	approvals = /* @__PURE__ */ new Map();
	refNamespace = crypto.randomUUID().slice(0, 6);
	snapshotCounter = 0;
	platformOs = "linux";
	activeTabByWindow = /* @__PURE__ */ new Map();
	constructor(e) {
		this.callbacks = e, chrome.runtime.getPlatformInfo().then((e) => {
			this.platformOs = e.os;
		}).catch(() => {});
	}
	handleChromeTabActivated(e, t) {
		let n = this.activeTabByWindow.get(t);
		n?.current !== e && this.activeTabByWindow.set(t, {
			current: e,
			...n ? { previous: n.current } : {}
		});
	}
	handleChromeTabGroupChanged(e, t) {
		let n = this.tabsByChromeId.get(e);
		n && (Date.now() < n.suppressGroupDetachUntilMs ? t >= 0 && (n.assignedGroupId = t) : t === -1 && n.assignedGroupId !== null ? (n.assignedGroupId = null, this.releaseOwnedTab(n)) : t >= 0 && (n.assignedGroupId = t));
	}
	handleChromeTabUpdated(e, t) {
		typeof t.groupId == "number" && this.handleChromeTabGroupChanged(e, t.groupId);
		let n = this.tabsByChromeId.get(e);
		if (!n) return;
		let r = !1;
		typeof t.url == "string" && t.url.length > 0 && t.url !== n.record.url && (n.record = {
			...n.record,
			url: t.url,
			origin: h(t.url)?.origin ?? n.record.origin
		}, r = !0), typeof t.title == "string" && t.title !== n.record.title && (n.record = {
			...n.record,
			title: t.title
		}, r = !0), r && (this.persistOwnedTabs(), this.callbacks.onStateChanged(n.record.environmentId));
	}
	handleTurnEnded(e, t) {
		for (let n of this.tabsByExternalId.values()) n.record.environmentId === e && n.record.threadId === t && !n.record.paused && (n.record = {
			...n.record,
			lastAction: "Agent done"
		}, n.attached && this.updateHud(n, {
			mode: "done",
			status: "Agent done",
			clearHighlight: !0
		}).catch(() => {}), this.callbacks.onStateChanged(e), n.attached && n.activeOps === 0 && !n.screencastEnabled && !n.annotating && (n.idleDetachTimer && clearTimeout(n.idleDetachTimer), n.idleDetachTimer = setTimeout(() => {
			n.idleDetachTimer = null, n.activeOps === 0 && !n.screencastEnabled && !n.annotating && n.attached && (n.attached = !1, n.hudWorldId = null, Oe(n.record.chromeTabId));
		}, ve)));
	}
	getTabStorage() {
		return chrome.storage.session ?? chrome.storage.local;
	}
	async restoreFromSession() {
		let e = (await this.getTabStorage().get(ue))[ue];
		if (Array.isArray(e)) {
			for (let t of e) {
				let e = await chrome.tabs.get(t.chromeTabId).catch(() => null);
				if (!e) continue;
				let n = {
					...t,
					url: e.url ?? t.url,
					title: e.title ?? t.title
				}, r = this.createRuntime(n);
				this.tabsByExternalId.set(n.externalTabId, r), this.tabsByChromeId.set(n.chromeTabId, r);
			}
			await this.persistOwnedTabs();
		}
	}
	async persistOwnedTabs() {
		let e = Array.from(this.tabsByExternalId.values(), (e) => e.record);
		await this.getTabStorage().set({ [ue]: e }).catch(() => {});
	}
	createRuntime(e) {
		return {
			record: e,
			attached: !1,
			attachPromise: null,
			activeOps: 0,
			lastOpEndedMs: 0,
			recentWindowOpenAtMs: 0,
			screencastEnabled: !1,
			annotating: !1,
			screencastLeaseTimer: null,
			lastScreencastAckMs: 0,
			idleDetachTimer: null,
			overlayClearTimer: null,
			queue: Promise.resolve(),
			topFrameId: "",
			loaderId: "",
			loading: !1,
			hudWorldId: null,
			pendingDialog: null,
			assignedGroupId: null,
			suppressGroupDetachUntilMs: 0,
			generation: 1,
			refs: /* @__PURE__ */ new Map(),
			consoleEntries: [],
			networkEntries: [],
			pendingRequests: /* @__PURE__ */ new Map(),
			pendingApprovalWaiters: /* @__PURE__ */ new Map(),
			handoffWaiter: null,
			autoAllowOrigins: !1,
			lastCursor: null,
			hudNonce: crypto.randomUUID(),
			recentActions: []
		};
	}
	listTabs(e) {
		let t = [];
		for (let n of this.tabsByExternalId.values()) e && n.record.environmentId !== e || t.push(n.record);
		return t;
	}
	listPendingApprovals(e) {
		let t = [];
		for (let n of this.approvals.values()) e && n.environmentId !== e || t.push(n);
		return t;
	}
	hasActiveWork() {
		for (let e of this.tabsByExternalId.values()) if (e.attached || e.activeOps > 0 || e.screencastEnabled) return !0;
		return !1;
	}
	async findTargetWindowId(e) {
		try {
			let t = await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
			if (t?.id !== void 0 && !!t.incognito === e) return t.id;
		} catch {}
		try {
			let t = (await chrome.windows.getAll({ windowTypes: ["normal"] })).find((t) => t.id !== void 0 && !!t.incognito === e);
			if (t?.id !== void 0) return t.id;
		} catch {}
	}
	async findExistingGroupId(e, t) {
		for (let n of this.tabsByExternalId.values()) if (n.record.windowId === e && n.record.paused === t) try {
			let e = await chrome.tabs.get(n.record.chromeTabId);
			if (typeof e.groupId == "number" && e.groupId >= 0) return e.groupId;
		} catch {}
	}
	async syncTabGroupVisual(e) {
		if (chrome.tabs.group) {
			e.suppressGroupDetachUntilMs = Date.now() + 1200;
			try {
				let t = e.record.paused, n = await this.findExistingGroupId(e.record.windowId, t), r = n === void 0 ? await chrome.tabs.group({ tabIds: [e.record.chromeTabId] }) : await chrome.tabs.group({
					tabIds: [e.record.chromeTabId],
					groupId: n
				});
				e.assignedGroupId = typeof r == "number" && r >= 0 ? r : null, chrome.tabGroups?.update && await chrome.tabGroups.update(r, {
					title: t ? "T3 · Yours" : "T3 Agent",
					color: t ? "yellow" : "blue"
				});
			} catch {
				e.assignedGroupId = null;
			} finally {
				e.suppressGroupDetachUntilMs = Date.now() + 1200;
			}
		}
	}
	getTabByChromeId(e) {
		return this.tabsByChromeId.get(e)?.record ?? null;
	}
	async startAnnotationByChromeTabId(e) {
		let t = this.tabsByChromeId.get(e);
		return t ? (await this.startAnnotationOnOwnedTab(t), !0) : !1;
	}
	async startAnnotationOnOwnedTab(e) {
		e.idleDetachTimer &&= (clearTimeout(e.idleDetachTimer), null), e.annotating = !0, await this.ensureAttached(e), await chrome.windows.update(e.record.windowId, { focused: !0 }).catch(() => {}), await chrome.tabs.update(e.record.chromeTabId, { active: !0 }).catch(() => {});
		let t = await this.ensureHudWorld(e), n = {
			mode: "cdp",
			bindingName: R,
			nonce: e.hudNonce,
			environmentId: e.record.environmentId,
			threadId: e.record.threadId === de ? null : e.record.threadId,
			tabId: e.record.externalTabId
		}, r = `(${ie.toString()})(${JSON.stringify(n)})`;
		await q(e.record.chromeTabId, "Runtime.evaluate", {
			expression: r,
			...t === void 0 ? {} : { contextId: t }
		});
	}
	async handleOwnedTabAnnotationSubmit(e, t) {
		try {
			await this.setHudVisible(e, !1);
			let n = await Promise.race([q(e.record.chromeTabId, "Page.captureScreenshot", { format: "png" }), new Promise((e) => setTimeout(() => e(null), 3500))]).finally(() => {
				this.setHudVisible(e, !0);
			});
			for (let r of t) {
				let t = L(r, n?.data ? await se(n.data, r) : null);
				this.callbacks.onAnnotation({
					environmentId: e.record.environmentId,
					threadId: e.record.threadId === de ? null : e.record.threadId,
					tabId: e.record.externalTabId,
					annotation: t,
					submission: r.submission
				});
			}
		} finally {
			e.annotating = !1, this.scheduleIdleDetach(e);
		}
	}
	async handOverActiveTab(e) {
		let t = e.chromeTab.id, n = e.chromeTab.windowId;
		if (t === void 0 || n === void 0) throw K("PreviewAutomationExecutionError", "No active tab available to share.");
		let r = this.tabsByChromeId.get(t);
		if (r) return r.record.paused && (r.record = {
			...r.record,
			paused: !1
		}, await this.syncTabGroupVisual(r), await this.persistOwnedTabs(), this.callbacks.onStateChanged(r.record.environmentId)), r.record;
		let i = e.chromeTab.url ?? "about:blank", a = this.callbacks.getEnvPolicy(e.environmentId), o = _(i, {
			blockedOrigins: this.callbacks.getBlockedOrigins(),
			loopbackShared: a.loopbackShared
		});
		if (o !== null) throw K("PreviewAutomationExecutionError", o);
		let s = h(i), c = `ext:${t}:${crypto.randomUUID().slice(0, 8)}`, l = {
			externalTabId: c,
			chromeTabId: t,
			windowId: n,
			environmentId: e.environmentId,
			threadId: de,
			agentSessionId: null,
			url: i,
			title: e.chromeTab.title ?? null,
			origin: s?.origin ?? null,
			paused: !1,
			visible: !0,
			allowedOrigins: s ? [s.origin] : [],
			handedOverByUser: !0
		}, u = this.createRuntime(l);
		this.tabsByExternalId.set(c, u), this.tabsByChromeId.set(t, u), await chrome.tabs.update(t, { autoDiscardable: !1 }).catch(() => {}), await this.syncTabGroupVisual(u), await v(t, !a.loopbackShared);
		try {
			await this.ensureAttached(u);
			let e = await q(t, "Runtime.evaluate", {
				expression: "(() => ({ url: location.href || \"\", title: document.title || \"\" }))()",
				returnByValue: !0
			}).catch(() => null), n = e?.result?.value?.url || u.record.url || "about:blank", r = e?.result?.value?.title || u.record.title, i = _(n, {
				blockedOrigins: this.callbacks.getBlockedOrigins(),
				loopbackShared: a.loopbackShared
			});
			if (i !== null) throw await this.releaseOwnedTab(u), K("PreviewAutomationExecutionError", i);
			let o = h(n);
			u.record = {
				...u.record,
				url: n,
				title: r,
				origin: o?.origin ?? u.record.origin,
				allowedOrigins: o ? Array.from(/* @__PURE__ */ new Set([...u.record.allowedOrigins, o.origin])) : u.record.allowedOrigins
			}, await this.updateHud(u, {
				mode: "active",
				status: "Shared with T3 Agent"
			});
		} catch (e) {
			throw this.tabsByExternalId.has(c) && await this.releaseOwnedTab(u).catch(() => {}), e;
		}
		return await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.environmentId), u.record;
	}
	async releaseOwnedTab(e) {
		e.idleDetachTimer && clearTimeout(e.idleDetachTimer), e.overlayClearTimer && clearTimeout(e.overlayClearTimer), e.screencastLeaseTimer && clearTimeout(e.screencastLeaseTimer), e.screencastLeaseTimer = null, e.screencastEnabled = !1;
		for (let [t, n] of e.pendingApprovalWaiters) this.approvals.delete(t), n.resolve(!1);
		if (e.pendingApprovalWaiters.clear(), e.handoffWaiter) {
			let t = e.handoffWaiter;
			e.handoffWaiter = null, t.resolve("cancelled");
		}
		e.attached && (await q(e.record.chromeTabId, "Overlay.hideHighlight").catch(() => {}), await this.removeHud(e), e.attached = !1, e.hudWorldId = null, await Oe(e.record.chromeTabId)), await v(e.record.chromeTabId, !1), this.tabsByExternalId.delete(e.record.externalTabId), this.tabsByChromeId.delete(e.record.chromeTabId), e.suppressGroupDetachUntilMs = Date.now() + 1200, e.assignedGroupId = null, await chrome.tabs.ungroup?.([e.record.chromeTabId]).catch(() => {}), await chrome.tabs.update(e.record.chromeTabId, {
			autoDiscardable: !0,
			...e.record.handedOverByUser ? {} : { muted: !1 }
		}).catch(() => {}), await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.record.environmentId);
	}
	async allocateTab(e) {
		let t = await this.findTargetWindowId(e.incognito), n, r;
		if (t !== void 0) {
			let e = await chrome.tabs.create({
				windowId: t,
				url: "about:blank",
				active: !1
			});
			if (e.id === void 0 || e.windowId === void 0) throw K("PreviewAutomationExecutionError", "Failed to create agent tab.");
			n = e, r = e.windowId;
		} else {
			let t = await chrome.windows.create({
				url: "about:blank",
				focused: !1,
				state: "normal",
				incognito: e.incognito,
				width: 1280,
				height: 860
			}), i = t?.tabs?.[0];
			if (!t?.id || !i?.id) throw K("PreviewAutomationExecutionError", e.incognito ? "Could not open an Incognito agent window. Enable 'Allow in incognito' in extension settings." : "Could not open a browser window for the agent tab.");
			n = i, r = t.id;
		}
		let i = `ext:${n.id}:${crypto.randomUUID().slice(0, 8)}`, a = {
			externalTabId: i,
			chromeTabId: n.id,
			windowId: r,
			environmentId: e.environmentId,
			threadId: e.threadId,
			agentSessionId: e.agentSessionId,
			url: "about:blank",
			title: "New Tab",
			origin: null,
			paused: !1,
			...e.incognito ? { incognito: !0 } : {},
			visible: !0,
			allowedOrigins: []
		}, o = this.createRuntime(a);
		return o.autoAllowOrigins = e.autoAllowOrigins, this.tabsByExternalId.set(i, o), this.tabsByChromeId.set(n.id, o), await chrome.tabs.update(n.id, {
			autoDiscardable: !1,
			muted: !0
		}).catch(() => {}), await this.syncTabGroupVisual(o), await v(n.id, !e.loopbackShared), await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.environmentId), o;
	}
	async ensureHudWorld(e) {
		if (!e.attached || !e.topFrameId) return null;
		if (e.hudWorldId !== null) return e.hudWorldId;
		let t = await q(e.record.chromeTabId, "Page.createIsolatedWorld", {
			frameId: e.topFrameId,
			worldName: z,
			grantUniveralAccess: !1
		}, 1500).catch(() => null);
		return typeof t?.executionContextId == "number" ? (e.hudWorldId = t.executionContextId, e.hudWorldId) : null;
	}
	async ensureAttached(e) {
		if (e.idleDetachTimer &&= (clearTimeout(e.idleDetachTimer), null), !e.attached) return e.attachPromise ||= (async () => {
			try {
				await De(e.record.chromeTabId);
			} catch (t) {
				let n = t instanceof Error ? t.message : String(t);
				if (/Another debugger is already attached/i.test(n)) await Oe(e.record.chromeTabId), await De(e.record.chromeTabId);
				else if (/policy|DeveloperToolsAvailability|not allowed/i.test(n)) throw K("PreviewAutomationUnavailableError", `Chrome enterprise policy blocks chrome.debugger on this browser (${n}).`);
				else throw K("PreviewAutomationExecutionError", `Could not attach debugger: ${n}`);
			}
			e.attached = !0, e.hudWorldId = null, await Promise.all([
				q(e.record.chromeTabId, "Page.enable").catch(() => {}),
				q(e.record.chromeTabId, "Page.setLifecycleEventsEnabled", { enabled: !0 }).catch(() => {}),
				q(e.record.chromeTabId, "DOM.enable").catch(() => {}),
				q(e.record.chromeTabId, "Runtime.enable").catch(() => {}),
				q(e.record.chromeTabId, "Runtime.addBinding", {
					name: R,
					executionContextName: z
				}).catch(() => {}),
				q(e.record.chromeTabId, "Network.enable").catch(() => {}),
				q(e.record.chromeTabId, "Accessibility.enable").catch(() => {}),
				q(e.record.chromeTabId, "Overlay.enable").catch(() => {}),
				q(e.record.chromeTabId, "Page.setWebLifecycleState", { state: "active" }).catch(() => {}),
				q(e.record.chromeTabId, "Emulation.setFocusEmulationEnabled", { enabled: !0 }).catch(() => {}),
				q(e.record.chromeTabId, "Fetch.enable", { patterns: [{
					resourceType: "Document",
					requestStage: "Request"
				}] }).catch(() => {})
			]);
			let t = (await q(e.record.chromeTabId, "Page.getFrameTree").catch(() => null))?.frameTree?.frame;
			if (t?.id && (e.topFrameId = t.id), t?.loaderId && (e.loaderId = t.loaderId), t?.url) {
				let n = h(t.url);
				e.record = {
					...e.record,
					url: t.url,
					origin: n?.origin ?? null
				};
			}
			await this.updateHud(e, {
				mode: e.record.paused ? "paused" : "active",
				status: e.record.paused ? e.record.handoffReason ? "Agent needs you" : "You have control" : e.record.lastAction ?? "T3 Agent"
			});
		})().finally(() => {
			e.attachPromise = null;
		}), e.attachPromise;
	}
	scheduleIdleDetach(e) {
		e.idleDetachTimer && clearTimeout(e.idleDetachTimer), e.activeOps > 0 || e.screencastEnabled || e.annotating || !e.attached || (e.idleDetachTimer = setTimeout(() => {
			e.idleDetachTimer = null, e.activeOps === 0 && !e.screencastEnabled && !e.annotating && e.attached && (e.attached = !1, Oe(e.record.chromeTabId));
		}, ve));
	}
	isOriginAllowed(e, t) {
		if (e.autoAllowOrigins) return !0;
		let n = (e) => {
			try {
				let t = new URL(e);
				return `${t.protocol}//${t.hostname.replace(/^www\./i, "")}${t.port ? `:${t.port}` : ""}`;
			} catch {
				return e;
			}
		}, r = n(t);
		if (e.record.allowedOrigins.some((e) => e === t || n(e) === r)) return !0;
		let i = this.callbacks.getEnvPolicy(e.record.environmentId);
		for (let e of i.allowedOrigins) if (e === t || n(e) === r) return !0;
		return !1;
	}
	async requestOriginApproval(e, t, n, r = "GET") {
		let i = Array.from(this.approvals.values()).find((n) => n.environmentId === e.record.environmentId && n.chromeTabId === e.record.chromeTabId && n.origin === t), a = i?.approvalId ?? `apr:${crypto.randomUUID().slice(0, 10)}`;
		return i || (this.approvals.set(a, {
			approvalId: a,
			environmentId: e.record.environmentId,
			threadId: e.record.threadId,
			externalTabId: e.record.externalTabId,
			chromeTabId: e.record.chromeTabId,
			origin: t,
			url: n,
			requestedAt: (/* @__PURE__ */ new Date()).toISOString()
		}), this.callbacks.onStateChanged(e.record.environmentId)), await new Promise((t) => {
			let i = setTimeout(() => {
				e.pendingApprovalWaiters.delete(a), this.approvals.delete(a), this.callbacks.onStateChanged(e.record.environmentId), t(!1);
			}, 6e4);
			e.pendingApprovalWaiters.set(a, {
				url: n,
				method: r,
				resolve: (e) => {
					clearTimeout(i), t(e);
				}
			});
		});
	}
	async resolveOriginApproval(e, t, n) {
		let r = this.approvals.get(e);
		if (!r || n !== void 0 && r.environmentId !== n) return;
		this.approvals.delete(e);
		let i = this.tabsByChromeId.get(r.chromeTabId), a = t !== "deny";
		a && (t === "allow-always" && await this.callbacks.addAlwaysAllowedOrigin(r.environmentId, r.origin), i && !i.record.allowedOrigins.includes(r.origin) && (i.record = {
			...i.record,
			allowedOrigins: [...i.record.allowedOrigins, r.origin]
		}, await this.persistOwnedTabs()));
		let o = i?.pendingApprovalWaiters.get(e);
		o && i ? (i.pendingApprovalWaiters.delete(e), o.resolve(a)) : a && i && (!o || o.method === "GET") && this.ensureAttached(i).then(() => q(i.record.chromeTabId, "Page.navigate", { url: r.url })).catch(() => {}), this.callbacks.onStateChanged(r.environmentId);
	}
	async syncEnvFullAccess(e, t) {
		for (let n of this.tabsByExternalId.values()) n.record.environmentId === e && (t || (n.autoAllowOrigins = !1), n.attached && await this.updateHud(n, {}).catch(() => {}));
		this.callbacks.onStateChanged(e);
	}
	async handleControl(e) {
		let t = Array.from(this.tabsByExternalId.values()).filter((t) => t.record.environmentId === e.environmentId && (e.tabId === void 0 || t.record.externalTabId === e.tabId) && (e.threadId === void 0 || t.record.threadId === e.threadId));
		for (let n of t) if (e.action === "show-window") await chrome.windows.update(n.record.windowId, { focused: !0 }).catch(() => {}), await chrome.tabs.update(n.record.chromeTabId, { active: !0 }).catch(() => {});
		else if (e.action === "take-control") n.record = {
			...n.record,
			paused: !0,
			lastAction: "You have control"
		}, n.generation++, n.refs.clear(), n.attached && (await q(n.record.chromeTabId, "Overlay.hideHighlight").catch(() => {}), await this.updateHud(n, {
			mode: "paused",
			status: "You have control"
		})), await this.syncTabGroupVisual(n), await chrome.windows.update(n.record.windowId, { focused: !0 }).catch(() => {}), await chrome.tabs.update(n.record.chromeTabId, { active: !0 }).catch(() => {});
		else if (e.action === "resume") {
			if (n.record = {
				...n.record,
				paused: !1,
				handoffReason: null,
				lastAction: "T3 Agent"
			}, n.attached && await this.updateHud(n, {
				mode: "active",
				status: "T3 Agent"
			}), await this.syncTabGroupVisual(n), n.handoffWaiter) {
				let e = n.handoffWaiter;
				n.handoffWaiter = null, e.resolve("user-hand-back");
			}
		} else e.action === "stop" && (n.record.handedOverByUser ? await this.releaseOwnedTab(n) : await this.closeOwnedTab(n));
		await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.environmentId);
	}
	async setScreencast(e) {
		let t = this.tabsByExternalId.get(e.tabId);
		if (!t || t.record.environmentId !== e.environmentId) return;
		t.screencastLeaseTimer &&= (clearTimeout(t.screencastLeaseTimer), null);
		let n = t.screencastEnabled;
		if (t.screencastEnabled = e.enabled, e.enabled) {
			let r = Math.max(5e3, Math.min(e.leaseMs ?? _e, 12e4));
			if (t.screencastLeaseTimer = setTimeout(() => {
				t.screencastLeaseTimer = null, t.screencastEnabled && (t.screencastEnabled = !1, t.attached && (q(t.record.chromeTabId, "Page.stopScreencast").catch(() => {}), this.scheduleIdleDetach(t)));
			}, r), n && t.attached) return;
			await this.ensureAttached(t).catch(() => {}), t.attached && await q(t.record.chromeTabId, "Page.startScreencast", {
				format: "jpeg",
				quality: 60,
				maxWidth: me,
				everyNthFrame: 1
			}).catch(() => {});
		} else t.attached && (await q(t.record.chromeTabId, "Page.stopScreencast").catch(() => {}), this.scheduleIdleDetach(t));
	}
	async closeOwnedTab(e) {
		e.idleDetachTimer && clearTimeout(e.idleDetachTimer), e.overlayClearTimer && clearTimeout(e.overlayClearTimer), e.screencastLeaseTimer && clearTimeout(e.screencastLeaseTimer), e.screencastLeaseTimer = null, e.screencastEnabled = !1;
		for (let [t, n] of e.pendingApprovalWaiters) this.approvals.delete(t), n.resolve(!1);
		if (e.pendingApprovalWaiters.clear(), e.handoffWaiter) {
			let t = e.handoffWaiter;
			e.handoffWaiter = null, t.resolve("cancelled");
		}
		e.attached && (e.attached = !1, e.hudWorldId = null, await Oe(e.record.chromeTabId)), await v(e.record.chromeTabId, !1), this.tabsByExternalId.delete(e.record.externalTabId), this.tabsByChromeId.delete(e.record.chromeTabId), await chrome.tabs.remove(e.record.chromeTabId).catch(() => {}), await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.record.environmentId);
	}
	async stopAll() {
		let e = Array.from(this.tabsByExternalId.values());
		for (let t of e) t.record.handedOverByUser ? await this.releaseOwnedTab(t) : await this.closeOwnedTab(t);
	}
	handleChromeTabRemoved(e) {
		let t = this.tabsByChromeId.get(e);
		if (t) {
			t.idleDetachTimer && clearTimeout(t.idleDetachTimer), t.overlayClearTimer && clearTimeout(t.overlayClearTimer), t.attached = !1, t.screencastEnabled = !1;
			for (let [e, n] of t.pendingApprovalWaiters) this.approvals.delete(e), n.resolve(!1);
			if (t.pendingApprovalWaiters.clear(), t.handoffWaiter) {
				let e = t.handoffWaiter;
				t.handoffWaiter = null, e.resolve("cancelled");
			}
			v(e, !1), this.tabsByExternalId.delete(t.record.externalTabId), this.tabsByChromeId.delete(e), this.persistOwnedTabs(), this.callbacks.onStateChanged(t.record.environmentId);
		}
	}
	handleChromeTabCreated(e) {
		if (e.id === void 0 || this.tabsByChromeId.has(e.id)) return;
		let t = Date.now(), n = e.openerTabId === void 0 ? void 0 : this.tabsByChromeId.get(e.openerTabId);
		if (n) {
			let e = n.recentWindowOpenAtMs > 0 && t - n.recentWindowOpenAtMs <= ye;
			n.record.paused || !e ? n = void 0 : n.recentWindowOpenAtMs = 0;
		}
		if (!n) {
			let e;
			for (let n of this.tabsByExternalId.values()) n.record.paused || n.recentWindowOpenAtMs > 0 && t - n.recentWindowOpenAtMs <= ye && (!e || n.recentWindowOpenAtMs > e.recentWindowOpenAtMs) && (e = n);
			e && (e.recentWindowOpenAtMs = 0, n = e);
		}
		if (!n) return;
		let r = `ext:${e.id}:${crypto.randomUUID().slice(0, 8)}`, i = this.callbacks.getEnvPolicy(n.record.environmentId), a = e.windowId ?? n.record.windowId, o = {
			externalTabId: r,
			chromeTabId: e.id,
			windowId: a,
			environmentId: n.record.environmentId,
			threadId: n.record.threadId,
			agentSessionId: n.record.agentSessionId,
			url: e.pendingUrl ?? e.url ?? "about:blank",
			title: e.title ?? null,
			origin: h(e.pendingUrl ?? e.url ?? "")?.origin ?? null,
			paused: n.record.paused,
			visible: !0,
			allowedOrigins: [...n.record.allowedOrigins]
		}, s = this.createRuntime(o);
		if (s.autoAllowOrigins = n.autoAllowOrigins, this.tabsByExternalId.set(r, s), this.tabsByChromeId.set(e.id, s), chrome.tabs.update(e.id, {
			autoDiscardable: !1,
			muted: !0
		}).catch(() => {}), e.active) {
			let t = this.activeTabByWindow.get(a), n = t?.current === e.id ? t.previous : t?.current;
			n !== void 0 && n !== e.id && chrome.tabs.update(n, { active: !0 }).catch(() => {});
		}
		this.syncTabGroupVisual(s), v(e.id, !i.loopbackShared), this.persistOwnedTabs(), this.callbacks.onStateChanged(n.record.environmentId);
	}
	handleDebuggerDetach(e, t) {
		if (e.tabId === void 0) return;
		Ee(e.tabId, t);
		let n = this.tabsByChromeId.get(e.tabId);
		if (n) {
			if (n.attached = !1, n.hudWorldId = null, n.screencastEnabled = !1, n.screencastLeaseTimer &&= (clearTimeout(n.screencastLeaseTimer), null), n.generation++, n.refs.clear(), t === "canceled_by_user") {
				for (let e of this.tabsByExternalId.values()) e.record = {
					...e.record,
					paused: !0,
					lastAction: "You have control"
				}, e.generation++, e.refs.clear(), this.syncTabGroupVisual(e);
				this.callbacks.onProfilePausedByUser();
			}
			this.persistOwnedTabs(), this.callbacks.onStateChanged(n.record.environmentId);
		}
	}
	handleDebuggerEvent(e, t, n) {
		if (e.tabId === void 0) return;
		let r = this.tabsByChromeId.get(e.tabId);
		if (r) {
			if (t === "Runtime.bindingCalled" && n.name === "__t3HudAction") {
				let e = typeof n.payload == "string" ? n.payload : "";
				try {
					let t = JSON.parse(e);
					if (t.nonce !== r.hudNonce) return;
					let n = t.action;
					if (n === "take-control" || n === "resume" || n === "stop") this.handleControl({
						environmentId: r.record.environmentId,
						tabId: r.record.externalTabId,
						action: n
					});
					else if (n === "annotate") this.startAnnotationOnOwnedTab(r).catch(() => {});
					else if (n === "annotation-cancel") r.annotating = !1, this.scheduleIdleDetach(r);
					else if (n === "annotation-submit") {
						let e = Array.isArray(t.drafts) ? t.drafts : t.draft ? [t.draft] : [];
						e.length > 0 && this.handleOwnedTabAnnotationSubmit(r, e).catch(() => {});
					}
				} catch {}
			} else if (t === "Page.windowOpen") r.recentWindowOpenAtMs = Date.now();
			else if (t === "Page.frameStartedLoading") {
				let e = n.frameId;
				e && r.topFrameId && e !== r.topFrameId || (r.loading = !0);
			} else if (t === "Page.frameStoppedLoading") {
				let e = n.frameId;
				e && r.topFrameId && e !== r.topFrameId || (r.loading = !1);
			} else if (t === "Page.javascriptDialogOpening") r.pendingDialog = {
				type: String(n.type ?? "alert"),
				message: String(n.message ?? ""),
				defaultValue: String(n.defaultPrompt ?? "")
			}, this.callbacks.onStateChanged(r.record.environmentId);
			else if (t === "Page.javascriptDialogClosed") r.pendingDialog = null;
			else if (t === "Fetch.requestPaused") {
				let e = n.requestId, t = n.request, i = n.frameId;
				if (!e) return;
				let a = !r.topFrameId || !i || i === r.topFrameId;
				if (r.record.paused || !a) {
					q(r.record.chromeTabId, "Fetch.continueRequest", { requestId: e }).catch(() => {});
					return;
				}
				let o = t?.url ?? "", s = this.callbacks.getEnvPolicy(r.record.environmentId);
				if (_(o, {
					blockedOrigins: this.callbacks.getBlockedOrigins(),
					loopbackShared: s.loopbackShared
				}) !== null) {
					q(r.record.chromeTabId, "Fetch.failRequest", {
						requestId: e,
						errorReason: "BlockedByClient"
					}).catch(() => {});
					return;
				}
				let c = h(o);
				if (c && !this.isOriginAllowed(r, c.origin)) {
					q(r.record.chromeTabId, "Fetch.failRequest", {
						requestId: e,
						errorReason: "BlockedByClient"
					}).catch(() => {}), this.requestOriginApproval(r, c.origin, o, t?.method ?? "GET");
					return;
				}
				q(r.record.chromeTabId, "Fetch.continueRequest", { requestId: e }).catch(() => {});
			} else if (t === "Page.frameNavigated") {
				let e = n.frame;
				if (e && !e.parentId) {
					e.id && (r.topFrameId = e.id), r.loaderId = e.loaderId ?? r.loaderId, r.hudWorldId = null, r.pendingDialog = null, r.lastOpEndedMs = 0, r.recentWindowOpenAtMs = 0, r.generation++, r.refs.clear(), r.consoleEntries.length = 0, r.networkEntries.length = 0, r.pendingRequests.clear();
					let t = e.url ?? r.record.url ?? "about:blank";
					r.record = {
						...r.record,
						url: t,
						origin: h(t)?.origin ?? null
					}, this.persistOwnedTabs(), this.callbacks.onStateChanged(r.record.environmentId), this.updateHud(r, {
						mode: r.record.paused ? "paused" : "active",
						status: r.record.paused ? r.record.handoffReason ? "Agent needs you" : "You have control" : r.record.lastAction ?? "T3 Agent",
						clearHighlight: !0
					});
				}
			} else if (t === "Runtime.consoleAPICalled") {
				let e = (Array.isArray(n.args) ? n.args : []).map((e) => e.value === void 0 ? e.description ?? "" : String(e.value)).join(" ").slice(0, 500);
				r.consoleEntries.push({
					level: String(n.type ?? "log"),
					text: e,
					timestamp: (/* @__PURE__ */ new Date()).toISOString()
				}), r.consoleEntries.length > fe && r.consoleEntries.shift();
			} else if (t === "Runtime.exceptionThrown") {
				let e = n.exceptionDetails;
				r.consoleEntries.push({
					level: "error",
					text: (e?.text ?? "Uncaught exception").slice(0, 500),
					timestamp: (/* @__PURE__ */ new Date()).toISOString()
				}), r.consoleEntries.length > fe && r.consoleEntries.shift();
			} else if (t === "Network.requestWillBeSent") {
				let e = n.requestId, t = n.request;
				e && t?.url && r.pendingRequests.set(e, {
					url: t.url,
					method: t.method ?? "GET"
				});
			} else if (t === "Network.responseReceived") {
				let e = n.requestId, t = n.response, i = e ? r.pendingRequests.get(e) : void 0;
				e && r.pendingRequests.delete(e), r.networkEntries.push({
					url: we(t?.url ?? i?.url ?? "").slice(0, 300),
					method: i?.method ?? "GET",
					status: typeof t?.status == "number" ? t.status : null,
					failed: typeof t?.status == "number" && t.status >= 400,
					timestamp: (/* @__PURE__ */ new Date()).toISOString()
				}), r.networkEntries.length > fe && r.networkEntries.shift();
			} else if (t === "Network.loadingFailed") {
				let e = n.requestId, t = e ? r.pendingRequests.get(e) : void 0;
				e && r.pendingRequests.delete(e), r.networkEntries.push({
					url: we(t?.url ?? "").slice(0, 300),
					method: t?.method ?? "GET",
					status: null,
					failed: !0,
					errorText: String(n.errorText ?? "Failed"),
					timestamp: (/* @__PURE__ */ new Date()).toISOString()
				}), r.networkEntries.length > fe && r.networkEntries.shift();
			} else if (t === "Page.screencastFrame") {
				let e = n.sessionId, t = n.data, i = n.metadata;
				if (!r.screencastEnabled || !t || e === void 0) {
					e !== void 0 && q(r.record.chromeTabId, "Page.screencastFrameAck", { sessionId: e }).catch(() => {});
					return;
				}
				let a = Date.now(), o = Math.max(0, ge - (a - r.lastScreencastAckMs));
				r.lastScreencastAckMs = a + o, setTimeout(() => {
					r.attached && q(r.record.chromeTabId, "Page.screencastFrameAck", { sessionId: e }).catch(() => {});
				}, o), this.callbacks.onFrame({
					environmentId: r.record.environmentId,
					threadId: r.record.threadId,
					tabId: r.record.externalTabId,
					dataBase64: t,
					width: Math.round(i?.deviceWidth ?? 1280),
					height: Math.round(i?.deviceHeight ?? 800),
					viewportWidth: i?.deviceWidth ?? 1280,
					viewportHeight: i?.deviceHeight ?? 800
				});
			}
		}
	}
	async updateHud(e, t) {
		if (t.status) {
			e.record = {
				...e.record,
				lastAction: t.status
			};
			let n = e.recentActions[0];
			!n || n.text !== t.status ? (e.recentActions.unshift({
				text: t.status,
				atMs: Date.now()
			}), e.recentActions.length > 6 && (e.recentActions.length = 6)) : e.recentActions[0] = {
				text: t.status,
				atMs: Date.now()
			};
		}
		if (!e.attached) return;
		let n = this.callbacks.getEnvPolicy(e.record.environmentId), r = {
			...t,
			meta: {
				envLabel: n.envLabel,
				autoAllowOrigins: e.autoAllowOrigins,
				handedOverByUser: e.record.handedOverByUser === !0,
				handoffReason: e.record.handoffReason ?? null,
				nonce: e.hudNonce,
				history: e.recentActions
			}
		}, i = await this.ensureHudWorld(e);
		await q(e.record.chromeTabId, "Runtime.evaluate", {
			expression: U(r),
			...i === null ? {} : { contextId: i },
			silent: !0
		}, 1200).catch(() => {});
	}
	async setHudVisible(e, t) {
		if (!e.attached) return;
		let n = e.hudWorldId ?? await this.ensureHudWorld(e);
		await q(e.record.chromeTabId, "Runtime.evaluate", {
			expression: ce(t),
			...n === null ? {} : { contextId: n },
			silent: !0
		}, 800).catch(() => {});
	}
	async removeHud(e) {
		if (!e.attached) return;
		let t = e.hudWorldId;
		await q(e.record.chromeTabId, "Runtime.evaluate", {
			expression: le(),
			...t === null ? {} : { contextId: t },
			silent: !0
		}, 800).catch(() => {});
	}
	async highlightNodeTemporary(e, t) {
		e.overlayClearTimer && clearTimeout(e.overlayClearTimer), await q(e.record.chromeTabId, "Overlay.highlightNode", {
			backendNodeId: t,
			highlightConfig: be
		}).catch(() => {}), e.overlayClearTimer = setTimeout(() => {
			e.overlayClearTimer = null, e.attached && q(e.record.chromeTabId, "Overlay.hideHighlight").catch(() => {});
		}, W);
	}
	async highlightPointerQuad(e, t, n) {
		e.overlayClearTimer && clearTimeout(e.overlayClearTimer);
		let r = [
			t,
			n,
			t + 15,
			n + 7,
			t + 8,
			n + 9,
			t + 5,
			n + 17
		];
		await q(e.record.chromeTabId, "Overlay.highlightQuad", {
			quad: r,
			color: xe,
			outlineColor: Se
		}).catch(() => {}), e.overlayClearTimer = setTimeout(() => {
			e.overlayClearTimer = null, e.attached && q(e.record.chromeTabId, "Overlay.hideHighlight").catch(() => {});
		}, W);
	}
	async glideCursorTo(e, t, n) {
		e.overlayClearTimer && clearTimeout(e.overlayClearTimer);
		let r = e.lastCursor ?? {
			x: Math.max(24, t - 96),
			y: Math.max(24, n - 64)
		}, i = t - r.x, a = n - r.y, o = Math.hypot(i, a) < 24 ? 2 : G;
		for (let t = 1; t <= o; t++) {
			let n = 1 - (1 - t / o) ** 3, s = r.x + i * n, c = r.y + a * n, l = [
				s,
				c,
				s + 15,
				c + 7,
				s + 8,
				c + 9,
				s + 5,
				c + 17
			];
			await q(e.record.chromeTabId, "Overlay.highlightQuad", {
				quad: l,
				color: xe,
				outlineColor: Se
			}).catch(() => {}), t < o && await new Promise((e) => setTimeout(e, he));
		}
		e.lastCursor = {
			x: t,
			y: n
		}, e.overlayClearTimer = setTimeout(() => {
			e.overlayClearTimer = null, e.attached && q(e.record.chromeTabId, "Overlay.hideHighlight").catch(() => {});
		}, W);
	}
	async getViewportMetrics(e) {
		let t = await q(e.record.chromeTabId, "Page.getLayoutMetrics").catch(() => null), n = Math.round(t?.cssLayoutViewport?.clientWidth ?? t?.cssVisualViewport?.clientWidth ?? 1280), r = Math.round(t?.cssLayoutViewport?.clientHeight ?? t?.cssVisualViewport?.clientHeight ?? 800);
		return {
			width: Math.max(1, n),
			height: Math.max(1, r),
			dpr: 1
		};
	}
	resolveThreadTab(e, t, n, r = !0) {
		if (n) {
			let i = this.tabsByExternalId.get(n);
			return !i || i.record.environmentId !== e ? null : i.record.threadId === de ? (r && (i.record = {
				...i.record,
				threadId: t
			}, this.persistOwnedTabs(), this.callbacks.onStateChanged(e)), i) : i.record.threadId === t ? i : null;
		}
		let i = Array.from(this.tabsByExternalId.values()).filter((n) => n.record.environmentId === e && n.record.threadId === t);
		if (i.length === 1) return i[0];
		if (i.length > 1) throw K("PreviewAutomationExecutionError", `This thread owns ${i.length} external browser tabs (${i.map((e) => e.record.externalTabId).join(", ")}). Pass tabId explicitly.`);
		let a = Array.from(this.tabsByExternalId.values()).find((t) => t.record.environmentId === e && t.record.threadId === de && !t.record.paused);
		return a ? (r && (a.record = {
			...a.record,
			threadId: t
		}, this.persistOwnedTabs(), this.callbacks.onStateChanged(e)), a) : null;
	}
	async resolveTargetPoint(e, t) {
		if (typeof t.x == "number" && typeof t.y == "number") return {
			x: t.x,
			y: t.y
		};
		let n = t.locator?.trim();
		if (n?.startsWith("aria-ref=")) {
			let t = n.slice(9).trim(), r = e.refs.get(t);
			if (!r || r.loaderId !== e.loaderId) throw K("PreviewAutomationInvalidSelectorError", `Stale or unknown aria-ref '${t}'. Take a fresh preview_snapshot.`, { staleRef: !0 });
			await q(e.record.chromeTabId, "DOM.scrollIntoViewIfNeeded", { backendNodeId: r.backendDOMNodeId }).catch(() => {});
			let i = (await q(e.record.chromeTabId, "DOM.getContentQuads", { backendNodeId: r.backendDOMNodeId })).quads?.[0];
			if (!i || i.length < 8) throw K("PreviewAutomationExecutionError", `Target element '${r.name || r.role}' is not visible or has no box.`);
			let a = [
				i[0],
				i[2],
				i[4],
				i[6]
			], o = [
				i[1],
				i[3],
				i[5],
				i[7]
			], s = Math.min(...a), c = Math.max(...a), l = Math.min(...o), u = Math.max(...o);
			return {
				x: (s + c) / 2,
				y: (l + u) / 2,
				rect: {
					x: s,
					y: l,
					width: Math.max(4, c - s),
					height: Math.max(4, u - l)
				},
				backendNodeId: r.backendDOMNodeId,
				label: r.name || r.role
			};
		}
		let r = t.selector?.trim() ?? n;
		if (!r) throw K("PreviewAutomationInvalidSelectorError", "Provide a locator, selector, or x/y coordinates.");
		let i = (await q(e.record.chromeTabId, "Runtime.evaluate", {
			expression: `(() => {
        const el = document.querySelector(${JSON.stringify(r)});
        if (!el) return null;
        el.scrollIntoView({ block: "center", inline: "center" });
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return null;
        return {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          rect: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
          label: (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 60)
        };
      })()`,
			returnByValue: !0
		})).result?.value;
		if (!i) throw K("PreviewAutomationInvalidSelectorError", `No visible element matched selector ${JSON.stringify(r)}.`);
		return {
			x: i.x,
			y: i.y,
			rect: i.rect,
			label: i.label
		};
	}
	async runOnTab(e, t, n) {
		let r = async () => {
			let r = this.callbacks.getEnvPolicy(e.record.environmentId);
			if (r.paused || e.record.paused) throw K("PreviewAutomationControlInterruptedError", e.record.handoffReason ? `Waiting for user handoff (${e.record.handoffReason}). Wait for the user to click Hand back.` : "Browser control is paused by the user. Resume from the extension or T3 Browser panel.", "humanControl");
			e.activeOps++;
			try {
				if (await this.ensureAttached(e), !n?.skipOriginCheck && e.record.url && e.record.url !== "about:blank") {
					let t = _(e.record.url, {
						blockedOrigins: this.callbacks.getBlockedOrigins(),
						loopbackShared: r.loopbackShared
					});
					if (t !== null) throw K("PreviewAutomationExecutionError", t);
					let n = h(e.record.url);
					if (n && !this.isOriginAllowed(e, n.origin) && !await this.requestOriginApproval(e, n.origin, e.record.url)) throw K("PreviewAutomationControlInterruptedError", `Access to ${n.origin} requires user approval.`, "humanControl");
				}
				return await t();
			} finally {
				e.activeOps = Math.max(0, e.activeOps - 1), this.scheduleIdleDetach(e);
			}
		}, i = e.queue.then(r, r);
		return e.queue = i.then(() => void 0, () => void 0), i;
	}
	async buildStatus(e, t, n) {
		let r = Array.from(this.tabsByExternalId.values()).filter((n) => n.record.environmentId === e && n.record.threadId === t);
		if (!n) return {
			available: !0,
			visible: !1,
			tabId: null,
			url: null,
			title: null,
			loading: !1,
			tabs: r.map((e) => ({
				tabId: e.record.externalTabId,
				url: e.record.url,
				owner: e.record.paused ? "human" : "agent",
				ownedByCaller: !e.record.paused,
				visible: e.record.visible
			}))
		};
		let i = n.attached ? await this.getViewportMetrics(n) : {
			width: 1280,
			height: 800
		}, a = (n.attached ? await q(n.record.chromeTabId, "Runtime.evaluate", {
			expression: "document.title",
			returnByValue: !0
		}, 1500).catch(() => null) : null)?.result?.value ?? n.record.title ?? "";
		return n.record = {
			...n.record,
			title: a
		}, {
			available: !0,
			visible: n.record.visible,
			tabId: n.record.externalTabId,
			url: n.record.url,
			title: a,
			loading: n.loading,
			...n.pendingDialog ? { dialog: n.pendingDialog } : {},
			control: {
				owner: n.record.paused ? "human" : "agent",
				ownedByCaller: !n.record.paused,
				generation: n.generation
			},
			viewport: {
				width: i.width,
				height: i.height
			},
			tabs: r.map((e) => ({
				tabId: e.record.externalTabId,
				url: e.record.url,
				owner: e.record.paused ? "human" : "agent",
				ownedByCaller: !e.record.paused,
				visible: e.record.visible
			}))
		};
	}
	async waitForSmartSettle(e, t = 1e3) {
		let n = Date.now() + t, r = null;
		for (; Date.now() < n;) {
			if (e.pendingRequests.size === 0 && !e.loading) {
				if (r === null && (r = Date.now()), Date.now() - r >= 120) return;
			} else r = null;
			await new Promise((e) => setTimeout(e, 40));
		}
	}
	async inspectAuthFormState(e) {
		let t = e.record.url ?? "about:blank", n = e.record.title ?? "";
		return (await q(e.record.chromeTabId, "Runtime.evaluate", {
			expression: "(() => {\n        const isVisible = (el) => {\n          if (!el || el.disabled || el.readOnly) return false;\n          const style = getComputedStyle(el);\n          if (style.display === \"none\" || style.visibility === \"hidden\" || Number(style.opacity) === 0) return false;\n          const r = el.getBoundingClientRect();\n          return r.width > 4 && r.height > 4;\n        };\n        const inputs = Array.from(document.querySelectorAll(\"input\")).filter(isVisible);\n        const hasPasswordField = inputs.some((el) => (el.type || \"\").toLowerCase() === \"password\");\n        const hasOtpField = inputs.some((el) => {\n          const ac = (el.getAttribute(\"autocomplete\") || \"\").toLowerCase();\n          const idName = ((el.name || \"\") + \" \" + (el.id || \"\")).toLowerCase();\n          return ac.includes(\"one-time-code\") || /(^|[^a-z])(otp|totp|2fa|mfa|passcode|verification.?code)([^a-z]|$)/i.test(idName);\n        });\n        const url = location.href || \"\";\n        const host = (location.hostname || \"\").toLowerCase();\n        const pathAndQuery = (location.pathname || \"\") + (location.search || \"\");\n        const isAuthUrl =\n          /^(accounts|login|signin|auth|sso|id)\\./i.test(host) ||\n          /(\\/|^|[?&])(login|log-in|signin|sign-in|auth|oauth|sso|challenge|2fa|mfa|verify|otp|two-factor|checkpoint|session|consent)(\\/|\\b|$)/i.test(pathAndQuery);\n        const hasLoginInput = inputs.some((el) => {\n          const t = (el.type || \"\").toLowerCase();\n          const ac = (el.getAttribute(\"autocomplete\") || \"\").toLowerCase();\n          const idName = ((el.name || \"\") + \" \" + (el.id || \"\")).toLowerCase();\n          return (\n            t === \"email\" ||\n            ac.includes(\"username\") ||\n            ac.includes(\"webauthn\") ||\n            /(user|email|login|account|identifier)/i.test(idName)\n          );\n        });\n        return {\n          url,\n          title: document.title || \"\",\n          hasPasswordField,\n          hasOtpField,\n          hasCredentialForm: hasPasswordField || hasOtpField || (isAuthUrl && hasLoginInput),\n          isAuthUrl,\n        };\n      })()",
			returnByValue: !0
		}).catch(() => null))?.result?.value ?? {
			url: t,
			title: n,
			hasPasswordField: !1,
			hasOtpField: !1,
			hasCredentialForm: !1,
			isAuthUrl: !1
		};
	}
	async focusCredentialFieldForAutofill(e) {
		let t = (await q(e.record.chromeTabId, "Runtime.evaluate", {
			expression: "(() => {\n        const isVisible = (el) => {\n          if (!el || el.disabled || el.readOnly) return false;\n          const style = getComputedStyle(el);\n          if (style.display === \"none\" || style.visibility === \"hidden\" || Number(style.opacity) === 0) return false;\n          const r = el.getBoundingClientRect();\n          return r.width > 8 && r.height > 8;\n        };\n        const inputs = Array.from(document.querySelectorAll(\"input\")).filter(isVisible);\n        const isEmpty = (el) => !el.value || el.value.trim().length === 0;\n        const pick = (pred) => inputs.find((el) => isEmpty(el) && pred(el)) || inputs.find(pred);\n        const target =\n          pick((el) => (el.getAttribute(\"autocomplete\") || \"\").toLowerCase().includes(\"one-time-code\")) ||\n          pick((el) => (el.getAttribute(\"autocomplete\") || \"\").toLowerCase().includes(\"webauthn\")) ||\n          pick((el) => {\n            const ac = (el.getAttribute(\"autocomplete\") || \"\").toLowerCase();\n            const t = (el.type || \"\").toLowerCase();\n            const idName = ((el.name || \"\") + \" \" + (el.id || \"\")).toLowerCase();\n            return t === \"email\" || ac.includes(\"username\") || /(user|email|login|identifier)/i.test(idName);\n          }) ||\n          pick((el) => (el.type || \"\").toLowerCase() === \"password\");\n        if (!target) return null;\n        target.scrollIntoView({ block: \"center\", inline: \"center\", behavior: \"instant\" });\n        target.focus({ preventScroll: true });\n        const r = target.getBoundingClientRect();\n        if (r.width <= 0 || r.height <= 0) return null;\n        return { x: Math.round(r.left + Math.min(r.width * 0.5, 48)), y: Math.round(r.top + r.height * 0.5) };\n      })()",
			returnByValue: !0
		}).catch(() => null))?.result?.value;
		return t ? (await q(e.record.chromeTabId, "Input.dispatchMouseEvent", {
			type: "mouseMoved",
			x: t.x,
			y: t.y
		}).catch(() => {}), await q(e.record.chromeTabId, "Input.dispatchMouseEvent", {
			type: "mousePressed",
			x: t.x,
			y: t.y,
			button: "left",
			clickCount: 1
		}).catch(() => {}), await q(e.record.chromeTabId, "Input.dispatchMouseEvent", {
			type: "mouseReleased",
			x: t.x,
			y: t.y,
			button: "left",
			clickCount: 1
		}).catch(() => {}), !0) : !1;
	}
	async navigateTab(e, t) {
		let n = g(t);
		/^about:blank#/i.test(n) && (n = "about:blank");
		let r = this.callbacks.getEnvPolicy(e.record.environmentId), i = _(n, {
			blockedOrigins: this.callbacks.getBlockedOrigins(),
			loopbackShared: r.loopbackShared
		});
		if (i !== null) throw K("PreviewAutomationExecutionError", i);
		let a = h(n);
		if (a && !this.isOriginAllowed(e, a.origin) && !await this.requestOriginApproval(e, a.origin, n)) throw K("PreviewAutomationControlInterruptedError", `Navigation to ${a.origin} was denied or timed out waiting for user approval.`, "humanControl");
		let o = a ? new URL(a.origin).host : n.slice(0, 40);
		await this.updateHud(e, {
			mode: "active",
			status: `Opening ${o}…`,
			clearHighlight: !0
		});
		let s = await q(e.record.chromeTabId, "Page.navigate", { url: n });
		if (s.errorText) throw K("PreviewAutomationExecutionError", `Navigation failed: ${s.errorText}`);
		s.loaderId && (e.loaderId = s.loaderId), e.hudWorldId = null, e.generation++, e.refs.clear(), e.record = {
			...e.record,
			url: n,
			origin: a?.origin ?? null
		};
		let c = Date.now() + 3500;
		for (; Date.now() < c;) {
			let t = await q(e.record.chromeTabId, "Runtime.evaluate", {
				expression: "document.readyState",
				returnByValue: !0
			}, 1e3).catch(() => null);
			if (t?.result?.value === "interactive" || t?.result?.value === "complete") break;
			await new Promise((e) => setTimeout(e, 100));
		}
		await this.waitForSmartSettle(e, 900), await this.updateHud(e, {
			mode: "active",
			status: `Viewing ${o}`,
			scan: !0
		}), await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.record.environmentId);
	}
	async takeSnapshot(e, t) {
		await this.updateHud(e, {
			mode: "active",
			status: "Reading page…",
			scan: !0
		});
		let n = await this.getViewportMetrics(e), r = (await q(e.record.chromeTabId, "Accessibility.getFullAXTree")).nodes ?? [], i = /* @__PURE__ */ new Map();
		for (let e of r) i.set(e.nodeId, e);
		let a = `${this.refNamespace}-${(++this.snapshotCounter).toString(36)}`;
		e.refs.clear();
		let o = 0, s = [], c = 0, l = (t, n) => {
			if (c >= pe) return;
			let r = i.get(t);
			if (!r) return;
			let u = r.role?.value ?? "", d = we(r.name?.value ?? "").replace(/\s+/g, " ").trim(), f = !r.properties?.some((e) => e.name === "password" || e.name === "inputType" && e.value?.value === "password") && r.value?.value !== void 0 ? we(String(r.value.value)).slice(0, 120) : void 0, p = !r.ignored && (Ae.has(u) || je.has(u) && d.length > 0), m = n;
			if (p) {
				let t = "";
				if (Ae.has(u) && r.backendDOMNodeId !== void 0) {
					let n = `t3-${a}-e${++o}`;
					e.refs.set(n, {
						backendDOMNodeId: r.backendDOMNodeId,
						role: u,
						name: d,
						loaderId: e.loaderId
					}), t = ` [ref=${n}]`;
				}
				let i = d ? ` ${JSON.stringify(d.slice(0, 140))}` : "", l = f ? ` value=${JSON.stringify(f)}` : "", p = `${"  ".repeat(Math.min(n, 10))}- ${u}${i}${l}${t}`;
				s.push(p), c += p.length + 1, m = n + 1;
			}
			for (let e of r.childIds ?? []) if (l(e, m), c >= pe) break;
		};
		r[0] && l(r[0].nodeId, 0);
		let u = await q(e.record.chromeTabId, "Runtime.evaluate", {
			expression: "(() => ({\n          title: document.title || \"\",\n          text: (document.body?.innerText || \"\").slice(0, 16000)\n        }))()",
			returnByValue: !0
		}).catch(() => null), d = u?.result?.value?.title ?? e.record.title ?? "", f = we(u?.result?.value?.text ?? "");
		e.record = {
			...e.record,
			title: d
		};
		let p = Math.max(1, Math.round(n.width)), m = Math.max(1, Math.round(n.height)), h = {
			url: e.record.url ?? "about:blank",
			title: d,
			loading: e.loading,
			visibleText: f,
			accessibilityTree: s.join("\n"),
			consoleEntries: e.consoleEntries.slice(-50),
			networkEntries: e.networkEntries.slice(-50),
			actionTimeline: e.recentActions.slice(-20).map((e, t) => ({
				id: `act-${t}-${e.atMs}`,
				action: e.text,
				status: "succeeded",
				startedAt: new Date(e.atMs).toISOString(),
				completedAt: new Date(e.atMs).toISOString()
			}))
		};
		if (t.pixelsRequired === !1 && t.fullScreenshot !== !0) return {
			...h,
			screenshot: {
				width: p,
				height: m
			}
		};
		await q(e.record.chromeTabId, "Overlay.hideHighlight").catch(() => {}), await this.setHudVisible(e, !1);
		let g = await Promise.race([q(e.record.chromeTabId, "Page.captureScreenshot", { format: "png" }), new Promise((e) => setTimeout(() => e(null), 4e3))]).finally(() => {
			this.setHudVisible(e, !0);
		});
		if (!g?.data) throw K("PreviewAutomationExecutionError", "Could not capture screenshot because the browser window is minimized or occluded. Bring the tab to view and retry.");
		let _ = await ke(g.data, "image/png", me);
		return {
			...h,
			screenshot: {
				mimeType: "image/png",
				data: _.dataBase64,
				width: Math.max(1, Math.round(_.width)),
				height: Math.max(1, Math.round(_.height))
			},
			...t.fullScreenshot === !0 ? { fullScreenshot: {
				data: g.data,
				width: p,
				height: m
			} } : {}
		};
	}
	translateKeyAndModifiers(e, t) {
		let n = this.platformOs === "mac", r = 0, i = !1;
		for (let e of t ?? []) {
			let t = e === "ControlOrMeta" ? n ? "Meta" : "Control" : e;
			t === "Alt" && (r |= 1), t === "Control" && (r |= 2), t === "Meta" && (r |= 4, i = !0), t === "Shift" && (r |= 8);
		}
		let a = n && i && Ce[e.toLowerCase()] ? [Ce[e.toLowerCase()]] : void 0;
		return {
			key: e,
			modifierMask: r,
			...a ? { commands: a } : {}
		};
	}
	async executeRequest(e) {
		let { environmentId: t, request: n, threadTitle: r } = e;
		try {
			let e = n.operation;
			if (e === "status") {
				let e = this.resolveThreadTab(t, n.threadId, n.tabId, !1), r = await this.buildStatus(t, n.threadId, e);
				return {
					ok: !0,
					result: r,
					...typeof r.url == "string" ? { url: r.url } : {}
				};
			}
			if (e === "open") {
				let e = this.callbacks.getEnvPolicy(t);
				if (e.paused) throw K("PreviewAutomationControlInterruptedError", "Browser host is paused by the user.", "humanControl");
				let i = n.input.reuseExistingTab === !1 ? null : this.resolveThreadTab(t, n.threadId, n.tabId), a = e.allowAllOrigins && n.autoAllowOrigins === !0;
				i ||= await this.allocateTab({
					environmentId: t,
					threadId: n.threadId,
					agentSessionId: n.agentSessionId ?? null,
					incognito: e.incognito,
					loopbackShared: e.loopbackShared,
					autoAllowOrigins: a,
					...r ? { threadTitle: r } : {}
				}), i.autoAllowOrigins = a;
				let o = typeof n.input.url == "string" ? n.input.url : void 0, s = await this.runOnTab(i, async () => (o && await this.navigateTab(i, o), this.buildStatus(t, n.threadId, i)), { skipOriginCheck: !!o });
				return {
					ok: !0,
					result: s,
					...typeof s.url == "string" ? { url: s.url } : {}
				};
			}
			let i = this.resolveThreadTab(t, n.threadId, n.tabId);
			if (!i) throw K("PreviewAutomationTabNotFoundError", "No owned external browser tab found for this thread. Call preview_open with browserHostId first.");
			let a = this.callbacks.getEnvPolicy(t);
			if (e === "close") {
				if (a.paused || i.record.paused) throw K("PreviewAutomationControlInterruptedError", "Cannot close tab while user has control. Wait for Hand back.", "humanControl");
				return i.record.handedOverByUser ? await this.releaseOwnedTab(i) : await this.closeOwnedTab(i), {
					ok: !0,
					result: {}
				};
			}
			return i.autoAllowOrigins = a.allowAllOrigins && n.autoAllowOrigins === !0, {
				ok: !0,
				result: await this.runOnTab(i, async () => {
					switch (e) {
						case "navigate": {
							let e = n.input.url;
							if (typeof e != "string") throw K("PreviewAutomationExecutionError", "External browser tabs require an explicit http(s) url.");
							return await this.navigateTab(i, e), this.buildStatus(t, n.threadId, i);
						}
						case "snapshot": return this.takeSnapshot(i, {
							...typeof n.input.pixelsRequired == "boolean" ? { pixelsRequired: n.input.pixelsRequired } : {},
							...typeof n.input.fullScreenshot == "boolean" ? { fullScreenshot: n.input.fullScreenshot } : {}
						});
						case "click":
						case "hover": {
							let r = await this.resolveTargetPoint(i, n.input), a = await this.getViewportMetrics(i), o = i.loaderId, s = r.label ? r.label.slice(0, 36) : void 0, c = e === "click" ? "Clicking" : "Hovering", l = s ? `${c} "${s}"` : `${c} target`;
							if (await this.updateHud(i, {
								mode: "active",
								status: l,
								cursor: {
									x: r.x,
									y: r.y,
									...s ? { label: s } : {}
								},
								...r.rect ? { highlight: r.rect } : {}
							}), await new Promise((e) => setTimeout(e, 230)), this.callbacks.onPointer({
								environmentId: t,
								threadId: n.threadId,
								tabId: i.record.externalTabId,
								phase: "move",
								x: r.x,
								y: r.y,
								viewportWidth: a.width,
								viewportHeight: a.height,
								...r.label ? { targetLabel: r.label } : {}
							}), await q(i.record.chromeTabId, "Input.dispatchMouseEvent", {
								type: "mouseMoved",
								x: r.x,
								y: r.y
							}), e === "click") {
								if (i.loaderId !== o) throw K("PreviewAutomationControlInterruptedError", "Page navigated before click could be dispatched. Take a fresh snapshot.");
								await this.updateHud(i, {
									mode: "active",
									status: l,
									cursor: {
										x: r.x,
										y: r.y,
										...s ? { label: s } : {},
										click: !0
									},
									...r.rect ? { highlight: r.rect } : {}
								}), this.callbacks.onPointer({
									environmentId: t,
									threadId: n.threadId,
									tabId: i.record.externalTabId,
									phase: "click",
									x: r.x,
									y: r.y,
									viewportWidth: a.width,
									viewportHeight: a.height,
									...r.label ? { targetLabel: r.label } : {}
								});
								let e = n.input.button ?? "left", c = typeof n.input.clickCount == "number" ? n.input.clickCount : 1;
								await q(i.record.chromeTabId, "Input.dispatchMouseEvent", {
									type: "mousePressed",
									x: r.x,
									y: r.y,
									button: e,
									clickCount: c
								}), await q(i.record.chromeTabId, "Input.dispatchMouseEvent", {
									type: "mouseReleased",
									x: r.x,
									y: r.y,
									button: e,
									clickCount: c
								}), i.lastOpEndedMs = Date.now();
							}
							return {};
						}
						case "type": {
							let e = String(n.input.text ?? ""), r = n.input.clear === !0;
							if (n.input.locator || n.input.selector || typeof n.input.x == "number" && typeof n.input.y == "number") {
								let e = await this.resolveTargetPoint(i, n.input), r = await this.getViewportMetrics(i), a = e.label ? e.label.slice(0, 32) : void 0;
								await this.updateHud(i, {
									mode: "active",
									status: a ? `Typing into "${a}"` : "Typing…",
									cursor: {
										x: e.x,
										y: e.y,
										...a ? { label: a } : {},
										click: !0
									},
									...e.rect ? { highlight: e.rect } : {}
								}), await new Promise((e) => setTimeout(e, 200)), this.callbacks.onPointer({
									environmentId: t,
									threadId: n.threadId,
									tabId: i.record.externalTabId,
									phase: "click",
									x: e.x,
									y: e.y,
									viewportWidth: r.width,
									viewportHeight: r.height,
									...e.label ? { targetLabel: e.label } : {}
								}), await q(i.record.chromeTabId, "Input.dispatchMouseEvent", {
									type: "mousePressed",
									x: e.x,
									y: e.y,
									button: "left",
									clickCount: 1
								}), await q(i.record.chromeTabId, "Input.dispatchMouseEvent", {
									type: "mouseReleased",
									x: e.x,
									y: e.y,
									button: "left",
									clickCount: 1
								});
							} else await this.updateHud(i, {
								mode: "active",
								status: "Typing…"
							});
							if (r) {
								let e = this.translateKeyAndModifiers("a", ["ControlOrMeta"]);
								await q(i.record.chromeTabId, "Input.dispatchKeyEvent", {
									type: "keyDown",
									key: "a",
									code: "KeyA",
									windowsVirtualKeyCode: 65,
									nativeVirtualKeyCode: 65,
									modifiers: e.modifierMask,
									commands: ["selectAll"]
								}), await q(i.record.chromeTabId, "Input.dispatchKeyEvent", {
									type: "keyUp",
									key: "a",
									code: "KeyA",
									windowsVirtualKeyCode: 65,
									nativeVirtualKeyCode: 65,
									modifiers: e.modifierMask
								}), await q(i.record.chromeTabId, "Input.dispatchKeyEvent", {
									type: "keyDown",
									key: "Backspace",
									code: "Backspace",
									windowsVirtualKeyCode: 8,
									nativeVirtualKeyCode: 8
								}), await q(i.record.chromeTabId, "Input.dispatchKeyEvent", {
									type: "keyUp",
									key: "Backspace",
									code: "Backspace",
									windowsVirtualKeyCode: 8,
									nativeVirtualKeyCode: 8
								}), await q(i.record.chromeTabId, "Runtime.evaluate", {
									expression: "(() => {\n                  const el = document.activeElement;\n                  if (!el) return;\n                  if ((el.tagName === \"INPUT\" || el.tagName === \"TEXTAREA\") && el.value) {\n                    const proto = el.tagName === \"TEXTAREA\" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;\n                    const setter = Object.getOwnPropertyDescriptor(proto, \"value\")?.set;\n                    if (setter) setter.call(el, \"\");\n                    else el.value = \"\";\n                    el.dispatchEvent(new Event(\"input\", { bubbles: true }));\n                  } else if (el.isContentEditable && el.textContent) {\n                    el.textContent = \"\";\n                    el.dispatchEvent(new Event(\"input\", { bubbles: true }));\n                  }\n                })()",
									returnByValue: !0
								}).catch(() => {});
							}
							return e.length > 0 && await q(i.record.chromeTabId, "Input.insertText", { text: e }), {};
						}
						case "press": {
							let e = String(n.input.key ?? ""), t = Array.isArray(n.input.modifiers) ? n.input.modifiers : void 0;
							await this.updateHud(i, {
								mode: "active",
								status: `Pressing ${e}`
							});
							let r = this.translateKeyAndModifiers(e, t);
							return await q(i.record.chromeTabId, "Input.dispatchKeyEvent", {
								type: "keyDown",
								key: r.key,
								modifiers: r.modifierMask,
								...r.commands ? { commands: r.commands } : {}
							}), await q(i.record.chromeTabId, "Input.dispatchKeyEvent", {
								type: "keyUp",
								key: r.key,
								modifiers: r.modifierMask
							}), i.lastOpEndedMs = Date.now(), {};
						}
						case "scroll": {
							let e = typeof n.input.deltaX == "number" ? n.input.deltaX : 0, t = typeof n.input.deltaY == "number" ? n.input.deltaY : 0, r = await this.getViewportMetrics(i), a = n.input.locator || n.input.selector ? await this.resolveTargetPoint(i, n.input) : {
								x: r.width / 2,
								y: r.height / 2
							}, o = t > 0 ? "Scrolling down" : t < 0 ? "Scrolling up" : "Scrolling";
							await this.updateHud(i, {
								mode: "active",
								status: o,
								clearHighlight: !0,
								cursor: {
									x: a.x,
									y: a.y,
									label: o
								}
							});
							let s = await q(i.record.chromeTabId, "Runtime.evaluate", {
								expression: "(() => ({ x: window.scrollX, y: window.scrollY }))()",
								returnByValue: !0
							}).catch(() => null);
							return await q(i.record.chromeTabId, "Input.dispatchMouseEvent", {
								type: "mouseWheel",
								x: a.x,
								y: a.y,
								deltaX: e,
								deltaY: t
							}), await new Promise((e) => setTimeout(e, 60)), await q(i.record.chromeTabId, "Runtime.evaluate", {
								expression: `(() => {
                const bx = ${JSON.stringify(s?.result?.value?.x ?? 0)};
                const by = ${JSON.stringify(s?.result?.value?.y ?? 0)};
                if (window.scrollX !== bx || window.scrollY !== by) return;
                const dx = ${JSON.stringify(e)};
                const dy = ${JSON.stringify(t)};
                let el = document.elementFromPoint(${JSON.stringify(a.x)}, ${JSON.stringify(a.y)});
                while (el && el !== document.documentElement && el !== document.body) {
                  const st = getComputedStyle(el);
                  const canY = dy !== 0 && el.scrollHeight > el.clientHeight && /(auto|scroll|overlay)/.test(st.overflowY);
                  const canX = dx !== 0 && el.scrollWidth > el.clientWidth && /(auto|scroll|overlay)/.test(st.overflowX);
                  if (canY || canX) {
                    const prevTop = el.scrollTop;
                    const prevLeft = el.scrollLeft;
                    el.scrollBy({ left: dx, top: dy, behavior: "instant" });
                    if (el.scrollTop !== prevTop || el.scrollLeft !== prevLeft) return;
                  }
                  el = el.parentElement;
                }
                window.scrollBy({ left: dx, top: dy, behavior: "instant" });
              })()`,
								returnByValue: !0
							}).catch(() => {}), {};
						}
						case "select": {
							let e = Array.isArray(n.input.values) ? n.input.values : [], t = await this.resolveTargetPoint(i, n.input);
							if (t.backendNodeId === void 0) throw K("PreviewAutomationExecutionError", "select requires a ref locator.");
							let r = (await q(i.record.chromeTabId, "DOM.resolveNode", { backendNodeId: t.backendNodeId })).object?.objectId;
							if (!r) throw K("PreviewAutomationExecutionError", "Could not resolve <select> element.");
							return await this.highlightNodeTemporary(i, t.backendNodeId), { selected: (await q(i.record.chromeTabId, "Runtime.callFunctionOn", {
								objectId: r,
								functionDeclaration: "function(wanted) {\n                  if (this.tagName !== \"SELECT\") throw new Error(\"Target is not a <select> element\");\n                  const selected = [];\n                  for (const opt of Array.from(this.options)) {\n                    const match = wanted.includes(opt.value) || wanted.includes(opt.label) || wanted.includes(opt.text.trim());\n                    opt.selected = match;\n                    if (match) selected.push(opt.value);\n                  }\n                  this.dispatchEvent(new Event(\"input\", { bubbles: true }));\n                  this.dispatchEvent(new Event(\"change\", { bubbles: true }));\n                  return selected;\n                }",
								arguments: [{ value: e }],
								returnByValue: !0
							})).result?.value ?? [] };
						}
						case "evaluate": {
							await this.updateHud(i, {
								mode: "active",
								status: "Inspecting page…"
							});
							let e = String(n.input.expression ?? ""), t = await q(i.record.chromeTabId, "Runtime.evaluate", {
								expression: e,
								awaitPromise: !0,
								returnByValue: !0
							});
							if (t.exceptionDetails) throw K("PreviewAutomationExecutionError", t.exceptionDetails.text ?? "JavaScript evaluation threw an exception.");
							if ((JSON.stringify(t.result?.value ?? null) ?? "null").length > 64e3) throw K("PreviewAutomationResultTooLargeError", "Evaluation result exceeded 64 KB limit.", { maximumBytes: 64e3 });
							return t.result?.value ?? null;
						}
						case "waitFor": {
							let e = Date.now() + Math.min(n.timeoutMs, 3e4), t = typeof n.input.text == "string" ? n.input.text : void 0, r = typeof n.input.selector == "string" ? n.input.selector : void 0, a = typeof n.input.url == "string" ? n.input.url : void 0;
							for (; Date.now() < e;) {
								if ((await q(i.record.chromeTabId, "Runtime.evaluate", {
									expression: `(() => {
                    const textOk = ${JSON.stringify(t ?? null)} === null || (document.body?.innerText || "").includes(${JSON.stringify(t ?? "")});
                    const selOk = ${JSON.stringify(r ?? null)} === null || document.querySelector(${JSON.stringify(r ?? "")}) !== null;
                    const urlOk = ${JSON.stringify(a ?? null)} === null || location.href.includes(${JSON.stringify(a ?? "")});
                    return textOk && selOk && urlOk;
                  })()`,
									returnByValue: !0
								}).catch(() => ({ result: { value: !1 } }))).result?.value === !0) return {};
								await new Promise((e) => setTimeout(e, 150));
							}
							throw K("PreviewAutomationTimeoutError", "waitFor condition timed out.", { timeoutMs: n.timeoutMs });
						}
						case "setColorScheme": {
							let e = String(n.input.colorScheme ?? "system");
							return await q(i.record.chromeTabId, "Emulation.setEmulatedMedia", { features: e === "system" ? [] : [{
								name: "prefers-color-scheme",
								value: e
							}] }), { colorScheme: e };
						}
						case "dialog": {
							let e = n.input.accept !== !1, t = typeof n.input.promptText == "string" ? n.input.promptText : void 0;
							return await q(i.record.chromeTabId, "Page.handleJavaScriptDialog", {
								accept: e,
								...t === void 0 ? {} : { promptText: t }
							}), i.pendingDialog = null, this.callbacks.onStateChanged(i.record.environmentId), {
								handled: !0,
								accept: e
							};
						}
						case "handoff": {
							let e = typeof n.input.reason == "string" && n.input.reason.trim().length > 0 ? n.input.reason.trim().slice(0, 400) : "Complete the step in your browser; the agent will resume automatically once signed in.", t = await this.inspectAuthFormState(i);
							i.record = {
								...i.record,
								paused: !0,
								handoffReason: e,
								lastAction: `Needs you: ${e.slice(0, 48)}`
							}, i.generation++, i.refs.clear(), await q(i.record.chromeTabId, "Overlay.hideHighlight").catch(() => {}), await this.updateHud(i, {
								mode: "paused",
								status: "Agent needs you",
								clearHighlight: !0
							}), await this.syncTabGroupVisual(i), await chrome.windows.update(i.record.windowId, { focused: !0 }).catch(() => {}), await chrome.tabs.update(i.record.chromeTabId, { active: !0 }).catch(() => {}), await this.persistOwnedTabs(), this.callbacks.onStateChanged(i.record.environmentId), await new Promise((e) => setTimeout(e, 150)), i.attached && i.record.paused && await this.focusCredentialFieldForAutofill(i).catch(() => {});
							let r = Math.max(15e3, n.timeoutMs - 5e3), a = await new Promise((e) => {
								let n = !1, a = t.url, o = t.hasPasswordField, s = t.hasOtpField, c = null, l = !1, u = (t) => {
									n || (n = !0, clearInterval(f), clearTimeout(d), i.handoffWaiter?.resolve === u && (i.handoffWaiter = null), e(t));
								};
								i.handoffWaiter && i.handoffWaiter.resolve("cancelled"), i.handoffWaiter = { resolve: u };
								let d = setTimeout(() => u("timeout"), r), f = setInterval(() => {
									n || l || (i.record.paused ? !i.attached || i.loading ? c = null : (l = !0, this.inspectAuthFormState(i).then(async (e) => {
										!n && i.record.paused && (e.hasCredentialForm && (e.url !== a || e.hasPasswordField && !o || e.hasOtpField && !s) ? (a = e.url, o = e.hasPasswordField, s = e.hasOtpField, c = null, await this.focusCredentialFieldForAutofill(i).catch(() => {})) : !e.hasPasswordField && !e.hasOtpField && !e.isAuthUrl && (e.url !== t.url || t.hasCredentialForm && !e.hasCredentialForm) ? (c ??= Date.now(), Date.now() - c >= 1200 && u("auto-login-detected")) : c = null);
									}).catch(() => {}).finally(() => {
										l = !1;
									})) : u("user-hand-back"));
								}, 600);
							});
							if (a === "cancelled") throw K("PreviewAutomationControlInterruptedError", "Tab was closed or taken back during handoff.", "humanControl");
							if (a === "auto-login-detected") {
								let e = h((i.attached ? (await this.inspectAuthFormState(i)).url : i.record.url) ?? "")?.origin;
								i.record = {
									...i.record,
									paused: !1,
									handoffReason: null,
									lastAction: "Signed in, resuming",
									...e && !i.record.allowedOrigins.includes(e) ? { allowedOrigins: [...i.record.allowedOrigins, e] } : {}
								}, i.generation++, i.refs.clear(), i.attached && await this.updateHud(i, {
									mode: "active",
									status: "Signed in, resuming…"
								}), await this.syncTabGroupVisual(i), await this.persistOwnedTabs(), this.callbacks.onStateChanged(i.record.environmentId);
							}
							let o = a === "user-hand-back" || a === "auto-login-detected", s = o && i.attached ? await this.inspectAuthFormState(i) : null;
							return {
								handedOff: !0,
								resumed: o,
								resumedBy: a,
								tabId: i.record.externalTabId,
								url: s?.url ?? i.record.url,
								title: s?.title ?? i.record.title,
								reason: e
							};
						}
						default: throw K("PreviewAutomationUnsupportedClientError", `Operation '${e}' is not supported by the external Chromium extension host.`);
					}
				}, { skipOriginCheck: e === "navigate" || e === "dialog" || e === "handoff" }),
				...i.record.url ? { url: i.record.url } : {}
			};
		} catch (e) {
			return typeof e == "object" && e && "_tag" in e && "message" in e && typeof e._tag == "string" && typeof e.message == "string" ? {
				ok: !1,
				error: e
			} : {
				ok: !1,
				error: K("PreviewAutomationExecutionError", e instanceof Error ? e.message : String(e))
			};
		}
	}
}, Ne = "t3_owned_tabs_v1", Pe = "__t3_shared__", Fe = 2e4, Ie = 1280, Le = 3e4, Re = 800, ze = 2e3, Be = (e) => e.replace(/data:[^;\s"')]+;base64,[A-Za-z0-9+/=]{32,}/g, "data:<redacted>"), J = (e, t, n) => ({
	_tag: e,
	message: t,
	...n === void 0 ? {} : { detail: n }
}), Ve = (e, t) => chrome.tabs.update(e, t), Y = async (e, t, n, r) => (await chrome.scripting.executeScript({
	target: { tabId: e },
	...r ? { world: r } : {},
	args: n,
	func: t
}))[0]?.result, He = async (e, t, n, r, i) => {
	let a = {
		dataBase64: e,
		width: Math.max(1, Math.round(r)),
		height: Math.max(1, Math.round(i))
	};
	if (typeof createImageBitmap != "function" || typeof OffscreenCanvas != "function") return a;
	try {
		let r = atob(e), i = new Uint8Array(r.length);
		for (let e = 0; e < r.length; e++) i[e] = r.charCodeAt(e);
		let a = new Blob([i], { type: t }), o = await createImageBitmap(a);
		try {
			let r = o.width > n ? n / o.width : 1, i = Math.max(1, Math.round(o.width * r)), a = Math.max(1, Math.round(o.height * r));
			if (r === 1) return {
				dataBase64: e,
				width: i,
				height: a
			};
			let s = new OffscreenCanvas(i, a), c = s.getContext("2d");
			if (!c) return {
				dataBase64: e,
				width: o.width,
				height: o.height
			};
			c.drawImage(o, 0, 0, i, a);
			let l = await s.convertToBlob({
				type: t,
				...t === "image/jpeg" ? { quality: .82 } : {}
			}), u = new Uint8Array(await l.arrayBuffer()), d = "", f = 32768;
			for (let e = 0; e < u.length; e += f) d += String.fromCharCode(...u.subarray(e, e + f));
			return {
				dataBase64: btoa(d),
				width: i,
				height: a
			};
		} finally {
			o.close();
		}
	} catch {
		return a;
	}
};
function Ue(e) {
	try {
		let t = document.documentElement;
		if (!t) return;
		let n = "__t3DomAgentHudCtrl", r = "__t3_agent_hud_host__", i = "data-t3-agent-hud", a = window, o = a[n];
		if (!o || !o.host || !o.host.isConnected) {
			let e = "data-t3-annotator-active";
			document.querySelectorAll(`[${i}], #${r}`).forEach((e) => e.remove());
			let s = document.createElement("div");
			s.id = r, s.setAttribute(i, "1"), s.style.cssText = "all:initial;direction:ltr;position:fixed;inset:0;z-index:2147483646;pointer-events:none;overflow:visible;contain:layout style;";
			let c = s.attachShadow({ mode: "closed" }), l = document.createElement("style");
			l.textContent = "\n        :host {\n          color-scheme: dark;\n          --t3-font: -apple-system, BlinkMacSystemFont, \"Inter\", \"Segoe UI\", system-ui, sans-serif;\n          --t3-surface: #0d0d0d;\n          --t3-hover: rgba(255, 255, 255, 0.05);\n          --t3-border: rgba(255, 255, 255, 0.08);\n          --t3-input: rgba(255, 255, 255, 0.14);\n          --t3-fg: #f5f5f5;\n          --t3-muted: #a3a3a3;\n          --t3-faint: #808080;\n          --t3-primary: oklch(0.571 0.21 264);\n          --t3-danger: #f87171;\n          --t3-danger-bg: rgba(239, 68, 68, 0.12);\n          --t3-shadow: 0 0 0 1px rgba(0, 0, 0, 0.42), 0 8px 24px rgba(0, 0, 0, 0.52);\n          direction: ltr;\n          unicode-bidi: isolate;\n          font-family: var(--t3-font);\n          -webkit-font-smoothing: antialiased;\n        }\n        :host > *, button {\n          direction: ltr;\n          unicode-bidi: isolate;\n          font-family: var(--t3-font);\n          letter-spacing: normal;\n          text-transform: none;\n          font-style: normal;\n          line-height: 1.35;\n        }\n        button:focus-visible { outline: 2px solid var(--t3-primary); outline-offset: 1px; }\n        .pop-btn:hover { background: var(--t3-hover) !important; color: var(--t3-fg) !important; }\n        .pop-btn-danger:hover { background: var(--t3-danger-bg) !important; color: var(--t3-danger) !important; }\n        .t3-pill-working {\n          border-color: rgba(129, 140, 248, 0.78) !important;\n          box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.35), 0 0 22px rgba(99, 102, 241, 0.42), 0 8px 24px rgba(0, 0, 0, 0.52) !important;\n        }\n        .t3-pill-hue {\n          position: absolute; inset: -2px; width: 300%; left: -100%; pointer-events: none; opacity: 0;\n          background: linear-gradient(\n            105deg,\n            rgba(37, 99, 235, 0.48) 0%,\n            rgba(139, 92, 246, 0.68) 24%,\n            rgba(236, 72, 153, 0.58) 42%,\n            rgba(56, 189, 248, 0.72) 56%,\n            rgba(99, 102, 241, 0.66) 76%,\n            rgba(37, 99, 235, 0.48) 100%\n          );\n          will-change: transform; transition: opacity 200ms ease;\n        }\n        .t3-pill-working .t3-pill-hue { opacity: 0.92; animation: t3-dom-pill-hue 2.4s ease-in-out infinite; }\n        @keyframes t3-dom-pill-hue {\n          0% { transform: translate3d(-33%, 0, 0); }\n          50% { transform: translate3d(33%, 0, 0); }\n          100% { transform: translate3d(-33%, 0, 0); }\n        }\n        @media (prefers-reduced-motion: reduce) {\n          .t3-pill-working .t3-pill-hue { animation: none !important; }\n        }\n      ", c.appendChild(l);
			let u = document.createElement("div");
			u.setAttribute("aria-hidden", "true"), u.style.cssText = "position:fixed;inset:0;box-sizing:border-box;box-shadow:inset 0 0 0 1.5px oklch(0.571 0.21 264 / 0.48);pointer-events:none;transition:box-shadow 140ms ease;";
			let d = document.createElement("div");
			d.style.cssText = "position:fixed;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,transparent 0%,rgba(59,110,246,0.95) 50%,transparent 100%);opacity:0;transform:translateX(-100%);pointer-events:none;";
			let f = document.createElement("div");
			f.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;box-sizing:border-box;border:2px solid rgba(59,110,246,0.95);background:rgba(59,110,246,0.12);border-radius:6px;opacity:0;pointer-events:none;transition:opacity 180ms ease,transform 160ms cubic-bezier(0.22,1,0.36,1),width 160ms ease,height 160ms ease;";
			let p = document.createElement("div");
			p.style.cssText = "position:fixed;left:0;top:0;width:28px;height:28px;margin-left:-14px;margin-top:-14px;border-radius:999px;border:2px solid rgba(59,110,246,0.95);background:rgba(59,110,246,0.22);opacity:0;pointer-events:none;";
			let m = document.createElement("div");
			m.style.cssText = "position:fixed;left:0;top:0;opacity:0;pointer-events:none;will-change:transform;transition:transform 250ms cubic-bezier(0.22,1,0.36,1),opacity 180ms ease;display:flex;align-items:flex-start;gap:4px;";
			let h = "http://www.w3.org/2000/svg", g = document.createElementNS(h, "svg");
			g.setAttribute("width", "24"), g.setAttribute("height", "24"), g.setAttribute("viewBox", "0 0 24 24"), g.style.cssText = "display:block;flex-shrink:0;filter:drop-shadow(0 2px 5px rgba(0,0,0,0.45));transform:translate(-2px,-2px);";
			let _ = document.createElementNS(h, "path");
			_.setAttribute("d", "M4.5 3.5L19.5 11.2L12.6 13.1L9.6 19.6L4.5 3.5Z"), _.setAttribute("fill", "#3b6ef6"), _.setAttribute("stroke", "#ffffff"), _.setAttribute("stroke-width", "1.8"), _.setAttribute("stroke-linejoin", "round"), g.appendChild(_);
			let v = document.createElement("div");
			v.style.cssText = "margin-top:16px;margin-left:-4px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:3px 8px;border-radius:6px;background:#0a0a0a;border:1px solid rgba(255,255,255,0.16);color:#f5f5f5;font:500 11px/1.3 -apple-system,BlinkMacSystemFont,Inter,Segoe UI,sans-serif;box-shadow:0 4px 12px rgba(0,0,0,0.42);", v.textContent = "T3", m.append(g, v);
			let y = document.createElement("div");
			y.style.cssText = "position:fixed;left:50%;bottom:16px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none;";
			let b = document.createElement("div");
			b.style.cssText = "width:308px;max-width:calc(100vw - 24px);background:#0d0d0d;border:1px solid rgba(255,255,255,0.14);border-radius:8px;color:#f5f5f5;box-shadow:0 0 0 1px rgba(0,0,0,0.42),0 8px 24px rgba(0,0,0,0.52);overflow:hidden;pointer-events:auto;display:none;flex-direction:column;";
			let ee = document.createElement("div");
			ee.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-bottom:1px solid rgba(255,255,255,0.08);";
			let x = document.createElement("div");
			x.style.cssText = "display:flex;align-items:center;gap:7px;min-width:0;";
			let S = document.createElement("span");
			S.style.cssText = "width:6px;height:6px;border-radius:999px;background:#3b6ef6;flex-shrink:0;";
			let te = document.createElement("span");
			te.style.cssText = "font-size:12px;font-weight:500;color:#f5f5f5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;", te.textContent = "T3 Agent", x.append(S, te);
			let ne = document.createElement("div");
			ne.style.cssText = "display:flex;align-items:center;gap:4px;flex-shrink:0;";
			let C = document.createElement("span");
			C.style.cssText = "font-size:10px;font-weight:500;color:#a3a3a3;border:1px solid rgba(255,255,255,0.1);border-radius:4px;padding:1px 5px;", C.textContent = "Auto", ne.appendChild(C), ee.append(x, ne);
			let w = document.createElement("div");
			w.style.cssText = "display:none;padding:9px 12px;background:rgba(251,191,36,0.12);border-bottom:1px solid rgba(251,191,36,0.28);color:#fde68a;font-size:12px;line-height:1.4;";
			let T = document.createElement("div");
			T.style.cssText = "padding:7px 12px 0;font-size:11px;color:#737373;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
			let E = document.createElement("div");
			E.style.cssText = "padding:8px 12px;display:flex;flex-direction:column;gap:5px;max-height:144px;overflow-y:auto;";
			let re = document.createElement("div");
			re.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:4px;padding:5px 6px;border-top:1px solid rgba(255,255,255,0.08);";
			let D = "height:26px;padding:0 6px;border-radius:6px;font-size:11.5px;font-weight:500;cursor:pointer;border:1px solid transparent;background:transparent;color:#a3a3a3;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;", O = document.createElement("button");
			O.type = "button", O.className = "pop-btn", O.style.cssText = D, O.textContent = "Annotate";
			let k = document.createElement("button");
			k.type = "button", k.className = "pop-btn", k.style.cssText = D, k.textContent = "Take control";
			let A = document.createElement("button");
			A.type = "button", A.className = "pop-btn pop-btn-danger", A.style.cssText = D, A.textContent = "Close tab";
			let j = document.createElement("div");
			j.style.cssText = "display:flex;align-items:center;gap:4px;", j.append(O, k), re.append(j, A), b.append(ee, w, T, E, re);
			let M = document.createElement("button");
			M.type = "button", M.className = "t3-pill-working", M.setAttribute("aria-expanded", "false"), M.style.cssText = "position:relative;overflow:hidden;pointer-events:auto;cursor:pointer;display:inline-flex;align-items:center;gap:8px;height:32px;max-width:min(360px,calc(100vw - 32px));padding:0 13px 0 8px;border-radius:999px;background:#0d0d0d;border:1px solid oklch(0.62 0.2 264 / 0.48);color:#f5f5f5;font-size:12px;font-weight:500;box-shadow:0 0 0 1px rgba(0,0,0,0.42),0 8px 24px rgba(0,0,0,0.52);transition:border-color 140ms ease;";
			let N = document.createElement("span");
			N.className = "t3-pill-hue", N.setAttribute("aria-hidden", "true");
			let P = document.createElement("span");
			P.style.cssText = "position:relative;z-index:1;width:18px;height:18px;border-radius:5px;background:#000;border:1px solid rgba(255,255,255,0.16);display:inline-grid;place-items:center;font:700 9px/1 -apple-system,BlinkMacSystemFont,Inter,Segoe UI,sans-serif;color:#fff;flex-shrink:0;letter-spacing:-0.03em;", P.textContent = "T3";
			let F = document.createElement("span");
			F.style.cssText = "display:none;";
			let I = document.createElement("span");
			I.style.cssText = "position:relative;z-index:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;", I.textContent = "T3 Agent";
			let ie = document.createElement("span");
			ie.style.cssText = "display:none;", M.append(N, P, I), y.append(b, M), c.append(u, d, f, p, m, y), t.appendChild(s);
			let ae = "", oe = "active", se = !1, L = [], R = !1, z = !1, B = 0, V = (e) => {
				let t = Math.max(0, Math.round((Date.now() - e) / 1e3));
				return t < 3 ? "now" : t < 60 ? `${t}s` : `${Math.round(t / 60)}m`;
			}, H = () => {
				if (T.textContent = location.host || location.href, E.textContent = "", !L.length) {
					let e = document.createElement("div");
					e.style.cssText = "font-size:11.5px;color:#737373;", e.textContent = "Waiting for next action…", E.appendChild(e);
				} else for (let e = 0; e < L.length; e++) {
					let t = L[e];
					if (!t) continue;
					let n = document.createElement("div");
					n.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;line-height:1.35;color:" + (e === 0 ? "#f5f5f5" : "#8a8a8a") + ";";
					let r = document.createElement("span");
					r.style.cssText = "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;", r.textContent = t.text;
					let i = document.createElement("span");
					i.style.cssText = "font-size:10.5px;color:#666;flex-shrink:0;font-variant-numeric:tabular-nums;", i.textContent = V(t.atMs), n.append(r, i), E.appendChild(n);
				}
			}, U = () => {
				let e = R || z;
				b.style.display = e ? "flex" : "none", M.style.borderColor = e ? "rgba(255,255,255,0.26)" : "rgba(255,255,255,0.14)", ie.style.transform = e ? "rotate(180deg)" : "rotate(0deg)", e && H();
			}, ce = () => {
				window.clearTimeout(B), B = window.setTimeout(() => {
					z = !1, U();
				}, 160);
			}, le = () => {
				window.clearTimeout(B), z = !0, U();
			};
			M.addEventListener("mouseenter", le), M.addEventListener("mouseleave", ce), b.addEventListener("mouseenter", le), b.addEventListener("mouseleave", ce), M.addEventListener("click", (e) => {
				e.stopPropagation(), R = !R, U();
			});
			let ue = (e) => {
				if (ae) try {
					chrome.runtime.sendMessage({
						type: "hudAction",
						action: e,
						nonce: ae
					});
				} catch {}
			};
			O.addEventListener("click", (e) => {
				e.isTrusted && (e.stopPropagation(), R = !1, z = !1, U(), ue("annotate"));
			}), k.addEventListener("click", (e) => {
				e.isTrusted && (e.stopPropagation(), ue(oe === "paused" ? "resume" : "take-control"));
			}), A.addEventListener("click", (e) => {
				e.isTrusted && (e.stopPropagation(), R = !1, z = !1, U(), ue("stop"));
			});
			let de = !1, fe = () => {
				let n = t.hasAttribute(e);
				s.style.display = de || n ? "none" : "";
			}, pe = new MutationObserver(() => {
				if (fe(), de) return;
				let e = document.documentElement;
				e && s.parentNode !== e && e.appendChild(s);
			});
			pe.observe(t, {
				childList: !0,
				attributes: !0,
				attributeFilter: [e]
			}), fe();
			let me = (e) => {
				R && !e.composedPath().includes(y) && (R = !1, U());
			}, W = (e) => {
				e.key === "Escape" && (R || z) && (R = !1, z = !1, U());
			};
			document.addEventListener("click", me, !0), document.addEventListener("keydown", W, !0), o = {
				host: s,
				frame: u,
				scanBar: d,
				box: f,
				ripple: p,
				cursor: m,
				cursorTag: v,
				dot: F,
				popDot: S,
				popEnv: te,
				popModeTag: C,
				popHandoff: w,
				btnControl: k,
				btnStop: A,
				pillText: I,
				boxTimer: 0,
				cursorTimer: 0,
				hasPos: !1,
				setCaptureHidden: (e) => {
					de = e, s.style.display = e ? "none" : "";
				},
				cleanup: () => {
					pe.disconnect(), document.removeEventListener("click", me, !0), document.removeEventListener("keydown", W, !0);
				},
				applyMeta: (e) => {
					ae = e.nonce, se = e.handedOverByUser, L = Array.isArray(e.history) ? e.history : L, te.textContent = e.envLabel ? "T3 · " + e.envLabel : "T3 Agent", C.textContent = e.handedOverByUser ? "Shared tab" : e.autoAllowOrigins ? "Full access" : "Supervised", A.textContent = se ? "Take back" : "Close tab", typeof e.handoffReason == "string" && e.handoffReason.trim().length > 0 ? (w.textContent = "Agent needs you: " + e.handoffReason.trim() + ". Resumes automatically once signed in, or click Hand back.", w.style.display = "block", R = !0, U()) : (w.textContent = "", w.style.display = "none"), (R || z) && H();
				},
				applyMode: (e) => {
					oe = e, M.classList.toggle("t3-pill-working", e === "active"), e === "paused" ? (u.style.boxShadow = "inset 0 0 0 1.5px rgba(251,191,36,0.56)", M.style.borderColor = "rgba(251,191,36,0.46)", F.style.background = "#fbbf24", S.style.background = "#fbbf24", m.style.opacity = "0", f.style.opacity = "0", k.textContent = "Hand back", k.style.background = "oklch(0.571 0.21 264)", k.style.borderColor = "transparent", k.style.color = "#ffffff") : e === "done" ? (u.style.boxShadow = "inset 0 0 0 1.5px rgba(52,211,153,0.34)", M.style.borderColor = "rgba(52,211,153,0.38)", F.style.background = "#34d399", S.style.background = "#34d399", m.style.opacity = "0", f.style.opacity = "0", k.textContent = "Take control", k.style.background = "transparent", k.style.borderColor = "transparent", k.style.color = "#a3a3a3") : (u.style.boxShadow = "inset 0 0 0 1.5px oklch(0.571 0.21 264 / 0.48)", M.style.borderColor = "oklch(0.62 0.2 264 / 0.48)", F.style.background = "#3b6ef6", S.style.background = "#34d399", k.textContent = "Take control", k.style.background = "transparent", k.style.borderColor = "transparent", k.style.color = "#a3a3a3");
				}
			}, a[n] = o;
		}
		if (e.meta && o.applyMeta(e.meta), e.mode && o.applyMode(e.mode), typeof e.status == "string" && e.status.length > 0 && (o.pillText.textContent = e.status), e.scan && typeof o.scanBar.animate == "function" && (o.scanBar.getAnimations().forEach((e) => e.cancel()), o.scanBar.animate([
			{
				opacity: .9,
				transform: "translateX(-100%)"
			},
			{
				opacity: 1,
				transform: "translateX(0%)"
			},
			{
				opacity: 0,
				transform: "translateX(100%)"
			}
		], {
			duration: 520,
			easing: "cubic-bezier(0.22,1,0.36,1)",
			iterations: 1
		})), e.clearHighlight && (window.clearTimeout(o.boxTimer), o.box.style.opacity = "0"), e.highlight) {
			let t = e.highlight;
			window.clearTimeout(o.boxTimer), o.box.style.transform = "translate3d(" + Math.round(t.x - 2) + "px," + Math.round(t.y - 2) + "px,0)", o.box.style.width = Math.max(8, Math.round(t.width + 4)) + "px", o.box.style.height = Math.max(8, Math.round(t.height + 4)) + "px", o.box.style.opacity = "1", o.boxTimer = window.setTimeout(() => {
				o && (o.box.style.opacity = "0");
			}, 1200);
		}
		if (e.cursor) {
			let t = Math.round(e.cursor.x), n = Math.round(e.cursor.y);
			window.clearTimeout(o.cursorTimer), o.hasPos || (o.hasPos = !0, o.cursor.style.transition = "opacity 180ms ease", o.cursor.style.transform = "translate3d(" + Math.max(20, t - 90) + "px," + Math.max(20, n - 60) + "px,0)", o.cursor.style.opacity = "1", o.cursor.offsetWidth, o.cursor.style.transition = "transform 250ms cubic-bezier(0.22,1,0.36,1),opacity 180ms ease"), o.cursor.style.opacity = "1", o.cursor.style.transform = "translate3d(" + t + "px," + n + "px,0)", o.cursorTag.textContent = e.cursor.label ? "T3 · " + e.cursor.label : "T3", e.cursor.click && typeof o.ripple.animate == "function" && (o.ripple.getAnimations().forEach((e) => e.cancel()), o.ripple.style.transform = "translate3d(" + t + "px," + n + "px,0) scale(0.4)", o.ripple.animate([{
				opacity: .95,
				transform: "translate3d(" + t + "px," + n + "px,0) scale(0.45)"
			}, {
				opacity: 0,
				transform: "translate3d(" + t + "px," + n + "px,0) scale(2.1)"
			}], {
				duration: 380,
				easing: "cubic-bezier(0.22,1,0.36,1)",
				iterations: 1
			})), o.cursorTimer = window.setTimeout(() => {
				o && (o.cursor.style.opacity = "0.55");
			}, 2400);
		}
	} catch {}
}
function We(e) {
	try {
		let t = window.__t3DomAgentHudCtrl;
		t && typeof t.setCaptureHidden == "function" ? t.setCaptureHidden(!e) : t?.host && (t.host.style.display = e ? "" : "none");
	} catch {}
}
function Ge() {
	try {
		let e = window, t = e.__t3DomAgentHudCtrl;
		t && (typeof t.cleanup == "function" && t.cleanup(), t.host && t.host.remove()), delete e.__t3DomAgentHudCtrl, document.querySelectorAll("[data-t3-agent-hud], #__t3_agent_hud_host__").forEach((e) => e.remove());
	} catch {}
}
function Ke(e, t) {
	let n = (e) => e.replace(/data:[^;\s"')]+;base64,[A-Za-z0-9+/=]{32,}/g, "data:<redacted>"), r = /* @__PURE__ */ new Set([
		"button",
		"link",
		"textbox",
		"searchbox",
		"combobox",
		"listbox",
		"option",
		"checkbox",
		"radio",
		"switch",
		"slider",
		"spinbutton",
		"tab",
		"menuitem",
		"menuitemcheckbox",
		"menuitemradio",
		"treeitem"
	]), i = /* @__PURE__ */ new Set([
		"heading",
		"navigation",
		"main",
		"banner",
		"contentinfo",
		"form",
		"dialog",
		"alertdialog",
		"alert",
		"status",
		"table",
		"row",
		"cell",
		"img",
		"list",
		"listitem"
	]), a = /* @__PURE__ */ new Set([
		"SCRIPT",
		"STYLE",
		"NOSCRIPT",
		"TEMPLATE",
		"META",
		"LINK",
		"HEAD",
		"TITLE",
		"IFRAME"
	]), o = /* @__PURE__ */ new Map();
	window.__t3DomRefs__ = {
		gen: e,
		map: o
	};
	let s = [], c = [], l = 0, u = 0, d = (e) => {
		if (e.id === "__t3_agent_hud_host__" || e.id === "__t3_annotator_host__" || e.hasAttribute("data-t3-agent-hud") || e.getAttribute("aria-hidden") === "true" || e.hidden) return !0;
		let t = window.getComputedStyle(e);
		return t.display === "none" || t.visibility === "hidden" || t.opacity === "0";
	}, f = (e) => {
		if (window.getComputedStyle(e).display === "contents") return !0;
		let t = e.getBoundingClientRect();
		return t.width > 0 && t.height > 0;
	}, p = (e) => {
		let t = (e.getAttribute("role") ?? "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";
		if (t && (r.has(t) || i.has(t))) return t;
		let n = e.tagName;
		if (n === "A" && e.hasAttribute("href")) return "link";
		if (n === "BUTTON" || n === "SUMMARY") return "button";
		if (n === "TEXTAREA") return "textbox";
		if (n === "SELECT") {
			let t = e;
			return t.multiple || t.size > 1 ? "listbox" : "combobox";
		}
		if (n === "OPTION") return "option";
		if (n === "INPUT") {
			let t = (e.type || "text").toLowerCase();
			return t === "hidden" ? "" : t === "button" || t === "submit" || t === "reset" || t === "image" ? "button" : t === "checkbox" ? "checkbox" : t === "radio" ? "radio" : t === "range" ? "slider" : t === "number" ? "spinbutton" : t === "search" ? "searchbox" : "textbox";
		}
		return /^H[1-6]$/.test(n) ? "heading" : n === "NAV" ? "navigation" : n === "MAIN" ? "main" : n === "HEADER" ? "banner" : n === "FOOTER" ? "contentinfo" : n === "FORM" ? "form" : n === "DIALOG" ? "dialog" : n === "TABLE" ? "table" : n === "TR" ? "row" : n === "TD" || n === "TH" ? "cell" : n === "UL" || n === "OL" ? "list" : n === "LI" ? "listitem" : n === "IMG" ? "img" : e.isContentEditable ? "textbox" : e.hasAttribute("onclick") || e.hasAttribute("tabindex") && Number(e.getAttribute("tabindex")) >= 0 ? "button" : "";
	}, m = (e) => {
		let t = e.getAttribute("aria-labelledby");
		if (t) {
			let e = t.trim().split(/\s+/).map((e) => document.getElementById(e)?.textContent?.trim() ?? "").filter((e) => e.length > 0);
			if (e.length > 0) return n(e.join(" ").replace(/\s+/g, " ")).slice(0, 140);
		}
		let r = e.getAttribute("aria-label")?.trim();
		if (r) return n(r.replace(/\s+/g, " ")).slice(0, 140);
		if (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement) {
			if (e.id) try {
				let t = document.querySelector(`label[for="${CSS.escape(e.id)}"]`)?.textContent?.replace(/\s+/g, " ").trim();
				if (t) return n(t).slice(0, 140);
			} catch {}
			let t = e.closest("label");
			if (t) {
				let e = t.cloneNode(!0);
				e.querySelectorAll("input,textarea,select").forEach((e) => e.remove());
				let r = e.textContent?.replace(/\s+/g, " ").trim();
				if (r) return n(r).slice(0, 140);
			}
			if ("placeholder" in e && e.placeholder) return n(e.placeholder.replace(/\s+/g, " ").trim()).slice(0, 140);
			if (e instanceof HTMLInputElement && (e.type === "submit" || e.type === "button" || e.type === "reset") && e.value) return n(e.value.replace(/\s+/g, " ").trim()).slice(0, 140);
		}
		let i = e.getAttribute("alt")?.trim();
		if (i) return n(i.replace(/\s+/g, " ")).slice(0, 140);
		let a = e.getAttribute("title")?.trim();
		if (a) return n(a.replace(/\s+/g, " ")).slice(0, 140);
		let o = e.tagName;
		if (o !== "INPUT" && o !== "TEXTAREA" && o !== "SELECT") {
			let t = (e.innerText || e.textContent || "").replace(/\s+/g, " ").trim();
			if (t) return n(t).slice(0, 140);
		}
		return "";
	}, h = (e) => {
		if (e instanceof HTMLInputElement) {
			let t = (e.type || "text").toLowerCase();
			return t === "password" ? void 0 : t === "checkbox" || t === "radio" ? e.checked ? "checked" : "unchecked" : t === "button" || t === "submit" || t === "reset" ? void 0 : e.value ? n(e.value).slice(0, 120) : void 0;
		}
		if (e instanceof HTMLTextAreaElement) return e.value ? n(e.value).slice(0, 120) : void 0;
		if (e instanceof HTMLSelectElement) {
			let t = Array.from(e.selectedOptions).map((e) => e.text.trim() || e.value).filter((e) => e.length > 0).join(", ");
			return t ? n(t).slice(0, 120) : void 0;
		}
		if (e.isContentEditable) {
			let t = (e.textContent || "").replace(/\s+/g, " ").trim();
			return t ? n(t).slice(0, 120) : void 0;
		}
	}, g = (n, _) => {
		if (l >= t || a.has(n.tagName) || d(n)) return;
		if (n.tagName === "SVG") {
			let e = p(n), t = m(n);
			if (e && t && f(n)) {
				let n = `${"  ".repeat(Math.min(_, 10))}- ${e} ${JSON.stringify(t)}`;
				c.push(n), l += n.length + 1;
			}
			return;
		}
		let v = p(n), y = _, b = r.has(v), ee = i.has(v);
		if ((b || ee) && f(n)) {
			let t = m(n), r = h(n);
			if (b || t.length > 0) {
				let i = "";
				if (b) {
					let r = `t3-${e}-e${++u}`;
					o.set(r, n), s.push({
						refId: r,
						role: v,
						name: t
					}), i = ` [ref=${r}]`;
				}
				let a = t ? ` ${JSON.stringify(t)}` : "", d = r ? ` value=${JSON.stringify(r)}` : "", f = `${"  ".repeat(Math.min(_, 10))}- ${v}${a}${d}${i}`;
				c.push(f), l += f.length + 1, y = _ + 1;
			}
		}
		let x = n.children;
		for (let e = 0; e < x.length; e++) {
			let n = x[e];
			if (n && g(n, y), l >= t) break;
		}
		if (n.shadowRoot && l < t) {
			let e = n.shadowRoot.children;
			for (let n = 0; n < e.length; n++) {
				let r = e[n];
				if (r && g(r, y), l >= t) break;
			}
		}
	}, _ = document.body || document.documentElement;
	_ && g(_, 0);
	let v = n((document.body?.innerText || "").slice(0, 16e3));
	return {
		url: location.href || "about:blank",
		title: document.title || "",
		visibleText: v,
		lines: c,
		refs: s,
		viewportWidth: Math.max(1, Math.round(window.innerWidth || 1280)),
		viewportHeight: Math.max(1, Math.round(window.innerHeight || 800))
	};
}
function qe(e) {
	let t = Math.max(1, Math.round(window.innerWidth || 1280)), n = Math.max(1, Math.round(window.innerHeight || 800));
	if (typeof e.x == "number" && typeof e.y == "number") {
		let r = document.elementFromPoint(e.x, e.y), i = r ? (r.getAttribute("aria-label") || r.textContent || r.tagName).replace(/\s+/g, " ").trim().slice(0, 60) : "";
		return {
			found: !0,
			x: e.x,
			y: e.y,
			rect: {
				x: e.x - 6,
				y: e.y - 6,
				width: 12,
				height: 12
			},
			label: i,
			viewportWidth: t,
			viewportHeight: n
		};
	}
	let r = null;
	if (e.refId) {
		let t = window.__t3DomRefs__?.map?.get(e.refId) ?? null;
		if (!t || !t.isConnected) return {
			found: !1,
			staleRef: !0,
			reason: `Stale or unknown aria-ref '${e.refId}'. Take a fresh preview_snapshot.`
		};
		r = t;
	} else if (e.cssSelector) {
		try {
			r = document.querySelector(e.cssSelector);
		} catch {
			return {
				found: !1,
				reason: `Invalid selector ${JSON.stringify(e.cssSelector)}.`
			};
		}
		if (!r) return {
			found: !1,
			reason: `No visible element matched selector ${JSON.stringify(e.cssSelector)}.`
		};
	} else return {
		found: !1,
		reason: "Provide a locator, selector, or x/y coordinates."
	};
	r.scrollIntoView({
		block: "center",
		inline: "center",
		behavior: "instant"
	});
	let i = r.getBoundingClientRect();
	if (i.width === 0 && i.height === 0) return {
		found: !1,
		reason: "Target element is not visible or has no box."
	};
	let a = (r.getAttribute("aria-label") || r.placeholder || r.textContent || r.tagName).replace(/\s+/g, " ").trim().slice(0, 60);
	return {
		found: !0,
		x: i.left + i.width / 2,
		y: i.top + i.height / 2,
		rect: {
			x: i.left,
			y: i.top,
			width: Math.max(4, i.width),
			height: Math.max(4, i.height)
		},
		label: a,
		viewportWidth: t,
		viewportHeight: n
	};
}
function Je(e) {
	let t = null;
	if (e.refId) {
		let n = window.__t3DomRefs__?.map?.get(e.refId) ?? null;
		n?.isConnected && (t = n);
	} else if (e.cssSelector) try {
		t = document.querySelector(e.cssSelector);
	} catch {
		t = null;
	}
	if (t ||= document.elementFromPoint(e.x, e.y), !t) return { ok: !1 };
	let n = e.button === "right" ? 2 : +(e.button === "middle"), r = {
		bubbles: !0,
		cancelable: !0,
		composed: !0,
		view: window,
		clientX: e.x,
		clientY: e.y,
		button: n,
		buttons: e.kind === "click" ? n === 0 ? 1 : n === 2 ? 2 : 4 : 0,
		detail: e.clickCount
	};
	if (typeof PointerEvent == "function" && (t.dispatchEvent(new PointerEvent("pointerover", {
		...r,
		pointerType: "mouse",
		isPrimary: !0
	})), t.dispatchEvent(new PointerEvent("pointerenter", {
		...r,
		bubbles: !1,
		pointerType: "mouse",
		isPrimary: !0
	})), t.dispatchEvent(new PointerEvent("pointermove", {
		...r,
		pointerType: "mouse",
		isPrimary: !0
	}))), t.dispatchEvent(new MouseEvent("mouseover", r)), t.dispatchEvent(new MouseEvent("mouseenter", {
		...r,
		bubbles: !1
	})), t.dispatchEvent(new MouseEvent("mousemove", r)), e.kind === "click") {
		typeof PointerEvent == "function" && t.dispatchEvent(new PointerEvent("pointerdown", {
			...r,
			pointerType: "mouse",
			isPrimary: !0
		})), t.dispatchEvent(new MouseEvent("mousedown", r));
		let i = t.closest?.("a[href],button,input,textarea,select,[tabindex],[contenteditable=\"true\"],[contenteditable=\"\"]");
		if (i && typeof i.focus == "function") try {
			i.focus({ preventScroll: !0 });
		} catch {
			i.focus();
		}
		else if (typeof t.focus == "function") try {
			t.focus({ preventScroll: !0 });
		} catch {}
		typeof PointerEvent == "function" && t.dispatchEvent(new PointerEvent("pointerup", {
			...r,
			buttons: 0,
			pointerType: "mouse",
			isPrimary: !0
		})), t.dispatchEvent(new MouseEvent("mouseup", {
			...r,
			buttons: 0
		})), n === 2 ? t.dispatchEvent(new MouseEvent("contextmenu", {
			...r,
			buttons: 0
		})) : n === 1 ? t.dispatchEvent(new MouseEvent("auxclick", {
			...r,
			buttons: 0
		})) : (typeof t.click == "function" ? t.click() : t.dispatchEvent(new MouseEvent("click", {
			...r,
			buttons: 0
		})), e.clickCount >= 2 && t.dispatchEvent(new MouseEvent("dblclick", {
			...r,
			buttons: 0,
			detail: 2
		})));
	}
	return { ok: !0 };
}
function Ye(e) {
	let t = null;
	if (e.refId) {
		let n = window.__t3DomRefs__?.map?.get(e.refId) ?? null;
		n?.isConnected && (t = n);
	} else if (e.cssSelector) try {
		t = document.querySelector(e.cssSelector);
	} catch {
		t = null;
	}
	else typeof e.x == "number" && typeof e.y == "number" && (t = document.elementFromPoint(e.x, e.y));
	if (t instanceof HTMLElement) {
		try {
			t.focus({ preventScroll: !0 });
		} catch {
			t.focus();
		}
		t.tagName === "LABEL" && t.click();
	}
	let n = t ?? document.activeElement;
	if (n && !(n instanceof HTMLInputElement) && !(n instanceof HTMLTextAreaElement) && !n.isContentEditable) {
		let e = document.activeElement;
		if (e && (e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e.isContentEditable)) n = e;
		else {
			let e = n.querySelector("input:not([type=\"hidden\"]),textarea,[contenteditable=\"true\"],[contenteditable=\"\"]");
			e && (n = e);
		}
	}
	if (!n) return { ok: !1 };
	if (n instanceof HTMLElement) try {
		n.focus({ preventScroll: !0 });
	} catch {
		n.focus();
	}
	if (n instanceof HTMLInputElement || n instanceof HTMLTextAreaElement) {
		let t = n instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, r = Object.getOwnPropertyDescriptor(t, "value")?.set, i = (e) => {
			r ? r.call(n, e) : n.value = e;
		}, a;
		if (e.clear) a = e.text;
		else {
			let t = n.selectionStart, r = n.selectionEnd;
			a = typeof t == "number" && typeof r == "number" ? n.value.slice(0, t) + e.text + n.value.slice(r) : n.value + e.text;
		}
		try {
			n.dispatchEvent(new InputEvent("beforeinput", {
				bubbles: !0,
				cancelable: !0,
				data: e.text,
				inputType: e.clear ? "insertReplacementText" : "insertText"
			}));
		} catch {}
		i(a);
		try {
			n.dispatchEvent(new InputEvent("input", {
				bubbles: !0,
				data: e.text,
				inputType: "insertText"
			}));
		} catch {
			n.dispatchEvent(new Event("input", { bubbles: !0 }));
		}
		return n.dispatchEvent(new Event("change", { bubbles: !0 })), { ok: !0 };
	}
	if (n.isContentEditable) {
		let t = n;
		if (e.clear) try {
			let e = window.getSelection();
			if (e) {
				let n = document.createRange();
				n.selectNodeContents(t), e.removeAllRanges(), e.addRange(n);
			}
			document.execCommand("delete") || (t.textContent = "");
		} catch {
			t.textContent = "";
		}
		if (e.text.length > 0) {
			let n = !1;
			try {
				n = document.execCommand("insertText", !1, e.text);
			} catch {
				n = !1;
			}
			if (!n) {
				t.textContent = (t.textContent || "") + e.text;
				try {
					t.dispatchEvent(new InputEvent("input", {
						bubbles: !0,
						data: e.text,
						inputType: "insertText"
					}));
				} catch {
					t.dispatchEvent(new Event("input", { bubbles: !0 }));
				}
			}
		} else e.clear && t.dispatchEvent(new Event("input", { bubbles: !0 }));
		return { ok: !0 };
	}
	return { ok: !1 };
}
function Xe(e) {
	let t = {
		Enter: {
			code: "Enter",
			keyCode: 13
		},
		Tab: {
			code: "Tab",
			keyCode: 9
		},
		Escape: {
			code: "Escape",
			keyCode: 27
		},
		Backspace: {
			code: "Backspace",
			keyCode: 8
		},
		Delete: {
			code: "Delete",
			keyCode: 46
		},
		" ": {
			code: "Space",
			keyCode: 32
		},
		Space: {
			code: "Space",
			keyCode: 32
		},
		ArrowUp: {
			code: "ArrowUp",
			keyCode: 38
		},
		ArrowDown: {
			code: "ArrowDown",
			keyCode: 40
		},
		ArrowLeft: {
			code: "ArrowLeft",
			keyCode: 37
		},
		ArrowRight: {
			code: "ArrowRight",
			keyCode: 39
		},
		Home: {
			code: "Home",
			keyCode: 36
		},
		End: {
			code: "End",
			keyCode: 35
		},
		PageUp: {
			code: "PageUp",
			keyCode: 33
		},
		PageDown: {
			code: "PageDown",
			keyCode: 34
		}
	}, n = e.key === "Space" ? " " : e.key, r = t[e.key] ?? t[n], i = r?.code ?? (/^[a-z]$/i.test(n) ? `Key${n.toUpperCase()}` : /^[0-9]$/.test(n) ? `Digit${n}` : n), a = r?.keyCode ?? (n.length === 1 ? n.toUpperCase().charCodeAt(0) : 0), o = document.activeElement ?? document.body ?? document.documentElement;
	if (!o) return;
	let s = {
		key: n,
		code: i,
		keyCode: a,
		which: a,
		bubbles: !0,
		cancelable: !0,
		composed: !0,
		altKey: e.altKey,
		ctrlKey: e.ctrlKey,
		metaKey: e.metaKey,
		shiftKey: e.shiftKey
	}, c = new KeyboardEvent("keydown", s), l = o.dispatchEvent(c);
	if ((n === "Enter" || n.length === 1) && o.dispatchEvent(new KeyboardEvent("keypress", s)), l) {
		if ((e.metaKey || e.ctrlKey) && n.toLowerCase() === "a") {
			if (o instanceof HTMLInputElement || o instanceof HTMLTextAreaElement) o.select();
			else if (o.isContentEditable) {
				let e = window.getSelection();
				if (e) {
					let t = document.createRange();
					t.selectNodeContents(o), e.removeAllRanges(), e.addRange(t);
				}
			}
		} else if (n === "Enter") {
			if (o instanceof HTMLInputElement && o.type !== "button" && o.type !== "checkbox" && o.type !== "radio") {
				let e = o.form;
				if (e) {
					if (typeof e.requestSubmit == "function") try {
						e.requestSubmit();
					} catch {
						e.submit();
					}
					else e.submit();
				}
			} else (o.tagName === "BUTTON" || o.tagName === "A" || o.getAttribute("role") === "button" || o.getAttribute("role") === "link") && o.click();
		} else if (n === " " && (o.tagName === "BUTTON" || o.getAttribute("role") === "button")) o.click();
		else if (n === "Backspace") {
			if (o instanceof HTMLInputElement || o instanceof HTMLTextAreaElement) {
				let e = o.selectionStart ?? o.value.length, t = o.selectionEnd ?? o.value.length, n = e === t ? e > 0 ? o.value.slice(0, e - 1) + o.value.slice(e) : o.value : o.value.slice(0, e) + o.value.slice(t), r = o instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, i = Object.getOwnPropertyDescriptor(r, "value")?.set;
				i ? i.call(o, n) : o.value = n, o.dispatchEvent(new Event("input", { bubbles: !0 }));
			}
		} else if (n === "Tab") {
			let t = Array.from(document.querySelectorAll("a[href],button:not([disabled]),input:not([disabled]):not([type=\"hidden\"]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex=\"-1\"])")).filter((e) => {
				let t = e.getBoundingClientRect();
				return t.width > 0 && t.height > 0;
			});
			if (t.length > 0) {
				let n = t.indexOf(o);
				t[e.shiftKey ? n <= 0 ? t.length - 1 : n - 1 : (n + 1) % t.length]?.focus();
			}
		} else o instanceof HTMLInputElement || o instanceof HTMLTextAreaElement || o.isContentEditable || (n === "PageDown" ? window.scrollBy({
			top: Math.round(window.innerHeight * .85),
			behavior: "instant"
		}) : n === "PageUp" ? window.scrollBy({
			top: -Math.round(window.innerHeight * .85),
			behavior: "instant"
		}) : n === "ArrowDown" ? window.scrollBy({
			top: 80,
			behavior: "instant"
		}) : n === "ArrowUp" ? window.scrollBy({
			top: -80,
			behavior: "instant"
		}) : n === "Home" ? window.scrollTo({
			top: 0,
			behavior: "instant"
		}) : n === "End" && window.scrollTo({
			top: document.documentElement.scrollHeight,
			behavior: "instant"
		}));
	}
	o.dispatchEvent(new KeyboardEvent("keyup", s));
}
function Ze(e, t, n, r) {
	let i = document.elementFromPoint(e, t);
	i && typeof WheelEvent == "function" && i.dispatchEvent(new WheelEvent("wheel", {
		bubbles: !0,
		cancelable: !0,
		clientX: e,
		clientY: t,
		deltaX: n,
		deltaY: r
	}));
	let a = i;
	for (; a && a !== document.documentElement && a !== document.body;) {
		let e = window.getComputedStyle(a), t = r !== 0 && a.scrollHeight > a.clientHeight && /(auto|scroll|overlay)/.test(e.overflowY), i = n !== 0 && a.scrollWidth > a.clientWidth && /(auto|scroll|overlay)/.test(e.overflowX);
		if (t || i) {
			let e = a.scrollTop, t = a.scrollLeft;
			if (a.scrollBy({
				left: n,
				top: r,
				behavior: "instant"
			}), a.scrollTop !== e || a.scrollLeft !== t) return;
		}
		a = a.parentElement;
	}
	window.scrollBy({
		left: n,
		top: r,
		behavior: "instant"
	});
}
function Qe(e) {
	let t = null;
	if (e.refId) {
		let n = window.__t3DomRefs__?.map?.get(e.refId) ?? null;
		n?.isConnected && (t = n);
	} else if (e.cssSelector) try {
		t = document.querySelector(e.cssSelector);
	} catch {
		t = null;
	}
	if (!t) return {
		ok: !1,
		error: "Could not resolve <select> element."
	};
	if (t.tagName !== "SELECT") return {
		ok: !1,
		error: "Target is not a <select> element."
	};
	let n = t, r = [];
	for (let t of Array.from(n.options)) {
		let n = e.wanted.includes(t.value) || e.wanted.includes(t.label) || e.wanted.includes(t.text.trim());
		t.selected = n, n && r.push(t.value);
	}
	return n.dispatchEvent(new Event("input", { bubbles: !0 })), n.dispatchEvent(new Event("change", { bubbles: !0 })), {
		ok: !0,
		selected: r
	};
}
function $e() {
	let e = Array.from(document.querySelectorAll("input")).filter((e) => {
		if (!e || e.disabled || e.readOnly) return !1;
		let t = window.getComputedStyle(e);
		if (t.display === "none" || t.visibility === "hidden" || Number(t.opacity) === 0) return !1;
		let n = e.getBoundingClientRect();
		return n.width > 4 && n.height > 4;
	}), t = e.some((e) => (e.type || "").toLowerCase() === "password"), n = e.some((e) => {
		let t = (e.getAttribute("autocomplete") || "").toLowerCase(), n = ((e.name || "") + " " + (e.id || "")).toLowerCase();
		return t.includes("one-time-code") || /(^|[^a-z])(otp|totp|2fa|mfa|passcode|verification.?code)([^a-z]|$)/i.test(n);
	}), r = location.href || "", i = (location.hostname || "").toLowerCase(), a = (location.pathname || "") + (location.search || ""), o = /^(accounts|login|signin|auth|sso|id)\./i.test(i) || /(\/|^|[?&])(login|log-in|signin|sign-in|auth|oauth|sso|challenge|2fa|mfa|verify|otp|two-factor|checkpoint|session|consent)(\/|\b|$)/i.test(a), s = e.some((e) => {
		let t = (e.type || "").toLowerCase(), n = (e.getAttribute("autocomplete") || "").toLowerCase(), r = ((e.name || "") + " " + (e.id || "")).toLowerCase();
		return t === "email" || n.includes("username") || n.includes("webauthn") || /(user|email|login|account|identifier)/i.test(r);
	});
	return {
		url: r,
		title: document.title || "",
		hasPasswordField: t,
		hasOtpField: n,
		hasCredentialForm: t || n || o && s,
		isAuthUrl: o
	};
}
function et() {
	let e = Array.from(document.querySelectorAll("input")).filter((e) => {
		if (!e || e.disabled || e.readOnly) return !1;
		let t = window.getComputedStyle(e);
		if (t.display === "none" || t.visibility === "hidden" || Number(t.opacity) === 0) return !1;
		let n = e.getBoundingClientRect();
		return n.width > 8 && n.height > 8;
	}), t = (e) => !e.value || e.value.trim().length === 0, n = (n) => e.find((e) => t(e) && n(e)) || e.find(n), r = n((e) => (e.getAttribute("autocomplete") || "").toLowerCase().includes("one-time-code")) || n((e) => (e.getAttribute("autocomplete") || "").toLowerCase().includes("webauthn")) || n((e) => {
		let t = (e.getAttribute("autocomplete") || "").toLowerCase(), n = (e.type || "").toLowerCase(), r = ((e.name || "") + " " + (e.id || "")).toLowerCase();
		return n === "email" || t.includes("username") || /(user|email|login|identifier)/i.test(r);
	}) || n((e) => (e.type || "").toLowerCase() === "password");
	if (!r) return !1;
	r.scrollIntoView({
		block: "center",
		inline: "center",
		behavior: "instant"
	}), r.focus({ preventScroll: !0 });
	let i = r.getBoundingClientRect(), a = Math.round(i.left + Math.min(i.width * .5, 48)), o = Math.round(i.top + i.height * .5), s = {
		bubbles: !0,
		cancelable: !0,
		view: window,
		clientX: a,
		clientY: o,
		button: 0,
		buttons: 1,
		detail: 1
	};
	return typeof PointerEvent == "function" && r.dispatchEvent(new PointerEvent("pointerdown", {
		...s,
		pointerType: "mouse",
		isPrimary: !0
	})), r.dispatchEvent(new MouseEvent("mousedown", s)), typeof PointerEvent == "function" && r.dispatchEvent(new PointerEvent("pointerup", {
		...s,
		buttons: 0,
		pointerType: "mouse",
		isPrimary: !0
	})), r.dispatchEvent(new MouseEvent("mouseup", {
		...s,
		buttons: 0
	})), r.click(), !0;
}
var tt = class {
	callbacks;
	tabsByExternalId = /* @__PURE__ */ new Map();
	tabsByChromeId = /* @__PURE__ */ new Map();
	approvals = /* @__PURE__ */ new Map();
	annotatorNonces = /* @__PURE__ */ new Map();
	refNamespace = crypto.randomUUID().slice(0, 6);
	snapshotCounter = 0;
	platformOs = "linux";
	activeTabByWindow = /* @__PURE__ */ new Map();
	constructor(e) {
		this.callbacks = e, chrome.runtime.getPlatformInfo().then((e) => {
			this.platformOs = e.os;
		}).catch(() => {});
	}
	getTabStorage() {
		return chrome.storage.session ?? chrome.storage.local;
	}
	async restoreFromSession() {
		let e = (await this.getTabStorage().get(Ne))[Ne];
		if (Array.isArray(e)) {
			for (let t of e) {
				let e = await chrome.tabs.get(t.chromeTabId).catch(() => null);
				if (!e) continue;
				let n = {
					...t,
					url: e.url ?? t.url,
					title: e.title ?? t.title
				}, r = this.createRuntime(n);
				this.tabsByExternalId.set(n.externalTabId, r), this.tabsByChromeId.set(n.chromeTabId, r);
			}
			await this.persistOwnedTabs();
		}
	}
	async persistOwnedTabs() {
		let e = Array.from(this.tabsByExternalId.values(), (e) => e.record);
		await this.getTabStorage().set({ [Ne]: e }).catch(() => {});
	}
	createRuntime(e) {
		return {
			record: e,
			activeOps: 0,
			lastOpEndedMs: 0,
			screencastEnabled: !1,
			screencastLeaseTimer: null,
			screencastIntervalTimer: null,
			screencastInFlight: !1,
			annotating: !1,
			queue: Promise.resolve(),
			loading: !1,
			navVersion: 1,
			generation: 1,
			assignedGroupId: null,
			suppressGroupDetachUntilMs: 0,
			refs: /* @__PURE__ */ new Map(),
			pendingApprovalWaiters: /* @__PURE__ */ new Map(),
			handoffWaiter: null,
			autoAllowOrigins: !1,
			hudNonce: crypto.randomUUID(),
			recentActions: []
		};
	}
	listTabs(e) {
		let t = [];
		for (let n of this.tabsByExternalId.values()) e && n.record.environmentId !== e || t.push(n.record);
		return t;
	}
	listPendingApprovals(e) {
		let t = [];
		for (let n of this.approvals.values()) e && n.environmentId !== e || t.push(n);
		return t;
	}
	hasActiveWork() {
		for (let e of this.tabsByExternalId.values()) if (e.activeOps > 0 || e.screencastEnabled || e.annotating) return !0;
		return !1;
	}
	getTabByChromeId(e) {
		return this.tabsByChromeId.get(e)?.record ?? null;
	}
	handleDebuggerEvent(e, t, n) {}
	handleDebuggerDetach(e, t) {}
	handleChromeTabActivated(e, t) {
		let n = this.activeTabByWindow.get(t);
		n?.current !== e && this.activeTabByWindow.set(t, {
			current: e,
			...n ? { previous: n.current } : {}
		});
	}
	handleChromeTabUpdated(e, t) {
		if (typeof t.groupId == "number") {
			let n = this.tabsByChromeId.get(e);
			if (n) {
				if (Date.now() < n.suppressGroupDetachUntilMs) t.groupId >= 0 && (n.assignedGroupId = t.groupId);
				else if (t.groupId === -1 && n.assignedGroupId !== null) {
					n.assignedGroupId = null, this.releaseOwnedTab(n);
					return;
				} else t.groupId >= 0 && (n.assignedGroupId = t.groupId);
			}
		}
		let n = this.tabsByChromeId.get(e);
		if (!n) return;
		let r = t.status;
		r === "loading" ? n.loading = !0 : r === "complete" && (n.loading = !1, this.updateHud(n, {
			mode: n.record.paused ? "paused" : "active",
			status: n.record.paused ? n.record.handoffReason ? "Your turn" : "You have control" : n.record.lastAction ?? "T3 Agent",
			clearHighlight: !0
		}).catch(() => {}));
		let i = !1;
		typeof t.url == "string" && t.url.length > 0 && t.url !== n.record.url && (n.navVersion++, n.generation++, n.refs.clear(), n.record = {
			...n.record,
			url: t.url,
			origin: h(t.url)?.origin ?? n.record.origin
		}, i = !0), typeof t.title == "string" && t.title !== n.record.title && (n.record = {
			...n.record,
			title: t.title
		}, i = !0), i && (this.persistOwnedTabs(), this.callbacks.onStateChanged(n.record.environmentId));
	}
	handleExternalTabUpdated(e, t) {
		this.handleChromeTabUpdated(e, t);
	}
	handleChromeTabRemoved(e) {
		let t = this.tabsByChromeId.get(e);
		if (t) {
			this.stopScreencastTimers(t);
			for (let [e, n] of t.pendingApprovalWaiters) this.approvals.delete(e), n.resolve(!1);
			if (t.pendingApprovalWaiters.clear(), t.handoffWaiter) {
				let e = t.handoffWaiter;
				t.handoffWaiter = null, e.resolve("cancelled");
			}
			this.tabsByExternalId.delete(t.record.externalTabId), this.tabsByChromeId.delete(e), this.persistOwnedTabs(), this.callbacks.onStateChanged(t.record.environmentId);
		}
	}
	handleChromeTabCreated(e) {
		if (e.id === void 0 || this.tabsByChromeId.has(e.id)) return;
		let t = Date.now(), n = e.openerTabId === void 0 ? void 0 : this.tabsByChromeId.get(e.openerTabId);
		if (!n || n.record.paused || n.lastOpEndedMs === 0 || t - n.lastOpEndedMs > ze) return;
		n.lastOpEndedMs = 0;
		let r = `ext:${e.id}:${crypto.randomUUID().slice(0, 8)}`, i = e.windowId ?? n.record.windowId, a = {
			externalTabId: r,
			chromeTabId: e.id,
			windowId: i,
			environmentId: n.record.environmentId,
			threadId: n.record.threadId,
			agentSessionId: n.record.agentSessionId,
			url: e.pendingUrl ?? e.url ?? "about:blank",
			title: e.title ?? null,
			origin: h(e.pendingUrl ?? e.url ?? "")?.origin ?? null,
			paused: n.record.paused,
			visible: !0,
			allowedOrigins: [...n.record.allowedOrigins]
		}, o = this.createRuntime(a);
		if (o.autoAllowOrigins = n.autoAllowOrigins, this.tabsByExternalId.set(r, o), this.tabsByChromeId.set(e.id, o), chrome.tabs.update(e.id, { muted: !0 }).catch(() => {}), e.active) {
			let t = this.activeTabByWindow.get(i), n = t?.current === e.id ? t.previous : t?.current;
			n !== void 0 && n !== e.id && chrome.tabs.update(n, { active: !0 }).catch(() => {});
		}
		this.syncTabGroupVisual(o), this.persistOwnedTabs(), this.callbacks.onStateChanged(n.record.environmentId);
	}
	handleTurnEnded(e, t) {
		for (let n of this.tabsByExternalId.values()) n.record.environmentId === e && n.record.threadId === t && !n.record.paused && (n.record = {
			...n.record,
			lastAction: "Agent done"
		}, this.updateHud(n, {
			mode: "done",
			status: "Agent done",
			clearHighlight: !0
		}).catch(() => {}), this.callbacks.onStateChanged(e));
	}
	async handleHudAction(e, t) {
		let n = this.tabsByChromeId.get(e);
		if (!n || typeof t.nonce != "string" || t.nonce !== n.hudNonce) return;
		let r = t.action;
		r === "take-control" || r === "resume" || r === "stop" ? await this.handleControl({
			environmentId: n.record.environmentId,
			tabId: n.record.externalTabId,
			action: r
		}) : r === "annotate" && await this.startAnnotationByChromeTabId(e).catch(() => {});
	}
	async setHudVisibleByChromeTabId(e, t) {
		let n = this.tabsByChromeId.get(e);
		n && await this.setHudVisible(n, t);
	}
	async updateHud(e, t) {
		if (t.status) {
			e.record = {
				...e.record,
				lastAction: t.status
			};
			let n = e.recentActions[0];
			!n || n.text !== t.status ? (e.recentActions.unshift({
				text: t.status,
				atMs: Date.now()
			}), e.recentActions.length > 6 && (e.recentActions.length = 6)) : e.recentActions[0] = {
				text: t.status,
				atMs: Date.now()
			};
		}
		let n = this.callbacks.getEnvPolicy(e.record.environmentId), r = {
			...t,
			meta: {
				envLabel: n.envLabel,
				autoAllowOrigins: e.autoAllowOrigins,
				handedOverByUser: e.record.handedOverByUser === !0,
				handoffReason: e.record.handoffReason ?? null,
				nonce: e.hudNonce,
				history: e.recentActions
			}
		};
		await Y(e.record.chromeTabId, Ue, [r]).catch(() => {});
	}
	async setHudVisible(e, t) {
		await Y(e.record.chromeTabId, We, [t]).catch(() => {});
	}
	async removeHud(e) {
		await Y(e.record.chromeTabId, Ge, []).catch(() => {});
	}
	async findTargetWindowId(e) {
		try {
			let t = await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
			if (t?.id !== void 0 && !!t.incognito === e) return t.id;
		} catch {}
		try {
			let t = (await chrome.windows.getAll({ windowTypes: ["normal"] })).find((t) => t.id !== void 0 && !!t.incognito === e);
			if (t?.id !== void 0) return t.id;
		} catch {}
	}
	async findExistingGroupId(e, t) {
		for (let n of this.tabsByExternalId.values()) if (n.record.windowId === e && n.record.paused === t) try {
			let e = await chrome.tabs.get(n.record.chromeTabId);
			if (typeof e.groupId == "number" && e.groupId >= 0) return e.groupId;
		} catch {}
	}
	async syncTabGroupVisual(e) {
		if (typeof chrome.tabs.group == "function") {
			e.suppressGroupDetachUntilMs = Date.now() + 1200;
			try {
				let t = e.record.paused, n = await this.findExistingGroupId(e.record.windowId, t), r = n === void 0 ? await chrome.tabs.group({ tabIds: [e.record.chromeTabId] }) : await chrome.tabs.group({
					tabIds: [e.record.chromeTabId],
					groupId: n
				});
				e.assignedGroupId = typeof r == "number" && r >= 0 ? r : null, typeof chrome.tabGroups?.update == "function" && await chrome.tabGroups.update(r, {
					title: t ? "T3 · Yours" : "T3 Agent",
					color: t ? "yellow" : "blue"
				});
			} catch {
				e.assignedGroupId = null;
			} finally {
				e.suppressGroupDetachUntilMs = Date.now() + 1200;
			}
		}
	}
	async startAnnotationByChromeTabId(e) {
		let t = this.tabsByChromeId.get(e);
		if (!t) return !1;
		t.annotating = !0;
		let n = crypto.randomUUID();
		return this.annotatorNonces.set(e, {
			nonce: n,
			expiresAtMs: Date.now() + 6e5
		}), await chrome.windows.update(t.record.windowId, { focused: !0 }).catch(() => {}), await chrome.tabs.update(t.record.chromeTabId, { active: !0 }).catch(() => {}), await Y(t.record.chromeTabId, ie, [{
			mode: "runtime",
			nonce: n,
			environmentId: t.record.environmentId,
			threadId: t.record.threadId === Pe ? null : t.record.threadId,
			tabId: t.record.externalTabId
		}]), !0;
	}
	verifyAnnotatorNonce(e, t, n) {
		let r = this.annotatorNonces.get(e);
		if (!r || r.nonce !== t || Date.now() > r.expiresAtMs) return !1;
		if (n) {
			this.annotatorNonces.delete(e);
			let t = this.tabsByChromeId.get(e);
			t && (t.annotating = !1);
		}
		return !0;
	}
	async handOverActiveTab(e) {
		let t = e.chromeTab.id, n = e.chromeTab.windowId;
		if (t === void 0 || n === void 0) throw J("PreviewAutomationExecutionError", "No active tab available to share.");
		let r = this.tabsByChromeId.get(t);
		if (r) return r.record.paused && (r.record = {
			...r.record,
			paused: !1,
			handoffReason: null
		}, await this.syncTabGroupVisual(r), await this.updateHud(r, {
			mode: "active",
			status: "Shared with T3 Agent"
		}), await this.persistOwnedTabs(), this.callbacks.onStateChanged(r.record.environmentId)), r.record;
		let i = e.chromeTab.url ?? "about:blank", a = this.callbacks.getEnvPolicy(e.environmentId), o = _(i, {
			blockedOrigins: this.callbacks.getBlockedOrigins(),
			loopbackShared: a.loopbackShared
		});
		if (o !== null) throw J("PreviewAutomationExecutionError", o);
		let s = h(i), c = `ext:${t}:${crypto.randomUUID().slice(0, 8)}`, l = {
			externalTabId: c,
			chromeTabId: t,
			windowId: n,
			environmentId: e.environmentId,
			threadId: Pe,
			agentSessionId: null,
			url: i,
			title: e.chromeTab.title ?? null,
			origin: s?.origin ?? null,
			paused: !1,
			visible: !0,
			allowedOrigins: s ? [s.origin] : [],
			handedOverByUser: !0
		}, u = this.createRuntime(l);
		u.autoAllowOrigins = !1, this.tabsByExternalId.set(c, u), this.tabsByChromeId.set(t, u), await chrome.tabs.update(t, { autoDiscardable: !1 }).catch(() => {}), await this.syncTabGroupVisual(u), await v(t, !a.loopbackShared);
		try {
			let e = await Y(t, () => ({
				url: location.href || "",
				title: document.title || ""
			}), []).catch(() => void 0), n = e?.url || u.record.url || "about:blank", r = e?.title || u.record.title, i = _(n, {
				blockedOrigins: this.callbacks.getBlockedOrigins(),
				loopbackShared: a.loopbackShared
			});
			if (i !== null) throw await this.releaseOwnedTab(u), J("PreviewAutomationExecutionError", i);
			let o = h(n);
			u.record = {
				...u.record,
				url: n,
				title: r,
				origin: o?.origin ?? u.record.origin,
				allowedOrigins: o ? Array.from(/* @__PURE__ */ new Set([...u.record.allowedOrigins, o.origin])) : u.record.allowedOrigins
			}, await this.updateHud(u, {
				mode: "active",
				status: "Shared with T3 Agent"
			});
		} catch (e) {
			throw this.tabsByExternalId.has(c) && await this.releaseOwnedTab(u).catch(() => {}), e;
		}
		return await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.environmentId), u.record;
	}
	stopScreencastTimers(e) {
		e.screencastEnabled = !1, e.screencastLeaseTimer &&= (clearTimeout(e.screencastLeaseTimer), null), e.screencastIntervalTimer &&= (clearInterval(e.screencastIntervalTimer), null);
	}
	async releaseOwnedTab(e) {
		this.stopScreencastTimers(e);
		for (let [t, n] of e.pendingApprovalWaiters) this.approvals.delete(t), n.resolve(!1);
		if (e.pendingApprovalWaiters.clear(), e.handoffWaiter) {
			let t = e.handoffWaiter;
			e.handoffWaiter = null, t.resolve("cancelled");
		}
		await this.removeHud(e), this.tabsByExternalId.delete(e.record.externalTabId), this.tabsByChromeId.delete(e.record.chromeTabId), this.annotatorNonces.delete(e.record.chromeTabId), await v(e.record.chromeTabId, !1), e.suppressGroupDetachUntilMs = Date.now() + 1200, e.assignedGroupId = null, typeof chrome.tabs.ungroup == "function" && await chrome.tabs.ungroup([e.record.chromeTabId]).catch(() => {}), await chrome.tabs.update(e.record.chromeTabId, { autoDiscardable: !0 }).catch(() => {}), e.record.handedOverByUser || await chrome.tabs.update(e.record.chromeTabId, { muted: !1 }).catch(() => {}), await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.record.environmentId);
	}
	async closeOwnedTab(e) {
		this.stopScreencastTimers(e);
		for (let [t, n] of e.pendingApprovalWaiters) this.approvals.delete(t), n.resolve(!1);
		if (e.pendingApprovalWaiters.clear(), e.handoffWaiter) {
			let t = e.handoffWaiter;
			e.handoffWaiter = null, t.resolve("cancelled");
		}
		this.tabsByExternalId.delete(e.record.externalTabId), this.tabsByChromeId.delete(e.record.chromeTabId), this.annotatorNonces.delete(e.record.chromeTabId), await v(e.record.chromeTabId, !1), await chrome.tabs.remove(e.record.chromeTabId).catch(() => {}), await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.record.environmentId);
	}
	async stopAll() {
		let e = Array.from(this.tabsByExternalId.values());
		for (let t of e) t.record.handedOverByUser ? await this.releaseOwnedTab(t) : await this.closeOwnedTab(t);
	}
	async allocateTab(e) {
		let t = await this.findTargetWindowId(e.incognito), n, r;
		if (t !== void 0) {
			let e = await chrome.tabs.create({
				windowId: t,
				url: "about:blank",
				active: !1
			});
			if (e.id === void 0 || e.windowId === void 0) throw J("PreviewAutomationExecutionError", "Failed to create agent tab.");
			n = e, r = e.windowId;
		} else {
			let t = await chrome.windows.create({
				url: "about:blank",
				focused: !1,
				state: "normal",
				incognito: e.incognito,
				width: 1280,
				height: 860
			}), i = t?.tabs?.[0];
			if (!t?.id || !i?.id) throw J("PreviewAutomationExecutionError", e.incognito ? "Could not open a Private/Incognito agent window. Allow the extension in Private Windows." : "Could not open a browser window for the agent tab.");
			n = i, r = t.id;
		}
		let i = `ext:${n.id}:${crypto.randomUUID().slice(0, 8)}`, a = {
			externalTabId: i,
			chromeTabId: n.id,
			windowId: r,
			environmentId: e.environmentId,
			threadId: e.threadId,
			agentSessionId: e.agentSessionId,
			url: "about:blank",
			title: "New Tab",
			origin: null,
			paused: !1,
			...e.incognito ? { incognito: !0 } : {},
			visible: !0,
			allowedOrigins: []
		}, o = this.createRuntime(a);
		return o.autoAllowOrigins = e.autoAllowOrigins, this.tabsByExternalId.set(i, o), this.tabsByChromeId.set(n.id, o), await chrome.tabs.update(n.id, { muted: !0 }).catch(() => {}), await chrome.tabs.update(n.id, { autoDiscardable: !1 }).catch(() => {}), await this.syncTabGroupVisual(o), await v(n.id, !this.callbacks.getEnvPolicy(e.environmentId).loopbackShared), await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.environmentId), o;
	}
	isOriginAllowed(e, t) {
		if (e.autoAllowOrigins) return !0;
		let n = (e) => {
			try {
				let t = new URL(e);
				return `${t.protocol}//${t.hostname.replace(/^www\./i, "")}${t.port ? `:${t.port}` : ""}`;
			} catch {
				return e;
			}
		}, r = n(t);
		if (e.record.allowedOrigins.some((e) => e === t || n(e) === r)) return !0;
		let i = this.callbacks.getEnvPolicy(e.record.environmentId);
		for (let e of i.allowedOrigins) if (e === t || n(e) === r) return !0;
		return !1;
	}
	async requestOriginApproval(e, t, n) {
		let r = Array.from(this.approvals.values()).find((n) => n.environmentId === e.record.environmentId && n.chromeTabId === e.record.chromeTabId && n.origin === t), i = r?.approvalId ?? `apr:${crypto.randomUUID().slice(0, 10)}`;
		return r || (this.approvals.set(i, {
			approvalId: i,
			environmentId: e.record.environmentId,
			threadId: e.record.threadId,
			externalTabId: e.record.externalTabId,
			chromeTabId: e.record.chromeTabId,
			origin: t,
			url: n,
			requestedAt: (/* @__PURE__ */ new Date()).toISOString()
		}), this.callbacks.onStateChanged(e.record.environmentId)), await new Promise((t) => {
			let r = setTimeout(() => {
				e.pendingApprovalWaiters.delete(i), this.approvals.delete(i), this.callbacks.onStateChanged(e.record.environmentId), t(!1);
			}, 6e4);
			e.pendingApprovalWaiters.set(i, {
				url: n,
				resolve: (e) => {
					clearTimeout(r), t(e);
				}
			});
		});
	}
	async resolveOriginApproval(e, t, n) {
		let r = this.approvals.get(e);
		if (!r || n !== void 0 && r.environmentId !== n) return;
		this.approvals.delete(e);
		let i = this.tabsByChromeId.get(r.chromeTabId), a = t !== "deny";
		a && (t === "allow-always" && await this.callbacks.addAlwaysAllowedOrigin(r.environmentId, r.origin), i && !i.record.allowedOrigins.includes(r.origin) && (i.record = {
			...i.record,
			allowedOrigins: [...i.record.allowedOrigins, r.origin]
		}, await this.persistOwnedTabs()));
		let o = i?.pendingApprovalWaiters.get(e);
		o && i && (i.pendingApprovalWaiters.delete(e), o.resolve(a)), this.callbacks.onStateChanged(r.environmentId);
	}
	async resolveApproval(e, t) {
		await this.resolveOriginApproval(e, t);
	}
	async syncEnvFullAccess(e, t) {
		for (let n of this.tabsByExternalId.values()) n.record.environmentId === e && (t || (n.autoAllowOrigins = !1), await this.updateHud(n, {}).catch(() => {}));
		this.callbacks.onStateChanged(e);
	}
	async handleControl(e) {
		let t = Array.from(this.tabsByExternalId.values()).filter((t) => t.record.environmentId === e.environmentId && (e.tabId === void 0 || t.record.externalTabId === e.tabId) && (e.threadId === void 0 || t.record.threadId === e.threadId));
		for (let n of t) if (e.action === "show-window") await chrome.windows.update(n.record.windowId, { focused: !0 }).catch(() => {}), await chrome.tabs.update(n.record.chromeTabId, { active: !0 }).catch(() => {});
		else if (e.action === "take-control") n.record = {
			...n.record,
			paused: !0,
			lastAction: "You have control"
		}, n.generation++, n.refs.clear(), await this.updateHud(n, {
			mode: "paused",
			status: "Your turn",
			clearHighlight: !0
		}), await this.syncTabGroupVisual(n), await chrome.windows.update(n.record.windowId, { focused: !0 }).catch(() => {}), await chrome.tabs.update(n.record.chromeTabId, { active: !0 }).catch(() => {});
		else if (e.action === "resume") {
			if (n.record = {
				...n.record,
				paused: !1,
				handoffReason: null,
				lastAction: "T3 Agent"
			}, await this.updateHud(n, {
				mode: "active",
				status: "T3 Agent"
			}), await this.syncTabGroupVisual(n), n.handoffWaiter) {
				let e = n.handoffWaiter;
				n.handoffWaiter = null, e.resolve("user-hand-back");
			}
		} else e.action === "stop" && (n.record.handedOverByUser ? await this.releaseOwnedTab(n) : await this.closeOwnedTab(n));
		await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.environmentId);
	}
	async setScreencast(e) {
		let t = this.tabsByExternalId.get(e.tabId);
		if (!t || t.record.environmentId !== e.environmentId) return;
		if (t.screencastLeaseTimer &&= (clearTimeout(t.screencastLeaseTimer), null), !e.enabled) {
			this.stopScreencastTimers(t);
			return;
		}
		let n = t.screencastEnabled;
		t.screencastEnabled = !0;
		let r = Math.max(5e3, Math.min(e.leaseMs ?? Le, 12e4));
		if (t.screencastLeaseTimer = setTimeout(() => {
			this.stopScreencastTimers(t);
		}, r), n && t.screencastIntervalTimer) return;
		let i = async () => {
			if (t.screencastEnabled && !t.screencastInFlight && typeof chrome.tabs.captureVisibleTab == "function") {
				t.screencastInFlight = !0;
				try {
					let e = await chrome.tabs.get(t.record.chromeTabId).catch(() => null);
					if (!e?.active || e.windowId === void 0) return;
					let n = await chrome.tabs.captureVisibleTab(e.windowId, {
						format: "jpeg",
						quality: 60
					}).catch(() => null);
					if (!n || !t.screencastEnabled) return;
					let r = n.replace(/^data:image\/(?:jpeg|jpg|png);base64,/i, "");
					if (!r) return;
					let i = await this.getViewportMetrics(t), a = await He(r, "image/jpeg", Ie, i.width, i.height);
					this.callbacks.onFrame({
						environmentId: t.record.environmentId,
						threadId: t.record.threadId,
						tabId: t.record.externalTabId,
						dataBase64: a.dataBase64,
						width: a.width,
						height: a.height,
						viewportWidth: i.width,
						viewportHeight: i.height
					});
				} finally {
					t.screencastInFlight = !1;
				}
			}
		};
		i(), t.screencastIntervalTimer = setInterval(() => {
			i();
		}, Re);
	}
	async getViewportMetrics(e) {
		return await Y(e.record.chromeTabId, () => ({
			width: Math.max(1, Math.round(window.innerWidth || 1280)),
			height: Math.max(1, Math.round(window.innerHeight || 800))
		}), []).catch(() => void 0) ?? {
			width: 1280,
			height: 800
		};
	}
	resolveThreadTab(e, t, n, r = !0) {
		if (n) {
			let i = this.tabsByExternalId.get(n);
			return !i || i.record.environmentId !== e ? null : i.record.threadId === Pe ? (r && (i.record = {
				...i.record,
				threadId: t
			}, this.persistOwnedTabs(), this.callbacks.onStateChanged(e)), i) : i.record.threadId === t ? i : null;
		}
		let i = Array.from(this.tabsByExternalId.values()).filter((n) => n.record.environmentId === e && n.record.threadId === t);
		if (i.length === 1) return i[0];
		if (i.length > 1) throw J("PreviewAutomationExecutionError", `This thread owns ${i.length} external browser tabs (${i.map((e) => e.record.externalTabId).join(", ")}). Pass tabId explicitly.`);
		let a = Array.from(this.tabsByExternalId.values()).find((t) => t.record.environmentId === e && t.record.threadId === Pe && !t.record.paused);
		return a ? (r && (a.record = {
			...a.record,
			threadId: t
		}, this.persistOwnedTabs(), this.callbacks.onStateChanged(e)), a) : null;
	}
	async runOnTab(e, t, n) {
		let r = async () => {
			let r = this.callbacks.getEnvPolicy(e.record.environmentId);
			if (r.paused || e.record.paused) throw J("PreviewAutomationControlInterruptedError", e.record.handoffReason ? `Waiting for user handoff (${e.record.handoffReason}). Wait for the user to click Hand back.` : "Browser control is paused by the user. Resume from the extension or T3 Browser panel.", "humanControl");
			e.activeOps++;
			try {
				let i = await chrome.tabs.get(e.record.chromeTabId).catch(() => null);
				if (!i) throw J("PreviewAutomationTabNotFoundError", "The browser tab was closed.");
				let a = i.url ?? e.record.url ?? "about:blank";
				if (a !== e.record.url && (e.record = {
					...e.record,
					url: a,
					origin: h(a)?.origin ?? null,
					...i.title ? { title: i.title } : {}
				}), !n?.skipOriginCheck && a && a !== "about:blank") {
					let t = _(a, {
						blockedOrigins: this.callbacks.getBlockedOrigins(),
						loopbackShared: r.loopbackShared
					});
					if (t !== null) throw J("PreviewAutomationExecutionError", t);
					let n = h(a);
					if (n && !this.isOriginAllowed(e, n.origin) && !await this.requestOriginApproval(e, n.origin, a)) throw J("PreviewAutomationControlInterruptedError", `Access to ${n.origin} requires user approval.`, "humanControl");
				}
				return await t();
			} finally {
				e.activeOps = Math.max(0, e.activeOps - 1);
			}
		}, i = e.queue.then(r, r);
		return e.queue = i.then(() => void 0, () => void 0), i;
	}
	async buildStatus(e, t, n) {
		let r = Array.from(this.tabsByExternalId.values()).filter((n) => n.record.environmentId === e && n.record.threadId === t);
		if (!n) return {
			available: !0,
			visible: !1,
			tabId: null,
			url: null,
			title: null,
			loading: !1,
			tabs: r.map((e) => ({
				tabId: e.record.externalTabId,
				url: e.record.url,
				owner: e.record.paused ? "human" : "agent",
				ownedByCaller: !e.record.paused,
				visible: e.record.visible
			}))
		};
		let i = await chrome.tabs.get(n.record.chromeTabId).catch(() => null), a = await this.getViewportMetrics(n), o = i?.title ?? n.record.title ?? "", s = i?.url ?? n.record.url;
		return n.record = {
			...n.record,
			title: o,
			...s ? {
				url: s,
				origin: h(s)?.origin ?? n.record.origin
			} : {}
		}, {
			available: !0,
			visible: n.record.visible,
			tabId: n.record.externalTabId,
			url: n.record.url,
			title: o,
			loading: n.loading,
			control: {
				owner: n.record.paused ? "human" : "agent",
				ownedByCaller: !n.record.paused,
				generation: n.generation
			},
			viewport: {
				width: a.width,
				height: a.height
			},
			tabs: r.map((e) => ({
				tabId: e.record.externalTabId,
				url: e.record.url,
				owner: e.record.paused ? "human" : "agent",
				ownedByCaller: !e.record.paused,
				visible: e.record.visible
			}))
		};
	}
	async navigateTab(e, t) {
		let n = g(t);
		/^about:blank#/i.test(n) && (n = "about:blank");
		let r = this.callbacks.getEnvPolicy(e.record.environmentId), i = _(n, {
			blockedOrigins: this.callbacks.getBlockedOrigins(),
			loopbackShared: r.loopbackShared
		});
		if (i !== null) throw J("PreviewAutomationExecutionError", i);
		let a = h(n);
		if (a && !this.isOriginAllowed(e, a.origin) && !await this.requestOriginApproval(e, a.origin, n)) throw J("PreviewAutomationControlInterruptedError", `Navigation to ${a.origin} was denied or timed out waiting for user approval.`, "humanControl");
		let o = a ? new URL(a.origin).host : n.slice(0, 40);
		await this.updateHud(e, {
			mode: "active",
			status: `Opening ${o}…`,
			clearHighlight: !0
		}), e.loading = !0, e.navVersion++, e.generation++, e.refs.clear(), await Ve(e.record.chromeTabId, { url: n }), e.record = {
			...e.record,
			url: n,
			origin: a?.origin ?? null
		};
		let s = Date.now() + 6e3;
		for (; Date.now() < s;) {
			let t = await chrome.tabs.get(e.record.chromeTabId).catch(() => null), n = t?.status;
			if (t?.url && t.url !== "about:blank" && (e.record = {
				...e.record,
				url: t.url,
				origin: h(t.url)?.origin ?? e.record.origin,
				...t.title ? { title: t.title } : {}
			}), n === "complete") {
				e.loading = !1;
				break;
			}
			let r = await Y(e.record.chromeTabId, () => document.readyState, []).catch(() => void 0);
			if (r === "interactive" || r === "complete") {
				r === "complete" && (e.loading = !1);
				break;
			}
			await new Promise((e) => setTimeout(e, 120));
		}
		await new Promise((e) => setTimeout(e, 180)), await this.updateHud(e, {
			mode: "active",
			status: `Viewing ${o}`,
			scan: !0
		}), await this.persistOwnedTabs(), this.callbacks.onStateChanged(e.record.environmentId);
	}
	async captureTabPng(e) {
		if (typeof chrome.tabs.captureVisibleTab != "function") return null;
		let t = await chrome.tabs.get(e.record.chromeTabId).catch(() => null);
		if (!t || t.windowId === void 0) return null;
		let n = t.windowId, r, i = !1;
		if (!t.active) {
			r = (await chrome.tabs.query({ active: !0 }).catch(() => [])).find((t) => t.windowId === n && t.id !== void 0 && t.id !== e.record.chromeTabId)?.id;
			try {
				await chrome.tabs.update(e.record.chromeTabId, { active: !0 }), i = !0, await new Promise((e) => setTimeout(e, 110));
			} catch {
				return null;
			}
		}
		await this.setHudVisible(e, !1), await new Promise((e) => setTimeout(e, 35));
		try {
			if (!(await chrome.tabs.get(e.record.chromeTabId).catch(() => null))?.active) return null;
			let t = await Promise.race([chrome.tabs.captureVisibleTab(n, { format: "png" }).catch(() => null), new Promise((e) => setTimeout(() => e(null), 4e3))]);
			return t ? t.replace(/^data:image\/png;base64,/i, "") : null;
		} finally {
			await this.setHudVisible(e, !0), i && r !== void 0 && await chrome.tabs.update(r, { active: !0 }).catch(() => {});
		}
	}
	async takeSnapshot(e, t) {
		await this.updateHud(e, {
			mode: "active",
			status: "Reading page…",
			scan: !0
		});
		let n = `${this.refNamespace}-${(++this.snapshotCounter).toString(36)}`, r = await Y(e.record.chromeTabId, Ke, [n, Fe]).catch(() => void 0);
		if (e.refs.clear(), r) for (let t of r.refs) e.refs.set(t.refId, {
			role: t.role,
			name: t.name,
			navVersion: e.navVersion
		});
		let i = await chrome.tabs.get(e.record.chromeTabId).catch(() => null), a = r?.url || i?.url || e.record.url || "about:blank", o = r?.title || i?.title || e.record.title || "", s = Be(r?.visibleText ?? ""), c = Math.max(1, Math.round(r?.viewportWidth ?? 1280)), l = Math.max(1, Math.round(r?.viewportHeight ?? 800));
		e.record = {
			...e.record,
			url: a,
			title: o,
			origin: h(a)?.origin ?? e.record.origin
		};
		let u = {
			url: a,
			title: o,
			loading: e.loading,
			visibleText: s,
			accessibilityTree: (r?.lines ?? []).join("\n"),
			consoleEntries: [],
			networkEntries: [],
			actionTimeline: e.recentActions.slice(-20).map((e, t) => ({
				id: `act-${t}-${e.atMs}`,
				action: e.text,
				status: "succeeded",
				startedAt: new Date(e.atMs).toISOString(),
				completedAt: new Date(e.atMs).toISOString()
			}))
		};
		if (t.pixelsRequired === !1 && t.fullScreenshot !== !0) return {
			...u,
			screenshot: {
				width: c,
				height: l
			}
		};
		let d = await this.captureTabPng(e);
		if (!d) return {
			...u,
			screenshot: {
				width: c,
				height: l
			}
		};
		let f = await He(d, "image/png", Ie, c, l);
		return {
			...u,
			screenshot: {
				mimeType: "image/png",
				data: f.dataBase64,
				width: Math.max(1, Math.round(f.width)),
				height: Math.max(1, Math.round(f.height))
			},
			...t.fullScreenshot === !0 ? { fullScreenshot: {
				data: d,
				width: c,
				height: l
			} } : {}
		};
	}
	async resolveTargetPoint(e, t) {
		let n = t.locator?.trim(), r, i;
		if (typeof t.x != "number" || typeof t.y != "number") {
			if (n?.startsWith("aria-ref=")) {
				r = n.slice(9).trim();
				let t = e.refs.get(r);
				if (!t || t.navVersion !== e.navVersion) throw J("PreviewAutomationInvalidSelectorError", `Stale or unknown aria-ref '${r}'. Take a fresh preview_snapshot.`, { staleRef: !0 });
			} else if (i = t.selector?.trim() ?? n, !i) throw J("PreviewAutomationInvalidSelectorError", "Provide a locator, selector, or x/y coordinates.");
		}
		let a = await Y(e.record.chromeTabId, qe, [{
			...r ? { refId: r } : {},
			...i ? { cssSelector: i } : {},
			...typeof t.x == "number" ? { x: t.x } : {},
			...typeof t.y == "number" ? { y: t.y } : {}
		}]);
		if (!a || !a.found) throw J("PreviewAutomationInvalidSelectorError", a?.reason ?? "Target element could not be resolved.", a?.staleRef ? { staleRef: !0 } : void 0);
		let o = r ? e.refs.get(r) : void 0, s = o?.name || a.label || o?.role || "";
		return {
			x: a.x,
			y: a.y,
			rect: a.rect,
			label: s,
			viewportWidth: a.viewportWidth,
			viewportHeight: a.viewportHeight,
			...r ? { refId: r } : {},
			...i ? { cssSelector: i } : {}
		};
	}
	async inspectAuthFormState(e) {
		let t = e.record.url ?? "about:blank", n = e.record.title ?? "";
		return await Y(e.record.chromeTabId, $e, []).catch(() => void 0) ?? {
			url: t,
			title: n,
			hasPasswordField: !1,
			hasOtpField: !1,
			hasCredentialForm: !1,
			isAuthUrl: !1
		};
	}
	async focusCredentialFieldForAutofill(e) {
		return await Y(e.record.chromeTabId, et, []).catch(() => !1) === !0;
	}
	async handleRequest(e) {
		return this.executeRequest(e);
	}
	async executeRequest(e) {
		let { environmentId: t, request: n } = e;
		try {
			let e = n.operation;
			if (e === "status") {
				let e = this.resolveThreadTab(t, n.threadId, n.tabId, !1), r = await this.buildStatus(t, n.threadId, e);
				return {
					ok: !0,
					result: r,
					...typeof r.url == "string" ? { url: r.url } : {}
				};
			}
			if (e === "open") {
				let e = this.callbacks.getEnvPolicy(t);
				if (e.paused) throw J("PreviewAutomationControlInterruptedError", "Browser host is paused by the user.", "humanControl");
				let r = n.input.reuseExistingTab === !1 ? null : this.resolveThreadTab(t, n.threadId, n.tabId), i = e.allowAllOrigins && n.autoAllowOrigins === !0;
				r ||= await this.allocateTab({
					environmentId: t,
					threadId: n.threadId,
					agentSessionId: n.agentSessionId ?? null,
					incognito: e.incognito,
					autoAllowOrigins: i
				}), r.autoAllowOrigins = i;
				let a = typeof n.input.url == "string" ? n.input.url : void 0, o = await this.runOnTab(r, async () => (a && await this.navigateTab(r, a), this.buildStatus(t, n.threadId, r)), { skipOriginCheck: !!a });
				return {
					ok: !0,
					result: o,
					...typeof o.url == "string" ? { url: o.url } : {}
				};
			}
			let r = this.resolveThreadTab(t, n.threadId, n.tabId);
			if (!r) throw J("PreviewAutomationTabNotFoundError", "No owned external browser tab found for this thread. Call preview_open with browserHostId first.");
			let i = this.callbacks.getEnvPolicy(t);
			if (e === "close") {
				if (i.paused || r.record.paused) throw J("PreviewAutomationControlInterruptedError", "Cannot close tab while user has control. Wait for Hand back.", "humanControl");
				return r.record.handedOverByUser ? await this.releaseOwnedTab(r) : await this.closeOwnedTab(r), {
					ok: !0,
					result: {}
				};
			}
			return r.autoAllowOrigins = i.allowAllOrigins && n.autoAllowOrigins === !0, {
				ok: !0,
				result: await this.runOnTab(r, async () => {
					switch (e) {
						case "navigate": {
							let e = n.input.url;
							if (typeof e != "string") throw J("PreviewAutomationExecutionError", "External browser tabs require an explicit http(s) url.");
							return await this.navigateTab(r, e), this.buildStatus(t, n.threadId, r);
						}
						case "snapshot": return this.takeSnapshot(r, {
							...typeof n.input.pixelsRequired == "boolean" ? { pixelsRequired: n.input.pixelsRequired } : {},
							...typeof n.input.fullScreenshot == "boolean" ? { fullScreenshot: n.input.fullScreenshot } : {}
						});
						case "click":
						case "hover": {
							let i = await this.resolveTargetPoint(r, n.input), a = r.navVersion, o = i.label ? i.label.slice(0, 36) : void 0, s = e === "click" ? "Clicking" : "Hovering", c = o ? `${s} "${o}"` : `${s} target`;
							await this.updateHud(r, {
								mode: "active",
								status: c,
								cursor: {
									x: i.x,
									y: i.y,
									...o ? { label: o } : {}
								},
								highlight: i.rect
							}), await new Promise((e) => setTimeout(e, 220)), this.callbacks.onPointer({
								environmentId: t,
								threadId: n.threadId,
								tabId: r.record.externalTabId,
								phase: "move",
								x: i.x,
								y: i.y,
								viewportWidth: i.viewportWidth,
								viewportHeight: i.viewportHeight,
								...i.label ? { targetLabel: i.label } : {}
							});
							let l = n.input.button ?? "left", u = typeof n.input.clickCount == "number" ? n.input.clickCount : 1;
							if (e === "click") {
								if (r.navVersion !== a) throw J("PreviewAutomationControlInterruptedError", "Page navigated before click could be dispatched. Take a fresh snapshot.");
								await this.updateHud(r, {
									mode: "active",
									status: c,
									cursor: {
										x: i.x,
										y: i.y,
										...o ? { label: o } : {},
										click: !0
									},
									highlight: i.rect
								}), this.callbacks.onPointer({
									environmentId: t,
									threadId: n.threadId,
									tabId: r.record.externalTabId,
									phase: "click",
									x: i.x,
									y: i.y,
									viewportWidth: i.viewportWidth,
									viewportHeight: i.viewportHeight,
									...i.label ? { targetLabel: i.label } : {}
								});
							}
							return await Y(r.record.chromeTabId, Je, [{
								...i.refId ? { refId: i.refId } : {},
								...i.cssSelector ? { cssSelector: i.cssSelector } : {},
								x: i.x,
								y: i.y,
								kind: e,
								button: l,
								clickCount: u
							}]), e === "click" && (r.lastOpEndedMs = Date.now()), {};
						}
						case "type": {
							let e = String(n.input.text ?? ""), i = n.input.clear === !0, a, o, s, c;
							if (n.input.locator || n.input.selector || typeof n.input.x == "number" && typeof n.input.y == "number") {
								let e = await this.resolveTargetPoint(r, n.input);
								a = e.refId, o = e.cssSelector, s = e.x, c = e.y;
								let i = e.label ? e.label.slice(0, 32) : void 0;
								await this.updateHud(r, {
									mode: "active",
									status: i ? `Typing into "${i}"` : "Typing…",
									cursor: {
										x: e.x,
										y: e.y,
										...i ? { label: i } : {},
										click: !0
									},
									highlight: e.rect
								}), await new Promise((e) => setTimeout(e, 180)), this.callbacks.onPointer({
									environmentId: t,
									threadId: n.threadId,
									tabId: r.record.externalTabId,
									phase: "click",
									x: e.x,
									y: e.y,
									viewportWidth: e.viewportWidth,
									viewportHeight: e.viewportHeight,
									...e.label ? { targetLabel: e.label } : {}
								});
							} else await this.updateHud(r, {
								mode: "active",
								status: "Typing…"
							});
							return await Y(r.record.chromeTabId, Ye, [{
								...a ? { refId: a } : {},
								...o ? { cssSelector: o } : {},
								...s === void 0 ? {} : { x: s },
								...c === void 0 ? {} : { y: c },
								text: e,
								clear: i
							}]), {};
						}
						case "press": {
							let e = String(n.input.key ?? ""), t = Array.isArray(n.input.modifiers) ? n.input.modifiers : [], i = this.platformOs === "mac", a = !1, o = !1, s = !1, c = !1;
							for (let e of t) {
								let t = e === "ControlOrMeta" ? i ? "Meta" : "Control" : e;
								t === "Alt" && (a = !0), t === "Control" && (o = !0), t === "Meta" && (s = !0), t === "Shift" && (c = !0);
							}
							return await this.updateHud(r, {
								mode: "active",
								status: `Pressing ${e}`
							}), await Y(r.record.chromeTabId, Xe, [{
								key: e,
								altKey: a,
								ctrlKey: o,
								metaKey: s,
								shiftKey: c
							}]), r.lastOpEndedMs = Date.now(), {};
						}
						case "scroll": {
							let e = typeof n.input.deltaX == "number" ? n.input.deltaX : 0, t = typeof n.input.deltaY == "number" ? n.input.deltaY : 0, i = await this.getViewportMetrics(r), a = n.input.locator || n.input.selector ? await this.resolveTargetPoint(r, n.input) : {
								x: i.width / 2,
								y: i.height / 2
							}, o = t > 0 ? "Scrolling down" : t < 0 ? "Scrolling up" : "Scrolling";
							return await this.updateHud(r, {
								mode: "active",
								status: o,
								clearHighlight: !0,
								cursor: {
									x: a.x,
									y: a.y,
									label: o
								}
							}), await Y(r.record.chromeTabId, Ze, [
								a.x,
								a.y,
								e,
								t
							]), {};
						}
						case "select": {
							let e = Array.isArray(n.input.values) ? n.input.values : [], t = await this.resolveTargetPoint(r, n.input);
							await this.updateHud(r, {
								mode: "active",
								status: t.label ? `Selecting "${t.label.slice(0, 32)}"` : "Selecting…",
								highlight: t.rect
							});
							let i = await Y(r.record.chromeTabId, Qe, [{
								...t.refId ? { refId: t.refId } : {},
								...t.cssSelector ? { cssSelector: t.cssSelector } : {},
								wanted: e
							}]);
							if (!i || !i.ok) throw J("PreviewAutomationExecutionError", i?.error ?? "Could not select option on target element.");
							return { selected: i.selected };
						}
						case "evaluate": {
							await this.updateHud(r, {
								mode: "active",
								status: "Inspecting page…"
							});
							let e = String(n.input.expression ?? ""), t = async (t) => Y(r.record.chromeTabId, async (e) => {
								try {
									let t = Object.getPrototypeOf(async function() {}).constructor, n;
									try {
										n = new t(`return (${e});`);
									} catch {
										n = new t(e);
									}
									let r = await n();
									return {
										ok: !0,
										value: r === void 0 ? null : r
									};
								} catch (e) {
									return {
										ok: !1,
										error: e instanceof Error ? e.message : String(e)
									};
								}
							}, [e], t), i;
							try {
								i = await t("MAIN");
							} catch {
								i = await t(void 0);
							}
							if (!i) throw J("PreviewAutomationExecutionError", "JavaScript evaluation failed on this page.");
							if (!i.ok) throw J("PreviewAutomationExecutionError", i.error);
							if ((JSON.stringify(i.value ?? null) ?? "null").length > 64e3) throw J("PreviewAutomationResultTooLargeError", "Evaluation result exceeded 64 KB limit.", { maximumBytes: 64e3 });
							return r.lastOpEndedMs = Date.now(), i.value ?? null;
						}
						case "waitFor": {
							let e = Date.now() + Math.min(n.timeoutMs, 3e4), t = typeof n.input.text == "string" ? n.input.text : null, i = typeof n.input.selector == "string" ? n.input.selector : typeof n.input.locator == "string" && !n.input.locator.startsWith("aria-ref=") ? n.input.locator : null, a = typeof n.input.urlIncludes == "string" ? n.input.urlIncludes : typeof n.input.url == "string" ? n.input.url : null;
							for (; Date.now() < e;) {
								if (await Y(r.record.chromeTabId, (e, t, n) => {
									let r = e === null || (document.body?.innerText || "").includes(e), i = !0;
									if (t !== null) try {
										i = document.querySelector(t) !== null;
									} catch {
										i = !1;
									}
									let a = n === null || location.href.includes(n);
									return r && i && a;
								}, [
									t,
									i,
									a
								]).catch(() => !1) === !0) return {};
								await new Promise((e) => setTimeout(e, 150));
							}
							throw J("PreviewAutomationTimeoutError", "waitFor condition timed out.", { timeoutMs: n.timeoutMs });
						}
						case "setColorScheme": {
							let e = String(n.input.colorScheme ?? "system");
							return await Y(r.record.chromeTabId, (e) => {
								document.documentElement && (document.documentElement.style.colorScheme = e === "system" ? "" : e);
							}, [e]).catch(() => {}), { colorScheme: e };
						}
						case "dialog": return {
							handled: !1,
							accept: n.input.accept !== !1
						};
						case "handoff": {
							let e = typeof n.input.reason == "string" && n.input.reason.trim().length > 0 ? n.input.reason.trim().slice(0, 400) : "Complete the step in your browser; the agent will resume automatically once signed in.", t = await this.inspectAuthFormState(r);
							r.record = {
								...r.record,
								paused: !0,
								handoffReason: e,
								lastAction: `Needs you: ${e.slice(0, 48)}`
							}, r.generation++, r.refs.clear(), await this.updateHud(r, {
								mode: "paused",
								status: "Your turn",
								clearHighlight: !0
							}), await this.syncTabGroupVisual(r), await chrome.windows.update(r.record.windowId, { focused: !0 }).catch(() => {}), await chrome.tabs.update(r.record.chromeTabId, { active: !0 }).catch(() => {}), await this.persistOwnedTabs(), this.callbacks.onStateChanged(r.record.environmentId), await new Promise((e) => setTimeout(e, 150)), r.record.paused && await this.focusCredentialFieldForAutofill(r).catch(() => {});
							let i = Math.max(15e3, n.timeoutMs - 5e3), a = await new Promise((e) => {
								let n = !1, a = t.url, o = t.hasPasswordField, s = t.hasOtpField, c = null, l = !1, u = (t) => {
									n || (n = !0, clearInterval(f), clearTimeout(d), r.handoffWaiter?.resolve === u && (r.handoffWaiter = null), e(t));
								};
								r.handoffWaiter && r.handoffWaiter.resolve("cancelled"), r.handoffWaiter = { resolve: u };
								let d = setTimeout(() => u("timeout"), i), f = setInterval(() => {
									n || l || (r.record.paused ? r.loading ? c = null : (l = !0, this.inspectAuthFormState(r).then(async (e) => {
										!n && r.record.paused && (e.hasCredentialForm && (e.url !== a || e.hasPasswordField && !o || e.hasOtpField && !s) ? (a = e.url, o = e.hasPasswordField, s = e.hasOtpField, c = null, await this.focusCredentialFieldForAutofill(r).catch(() => {})) : !e.hasPasswordField && !e.hasOtpField && !e.isAuthUrl && (e.url !== t.url || t.hasCredentialForm && !e.hasCredentialForm) ? (c ??= Date.now(), Date.now() - c >= 1200 && u("auto-login-detected")) : c = null);
									}).catch(() => {}).finally(() => {
										l = !1;
									})) : u("user-hand-back"));
								}, 600);
							});
							if (a === "cancelled") throw J("PreviewAutomationControlInterruptedError", "Tab was closed or taken back during handoff.", "humanControl");
							if (a === "auto-login-detected") {
								let e = h((await this.inspectAuthFormState(r)).url || r.record.url || "")?.origin;
								r.record = {
									...r.record,
									paused: !1,
									handoffReason: null,
									lastAction: "Signed in, resuming",
									...e && !r.record.allowedOrigins.includes(e) ? { allowedOrigins: [...r.record.allowedOrigins, e] } : {}
								}, r.generation++, r.refs.clear(), await this.updateHud(r, {
									mode: "active",
									status: "Signed in, resuming…"
								}), await this.syncTabGroupVisual(r), await this.persistOwnedTabs(), this.callbacks.onStateChanged(r.record.environmentId);
							}
							let o = a === "user-hand-back" || a === "auto-login-detected", s = o ? await this.inspectAuthFormState(r) : null;
							return {
								handedOff: !0,
								resumed: o,
								resumedBy: a,
								tabId: r.record.externalTabId,
								url: s?.url ?? r.record.url,
								title: s?.title ?? r.record.title,
								reason: e
							};
						}
						default: throw J("PreviewAutomationUnsupportedClientError", `Operation '${e}' is not supported by this browser extension host.`);
					}
				}, { skipOriginCheck: e === "navigate" || e === "dialog" || e === "handoff" }),
				...r.record.url ? { url: r.record.url } : {}
			};
		} catch (e) {
			return typeof e == "object" && e && "_tag" in e && "message" in e && typeof e._tag == "string" && typeof e.message == "string" ? {
				ok: !1,
				error: e
			} : {
				ok: !1,
				error: J("PreviewAutomationExecutionError", e instanceof Error ? e.message : String(e))
			};
		}
	}
}, nt = "t3_connect_account_v1", rt = "https://relay.t3.codes", it = "pk_live_Y2xlcmsudDMuY29kZXMk", at = "hzxSgY2cH10sDU2r", ot = "openid profile offline_access", st = null, ct = null, lt = null, ut = null, dt = null, ft = !1, pt, mt = () => rt.replace(/\/+$/g, ""), ht = () => {
	let e = it;
	try {
		let t = e.replace(/^pk_(?:live|test)_/, ""), n = atob(t).replace(/\$$/, "").trim();
		if (n.length > 0) return `https://${n}`;
	} catch {}
	return "https://clerk.t3.codes";
}, gt = () => at, _t = (e) => {
	if (typeof e != "string") return;
	let t = e.trim().split(/\s+/).filter((e) => e.length > 0 && !e.includes("@"));
	if (t.length !== 0) return t.length === 1 ? t[0].slice(0, 2).toUpperCase() : `${t[0][0] ?? ""}${t[t.length - 1][0] ?? ""}`.toUpperCase();
}, vt = (e) => {
	if (typeof e != "string") return;
	let t = e.trim();
	return /^https:\/\/[^\s]+$/i.test(t) ? t : void 0;
}, yt = (e) => {
	if (!e) return {};
	try {
		let t = e.split(".")[1];
		if (!t) return {};
		let n = t.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(t.length / 4) * 4, "="), r = JSON.parse(atob(n)), i = vt(r.picture ?? r.image_url), a = _t(r.name ?? r.given_name ?? r.preferred_username);
		return {
			...i ? { avatarUrl: i } : {},
			...a ? { initials: a } : {}
		};
	} catch {
		return {};
	}
}, bt = async (e) => {
	try {
		let t = await fetch(`${ht()}/oauth/userinfo`, {
			headers: { Authorization: `Bearer ${e}` },
			credentials: "omit",
			cache: "no-store"
		});
		if (t.status === 401) return { unauthorized: !0 };
		if (!t.ok) return {};
		let n = await t.json(), r = vt(n.picture ?? n.image_url ?? n.avatar_url ?? n.profile_image_url), i = typeof n.given_name == "string" || typeof n.family_name == "string" ? `${typeof n.given_name == "string" ? n.given_name : ""} ${typeof n.family_name == "string" ? n.family_name : ""}`.trim() : void 0, a = _t(n.name ?? i ?? n.preferred_username);
		return {
			...r ? { avatarUrl: r } : {},
			...a ? { initials: a } : {}
		};
	} catch {
		return {};
	}
}, xt = async (e) => {
	let t = await wt();
	if (!t) return;
	let n = vt(e.avatarUrl) ?? t.avatarUrl, r = typeof e.initials == "string" && e.initials.trim().length > 0 && !e.initials.includes("@") ? e.initials.trim().slice(0, 2).toUpperCase() : t.initials;
	(n !== t.avatarUrl || r !== t.initials) && await Tt({
		...t,
		...n ? { avatarUrl: n } : {},
		...r ? { initials: r } : {}
	});
}, St = null, Ct = 6e4, wt = async () => {
	let e = (await chrome.storage.local.get(nt))[nt];
	if (!e?.accessToken) return null;
	let t = vt(e.avatarUrl);
	return {
		accessToken: e.accessToken,
		...e.refreshToken ? { refreshToken: e.refreshToken } : {},
		expiresAtMs: typeof e.expiresAtMs == "number" ? e.expiresAtMs : 0,
		...t ? { avatarUrl: t } : {},
		...typeof e.initials == "string" && e.initials.length > 0 && !e.initials.includes("@") ? { initials: e.initials.slice(0, 2).toUpperCase() } : {},
		...typeof e.profileAttemptedAtMs == "number" ? { profileAttemptedAtMs: e.profileAttemptedAtMs } : {}
	};
}, Tt = async (e) => {
	e === null ? (await chrome.storage.local.remove(nt), lt = null) : await chrome.storage.local.set({ [nt]: e });
}, Et = async () => {
	let e = await wt();
	if (e !== null && !e.avatarUrl && Date.now() - (e.profileAttemptedAtMs ?? 0) > Ct && e) {
		if (!St) {
			let t = e;
			St = (async () => {
				try {
					let e = await Dt(t).catch(() => t), n = await bt(e.accessToken);
					n.unauthorized && e.refreshToken && (e = await Dt(e, !0).catch(() => e), n = await bt(e.accessToken));
					let r = {
						...e,
						...n.avatarUrl ? { avatarUrl: n.avatarUrl } : {},
						...n.initials ? { initials: n.initials } : {},
						profileAttemptedAtMs: Date.now()
					};
					return await Tt(r), r;
				} finally {
					St = null;
				}
			})();
		}
		let t = await Promise.race([St.catch(() => null), new Promise((e) => setTimeout(() => e(null), 1500))]);
		t && (e = t);
	}
	return {
		signedIn: e !== null,
		relayUrl: mt(),
		oauthConfigured: gt().length > 0,
		syncing: ft,
		...e?.avatarUrl ? { avatarUrl: e.avatarUrl } : {},
		...e?.initials ? { initials: e.initials } : {},
		...st ? { deviceFlow: {
			userCode: st.userCode,
			verificationUri: st.verificationUriComplete ?? st.verificationUri,
			expiresAtMs: st.expiresAtMs
		} } : {},
		...pt ? { lastError: pt } : {}
	};
}, Dt = async (e, t = !1) => {
	if (!t && Date.now() < e.expiresAtMs - 9e4) return e;
	if (ut) return ut;
	let n = (async () => {
		let n = await wt() ?? e;
		if (!t && Date.now() < n.expiresAtMs - 9e4) return n;
		if (!n.refreshToken) throw Error("T3 Connect session expired. Sign in again.");
		let r = gt();
		if (!r) throw Error("T3 Connect OAuth client is not configured in this build.");
		let i = `${ht()}/oauth/token`, a = await fetch(i, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({
				grant_type: "refresh_token",
				refresh_token: n.refreshToken,
				client_id: r
			}).toString(),
			credentials: "omit"
		});
		if (!a.ok) {
			let e = await a.text().catch(() => "");
			throw Error(`T3 Connect token refresh failed (${a.status}): ${e.slice(0, 120)}`);
		}
		let o = await a.json();
		if (!o.access_token) throw Error("T3 Connect token refresh returned an empty access token.");
		let s = yt(o.id_token), c = s.avatarUrl ?? n.avatarUrl, l = s.initials ?? n.initials, u = {
			accessToken: o.access_token,
			refreshToken: o.refresh_token ?? n.refreshToken,
			expiresAtMs: Date.now() + Math.max(60, o.expires_in ?? 3e3) * 1e3,
			...c ? { avatarUrl: c } : {},
			...l ? { initials: l } : {},
			...n.profileAttemptedAtMs === void 0 ? {} : { profileAttemptedAtMs: n.profileAttemptedAtMs }
		};
		return await Tt(u), u;
	})();
	ut = n;
	try {
		return await n;
	} finally {
		ut === n && (ut = null);
	}
}, Ot = async (e) => {
	if (lt && Date.now() < lt.expiresAtMs - 6e4) return lt.accessToken;
	if (dt) return dt;
	let t = (async () => {
		let t = mt(), n = `${t}/v1/client/dpop-token`, r = await d({
			method: "POST",
			url: n
		}), i = await fetch(n, {
			method: "POST",
			headers: {
				"Content-Type": "application/x-www-form-urlencoded",
				DPoP: r
			},
			body: new URLSearchParams({
				grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
				subject_token: e,
				subject_token_type: "urn:ietf:params:oauth:token-type:jwt",
				requested_token_type: "urn:ietf:params:oauth:token-type:access_token",
				resource: t,
				scope: "environment:connect environment:status",
				client_id: "t3-web"
			}).toString(),
			credentials: "omit"
		});
		if (!i.ok) {
			let e = await i.text().catch(() => "");
			throw Error(`T3 Connect relay exchange failed (${i.status}): ${e.slice(0, 120)}`);
		}
		let a = await i.json();
		if (!a.access_token) throw Error("Relay returned an empty DPoP token.");
		return lt = {
			accessToken: a.access_token,
			expiresAtMs: Date.now() + Math.max(60, a.expires_in ?? 1200) * 1e3
		}, a.access_token;
	})();
	dt = t;
	try {
		return await t;
	} finally {
		dt === t && (dt = null);
	}
}, kt = async (e, t, n) => {
	let r = await wt();
	if (!r) throw Error("Not signed in to T3 Connect.");
	let i = await Ot((await Dt(r)).accessToken), a = `${mt()}/v1/environments/${encodeURIComponent(e)}/connect`, o = await d({
		method: "POST",
		url: a,
		accessToken: i
	}), s = await l(), c = await fetch(a, {
		method: "POST",
		headers: {
			Authorization: `DPoP ${i}`,
			DPoP: o,
			"Content-Type": "application/json"
		},
		body: JSON.stringify({
			deviceId: t.clientId,
			clientProofKeyThumbprint: s
		}),
		credentials: "omit"
	});
	if (!c.ok) {
		let t = await c.text().catch(() => "");
		throw Error(`Could not reach ${n ?? e} (${c.status}): ${t.slice(0, 120)}`);
	}
	let u = await c.json(), f = new URL(u.endpoint.httpBaseUrl).origin, m = await j(f, u.environmentId || e, f.startsWith("https:")), h = await ne(), g = `${m.route}/oauth/token`, _ = await d({
		method: "POST",
		url: g
	}), v = await fetch(g, {
		method: "POST",
		headers: {
			"Content-Type": "application/x-www-form-urlencoded",
			DPoP: _
		},
		body: new URLSearchParams({
			grant_type: "urn:ietf:params:oauth:grant-type:token-exchange",
			subject_token: u.credential,
			subject_token_type: "urn:t3:params:oauth:token-type:environment-bootstrap",
			requested_token_type: "urn:ietf:params:oauth:token-type:access_token",
			scope: y,
			client_label: t.deviceLabel,
			client_device_type: "desktop",
			client_os: h
		}).toString(),
		credentials: "omit"
	});
	if (!v.ok) {
		let e = await v.text().catch(() => "");
		throw v.status === 400 && /invalid_scope|scope/i.test(e) ? Error("Server update required for browser extension.") : Error(`Environment auth failed (${v.status}): ${e.slice(0, 120)}`);
	}
	let b = await v.json(), ee = await T(), x = ee.find((t) => t.environmentId === e), S = new URL(f), te = {
		environmentId: e,
		label: n ?? x?.label ?? S.host,
		routes: D([...x?.routes ?? [], f]),
		activeRoute: f,
		requireHttps: S.protocol === "https:",
		loopbackShared: x?.loopbackShared ?? p(S.hostname),
		accessToken: b.access_token,
		tokenType: b.token_type,
		expiresAtMs: Date.now() + Math.max(60, b.expires_in) * 1e3,
		enabled: x?.enabled ?? !0,
		allowedOrigins: x?.allowedOrigins ?? [],
		allowAllOrigins: x?.allowAllOrigins ?? !0,
		needsRepair: !1,
		source: "connect"
	};
	return await E([...ee.filter((e) => e.environmentId !== te.environmentId), te]), te;
}, At = async (e, t) => {
	let n = await wt();
	if (n) {
		ft = !0, pt = void 0;
		try {
			let r = await Dt(n);
			if (!r.avatarUrl) {
				let e = await bt(r.accessToken);
				(e.avatarUrl || e.initials) && (r = {
					...r,
					...e.avatarUrl ? { avatarUrl: e.avatarUrl } : {},
					...e.initials ? { initials: e.initials } : {},
					profileAttemptedAtMs: Date.now()
				}, await Tt(r));
			}
			let i = `${mt()}/v1/environments`, a = await fetch(i, {
				method: "GET",
				headers: { Authorization: `Bearer ${r.accessToken}` },
				credentials: "omit"
			});
			if (!a.ok) throw Error(`Could not list T3 Connect environments (${a.status}).`);
			let o = await a.json(), s = Array.isArray(o.environments) ? o.environments : [];
			for (let t of s) try {
				await kt(t.environmentId, e, t.label);
			} catch {
				let e = await T();
				if (!e.some((e) => e.environmentId === t.environmentId) && t.endpoint?.httpBaseUrl) {
					let n = new URL(t.endpoint.httpBaseUrl).origin;
					await E([...e, {
						environmentId: t.environmentId,
						label: t.label,
						routes: [n],
						activeRoute: n,
						requireHttps: n.startsWith("https:"),
						loopbackShared: !1,
						accessToken: "",
						tokenType: "DPoP",
						expiresAtMs: 0,
						enabled: !0,
						allowedOrigins: [],
						source: "connect"
					}]);
				}
			}
			t && await t();
		} catch (e) {
			pt = e instanceof Error ? e.message : String(e);
		} finally {
			ft = !1;
		}
	}
}, jt = async (e) => {
	let t = e.originWindowId ?? e.authWindowId;
	if (e.originTabId !== void 0 && e.originTabId !== e.authTabId && await chrome.tabs.update(e.originTabId, { active: !0 }).catch(() => {}), e.authTabId !== void 0 && await chrome.tabs.remove(e.authTabId).catch(() => {}), t !== void 0 && await chrome.windows.update(t, { focused: !0 }).catch(() => {}), await new Promise((e) => setTimeout(e, 180)), typeof chrome.action.openPopup == "function") try {
		await chrome.action.openPopup(t === void 0 ? void 0 : { windowId: t });
	} catch {
		await chrome.action.openPopup().catch(() => {});
	}
}, Mt = async (e, t) => {
	let n = gt();
	if (pt = void 0, !n) return await chrome.tabs.create({ url: "https://app.t3.codes" }), { openedHostedApp: !0 };
	ct?.abort();
	let r = ht(), i = await fetch(`${r}/oauth/device_authorization`, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({
			client_id: n,
			scope: ot
		}).toString(),
		credentials: "omit"
	});
	if (!i.ok) {
		let e = await i.text().catch(() => "");
		throw Error(`Could not start T3 Connect sign-in (${i.status}): ${e.slice(0, 120)}`);
	}
	let a = await i.json(), o = {
		deviceCode: a.device_code,
		userCode: a.user_code,
		verificationUri: a.verification_uri,
		...a.verification_uri_complete ? { verificationUriComplete: a.verification_uri_complete } : {},
		expiresAtMs: Date.now() + Math.max(120, a.expires_in ?? 600) * 1e3,
		intervalMs: Math.max(3, a.interval ?? 5) * 1e3
	}, [s] = await chrome.tabs.query({
		active: !0,
		lastFocusedWindow: !0
	}).catch(() => []), c = s?.id, l = s?.windowId;
	st = o;
	let u = await chrome.tabs.create({ url: o.verificationUriComplete ?? o.verificationUri }), d = u.id, f = u.windowId, p = new AbortController();
	return ct = p, (async () => {
		let i = o.intervalMs;
		for (; !p.signal.aborted && Date.now() < o.expiresAtMs;) {
			if (await new Promise((e) => setTimeout(e, i)), p.signal.aborted) return;
			try {
				let a = await fetch(`${r}/oauth/token`, {
					method: "POST",
					headers: { "Content-Type": "application/x-www-form-urlencoded" },
					body: new URLSearchParams({
						grant_type: "urn:ietf:params:oauth:grant-type:device_code",
						device_code: o.deviceCode,
						client_id: n
					}).toString(),
					credentials: "omit"
				}), s = await a.json().catch(() => ({}));
				if (a.ok && s.access_token) {
					st = null;
					let n = yt(s.id_token), r = n.avatarUrl && n.initials ? n : {
						...n,
						...await bt(s.access_token)
					};
					await Tt({
						accessToken: s.access_token,
						...s.refresh_token ? { refreshToken: s.refresh_token } : {},
						expiresAtMs: Date.now() + Math.max(60, s.expires_in ?? 3e3) * 1e3,
						...r.avatarUrl ? { avatarUrl: r.avatarUrl } : {},
						...r.initials ? { initials: r.initials } : {},
						profileAttemptedAtMs: Date.now()
					}), await At(e, t), await jt({
						...c === void 0 ? {} : { originTabId: c },
						...l === void 0 ? {} : { originWindowId: l },
						...d === void 0 ? {} : { authTabId: d },
						...f === void 0 ? {} : { authWindowId: f }
					});
					return;
				}
				if (s.error === "authorization_pending") continue;
				if (s.error === "slow_down") {
					i += 3e3;
					continue;
				}
				pt = s.error_description ?? s.error ?? "Sign-in was cancelled.", st = null;
				return;
			} catch (e) {
				pt = e instanceof Error ? e.message : String(e);
			}
		}
		st === o && (st = null, pt = "T3 Connect sign-in timed out.");
	})(), { openedHostedApp: !1 };
}, Nt = async () => {
	ct?.abort(), ct = null, st = null, pt = void 0, await Tt(null), await E((await T()).filter((e) => e.source !== "connect"));
}, Pt = 1e4, Ft = "t3-browser-host-watchdog", X = null, It = "unknown", Lt = null, Z = /* @__PURE__ */ new Map(), Rt = typeof chrome.debugger?.attach == "function" && typeof chrome.debugger?.onEvent?.addListener == "function", zt = async () => {
	let e = globalThis.browser;
	if (typeof e?.runtime?.getBrowserInfo == "function") try {
		let t = (await e.runtime.getBrowserInfo())?.name?.trim();
		if (t) return /zen/i.test(t) ? "Zen" : /firefox/i.test(t) ? "Firefox" : t;
	} catch {}
	let t = navigator.userAgent;
	return /\bZen\//i.test(t) ? "Zen" : /\bFirefox\//i.test(t) || /\bFxiOS\//i.test(t) ? "Firefox" : /\bSafari\//i.test(t) && !/\b(Chrome|Chromium|CriOS|Edg|OPR|Vivaldi)\//i.test(t) ? "Safari" : null;
}, Bt = async () => {
	let e = await C(), t = await zt();
	return !t || e.browserName === t ? e : w({
		browserName: t,
		.../^(Chromium|Chrome)\b/.test(e.deviceLabel) ? { deviceLabel: e.deviceLabel.replace(/^(Chromium|Chrome)\b/, t) } : {}
	});
}, Vt = (e) => typeof e == "string" && (e.startsWith("chrome-extension://") || e.startsWith("moz-extension://") || e.startsWith("safari-web-extension://")), Ht = () => {
	let e = /* @__PURE__ */ new Set(["https://app.t3.codes"]);
	for (let t of Z.values()) for (let n of t.env.routes) try {
		e.add(new URL(n).origin);
	} catch {}
	return e;
}, Ut = (e, t) => {
	if (e && e.readyState === WebSocket.OPEN) try {
		e.send(JSON.stringify(t));
	} catch {}
}, Wt = () => {
	let e = Q.listTabs().length, t = Q.listPendingApprovals().length, n = Array.from(Z.values()).some((e) => e.state === "connected");
	t > 0 ? (chrome.action.setBadgeText({ text: `!${t}` }), chrome.action.setBadgeBackgroundColor({ color: "#f59e0b" })) : X?.paused ? (chrome.action.setBadgeText({ text: "II" }), chrome.action.setBadgeBackgroundColor({ color: "#71717a" })) : e > 0 ? (chrome.action.setBadgeText({ text: String(e) }), chrome.action.setBadgeBackgroundColor({ color: "#2563eb" })) : n ? (chrome.action.setBadgeText({ text: "ON" }), chrome.action.setBadgeBackgroundColor({ color: "#16a34a" })) : chrome.action.setBadgeText({ text: "" });
}, Gt = (e) => {
	let t = Z.get(e);
	if (!t?.ws || t.ws.readyState !== WebSocket.OPEN) return;
	let n = Q.listTabs(e).map((e) => ({
		tabId: e.externalTabId,
		threadId: e.threadId,
		url: e.url,
		title: e.title,
		origin: e.origin,
		active: e.visible,
		visible: e.visible,
		paused: e.paused,
		...e.incognito ? { incognito: !0 } : {},
		...e.handoffReason ? { handoffReason: e.handoffReason } : {}
	})), r = Q.listPendingApprovals(e).map((e) => ({
		approvalId: e.approvalId,
		threadId: e.threadId,
		tabId: e.externalTabId,
		origin: e.origin,
		url: e.url,
		requestedAt: e.requestedAt
	}));
	Ut(t.ws, {
		type: "state",
		paused: X?.paused ?? !1,
		incognito: X?.incognito ?? !1,
		tabs: n,
		pendingApprovals: r
	}), Wt();
}, Kt = {
	getBlockedOrigins: Ht,
	getEnvPolicy: (e) => {
		let t = Z.get(e);
		return {
			envLabel: t?.env.label ?? "T3 Code",
			loopbackShared: t?.env.loopbackShared ?? !1,
			allowedOrigins: new Set(t?.env.allowedOrigins ?? []),
			allowAllOrigins: t?.env.allowAllOrigins !== !1,
			paused: X?.paused ?? !1,
			incognito: X?.incognito ?? !1
		};
	},
	addAlwaysAllowedOrigin: async (e, t) => {
		let n = Z.get(e);
		if (!n || n.env.allowedOrigins.includes(t)) return;
		let r = {
			...n.env,
			allowedOrigins: [...n.env.allowedOrigins, t]
		};
		n.env = r, await E((await T()).map((t) => t.environmentId === e ? r : t));
	},
	onStateChanged: (e) => {
		Gt(e);
	},
	onPointer: (e) => {
		Ut(Z.get(e.environmentId)?.ws ?? null, {
			type: "pointer",
			threadId: e.threadId,
			tabId: e.tabId,
			phase: e.phase,
			x: e.x,
			y: e.y,
			viewportWidth: e.viewportWidth,
			viewportHeight: e.viewportHeight,
			...e.targetLabel ? { targetLabel: e.targetLabel } : {}
		});
	},
	onFrame: (e) => {
		Ut(Z.get(e.environmentId)?.ws ?? null, {
			type: "frame",
			threadId: e.threadId,
			tabId: e.tabId,
			dataBase64: e.dataBase64,
			width: e.width,
			height: e.height,
			viewportWidth: e.viewportWidth,
			viewportHeight: e.viewportHeight,
			...e.stale === void 0 ? {} : { stale: e.stale }
		});
	},
	onAnnotation: (e) => {
		Ut(Z.get(e.environmentId)?.ws ?? null, {
			type: "annotation",
			threadId: e.threadId,
			tabId: e.tabId,
			annotation: e.annotation,
			submission: e.submission
		});
	},
	onProfilePausedByUser: () => {
		w({ paused: !0 }).then((e) => {
			X = e;
			for (let e of Z.keys()) Gt(e);
		});
	}
}, Q = Rt ? new Me(Kt) : new tt(Kt), qt = (e) => {
	if (e.heartbeatTimer &&= (clearInterval(e.heartbeatTimer), null), e.ws) {
		let t = e.ws;
		e.ws = null;
		try {
			t.close();
		} catch {}
	}
}, Jt = (e) => {
	if (!e.env.enabled || e.retryTimer) return;
	let t = Math.round(e.retryDelayMs * (.8 + Math.random() * .4));
	e.retryDelayMs = Math.min(e.retryDelayMs * 2, 3e4), e.retryTimer = setTimeout(() => {
		e.retryTimer = null, Xt(e);
	}, t);
}, Yt = async (e, t) => {
	await E((await T()).map((n) => n.environmentId === e ? {
		...n,
		...t
	} : n));
}, Xt = async (e) => {
	if (!e.env.enabled || e.env.needsRepair) return;
	if (e.connectPromise) return e.connectPromise;
	if (e.ws && (e.ws.readyState === WebSocket.OPEN || e.ws.readyState === WebSocket.CONNECTING)) return;
	let t = (async () => {
		e.retryTimer &&= (clearTimeout(e.retryTimer), null), qt(e), e.state = "connecting", delete e.lastError, Wt();
		try {
			let t = X ??= await Bt();
			e.env.source === "connect" && (!e.env.accessToken || Date.now() > e.env.expiresAtMs - 6e5) && (e.env = await kt(e.env.environmentId, t, e.env.label));
			let n = await M(e.env), { wsUrl: r, env: i } = await I(e.env, n.route);
			e.env = {
				...i,
				activeRoute: n.route,
				...e.env.allowAllOrigins === void 0 ? {} : { allowAllOrigins: e.env.allowAllOrigins },
				enabled: e.env.enabled
			};
			let a = new WebSocket(r);
			e.ws = a, e.lastActivityMs = Date.now(), a.onopen = () => {
				e.ws === a && (e.state = "connected", e.retryDelayMs = 1500, delete e.lastError, Ut(a, {
					type: "hello",
					protocolVersion: 1,
					clientId: t.clientId,
					label: t.deviceLabel,
					browserName: t.browserName,
					os: It,
					loopbackShared: e.env.loopbackShared,
					incognito: t.incognito,
					supportedOperations: [...ee]
				}), Gt(e.env.environmentId), e.heartbeatTimer = setInterval(() => {
					e.ws === a && (Date.now() - e.lastActivityMs > 25e3 ? (qt(e), e.state = "disconnected", Jt(e)) : Ut(a, { type: "ping" }));
				}, Pt));
			}, a.onmessage = (t) => {
				if (e.ws !== a) return;
				e.lastActivityMs = Date.now();
				let n;
				try {
					n = JSON.parse(String(t.data));
				} catch {
					return;
				}
				if (n.type === "ping") Ut(a, { type: "pong" });
				else if (n.type === "pong" || n.type === "welcome") n.type === "welcome" && Gt(e.env.environmentId);
				else if (n.type === "request" && typeof n.request == "object" && n.request) {
					let t = n.request, r = typeof n.threadTitle == "string" ? n.threadTitle : void 0;
					Q.executeRequest({
						environmentId: e.env.environmentId,
						request: t,
						...r ? { threadTitle: r } : {}
					}).then((n) => {
						e.ws === a && a.readyState === WebSocket.OPEN && (n.ok ? Ut(a, {
							type: "response",
							requestId: t.requestId,
							ok: !0,
							result: n.result,
							...n.url ? { url: n.url } : {}
						}) : Ut(a, {
							type: "response",
							requestId: t.requestId,
							ok: !1,
							error: n.error
						}));
					}).catch((n) => {
						e.ws === a && a.readyState === WebSocket.OPEN && Ut(a, {
							type: "response",
							requestId: t.requestId,
							ok: !1,
							error: {
								_tag: "PreviewAutomationExecutionError",
								message: n instanceof Error ? n.message : String(n)
							}
						});
					});
				} else if (n.type === "control") {
					let t = n.action;
					Q.handleControl({
						environmentId: e.env.environmentId,
						action: t,
						...typeof n.threadId == "string" ? { threadId: n.threadId } : {},
						...typeof n.tabId == "string" ? { tabId: n.tabId } : {}
					});
				} else if (n.type === "originDecision") {
					let t = String(n.approvalId ?? ""), r = n.decision;
					Q.resolveOriginApproval(t, r, e.env.environmentId);
				} else if (n.type === "screencast") {
					let t = String(n.tabId ?? ""), r = n.enabled === !0, i = typeof n.leaseMs == "number" ? n.leaseMs : void 0;
					Q.setScreencast({
						environmentId: e.env.environmentId,
						tabId: t,
						enabled: r,
						...i === void 0 ? {} : { leaseMs: i }
					});
				} else if (n.type === "turnEnded" && typeof n.threadId == "string") Q.handleTurnEnded(e.env.environmentId, n.threadId);
				else if (n.type === "syncState") {
					let t = X?.clientId;
					e.syncedThreads = Array.isArray(n.threads) ? n.threads.flatMap((n) => {
						let r = typeof n.threadId == "string" ? n.threadId : "", i = typeof n.sourceClientId == "string" ? n.sourceClientId : "", a = typeof n.sourceLabel == "string" ? n.sourceLabel : "Other browser", o = typeof n.updatedAt == "string" ? n.updatedAt : "", s = Array.isArray(n.tabs) ? n.tabs : [];
						if (!r || !i || i === t) return [];
						let c = s.flatMap((e) => typeof e.url != "string" || !e.url ? [] : [{
							url: e.url,
							title: typeof e.title == "string" ? e.title : null,
							origin: typeof e.origin == "string" ? e.origin : null,
							active: e.active === !0,
							...typeof e.scrollX == "number" ? { scrollX: e.scrollX } : {},
							...typeof e.scrollY == "number" ? { scrollY: e.scrollY } : {}
						}]);
						return c.length === 0 ? [] : [{
							environmentId: e.env.environmentId,
							environmentLabel: e.env.label,
							threadId: r,
							sourceClientId: i,
							sourceLabel: a,
							updatedAt: o,
							tabs: c
						}];
					}) : [];
				} else n.type === "syncRestore" && typeof n.threadId == "string" && Array.isArray(n.tabs) && $t(e, n.threadId, n.tabs.flatMap((e) => typeof e.url == "string" && e.url ? [{
					url: e.url,
					title: typeof e.title == "string" ? e.title : null,
					origin: typeof e.origin == "string" ? e.origin : null,
					active: e.active === !0,
					...typeof e.scrollX == "number" ? { scrollX: e.scrollX } : {},
					...typeof e.scrollY == "number" ? { scrollY: e.scrollY } : {}
				}] : []));
			}, a.onclose = (t) => {
				e.ws === a && (qt(e), t.code === 4401 ? (e.state = "error", e.lastError = "Session revoked on server. Pair again.", e.env = {
					...e.env,
					enabled: !1,
					needsRepair: !0
				}, Yt(e.env.environmentId, {
					enabled: !1,
					needsRepair: !0
				})) : (e.state = "disconnected", Jt(e)), Wt());
			}, a.onerror = () => {};
		} catch (t) {
			e.state = "error", e.lastError = t instanceof Error ? t.message : String(t), t instanceof P ? (e.env = {
				...e.env,
				enabled: !1,
				needsRepair: !0
			}, Yt(e.env.environmentId, {
				enabled: !1,
				needsRepair: !0
			})) : Jt(e), Wt();
		}
	})();
	e.connectPromise = t;
	try {
		await t;
	} finally {
		e.connectPromise === t && (e.connectPromise = null);
	}
}, Zt = async () => {
	X = await Bt(), It = await ne();
	let e = await T(), t = new Set(e.map((e) => e.environmentId));
	for (let [e, n] of Z) t.has(e) || (qt(n), n.retryTimer && clearTimeout(n.retryTimer), Z.delete(e));
	for (let t of e) {
		let e = Z.get(t.environmentId);
		if (e) e.env = t, t.enabled ? e.ws && e.ws.readyState === WebSocket.OPEN || Xt(e) : (qt(e), e.state = "disconnected");
		else {
			let e = {
				env: t,
				ws: null,
				connectPromise: null,
				state: "disconnected",
				retryDelayMs: 1500,
				retryTimer: null,
				heartbeatTimer: null,
				lastActivityMs: Date.now(),
				syncedThreads: []
			};
			Z.set(t.environmentId, e), t.enabled && !t.needsRepair && Xt(e);
		}
	}
	Wt();
}, Qt = () => {
	for (let e of Z.values()) e.env.enabled && !e.env.needsRepair && (!e.ws || e.ws.readyState !== WebSocket.OPEN ? Xt(e) : Ut(e.ws, { type: "ping" }));
}, $t = async (e, t, n) => {
	if (Q.listTabs(e.env.environmentId).filter((e) => e.threadId === t).length > 0 || n.length === 0) return;
	let r = n.find((e) => e.active) ?? n[0], i = [r, ...n.filter((e) => e !== r)].slice(0, 3);
	for (let n = 0; n < i.length; n += 1) {
		let r = i[n];
		if (_(r.url, {
			blockedOrigins: Ht(),
			loopbackShared: e.env.loopbackShared
		})) continue;
		let a = await Q.executeRequest({
			environmentId: e.env.environmentId,
			request: {
				requestId: `sync-restore-${Date.now().toString(36)}-${n}`,
				threadId: t,
				autoAllowOrigins: !1,
				operation: "open",
				input: {
					url: r.url,
					open: n === 0,
					reuseExistingTab: !1
				},
				timeoutMs: 15e3
			}
		});
		if (a.ok && ((r.scrollX ?? 0) > 0 || (r.scrollY ?? 0) > 0)) {
			let i = typeof a.result == "object" && a.result !== null && "tabId" in a.result && typeof a.result.tabId == "string" ? a.result.tabId : void 0;
			i && await Q.executeRequest({
				environmentId: e.env.environmentId,
				request: {
					requestId: `sync-scroll-${Date.now().toString(36)}-${n}`,
					threadId: t,
					tabId: i,
					autoAllowOrigins: !1,
					operation: "scroll",
					input: {
						deltaX: r.scrollX ?? 0,
						deltaY: r.scrollY ?? 0
					},
					timeoutMs: 5e3
				}
			}).catch(() => {});
		}
	}
	Gt(e.env.environmentId);
}, $ = async () => {
	let e = X ??= await Bt(), t = Q.listTabs(), n = new Set(t.map((e) => `${e.environmentId}:${e.threadId}`)), r = [];
	for (let e of Z.values()) if (e.state === "connected") for (let t of e.syncedThreads) n.has(`${t.environmentId}:${t.threadId}`) || r.push(t);
	return {
		settings: e,
		environments: Array.from(Z.values()).map((e) => ({
			environmentId: e.env.environmentId,
			label: e.env.label,
			activeRoute: e.env.activeRoute,
			loopbackShared: e.env.loopbackShared,
			enabled: e.env.enabled,
			allowAllOrigins: e.env.allowAllOrigins !== !1,
			needsRepair: e.env.needsRepair === !0,
			state: e.state,
			...e.lastError ? { lastError: e.lastError } : {},
			...e.env.source ? { source: e.env.source } : {}
		})),
		tabs: t,
		syncedThreads: r,
		pendingApprovals: Q.listPendingApprovals(),
		connect: await Et()
	};
}, en = async (e) => {
	if (typeof e == "number") return chrome.tabs.get(e).catch(() => null);
	let t = await chrome.tabs.query({
		active: !0,
		lastFocusedWindow: !0
	});
	return t.find((e) => e.id !== void 0 && !Vt(e.url)) || ((await chrome.tabs.query({
		active: !0,
		windowType: "normal"
	})).find((e) => e.id !== void 0 && !Vt(e.url)) ?? t[0] ?? null);
};
Rt && (chrome.debugger.onEvent.addListener((e, t, n) => {
	Q.handleDebuggerEvent(e, t, n ?? {});
}), chrome.debugger.onDetach.addListener((e, t) => {
	Q.handleDebuggerDetach(e, t);
})), chrome.tabs.onRemoved.addListener((e) => {
	tn.delete(e), Q.handleChromeTabRemoved(e);
}), chrome.tabs.onCreated.addListener((e) => {
	Q.handleChromeTabCreated(e);
}), chrome.tabs.onActivated.addListener(({ tabId: e, windowId: t }) => {
	Q.handleChromeTabActivated(e, t);
}), chrome.tabs.onUpdated.addListener((e, t) => {
	Q.handleChromeTabUpdated(e, t);
}), chrome.alarms.onAlarm.addListener((e) => {
	e.name === Ft && Qt();
}), chrome.idle?.onStateChanged?.addListener((e) => {
	e === "active" && Qt();
}), chrome.runtime.onInstalled.addListener(() => {
	chrome.alarms.create(Ft, { periodInMinutes: 1 }), rn();
}), chrome.runtime.onStartup.addListener(() => {
	chrome.alarms.create(Ft, { periodInMinutes: 1 }), rn();
});
var tn = /* @__PURE__ */ new Map(), nn = (e, t, n) => {
	if (typeof e != "number" || typeof t != "string" || t.length === 0) return !1;
	let r = tn.get(e);
	return r && r.nonce === t && Date.now() <= r.expiresAtMs ? (n && tn.delete(e), !0) : Q instanceof tt && Q.verifyAnnotatorNonce(e, t, n);
};
chrome.runtime.onMessage.addListener((e, t, n) => {
	let r = t;
	if (r?.id && r.id !== chrome.runtime.id) return n({
		ok: !1,
		error: "Unauthorized sender."
	}), !1;
	let i = r?.tab !== void 0;
	return (async () => {
		try {
			let a = e.type;
			if (i && a !== "hudAction" && a !== "submitAnnotation" && a !== "cancelAnnotation") {
				n({
					ok: !1,
					error: "Privileged extension actions require the popup."
				});
				return;
			}
			switch (a) {
				case "cancelAnnotation":
					nn(r?.tab?.id, e.nonce, !0), n({ ok: !0 });
					return;
				case "hudAction": {
					let t = r?.tab?.id;
					typeof t == "number" && Q instanceof tt && await Q.handleHudAction(t, {
						action: e.action,
						nonce: e.nonce
					}), n({ ok: !0 });
					return;
				}
				case "getSnapshot":
					n({
						ok: !0,
						snapshot: await $()
					});
					return;
				case "pair": {
					let t = X ??= await Bt(), r = await N({
						...A(String(e.raw ?? ""), typeof e.fallbackUrl == "string" ? e.fallbackUrl : void 0),
						...typeof e.loopbackShared == "boolean" ? { loopbackShared: e.loopbackShared } : {}
					}, t);
					await Zt(), n({
						ok: !0,
						environmentId: r.environmentId,
						snapshot: await $()
					});
					return;
				}
				case "pairBundle": {
					let t = X ??= await Bt(), r = e.bundle;
					if (!r || !Array.isArray(r.routes) || !r.token) throw Error("Incomplete pairing bundle.");
					let i = r.expectedEnvironmentId ?? r.environmentId, a = await N({
						routes: r.routes,
						token: r.token,
						...i ? { expectedEnvironmentId: i } : {},
						...r.label ? { label: r.label } : {},
						...typeof r.loopbackShared == "boolean" ? { loopbackShared: r.loopbackShared } : {}
					}, t);
					await Zt(), n({
						ok: !0,
						environmentId: a.environmentId,
						snapshot: await $()
					});
					return;
				}
				case "unpair": {
					let t = String(e.environmentId ?? "");
					await E((await T()).filter((e) => e.environmentId !== t)), await Zt(), n({
						ok: !0,
						snapshot: await $()
					});
					return;
				}
				case "toggleEnv": {
					let t = String(e.environmentId ?? ""), r = e.enabled === !0;
					await E((await T()).map((e) => e.environmentId === t ? {
						...e,
						enabled: r,
						...r ? { needsRepair: !1 } : {}
					} : e)), await Zt(), n({
						ok: !0,
						snapshot: await $()
					});
					return;
				}
				case "setEnvFullAccess": {
					let t = String(e.environmentId ?? ""), r = e.allowAllOrigins === !0;
					await E((await T()).map((e) => e.environmentId === t ? {
						...e,
						allowAllOrigins: r
					} : e));
					let i = Z.get(t);
					i && (i.env = {
						...i.env,
						allowAllOrigins: r
					}), await Q.syncEnvFullAccess(t, r), n({
						ok: !0,
						snapshot: await $()
					});
					return;
				}
				case "setConnectProfileHint":
					await xt({
						...typeof e.avatarUrl == "string" ? { avatarUrl: e.avatarUrl } : {},
						...typeof e.initials == "string" ? { initials: e.initials } : {}
					}), n({
						ok: !0,
						snapshot: await $()
					});
					return;
				case "updateSettings":
					X = await w({
						...typeof e.deviceLabel == "string" ? { deviceLabel: e.deviceLabel.trim() } : {},
						...typeof e.incognito == "boolean" ? { incognito: e.incognito } : {},
						...typeof e.paused == "boolean" ? { paused: e.paused } : {}
					});
					for (let e of Z.keys()) Gt(e);
					n({
						ok: !0,
						snapshot: await $()
					});
					return;
				case "resolveApproval":
					await Q.resolveOriginApproval(String(e.approvalId ?? ""), e.decision), n({
						ok: !0,
						snapshot: await $()
					});
					return;
				case "control":
					await Q.handleControl({
						environmentId: String(e.environmentId ?? ""),
						action: e.action,
						...typeof e.tabId == "string" ? { tabId: e.tabId } : {}
					}), n({
						ok: !0,
						snapshot: await $()
					});
					return;
				case "stopAll":
					await Q.stopAll(), n({
						ok: !0,
						snapshot: await $()
					});
					return;
				case "continueSyncedThread": {
					let t = String(e.environmentId ?? ""), r = String(e.threadId ?? ""), i = Z.get(t);
					if (!i || i.state !== "connected") throw Error("Environment is not connected.");
					let a = i.syncedThreads.find((e) => e.threadId === r);
					if (!a || a.tabs.length === 0) throw Error("Synced session is no longer available.");
					await $t(i, r, a.tabs), n({
						ok: !0,
						snapshot: await $()
					});
					return;
				}
				case "getActiveTabInfo": {
					let t = await en(typeof e.chromeTabId == "number" ? e.chromeTabId : void 0);
					if (!t?.id) {
						n({
							ok: !0,
							activeTab: null
						});
						return;
					}
					let r = Q.getTabByChromeId(t.id), i = t.url ?? "", a = Array.from(Z.values()).find((e) => e.state === "connected"), o = i && a ? _(i, {
						blockedOrigins: Ht(),
						loopbackShared: a.env.loopbackShared
					}) : i ? _(i, {
						blockedOrigins: Ht(),
						loopbackShared: !0
					}) : "No URL";
					n({
						ok: !0,
						activeTab: {
							chromeTabId: t.id,
							title: t.title ?? "",
							url: i,
							ownedTab: r,
							canHandOver: !!(a && !r && i && o === null),
							...o ? { blockedReason: o } : {}
						}
					});
					return;
				}
				case "handOverActiveTab": {
					let t = typeof e.environmentId == "string" ? e.environmentId : void 0, r = (t ? Z.get(t) : void 0) ?? Array.from(Z.values()).find((e) => e.state === "connected");
					if (!r) throw Error("Connect an environment first.");
					let i = await en(typeof e.chromeTabId == "number" ? e.chromeTabId : void 0);
					if (!i?.id) throw Error("No active browser tab found.");
					let a = await Q.handOverActiveTab({
						environmentId: r.env.environmentId,
						chromeTab: i
					});
					r.ws && r.ws.readyState === WebSocket.OPEN && r.ws.send(JSON.stringify({
						type: "handover",
						tabId: a.externalTabId,
						url: a.url,
						...a.title ? { title: a.title } : {}
					})), n({
						ok: !0,
						snapshot: await $()
					});
					return;
				}
				case "startAnnotation": {
					let t = typeof e.environmentId == "string" ? e.environmentId : void 0, r = (t ? Z.get(t) : void 0) ?? Array.from(Z.values()).find((e) => e.state === "connected");
					if (!r) throw Error("Connect an environment first.");
					let i = await en(typeof e.chromeTabId == "number" ? e.chromeTabId : void 0);
					if (!i?.id) throw Error("No active browser tab found.");
					if (!await Q.startAnnotationByChromeTabId(i.id)) {
						let e = crypto.randomUUID();
						tn.set(i.id, {
							nonce: e,
							expiresAtMs: Date.now() + 6e5
						}), await chrome.scripting.executeScript({
							target: { tabId: i.id },
							...Rt ? { world: "ISOLATED" } : {},
							args: [{
								mode: "runtime",
								nonce: e,
								environmentId: r.env.environmentId,
								threadId: null,
								tabId: null
							}],
							func: ie
						});
					}
					n({ ok: !0 });
					return;
				}
				case "submitAnnotation": {
					if (i && !nn(r?.tab?.id, e.nonce, !1)) {
						n({
							ok: !1,
							error: "Annotation session expired. Reopen Annotate."
						});
						return;
					}
					let a = typeof e.environmentId == "string" ? e.environmentId : void 0, o = (a ? Z.get(a) : void 0) ?? Array.from(Z.values()).find((e) => e.state === "connected"), s = Array.isArray(e.drafts) ? e.drafts : e.draft ? [e.draft] : [];
					if (!o || s.length === 0) {
						n({
							ok: !1,
							error: "No connected environment for annotation."
						});
						return;
					}
					let c = t?.tab;
					typeof c?.id == "number" && Q instanceof tt && await Q.setHudVisibleByChromeTabId(c.id, !1);
					let l = null;
					try {
						l = typeof chrome.tabs.captureVisibleTab == "function" ? await chrome.tabs.captureVisibleTab(c?.windowId, { format: "png" }).catch(() => null) : null;
					} finally {
						typeof c?.id == "number" && Q instanceof tt && await Q.setHudVisibleByChromeTabId(c.id, !0);
					}
					for (let t of s) {
						let n = L(t, l ? await se(l, t) : null);
						Ut(o.ws, {
							type: "annotation",
							threadId: typeof e.threadId == "string" ? e.threadId : null,
							tabId: typeof e.tabId == "string" ? e.tabId : null,
							annotation: n,
							submission: t.submission
						});
					}
					i && nn(r?.tab?.id, e.nonce, !0), n({ ok: !0 });
					return;
				}
				case "connectSignIn":
					n({
						ok: !0,
						openedHostedApp: (await Mt(X ??= await Bt(), Zt)).openedHostedApp,
						snapshot: await $()
					});
					return;
				case "connectSync":
					await At(X ??= await Bt(), Zt), n({
						ok: !0,
						snapshot: await $()
					});
					return;
				case "connectSignOut":
					await Nt(), await Zt(), n({
						ok: !0,
						snapshot: await $()
					});
					return;
				default: n({
					ok: !1,
					error: "Unknown popup command."
				});
			}
		} catch (e) {
			n({
				ok: !1,
				error: e instanceof Error ? e.message : String(e)
			});
		}
	})(), !0;
});
var rn = () => Lt || (Lt = (async () => {
	await chrome.alarms.create(Ft, { periodInMinutes: 1 }).catch(() => {}), await Q.restoreFromSession(), await Zt();
})().finally(() => {
	Lt = null;
}), Lt);
rn();
