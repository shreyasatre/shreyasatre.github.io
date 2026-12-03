// shreyasatre.github.io
// Reads writings/index.json (built by the Obsidian publish workflow) and renders the home page,
// calendar, sidebar, archive and essays in place. Addresses:
//   /                 home
//   /?post=<slug>     one essay (writings/<slug>.md)
//   /?view=archive    all writings
(function () {
    "use strict";

    var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
        "August", "September", "October", "November", "December"];
    var SHORT = MONTHS.map(function (m) { return m.slice(0, 3); });
    var RECENT_COUNT = 7;
    var PHONE = window.matchMedia("(max-width: 880px)");
    var PHONE_WEEKS = 20;

    var entries = [];       // newest first
    var bySlug = {};
    var byDay = {};
    var openMonths = {};
    var picked = null;      // slug previewed on the calendar
    var current = null;     // slug of the essay on screen

    var $ = function (id) { return document.getElementById(id); };

    // Small DOM helper: el("a", {href: "/"}, "text", childNode)
    function el(tag, attrs) {
        var node = document.createElement(tag);
        Object.keys(attrs || {}).forEach(function (k) {
            var v = attrs[k];
            if (v === null || v === undefined || v === false) return;
            if (k === "class") node.className = v;
            else if (k === "text") node.textContent = v;
            else if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), v);
            else node.setAttribute(k, v === true ? "" : v);
        });
        for (var i = 2; i < arguments.length; i++) {
            var c = arguments[i];
            if (c === null || c === undefined) continue;
            node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
        }
        return node;
    }

    function dayKey(d) { return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); }
    function startOfToday() { var t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
    function daysBetween(a, b) { return Math.round((b - a) / 86400000); }
    function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }
    function formatNumber(n) { return n.toLocaleString("en-US"); }

    function prepare(list) {
        entries = list
            .filter(function (e) { return e && e.slug && e.title && /^\d{4}-\d{2}-\d{2}$/.test(e.date); })
            .map(function (e) {
                var p = e.date.split("-").map(Number);
                var d = new Date(p[0], p[1] - 1, p[2]);
                return {
                    slug: e.slug, title: e.title, excerpt: e.excerpt || "", words: e.words || 0,
                    dateObj: d,
                    short: SHORT[d.getMonth()] + " " + d.getDate(),
                    long: MONTHS[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear(),
                    dd: (d.getDate() < 10 ? "0" : "") + d.getDate(),
                    monthKey: d.getFullYear() + "-" + d.getMonth(),
                    monthLabel: MONTHS[d.getMonth()] + " " + d.getFullYear()
                };
            })
            .sort(function (a, b) { return b.dateObj - a.dateObj; });
        bySlug = {}; byDay = {};
        entries.forEach(function (e) { bySlug[e.slug] = e; byDay[dayKey(e.dateObj)] = e; });
    }

    function groupByMonth(list) {
        var groups = [];
        list.forEach(function (e) {
            var g = groups[groups.length - 1];
            if (!g || g.key !== e.monthKey) { g = { key: e.monthKey, label: e.monthLabel, items: [] }; groups.push(g); }
            g.items.push(e);
        });
        return groups;
    }

    // ---------- Navigation ----------
    function postHref(slug) { return "/?post=" + encodeURIComponent(slug); }

    function navigate(href, push) {
        var url = new URL(href, location.origin);
        if (push !== false && url.href !== location.href) history.pushState({}, "", url.pathname + url.search);
        route();
        window.scrollTo(0, 0);
    }

    // Links marked data-nav, and any link to "/?..." on this site, load in place.
    document.addEventListener("click", function (ev) {
        var a = ev.target.closest && ev.target.closest("a");
        if (!a || ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
        var url = new URL(a.href, location.href);
        if (url.origin !== location.origin || url.pathname !== "/") return;
        ev.preventDefault();
        navigate(url.href);
    });
    window.addEventListener("popstate", function () { route(); });

    function route() {
        var params = new URLSearchParams(location.search);
        var slug = params.get("post");
        var view = slug ? "essay" : params.get("view") === "archive" ? "archive" : "home";
        document.body.dataset.view = view;
        $("view-home").hidden = view !== "home";
        $("view-essay").hidden = view !== "essay";
        $("view-archive").hidden = view !== "archive";
        current = view === "essay" ? slug : null;
        if (view === "home") { picked = null; renderHome(); document.title = "shreyas atre"; }
        if (view === "archive") { renderArchive(); document.title = "All writings — shreyas atre"; }
        if (view === "essay") renderEssay(slug);
        renderSidebar();
        if (view !== "home") $("main").focus({ preventScroll: true });
    }

    // ---------- Theme ----------
    var SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';
    var MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

    function paintToggles() {
        var dark = document.documentElement.dataset.theme !== "light";
        document.querySelectorAll(".theme-toggle").forEach(function (b) {
            b.innerHTML = dark ? SUN : MOON;   // the icon shows the mode you'd switch to
            b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
            b.title = b.getAttribute("aria-label");
        });
    }
    document.querySelectorAll(".theme-toggle").forEach(function (b) {
        b.addEventListener("click", function () {
            var light = document.documentElement.dataset.theme !== "light";
            document.documentElement.dataset.theme = light ? "light" : "dark";
            try { localStorage.setItem("theme", light ? "light" : "dark"); } catch (e) {}
            paintToggles();
        });
    });

    // ---------- Sidebar ----------
    function row(e, dateField) {
        return el("a", {
            class: "row", href: postHref(e.slug),
            "aria-current": e.slug === current ? "page" : null
        }, el("span", { class: dateField === "dd" ? "dd" : "d", text: e[dateField || "short"] }), el("span", { class: "t", text: e.title }));
    }

    function renderSidebar() {
        var q = $("search").value.trim().toLowerCase();
        $("results").hidden = !q;
        $("browse").hidden = !!q;
        if (q) {
            var found = entries.filter(function (e) { return e.title.toLowerCase().indexOf(q) !== -1; });
            $("results-label").textContent = plural(found.length, "result");
            $("results-list").replaceChildren.apply($("results-list"), found.map(function (e) { return row(e); }));
            return;
        }
        var recent = entries.slice(0, RECENT_COUNT);
        $("recent").replaceChildren.apply($("recent"), recent.length
            ? recent.map(function (e) { return row(e); })
            : [el("p", { class: "empty-note", text: "Nothing published yet." })]);

        var months = groupByMonth(entries).map(function (g) {
            var open = !!openMonths[g.key];
            var id = "month-" + g.key;
            return el("div", null,
                el("button", {
                    type: "button", class: "row", "aria-expanded": String(open), "aria-controls": id,
                    onclick: function () { openMonths[g.key] = !open; renderSidebar(); }
                }, el("span", { class: "chev", text: open ? "▾" : "▸" }), el("span", { class: "t", text: g.label }), el("span", { class: "n", text: String(g.items.length) })),
                open ? el.apply(null, ["div", { class: "month-items", id: id }].concat(g.items.map(function (e) { return row(e, "dd"); }))) : null
            );
        });
        $("months").replaceChildren.apply($("months"), months);
    }
    $("search").addEventListener("input", renderSidebar);

    // ---------- Home: stats, calendar, latest ----------
    // A streak counts days written. One missed day is forgiven (GRACE_DAYS); two in a row end it.
    var GRACE_DAYS = 1;
    function streaks() {
        var maxGap = GRACE_DAYS + 1;
        var longest = 0, run = 0, prev = null;
        entries.slice().reverse().forEach(function (e) {           // oldest first
            var gap = prev ? daysBetween(prev, e.dateObj) : null;
            if (gap === 0) return;                                  // a second essay on the same day
            run = gap !== null && gap <= maxGap ? run + 1 : 1;
            longest = Math.max(longest, run);
            prev = e.dateObj;
        });
        var current = 0;
        if (entries.length && daysBetween(entries[0].dateObj, startOfToday()) <= maxGap) {
            current = 1;
            for (var i = 0; i + 1 < entries.length; i++) {          // newest first
                var g = daysBetween(entries[i + 1].dateObj, entries[i].dateObj);
                if (g === 0) continue;
                if (g > maxGap) break;
                current++;
            }
        }
        return { current: current, longest: longest };
    }

    function renderStats() {
        var year = new Date().getFullYear();
        var s = streaks();
        var total = entries.reduce(function (n, e) { return n + e.words; }, 0);
        var thisYear = entries.reduce(function (n, e) { return n + (e.dateObj.getFullYear() === year ? e.words : 0); }, 0);
        var avg = entries.length ? Math.round(total / entries.length) : 0;
        var stats = [
            [formatNumber(entries.length), entries.length === 1 ? "essay" : "essays"],
            [plural(s.current, "day"), "current streak"],
            [plural(s.longest, "day"), "longest streak"],
            [formatNumber(thisYear), "words this year"],
            [formatNumber(avg), "avg words per essay"]
        ];
        $("stats").replaceChildren.apply($("stats"), stats.map(function (st) {
            return el("div", { class: "stat" }, el("span", { class: "v", text: st[0] }), el("span", { class: "l", text: st[1] }));
        }));
    }

    function renderCalendar() {
        var today = startOfToday();
        var start, weeks, inRange;
        if (PHONE.matches) {
            weeks = PHONE_WEEKS;
            start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() - (weeks - 1) * 7);
            inRange = function (d) { return d <= today; };
            $("calendar-title").textContent = "Last " + weeks + " weeks";
        } else {
            var year = today.getFullYear();
            var jan1 = new Date(year, 0, 1);
            start = new Date(year, 0, 1 - jan1.getDay());
            weeks = Math.ceil((daysBetween(start, new Date(year, 11, 31)) + 1) / 7);
            inRange = function (d) { return d.getFullYear() === year; };
            $("calendar-title").textContent = String(year);
        }

        var monthLabels = [el("span")], cells = [];
        for (var w = 0; w < weeks; w++) {
            var label = "";
            for (var k = 0; k < 7; k++) {
                var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + k);
                var dateText = SHORT[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
                if (!inRange(d)) { cells.push(el("span", { class: "cell out", "aria-hidden": "true" })); continue; }
                if (d.getDate() === 1) label = SHORT[d.getMonth()];
                var e = byDay[dayKey(d)];
                var isToday = d.getTime() === today.getTime();
                cells.push(e
                    ? el("button", {
                        type: "button", class: "cell" + (isToday ? " today" : ""),
                        "aria-label": dateText + ": " + e.title, title: dateText + ": " + e.title,
                        "aria-pressed": String(picked === e.slug),
                        onclick: (function (slug) { return function () { picked = slug; renderCalendar(); renderPreview(); }; })(e.slug)
                    })
                    : el("span", { class: "cell" + (isToday ? " today" : ""), title: dateText + ": no writing" }));
            }
            monthLabels.push(el("span", { text: label }));
        }
        var wrap = $("grid");
        wrap.style.setProperty("--weeks", weeks);
        wrap.replaceChildren(
            el.apply(null, ["div", { class: "months-row", "aria-hidden": "true" }].concat(monthLabels)),
            el("div", { class: "grid-body" },
                el("div", { class: "weekdays", "aria-hidden": "true" },
                    el("span"), el("span", { text: "Mon" }), el("span"), el("span", { text: "Wed" }), el("span"), el("span", { text: "Fri" }), el("span")),
                el.apply(null, ["div", { class: "cells", role: "group", "aria-label": "Days with writing" }].concat(cells)))
        );
    }

    function teaser(text) {
        return text.length > 150 ? text.slice(0, 147).replace(/\s+\S*$/, "") + "…" : text;
    }

    function renderPreview() {
        var box = $("preview");
        var e = picked && bySlug[picked];
        if (!e) {
            box.replaceChildren(el("p", { class: "muted hint", text: entries.length ? "Pick a filled day to preview it." : "Nothing published yet." }));
            return;
        }
        box.replaceChildren(el("div", { class: "card" },
            el("span", { class: "date", text: e.long }),
            el("span", { class: "title", text: e.title }),
            e.excerpt ? el("span", { class: "teaser", text: teaser(e.excerpt) }) : null,
            el("div", { class: "actions" },
                el("a", { class: "btn", href: postHref(e.slug), text: "Open essay" }),
                el("button", { type: "button", class: "btn quiet", text: "Close", onclick: function () { picked = null; renderCalendar(); renderPreview(); } }))
        ));
    }

    function renderLatest() {
        var e = entries[0];
        $("latest").hidden = !e;
        if (!e) return;
        var ago = daysBetween(e.dateObj, startOfToday());
        $("latest-label").textContent = ago === 0 ? "today’s essay" : ago === 1 ? "yesterday’s essay" : "latest essay · " + e.short;
        $("latest-title").textContent = e.title;
        $("latest-excerpt").textContent = e.excerpt;
        $("latest-link").href = postHref(e.slug);
    }

    function renderHome() { renderStats(); renderCalendar(); renderPreview(); renderLatest(); }
    PHONE.addEventListener("change", function () { if (document.body.dataset.view === "home") renderCalendar(); });

    // ---------- Essay ----------
    var essayRequest = 0;

    function renderEssay(slug) {
        var e = bySlug[slug];
        var request = ++essayRequest;
        $("essay-title").textContent = e ? e.title : "Writing not found.";
        $("essay-date").textContent = e ? e.long + "." : "";
        $("essay-body").replaceChildren();
        renderPager(e);
        document.title = (e ? e.title : "Not found") + " — shreyas atre";
        if (!e) return;
        fetch("/writings/" + encodeURIComponent(slug) + ".md")
            .then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); })
            .then(function (md) {
                if (request !== essayRequest) return;
                md = md.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")      // front matter, if any
                    .replace(/^\s*#\s+.*\r?\n/, "")                          // title: shown from index.json
                    .replace(/^\s*[_*][A-Za-z]+ \d{1,2}, \d{4}\.?[_*]\s*\r?\n/, ""); // italic date line
                $("essay-body").innerHTML = window.marked.parse(md);
            })
            .catch(function () {
                if (request === essayRequest) $("essay-body").replaceChildren(el("p", { class: "muted", text: "This writing could not be loaded." }));
            });
    }

    function renderPager(e) {
        var i = e ? entries.indexOf(e) : -1;
        var older = i >= 0 ? entries[i + 1] : null;
        var newer = i > 0 ? entries[i - 1] : null;
        [["pager-older", older], ["pager-newer", newer]].forEach(function (p) {
            var a = $(p[0]);
            a.hidden = !p[1];
            if (p[1]) { a.href = postHref(p[1].slug); a.querySelector(".t").textContent = p[1].title; }
        });
    }

    // ---------- Archive ----------
    function renderArchive() {
        $("archive-count").textContent = plural(entries.length, "essay");
        $("archive").replaceChildren.apply($("archive"), groupByMonth(entries).map(function (g) {
            return el.apply(null, ["section", { class: "archive-month" }, el("h2", { text: g.label })]
                .concat(g.items.map(function (e) { return row(e, "dd"); })));
        }));
    }

    // ---------- Start ----------
    paintToggles();
    fetch("/writings/index.json", { cache: "no-cache" })
        .then(function (r) { return r.ok ? r.json() : []; })
        .catch(function () { return []; })
        .then(function (list) {
            prepare(Array.isArray(list) ? list : []);
            route();
            requestAnimationFrame(function () { document.body.classList.add("ready"); });
        });
})();
