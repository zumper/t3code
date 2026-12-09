// src/security.ts
var e = (e) => {
	let t = e.trim().toLowerCase().replace(/^\[|\]$/g, "");
	return t === "localhost" || /^127(?:\.\d{1,3}){3}$/.test(t) || /^::ffff:(?:127(?:\.\d{1,3}){3}|7f[0-9a-f]{2}:[0-9a-f]{1,4})$/.test(t) || t === "::1" || t === "0.0.0.0" || t === "::ffff:0:0" || t.endsWith(".localhost");
}, t = (e, t) => {
	if (!e) return !1;
	try {
		let n = new URL(e).origin;
		if (n === "https://app.t3.codes") return !0;
		for (let e of t) try {
			if (new URL(e).origin === n) return !0;
		} catch {}
		return !1;
	} catch {
		return !1;
	}
}, n = (t) => {
	try {
		let n = new URL(t);
		return e(n.hostname) ? 0 : n.protocol === "https:" && n.hostname.endsWith(".ts.net") ? 1 : n.protocol === "https:" ? 2 : 3;
	} catch {
		return 9;
	}
}, r = (e) => Array.from(new Set(e.map((e) => e.trim().replace(/\/+$/g, "")).filter((e) => e.length > 0))).sort((e, t) => n(e) - n(t)), i = (e) => {
	try {
		let t = e.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(e.length / 4) * 4, "="), n = atob(t), r = new Uint8Array(n.length);
		for (let e = 0; e < n.length; e += 1) r[e] = n.charCodeAt(e);
		let i = JSON.parse(new TextDecoder().decode(r));
		return i && typeof i == "object" ? i : null;
	} catch {
		return null;
	}
}, a = (e) => {
	let t = new URLSearchParams(e.replace(/^#/, "")).get("t3-browser-pair");
	if (!t) return null;
	let n = i(t);
	if (!n) return null;
	let a = typeof n.t == "string" ? n.t.trim() : "", o = Array.isArray(n.r) ? n.r.filter((e) => typeof e == "string") : [];
	return !a || o.length === 0 ? null : {
		routes: r(o),
		token: a,
		...typeof n.e == "string" ? { expectedEnvironmentId: n.e } : {},
		...typeof n.l == "string" ? { label: n.l } : {},
		...typeof n.b == "boolean" ? { loopbackShared: n.b } : {}
	};
}, o = (e) => new Promise((t) => {
	chrome.runtime.sendMessage(e, (e) => {
		chrome.runtime.lastError, t(e ?? {
			ok: !1,
			error: "No response from extension service worker."
		});
	});
}), s = (e) => document.getElementById(e), c = () => {
	let e = "http://www.w3.org/2000/svg", t = document.createElementNS(e, "svg");
	t.setAttribute("viewBox", "0 0 12 12"), t.setAttribute("width", "10"), t.setAttribute("height", "10"), t.setAttribute("fill", "none"), t.setAttribute("aria-hidden", "true");
	let n = document.createElementNS(e, "path");
	return n.setAttribute("d", "M3 3l6 6M9 3l-6 6"), n.setAttribute("stroke", "currentColor"), n.setAttribute("stroke-width", "1.5"), n.setAttribute("stroke-linecap", "round"), t.appendChild(n), t;
}, l = (e, t) => {
	e.textContent = "";
	let n = t.match(/^([A-Za-z]+(?:\s+(?:into|to|on))?)\s+["“](.+)["”]$/);
	if (n) {
		let t = document.createElement("span");
		t.className = "row-sub-verb", t.textContent = `${n[1]} `;
		let r = document.createElement("span");
		r.className = "row-sub-target", r.textContent = n[2], e.append(t, r);
	} else e.textContent = t;
}, u = (e) => {
	try {
		return new URL(e).host;
	} catch {
		return e;
	}
}, d = null, f = null, p = null, m = !1, h = !1, g = null, _ = null, v = null, y = (e, t = "muted") => {
	let n = s("global-feedback");
	e ? (n.textContent = e, n.className = t === "err" ? "feedback feedback-global feedback-err" : t === "ok" ? "feedback feedback-global feedback-ok" : "feedback feedback-global") : (n.textContent = "", n.className = "feedback feedback-global hidden");
}, b = async () => {
	try {
		let [e] = await chrome.tabs.query({
			active: !0,
			currentWindow: !0
		});
		if (!e?.id) return null;
		let n = (await chrome.scripting.executeScript({
			target: { tabId: e.id },
			world: "MAIN",
			func: () => {
				let e = typeof window.location?.origin == "string" ? window.location.origin : "", t = typeof window.location?.hash == "string" ? window.location.hash : "", n = window.__T3_BROWSER_HOST_BRIDGE__, r = n?.version === 1 && typeof n.listEnvironments == "function" ? n.listEnvironments() : [], i = window.Clerk;
				return {
					origin: e,
					hash: t,
					bridgeEnvs: r,
					clerkAvatar: typeof i?.user?.imageUrl == "string" && /^https:\/\/[^\s]+$/i.test(i.user.imageUrl) ? i.user.imageUrl : void 0,
					clerkName: typeof i?.user?.fullName == "string" && i.user.fullName.trim().length > 0 ? i.user.fullName.trim() : [i?.user?.firstName, i?.user?.lastName].filter((e) => typeof e == "string" && e.trim().length > 0).join(" ").trim()
				};
			}
		}))[0]?.result;
		if (!n) return null;
		let r = n.origin || e.url, i = n.hash ? a(n.hash) : null, s = i && t(r, i.routes) ? i : null, c = (Array.isArray(n.bridgeEnvs) ? n.bridgeEnvs : []).filter((e) => Array.isArray(e.routes) && t(r, e.routes));
		if ((s !== null || c.length > 0 || typeof r == "string" && /^https:\/\/(app|accounts)\.t3\.codes(?:\/|$)/i.test(r)) && (n.clerkAvatar || n.clerkName)) {
			let e = (n.clerkName ?? "").split(/\s+/).filter((e) => e.length > 0 && !e.includes("@")), t = e.length >= 2 ? `${e[0][0] ?? ""}${e[e.length - 1][0] ?? ""}`.toUpperCase() : e.length === 1 ? e[0].slice(0, 2).toUpperCase() : void 0;
			o({
				type: "setConnectProfileHint",
				...n.clerkAvatar ? { avatarUrl: n.clerkAvatar } : {},
				...t ? { initials: t } : {}
			}).then((e) => {
				e.ok && e.snapshot && d && A(e.snapshot);
			});
		}
		return !s && c.length === 0 ? null : {
			tabId: e.id,
			hashBundle: s,
			bridgeEnvs: c
		};
	} catch {
		return null;
	}
}, x = async () => {
	let e = await o({ type: "getActiveTabInfo" });
	return e.ok ? e.activeTab ?? null : null;
}, S = async (e) => {
	try {
		await chrome.scripting.executeScript({
			target: { tabId: e },
			world: "MAIN",
			func: () => {
				window.location.hash.includes("t3-browser-pair=") && window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
			}
		});
	} catch {}
}, C = async (e, t) => {
	let n = (await chrome.scripting.executeScript({
		target: { tabId: e },
		world: "MAIN",
		args: [t],
		func: async (e) => {
			let t = window.__T3_BROWSER_HOST_BRIDGE__;
			if (!t?.mintPairingBundle) throw Error("T3 Code bridge unavailable. Refresh the tab and try again.");
			return await t.mintPairingBundle(e);
		}
	}))[0]?.result;
	if (!n?.token || !Array.isArray(n.routes)) throw Error("Could not create pairing credential from this tab.");
	return n;
}, w = (e) => {
	let t = s("active-tab-section"), n = s("active-tab-card");
	n.textContent = "";
	let r = e.environments.filter((e) => e.state === "connected");
	if (!p || r.length === 0) t.classList.add("hidden");
	else if (p.ownedTab) {
		let r = p.ownedTab, i = e.environments.find((e) => e.environmentId === r.environmentId)?.label ?? "agent", a = document.createElement("div");
		a.className = "row";
		let s = document.createElement("div");
		s.className = "row-left";
		let d = document.createElement("span"), f = r.paused || e.settings.paused, m = !f && r.lastAction === "Agent done";
		d.className = `dot ${f ? "dot-human" : m ? "dot-connected" : "dot-agent"}`;
		let h = document.createElement("div");
		h.className = "row-info";
		let g = document.createElement("div");
		g.className = "row-title", g.textContent = r.paused ? "You have control" : `Shared with ${i}`;
		let _ = document.createElement("div");
		_.className = "row-sub", f ? _.textContent = r.paused ? "Paused · Yours" : "Paused" : r.lastAction ? l(_, r.lastAction) : _.textContent = r.title || u(r.url ?? ""), h.append(g, _), s.append(d, h);
		let v = document.createElement("div");
		v.className = "row-actions";
		let y = document.createElement("button");
		y.type = "button", y.className = "btn btn-xs btn-ghost", y.textContent = "Annotate", y.addEventListener("click", async () => {
			await o({
				type: "startAnnotation",
				environmentId: r.environmentId,
				chromeTabId: r.chromeTabId
			}), window.close();
		});
		let b = document.createElement("button");
		b.type = "button", b.className = r.paused ? "btn btn-xs btn-primary" : "btn btn-xs btn-ghost", b.textContent = r.paused ? "Hand back" : "Control", b.addEventListener("click", async () => {
			let e = await o({
				type: "control",
				environmentId: r.environmentId,
				tabId: r.externalTabId,
				action: r.paused ? "resume" : "take-control"
			});
			p = await x(), e.snapshot && A(e.snapshot);
		});
		let S = document.createElement("button");
		S.type = "button", S.className = "icon-btn icon-btn-danger";
		let C = r.handedOverByUser ? "Take back tab" : "Close agent tab";
		S.title = C, S.setAttribute("aria-label", C), S.appendChild(c()), S.addEventListener("click", async () => {
			let e = await o({
				type: "control",
				environmentId: r.environmentId,
				tabId: r.externalTabId,
				action: "stop"
			});
			p = await x(), e.snapshot && A(e.snapshot);
		}), v.append(y, b, S), a.append(s, v), n.appendChild(a), t.classList.remove("hidden");
	} else if (p.canHandOver) {
		let i = document.createElement("div");
		i.className = "row";
		let a = document.createElement("div");
		a.className = "row-left";
		let s = document.createElement("div");
		s.className = "row-info";
		let c = document.createElement("div");
		c.className = "row-title", c.textContent = p.title || u(p.url);
		let l = document.createElement("div");
		l.className = "row-sub", l.textContent = u(p.url), s.append(c, l), a.appendChild(s);
		let f = document.createElement("div");
		if (f.className = "row-actions", r.length > 1) {
			let e = document.createElement("select");
			for (let t of r) {
				let n = document.createElement("option");
				n.value = t.environmentId, n.textContent = t.label, _ === t.environmentId && (n.selected = !0), e.appendChild(n);
			}
			e.addEventListener("change", () => {
				_ = e.value;
			}), f.appendChild(e);
		}
		let m = document.createElement("button");
		m.type = "button", m.className = "btn btn-xs btn-primary", m.disabled = g !== null, m.textContent = g === "handover" ? "Sharing…" : "Hand to agent", m.addEventListener("click", async () => {
			g = "handover", y(null), A(e);
			try {
				let e = await o({
					type: "handOverActiveTab",
					environmentId: _ && r.some((e) => e.environmentId === _) ? _ : r[0].environmentId
				});
				p = await x(), e.ok && e.snapshot ? (d = e.snapshot, y("Handed to T3. New thread opened.", "ok")) : y(e.error ?? "Could not share tab.", "err");
			} finally {
				g = null, d && A(d);
			}
		});
		let h = document.createElement("button");
		h.type = "button", h.className = "btn btn-xs btn-ghost", h.disabled = g !== null, h.textContent = "Annotate", h.addEventListener("click", async () => {
			let e = await o({
				type: "startAnnotation",
				environmentId: _ && r.some((e) => e.environmentId === _) ? _ : r[0].environmentId,
				chromeTabId: p.chromeTabId
			});
			e.ok ? window.close() : y(e.error ?? "Could not start annotation on this page.", "err");
		}), f.append(h, m), i.append(a, f), n.appendChild(i), t.classList.remove("hidden");
	} else t.classList.add("hidden");
}, T = (t) => {
	let n = s("quick-connect-section"), r = s("quick-connect-label"), i = s("quick-connect-list");
	i.textContent = "";
	let a = new Set(t.environments.map((e) => e.environmentId));
	if (f?.hashBundle) {
		let a = f.hashBundle, s = a.routes[0] ?? "", c = u(s), l = (() => {
			try {
				return !e(new URL(s).hostname);
			} catch {
				return !0;
			}
		})();
		r.textContent = "Ready to pair";
		let p = document.createElement("div");
		p.className = "row";
		let m = document.createElement("div");
		m.className = "row-info";
		let h = document.createElement("div");
		h.className = "row-title", h.textContent = a.label || c || "T3 Code";
		let _ = document.createElement("div");
		_.className = "row-sub", _.textContent = l ? `${s} · remote host` : s || c, m.append(h, _);
		let v = document.createElement("button");
		return v.type = "button", v.className = "btn btn-xs btn-primary", v.disabled = g !== null, v.textContent = g === "hash" ? "Connecting…" : "Connect", v.addEventListener("click", async () => {
			g = "hash", y(null), A(t);
			try {
				let e = await o({
					type: "pairBundle",
					bundle: a
				});
				e.ok && e.snapshot ? (await S(f.tabId), f = {
					...f,
					hashBundle: null
				}, d = e.snapshot) : y(e.error ?? "Could not connect.", "err");
			} finally {
				g = null, d && A(d);
			}
		}), p.append(m, v), i.appendChild(p), n.classList.remove("hidden"), !0;
	}
	let c = (f?.bridgeEnvs ?? []).filter((e) => !a.has(e.environmentId));
	if (c.length === 0) return n.classList.add("hidden"), !1;
	r.textContent = "On this tab";
	for (let e of c) {
		let n = document.createElement("div");
		n.className = "row";
		let r = document.createElement("div");
		r.className = "row-info";
		let a = document.createElement("div");
		a.className = "row-title", a.textContent = e.label;
		let s = document.createElement("div");
		s.className = "row-sub", s.textContent = u(e.routes[0] ?? ""), r.append(a, s);
		let c = document.createElement("button");
		c.type = "button", c.className = "btn btn-xs btn-primary", c.disabled = g !== null, c.textContent = g === e.environmentId ? "Connecting…" : "Connect", c.addEventListener("click", async () => {
			g = e.environmentId, y(null), A(t);
			try {
				let t = await o({
					type: "pairBundle",
					bundle: await C(f.tabId, e.environmentId)
				});
				t.ok && t.snapshot ? d = t.snapshot : y(t.error ?? "Could not connect.", "err");
			} catch (e) {
				y(e instanceof Error ? e.message : String(e), "err");
			} finally {
				g = null, d && A(d);
			}
		}), n.append(r, c), i.appendChild(n);
	}
	return n.classList.remove("hidden"), !0;
}, E = async (e) => {
	g = "connect-signin", y(null), A(e);
	try {
		let e = await o({ type: "connectSignIn" });
		e.ok && e.snapshot ? (d = e.snapshot, e.openedHostedApp && window.close()) : y(e.error ?? "Could not start T3 Connect sign-in.", "err");
	} finally {
		g = null, d && A(d);
	}
}, D = () => {
	let e = "http://www.w3.org/2000/svg", t = document.createElementNS(e, "svg");
	t.setAttribute("viewBox", "0 0 16 16"), t.setAttribute("fill", "none"), t.setAttribute("aria-hidden", "true");
	let n = document.createElementNS(e, "circle");
	n.setAttribute("cx", "8"), n.setAttribute("cy", "5.5"), n.setAttribute("r", "2.5"), n.setAttribute("stroke", "currentColor"), n.setAttribute("stroke-width", "1.4");
	let r = document.createElementNS(e, "path");
	return r.setAttribute("d", "M3.2 13c.7-2.2 2.5-3.4 4.8-3.4s4.1 1.2 4.8 3.4"), r.setAttribute("stroke", "currentColor"), r.setAttribute("stroke-width", "1.4"), r.setAttribute("stroke-linecap", "round"), t.append(n, r), t;
}, O = (e) => {
	let t = e.connect, n = s("btn-profile-orb"), r = s("profile-menu");
	if (n.textContent = "", r.textContent = "", n.classList.toggle("signed-in", t.signedIn), n.setAttribute("aria-expanded", String(h)), n.title = t.signedIn ? "T3 Connect account" : "Sign in with T3 Connect", n.setAttribute("aria-label", n.title), t.signedIn && t.avatarUrl) {
		let e = document.createElement("img");
		e.src = t.avatarUrl, e.alt = "", e.referrerPolicy = "no-referrer", e.addEventListener("error", () => {
			e.remove();
			let r = document.createElement("span");
			r.className = "profile-orb-initials", r.textContent = t.initials ?? "T3", n.prepend(r);
		}), n.appendChild(e);
	} else if (t.signedIn && t.initials) {
		let e = document.createElement("span");
		e.className = "profile-orb-initials", e.textContent = t.initials, n.appendChild(e);
	} else n.appendChild(D());
	if (r.classList.toggle("hidden", !h), !h) return;
	let i = document.createElement("div");
	i.className = "profile-menu-head";
	let a = document.createElement("div");
	a.className = "profile-menu-title", a.textContent = "T3 Connect";
	let c = document.createElement("div");
	if (c.className = t.lastError ? "profile-menu-sub err" : "profile-menu-sub", c.textContent = t.signedIn ? t.lastError ?? (t.syncing ? "Syncing machines…" : "Signed in") : "Sync linked machines", i.append(a, c), r.appendChild(i), t.signedIn) {
		let e = document.createElement("button");
		e.type = "button", e.className = "profile-menu-item", e.setAttribute("role", "menuitem"), e.disabled = t.syncing, e.textContent = t.syncing ? "Syncing…" : "Sync machines", e.addEventListener("click", async () => {
			let e = await o({ type: "connectSync" });
			e.snapshot && A(e.snapshot);
		});
		let n = document.createElement("button");
		n.type = "button", n.className = "profile-menu-item danger", n.setAttribute("role", "menuitem"), n.textContent = "Sign out", n.addEventListener("click", async () => {
			h = !1;
			let e = await o({ type: "connectSignOut" });
			e.snapshot && A(e.snapshot);
		}), r.append(e, n);
	} else {
		let t = document.createElement("button");
		t.type = "button", t.className = "profile-menu-item", t.setAttribute("role", "menuitem"), t.disabled = g !== null, t.textContent = g === "connect-signin" ? "Opening…" : "Sign in", t.addEventListener("click", () => {
			h = !1, E(e);
		}), r.appendChild(t);
	}
}, k = (e) => {
	let t = s("connect-section"), n = s("connect-card");
	n.textContent = "";
	let r = e.connect;
	if (r.deviceFlow) {
		t.classList.remove("section-compact");
		let e = document.createElement("div");
		e.className = "row";
		let i = document.createElement("div");
		i.className = "row-info";
		let a = document.createElement("div");
		a.className = "row-title", a.textContent = "Approve sign-in";
		let o = document.createElement("div");
		o.className = "row-sub", o.textContent = "Confirm code in the opened tab", i.append(a, o);
		let s = document.createElement("div");
		s.className = "row-actions";
		let c = document.createElement("span");
		c.className = "code-chip", c.textContent = r.deviceFlow.userCode, s.appendChild(c), e.append(i, s), n.appendChild(e), t.classList.remove("hidden");
	} else t.classList.add("hidden");
}, A = (e) => {
	d = e, s("opt-incognito").checked = e.settings.incognito;
	let t = e.tabs.length > 0, n = e.settings.paused, r = e.environments.filter((e) => e.state === "connecting").length, i = s("header-actions");
	if (t || n) {
		i.classList.remove("hidden");
		let e = s("btn-pause");
		e.textContent = n ? "Resume" : "Pause", e.className = n ? "btn btn-xs btn-primary" : "btn btn-xs btn-ghost";
	} else i.classList.add("hidden");
	let a = s("approvals-section"), f = s("approvals-list");
	if (f.textContent = "", e.pendingApprovals.length > 0) {
		a.classList.remove("hidden");
		for (let t of e.pendingApprovals) {
			let e = document.createElement("div");
			e.className = "warn-card";
			let n = document.createElement("div");
			n.className = "warn-title", n.textContent = `Allow ${t.origin}?`;
			let r = document.createElement("div");
			r.className = "warn-sub", r.textContent = t.url;
			let i = document.createElement("div");
			i.className = "warn-actions";
			for (let [e, n, r] of [
				[
					"Allow",
					"allow-thread",
					"btn btn-xs btn-primary"
				],
				[
					"Always",
					"allow-always",
					"btn btn-xs"
				],
				[
					"Deny",
					"deny",
					"btn btn-xs btn-danger"
				]
			]) {
				let a = document.createElement("button");
				a.type = "button", a.className = r, a.textContent = e, a.addEventListener("click", async () => {
					let e = await o({
						type: "resolveApproval",
						approvalId: t.approvalId,
						decision: n
					});
					e.snapshot && A(e.snapshot);
				}), i.appendChild(a);
			}
			e.append(n, r, i), f.appendChild(e);
		}
	} else a.classList.add("hidden");
	w(e);
	let h = T(e), _ = e.environments.length === 0 && !h && !m && !e.connect.signedIn && !e.connect.deviceFlow;
	s("empty-section").classList.toggle("hidden", !_);
	let b = s("envs-section"), S = s("envs-list");
	if (S.textContent = "", e.environments.length > 0) {
		b.classList.remove("hidden");
		for (let t of e.environments) {
			let n = document.createElement("div");
			n.className = "row";
			let r = document.createElement("div");
			r.className = "row-left";
			let i = document.createElement("span");
			i.className = `dot dot-${t.state}`;
			let a = document.createElement("div");
			a.className = "row-info";
			let s = document.createElement("div");
			s.className = "row-title-line";
			let l = document.createElement("span");
			if (l.className = "row-title", l.textContent = t.label, s.appendChild(l), t.source === "connect") {
				let e = document.createElement("span");
				e.className = "tag", e.textContent = "Connect", s.appendChild(e);
			} else if (t.loopbackShared) {
				let e = document.createElement("span");
				e.className = "tag", e.textContent = "Local", s.appendChild(e);
			}
			let d = document.createElement("div");
			d.className = t.lastError ? "row-sub row-sub-err" : "row-sub", d.textContent = t.lastError ?? u(t.activeRoute), a.append(s, d), r.append(i, a);
			let f = document.createElement("div");
			if (f.className = "row-actions", !t.needsRepair) {
				let e = document.createElement("button");
				e.type = "button", e.className = t.allowAllOrigins ? "btn btn-xs btn-ghost btn-ghost-active" : "btn btn-xs btn-ghost", e.title = t.allowAllOrigins ? "Full access enabled. Click to require per-site approval" : "Supervised (Ask). Click to allow all non-blocked sites without prompting", e.setAttribute("aria-pressed", String(t.allowAllOrigins)), e.textContent = t.allowAllOrigins ? "Auto" : "Ask", e.addEventListener("click", async () => {
					let e = await o({
						type: "setEnvFullAccess",
						environmentId: t.environmentId,
						allowAllOrigins: !t.allowAllOrigins
					});
					e.snapshot && A(e.snapshot);
				}), f.appendChild(e);
			}
			let p = document.createElement("button");
			p.type = "button", p.className = t.needsRepair ? "btn btn-xs btn-primary" : "btn btn-xs btn-ghost", p.textContent = t.needsRepair ? "Pair again" : t.enabled ? "Disconnect" : "Connect", p.setAttribute("aria-label", t.needsRepair ? `Pair ${t.label} again` : t.enabled ? `Disconnect ${t.label}` : `Connect ${t.label}`), p.addEventListener("click", async () => {
				if (t.needsRepair) {
					m = !0, A(e);
					return;
				}
				let n = await o({
					type: "toggleEnv",
					environmentId: t.environmentId,
					enabled: !t.enabled
				});
				n.snapshot && A(n.snapshot);
			});
			let h = document.createElement("button");
			h.type = "button", h.className = "icon-btn icon-btn-danger", h.title = "Remove environment", h.setAttribute("aria-label", `Remove ${t.label}`), h.appendChild(c()), h.addEventListener("click", async () => {
				let e = await o({
					type: "unpair",
					environmentId: t.environmentId
				});
				e.snapshot && A(e.snapshot);
			}), f.append(p, h), n.append(r, f), S.appendChild(n);
		}
	} else b.classList.add("hidden");
	let C = e.tabs.filter((e) => e.chromeTabId !== p?.chromeTabId), E = s("tabs-section"), D = s("tabs-list");
	if (D.textContent = "", C.length > 0) {
		E.classList.remove("hidden");
		for (let e of C) {
			let t = document.createElement("div");
			t.className = "row";
			let r = document.createElement("button");
			r.type = "button", r.className = "row-focus-btn";
			let i = e.title || u(e.url ?? "") || "Agent tab";
			r.title = `Focus ${i}`, r.addEventListener("click", async () => {
				let t = await o({
					type: "control",
					environmentId: e.environmentId,
					tabId: e.externalTabId,
					action: "show-window"
				});
				t.snapshot && A(t.snapshot);
			});
			let a = e.paused || n, s = !a && e.lastAction === "Agent done", d = document.createElement("span");
			d.className = `dot ${a ? "dot-human" : s ? "dot-connected" : "dot-agent"}`;
			let f = document.createElement("div");
			f.className = "row-info";
			let m = document.createElement("div");
			m.className = "row-title", m.textContent = i;
			let h = document.createElement("div");
			a ? (h.className = "row-sub", h.textContent = e.paused ? "Paused · Yours" : "Paused") : e.lastAction ? (h.className = "row-sub row-sub-live", l(h, e.lastAction)) : (h.className = "row-sub", h.textContent = e.url ? u(e.url) : "about:blank"), f.append(m, h), r.append(d, f);
			let g = document.createElement("div");
			g.className = "row-actions";
			let _ = document.createElement("button");
			_.type = "button", _.className = e.paused ? "btn btn-xs btn-primary" : "btn btn-xs btn-ghost", _.textContent = e.paused ? "Hand back" : "Control", _.addEventListener("click", async () => {
				let t = await o({
					type: "control",
					environmentId: e.environmentId,
					tabId: e.externalTabId,
					action: e.paused ? "resume" : "take-control"
				});
				p = await x(), t.snapshot && A(t.snapshot);
			});
			let v = document.createElement("button");
			v.type = "button", v.className = "icon-btn icon-btn-danger", v.title = e.handedOverByUser ? "Take back tab" : "Close agent tab", v.setAttribute("aria-label", e.handedOverByUser ? "Take back tab" : "Close agent tab"), v.appendChild(c()), v.addEventListener("click", async () => {
				let t = await o({
					type: "control",
					environmentId: e.environmentId,
					tabId: e.externalTabId,
					action: "stop"
				});
				p = await x(), t.snapshot && A(t.snapshot);
			}), g.append(_, v), t.append(r, g), D.appendChild(t);
		}
	} else E.classList.add("hidden");
	let M = s("synced-section"), N = s("synced-list");
	N.textContent = "";
	let P = e.syncedThreads ?? [];
	if (P.length > 0) {
		M.classList.remove("hidden");
		for (let t of P) {
			let n = t.tabs.find((e) => e.active) ?? t.tabs[0];
			if (!n) continue;
			let r = document.createElement("div");
			r.className = "row";
			let i = document.createElement("div");
			i.className = "row-left";
			let a = document.createElement("span");
			a.className = "dot dot-connected";
			let s = document.createElement("div");
			s.className = "row-info";
			let c = document.createElement("div");
			c.className = "row-title", c.textContent = n.title || u(n.url);
			let l = document.createElement("div");
			l.className = "row-sub";
			let d = t.tabs.length > 1 ? ` · +${t.tabs.length - 1}` : "";
			l.textContent = `From ${t.sourceLabel} · ${u(n.url)}${d}`, s.append(c, l), i.append(a, s);
			let f = document.createElement("div");
			f.className = "row-actions";
			let m = document.createElement("button");
			m.type = "button", m.className = "btn btn-xs btn-primary";
			let h = `sync:${t.environmentId}:${t.threadId}`;
			m.disabled = g === h, m.textContent = g === h ? "Opening…" : "Continue", m.addEventListener("click", async () => {
				g = h, A(e);
				let n = await o({
					type: "continueSyncedThread",
					environmentId: t.environmentId,
					threadId: t.threadId
				});
				g = null, !n.ok && n.error ? y(n.error, "err") : y(`Continued from ${t.sourceLabel}.`, "ok"), p = await x(), n.snapshot ? A(n.snapshot) : A(e);
			}), f.appendChild(m), r.append(i, f), N.appendChild(r);
		}
	} else M.classList.add("hidden");
	O(e), k(e), s("manual-section").classList.toggle("hidden", !m);
	let F = s("btn-toggle-manual");
	F.textContent = m ? "Cancel" : "Pair link", F.setAttribute("aria-expanded", String(m)), F.setAttribute("aria-controls", "manual-section");
	let I = r > 0 || e.connect.syncing || !!e.connect.deviceFlow;
	I && !v ? v = setInterval(() => {
		j();
	}, 1e3) : !I && v && (clearInterval(v), v = null);
}, j = async () => {
	let [e, t] = await Promise.all([o({ type: "getSnapshot" }), x()]);
	p = t, e.ok && e.snapshot && A(e.snapshot);
}, M = async () => {
	let [e, t, n] = await Promise.all([
		o({ type: "getSnapshot" }),
		b(),
		x()
	]);
	f = t, p = n, e.ok && e.snapshot && A(e.snapshot);
};
s("btn-empty-connect").addEventListener("click", () => {
	d && E(d);
});
var N = (e = !1) => {
	m = !1;
	let t = s("pair-status");
	t.textContent = "", t.className = "feedback hidden", d && A(d), e && s("btn-toggle-manual").focus();
};
s("btn-toggle-manual").addEventListener("click", () => {
	m ? N(!1) : (m = !0, d && A(d), s("pair-input").focus());
}), s("btn-pause").addEventListener("click", async () => {
	let e = await o({
		type: "updateSettings",
		paused: !(d?.settings.paused ?? !1)
	});
	e.ok && e.snapshot && A(e.snapshot);
}), s("btn-stop-all").addEventListener("click", async () => {
	let e = await o({ type: "stopAll" });
	p = await x(), e.ok && e.snapshot && A(e.snapshot);
}), s("opt-incognito").addEventListener("change", async (e) => {
	let t = await o({
		type: "updateSettings",
		incognito: e.currentTarget.checked
	});
	t.ok && t.snapshot && A(t.snapshot);
});
var P = async () => {
	let e = s("pair-input"), t = s("pair-status"), n = e.value.trim();
	if (!n) {
		t.textContent = "Paste a pairing link from Settings → Browser.", t.className = "feedback feedback-err";
		return;
	}
	t.textContent = "Connecting…", t.className = "feedback";
	let r = await o({
		type: "pair",
		raw: n
	});
	r.ok && r.snapshot ? (e.value = "", m = !1, t.textContent = "", t.className = "feedback hidden", p = await x(), A(r.snapshot)) : (t.textContent = r.error ?? "Could not pair with that link.", t.className = "feedback feedback-err");
};
s("btn-pair").addEventListener("click", () => {
	P();
}), s("pair-input").addEventListener("keydown", (e) => {
	e.key === "Enter" && (e.preventDefault(), P());
}), s("btn-profile-orb").addEventListener("click", (e) => {
	e.stopPropagation(), h = !h, d && O(d);
}), document.addEventListener("click", (e) => {
	h && (s("profile-wrap").contains(e.target) || (h = !1, d && O(d)));
}), document.addEventListener("keydown", (e) => {
	e.key === "Escape" && h ? (e.preventDefault(), h = !1, d && O(d), s("btn-profile-orb").focus()) : e.key === "Escape" && m && (e.preventDefault(), N(!0));
}), window.addEventListener("unload", () => {
	v && clearInterval(v);
}), M();
