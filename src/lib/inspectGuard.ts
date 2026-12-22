// src/lib/inspectGuard.ts
// Lightweight production client-side deterrent against casual Inspect Element,
// View Source, Save Page, and right-click context menu inspection.
// Note: True security is enforced on the server (no source maps, blocked static
// secrets, strict auth/CSRF, and stripped API payloads).

export function installInspectGuard(): void {
  if (typeof window === "undefined" || !(import.meta as any).env?.PROD) return;

  const isEditableTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName.toLowerCase();
    return (
      tag === "input" ||
      tag === "textarea" ||
      tag === "select" ||
      target.isContentEditable ||
      Boolean(target.closest("[contenteditable='true']"))
    );
  };

  // Block right-click context menu outside editable form/editor fields
  document.addEventListener(
    "contextmenu",
    (e) => {
      if (isEditableTarget(e.target)) return;
      e.preventDefault();
    },
    { capture: true }
  );

  // Block DevTools, View Source, and Save Page keyboard shortcuts
  document.addEventListener(
    "keydown",
    (e) => {
      const key = (e.key || "").toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;
      const shift = e.shiftKey;
      const alt = e.altKey;

      const isDevToolsShortcut =
        e.key === "F12" ||
        // Windows/Linux: Ctrl+Shift+I/J/C/K
        (ctrlOrMeta && shift && (key === "i" || key === "j" || key === "c" || key === "k")) ||
        // macOS: Cmd+Option+I/J/C/U
        (e.metaKey && alt && (key === "i" || key === "j" || key === "c" || key === "u")) ||
        // View Source: Ctrl+U / Cmd+U
        (ctrlOrMeta && !shift && !alt && key === "u") ||
        // Save Page: Ctrl+S / Cmd+S (allow inside admin editor inputs/textarea only if needed)
        (ctrlOrMeta && !shift && !alt && key === "s");

      if (isDevToolsShortcut) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
      return undefined;
    },
    { capture: true }
  );

  // Block dragging images to copy URLs/files directly
  document.addEventListener(
    "dragstart",
    (e) => {
      if (e.target instanceof HTMLImageElement) {
        e.preventDefault();
      }
    },
    { capture: true }
  );
}
