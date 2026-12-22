(() => {
    const STORAGE_KEY = "K12_ANSWERS_CACHE_V1";
    const results_unsupported = {};

    function extractItems(source) {
        const regex = /\bitems\s*:\s*\[/g;
        const arrays = [];
        let match;

        while ((match = regex.exec(source))) {
            const start = source.indexOf("[", match.index);
            let depth = 0, inString = false, escaped = false;

            for (let i = start; i < source.length; i++) {
                const c = source[i];
                if (inString) {
                    if (escaped) escaped = false;
                    else if (c === "\\") escaped = true;
                    else if (c === '"') inString = false;
                    continue;
                }
                if (c === '"') inString = true;
                else if (c === "[") depth++;
                else if (c === "]") {
                    depth--;
                    if (depth === 0) {
                        try {
                            const data = JSON.parse(source.slice(start, i + 1));
                            if (Array.isArray(data)) arrays.push(data);
                        } catch (e) {}
                        regex.lastIndex = i + 1;
                        break;
                    }
                }
            }
        }
        return arrays;
    }

    function htmlContent(html = "") {
        const doc = new DOMParser().parseFromString(String(html), "text/html");
        doc.querySelectorAll("script,style").forEach(e => e.remove());
        doc.querySelectorAll("*").forEach(el => {
            [...el.attributes].forEach(attr => {
                if (attr.name.toLowerCase().startsWith("on")) el.removeAttribute(attr.name);
            });
        });
        return doc.body.innerHTML;
    }

    function plainText(html = "") {
        const doc = new DOMParser().parseFromString(String(html), "text/html");
        doc.querySelectorAll("img").forEach(img => img.replaceWith(img.alt || ""));
        return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
    }

    function extractAll() {
        const results = [];
        const seen = new Set();
        for (const k of Object.keys(results_unsupported)) {
            delete results_unsupported[k];
        }

        const addQuestion = (q) => {
            const id = q._id || q.id || JSON.stringify(q);
            if (seen.has(id)) return;
            seen.add(id);

            const type = q.elementType;
            const question = htmlContent(q.title);

            if (type === "Choice") {
                const correct = (q.choices || [])
                    .map((c, index) => ({
                        letter: String.fromCharCode(65 + index),
                        code: c.answerCode,
                        content: htmlContent(c.answerTitle),
                        correct: String(c.point) === "1"
                    }))
                    .filter(c => c.correct);
                results.push({ type: "Trắc nghiệm", question, answers: correct });
            } else if (type === "OnlyTrueFalseFour") {
                const statements = (q.choices || [])
                    .map(c => ({
                        code: c.answerCode,
                        content: htmlContent(c.questionTitle),
                        answer: String(c.answerTitle).toLowerCase()
                    }))
                    .sort((a, b) => Number(a.code) - Number(b.code));
                results.push({
                    type: "Đúng / Sai",
                    question,
                    answers: statements.map((s, index) => ({
                        letter: String.fromCharCode(65 + index),
                        content: s.content,
                        answer: s.answer === "true" ? "Đúng" : s.answer === "false" ? "Sai" : "Chưa xác định"
                    }))
                });
            } else if (type === "ShortChoice") {
                const parts = [q.answerText1, q.answerText2, q.answerText3, q.answerText4];
                let answer = parts.filter(v => v !== undefined && v !== null).join("");
                if (!answer) answer = q.answerText || "";
                results.push({ type: "Trả lời ngắn", question, answers: [{ content: htmlContent(answer) }] });
            } else {
                results_unsupported = results_unsupported || {};
                (results_unsupported[type || "unknown"] = results_unsupported[type || "unknown"] || []).push(q);

                console.group(`[K12][${type || "unknown"}] ${q._id || q.id || ""}`);
                console.dir(q);
                console.log(JSON.stringify(q, null, 2));
                console.groupEnd();
            }
        };

        document.querySelectorAll("script:not([src])").forEach(script => {
            const source = script.textContent || "";
            if (!source.includes("VHV.using")) return;
            extractItems(source).forEach(items => items.forEach(addQuestion));
        });

        window.K12Answers = results;
        try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(results)); } catch (e) {}
        return results;
    }

    const copyText = async (text) => {
        if (typeof copy === "function") return copy(text);
        if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
    };

    function enableDragAndResize(panel) {
        if (panel.dataset.k12DragResizeBound === "1") return;
        panel.dataset.k12DragResizeBound = "1";

        const header = panel.querySelector("#k12-header");
        let dragState = null;
        let resizeState = null;

        const handle = document.createElement("div");
        handle.id = "k12-resize-handle";
        handle.title = "Kéo để thay đổi kích thước";
        handle.style.cssText = `
            position:fixed;width:14px;height:14px;cursor:nwse-resize;
            z-index:1000000;user-select:none;touch-action:none;
            background:linear-gradient(135deg,transparent 50%,#888 50%,#888 62%,transparent 62%,#888 76%,transparent 76%,#888 90%,transparent 90%);
        `;
        document.body.appendChild(handle);

        const syncHandle = () => {
            if (panel.style.display === "none") {
                handle.style.display = "none";
                return;
            }
            const rect = panel.getBoundingClientRect();
            handle.style.display = "block";
            handle.style.left = `${rect.right - 14}px`;
            handle.style.top = `${rect.bottom - 14}px`;
        };

        panel._k12SyncHandle = syncHandle;

        if (header) {
            header.style.cursor = "move";
            panel.style.userSelect = "none";

panel.addEventListener("pointerdown", (e) => {
    const header = e.target.closest("#k12-header");
    if (!header || e.button !== 0 || e.target.closest("button")) return;

    const rect = panel.getBoundingClientRect();
    dragState = {
        pointerId: e.pointerId,
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top
    };
    panel.setPointerCapture(e.pointerId);
    e.preventDefault();
});

panel.addEventListener("pointermove", (e) => {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    const rect = panel.getBoundingClientRect();
    const maxLeft = Math.max(0, window.innerWidth - rect.width);
    const maxTop = Math.max(0, window.innerHeight - rect.height);
    const left = Math.min(Math.max(0, e.clientX - dragState.offsetX), maxLeft);
    const top = Math.min(Math.max(0, e.clientY - dragState.offsetY), maxTop);
    panel.style.left = `${left}px`;
    panel.style.top = `${top}px`;
    panel.style.right = "auto";
    syncHandle();
});

const endDrag = (e) => {
    if (dragState && e.pointerId === dragState.pointerId) {
        dragState = null;
    }
};
panel.addEventListener("pointerup", endDrag);
panel.addEventListener("pointercancel", endDrag);
        }

        handle.addEventListener("pointerdown", (e) => {
            if (e.button !== 0) return;
            const rect = panel.getBoundingClientRect();
            resizeState = {
                pointerId: e.pointerId,
                startX: e.clientX,
                startY: e.clientY,
                startW: rect.width,
                startH: rect.height,
                left: rect.left,
                top: rect.top
            };
            handle.setPointerCapture(e.pointerId);
            e.preventDefault();
            e.stopPropagation();
        });

        handle.addEventListener("pointermove", (e) => {
            if (!resizeState || e.pointerId !== resizeState.pointerId) return;
            const minW = 220;
            const minH = 90;
            const maxW = Math.max(minW, window.innerWidth - resizeState.left);
            const maxH = Math.max(minH, window.innerHeight - resizeState.top);
            const width = Math.min(Math.max(minW, resizeState.startW + (e.clientX - resizeState.startX)), maxW);
            const height = Math.min(Math.max(minH, resizeState.startH + (e.clientY - resizeState.startY)), maxH);
            panel.style.left = `${resizeState.left}px`;
            panel.style.top = `${resizeState.top}px`;
            panel.style.right = "auto";
            panel.style.width = `${width}px`;
            panel.style.maxWidth = "none";
            panel.style.height = `${height}px`;
            panel.style.maxHeight = "none";
            syncHandle();
        });

        const endResize = (e) => {
            if (resizeState && e.pointerId === resizeState.pointerId) {
                resizeState = null;
            }
        };
        handle.addEventListener("pointerup", endResize);
        handle.addEventListener("pointercancel", endResize);

        if (!window._k12HandleObserverBound) {
            window._k12HandleObserverBound = true;
            window.addEventListener("resize", () => {
                const p = document.getElementById("k12-answer-panel");
                if (p?._k12SyncHandle) p._k12SyncHandle();
            });
            const mo = new MutationObserver(() => {
                const p = document.getElementById("k12-answer-panel");
                if (p?._k12SyncHandle) p._k12SyncHandle();
            });
            mo.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["style"] });
        }

        syncHandle();
    }
    
function ensureK12ImageStyle() {
    if (document.getElementById("k12-panel-img-style")) return;
    const style = document.createElement("style");
    style.id = "k12-panel-img-style";
    style.textContent = `
        #k12-answer-panel img:not([src*="latex.php"]) {
            display: block;
            width: auto;
            max-width: 100%;
            height: auto;
            max-height: 55vh;
            object-fit: contain;
            margin: 6px 0;
        }
    `;
    document.head.appendChild(style);
}

    function createOrRenderPanel(forceRescan = false) {
        let results = window.K12Answers;
        if (forceRescan || !Array.isArray(results)) {
            results = extractAll();
            if (!results.length) {
                try {
                    const cached = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
                    if (Array.isArray(cached)) results = cached;
                } catch (e) {}
            }
            window.K12Answers = results;
        }

        document.getElementById("k12-toggle-btn")?.remove();
        let panel = document.getElementById("k12-answer-panel");
        if (!panel) {
            panel = document.createElement("div");
            panel.id = "k12-answer-panel";
            const panelWidth = Math.min(320, window.innerWidth - 24);
            const panelHeight = Math.min(260, Math.round(window.innerHeight * 0.36));
            const initLeft = Math.max(12, Math.round((window.innerWidth - panelWidth) / 2));
            const initTop = Math.max(12, window.innerHeight - panelHeight - 18);
            panel.style.cssText = `
                position:fixed;z-index:999999;
                left:${initLeft}px;top:${initTop}px;right:12px;width:340px;
                max-width:calc(100vw - 24px);max-height:25vh;overflow:auto;
                background:#fff;color:#222;padding:10px;border:1px solid #ddd;
                border-radius:8px;box-shadow:0 3px 15px #0003;font:12px Arial,sans-serif;
            `;
            document.body.appendChild(panel);
        }

        const counts = {
            choice: results.filter(x => x.type === "Trắc nghiệm").length,
            tf: results.filter(x => x.type === "Đúng / Sai").length,
            short: results.filter(x => x.type === "Trả lời ngắn").length
        };

        panel.innerHTML = `
            <div id="k12-header" style="display:flex;align-items:center;justify-content:space-between;gap:5px;margin-bottom:8px">
                <b style="font-size:13px">K12 Answers (${results.length})</b>
                <div style="display:flex;gap:5px">
                    <button id="k12-rescan" style="cursor:pointer">Quét lại</button>
                    <button id="k12-min" style="cursor:pointer">−</button>
                    <button id="k12-hide" style="cursor:pointer">×</button>
                </div>
            </div>
            <div id="k12-content">
                <div style="font-size:11px;color:#666;margin-bottom:8px">
                    TN: ${counts.choice} | Đ/S: ${counts.tf} | Ngắn: ${counts.short}
                </div>
                <div id="k12-list"></div>
                <div style="display:flex;gap:5px;margin-top:10px">
                    <button id="k12-copy">Copy đáp án</button>
                    <button id="k12-json">Copy JSON</button>
                    <button id="k12-json2">Copy JSON dạng chưa hỗ trợ</button>
                </div>
            </div>
        `;

        panel.style.display = "block";
        panel.querySelector("#k12-hide").onclick = () => {
            panel.style.display = "none";
            panel._k12SyncHandle?.();
        };

        let minimized = false;
        panel.querySelector("#k12-min").onclick = () => {
            minimized = !minimized;
            panel.querySelector("#k12-content").style.display = minimized ? "none" : "block";
            panel.querySelector("#k12-min").textContent = minimized ? "+" : "−";
            panel._k12SyncHandle?.();
        };
        panel.querySelector("#k12-rescan").onclick = () => createOrRenderPanel(true);

        const list = panel.querySelector("#k12-list");
        results.forEach((q, index) => {
            const item = document.createElement("div");
            item.style.cssText = "border-top:1px solid #eee;padding:7px 0;line-height:1.6;";
            const title = document.createElement("div");
            title.style.fontWeight = "bold";
            title.textContent = `${index + 1}. ${q.type}`;
            const question = document.createElement("div");
            question.innerHTML = q.question;
            item.append(title, question);

            (q.answers || []).forEach(a => {
                const row = document.createElement("div");
                row.style.cssText = "color:#078044;margin-left:7px";
                if (q.type === "Trắc nghiệm") row.innerHTML = `<b>${a.letter}.</b> ${a.content}`;
                else if (q.type === "Đúng / Sai") row.innerHTML = `<b>${a.letter}. ${a.answer}</b> — ${a.content}`;
                else row.innerHTML = `<b>Đáp án:</b> ${a.content}`;
                item.appendChild(row);
            });
            list.appendChild(item);
        });
ensureK12ImageStyle();
list.querySelectorAll('img:not([src*="latex.php"])').forEach((img) => {
    img.removeAttribute("width");
    img.removeAttribute("height");
    img.style.removeProperty("width");
    img.style.removeProperty("height");
});
        panel.querySelector("#k12-copy").onclick = () => {
            const text = results.map((q, i) => {
                const answer = (q.answers || []).map(a => {
                    if (q.type === "Trắc nghiệm") return a.letter;
                    if (q.type === "Đúng / Sai") return `${a.letter}: ${a.answer}`;
                    return plainText(a.content);
                }).join(" | ");
                return `${i + 1}. ${answer}`;
            }).join("\n");
            copyText(text);
        };
        panel.querySelector("#k12-json").onclick = () => copyText(JSON.stringify(results, null, 2));
        panel.querySelector("#k12-json2").onclick = () => {
            try {
                copyText(JSON.stringify(results_unsupported, null, 2));
            } catch (e) {
                copyText(String(e));
            }
        };
        enableDragAndResize(panel);
    }

    window.toggleK12Panel = () => {
        const panel = document.getElementById("k12-answer-panel");
        if (!panel) return createOrRenderPanel(true);
        const willShow = panel.style.display === "none";
        panel.style.display = willShow ? "block" : "none";
        panel._k12SyncHandle?.();
    };

    if (window.k12ShortcutHandler) {
        document.removeEventListener("keydown", window.k12ShortcutHandler, true);
    }
    window.k12ShortcutHandler = (event) => {
        if (event.altKey && event.key.toLowerCase() === "q") {
            event.preventDefault();
            event.stopPropagation();
            window.toggleK12Panel?.();
        }
    };
    document.addEventListener("keydown", window.k12ShortcutHandler, true);
})();
