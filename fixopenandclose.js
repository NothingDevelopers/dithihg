window.addEventListener("keydown", (event) => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === "KeyQ") {
        event.preventDefault();
        event.stopPropagation();
        window.toggleK12Panel?.();
    }
}, true);

['keydown', 'keyup', 'keypress'].forEach(event => {
    window.addEventListener(event, e => e.stopImmediatePropagation(), true);
    document.addEventListener(event, e => e.stopImmediatePropagation(), true);
});
