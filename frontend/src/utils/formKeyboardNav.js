/**
 * Handle Enter (next field) and Ctrl+Enter (previous field) navigation
 * inside Create / Edit Customer & Loan forms.
 */
export const handleFormEnterNavigation = (e) => {
  if (e.key !== "Enter" || e.nativeEvent?.isComposing) {
    return;
  }

  // Prevent holding down Enter from rapid-firing field navigation or repeated form submits.
  if (e.repeat) {
    e.preventDefault();
    return;
  }

  const isBackward = Boolean(e.ctrlKey && !e.altKey && !e.metaKey);
  const isForward = Boolean(!e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey);

  if (!isBackward && !isForward) {
    return;
  }

  const form = e.currentTarget;
  const activeEl = document.activeElement;
  if (!form || !activeEl || !form.contains(activeEl)) {
    return;
  }

  // Allow Enter inside textarea when not navigating backward, unless explicit field nav desired;
  // allow normal Enter submit when focus is already on the submit button.
  if (isForward && activeEl.tagName === "BUTTON" && activeEl.type === "submit") {
    return;
  }

  const rawControls = Array.from(
    form.querySelectorAll('input, select, textarea, button[type="submit"]')
  );

  const seenRadioGroups = new Set();
  const navigable = rawControls.filter((el) => {
    if (el.disabled || el.readOnly) return false;
    if (el.type === "hidden") return false;
    if (el.getAttribute("tabindex") === "-1") return false;
    if (el.offsetParent === null) return false;

    if (el.type === "radio" && el.name) {
      if (seenRadioGroups.has(el.name)) return false;
      seenRadioGroups.add(el.name);
    }
    return true;
  });

  if (navigable.length === 0) return;

  // Map unchecked active radio to its group's representative entry if needed
  let currentIndex = navigable.indexOf(activeEl);
  if (currentIndex === -1 && activeEl.type === "radio" && activeEl.name) {
    currentIndex = navigable.findIndex(
      (el) => el.type === "radio" && el.name === activeEl.name
    );
  }

  if (currentIndex === -1) return;

  const targetIndex = isBackward ? currentIndex - 1 : currentIndex + 1;
  if (targetIndex < 0 || targetIndex >= navigable.length) {
    if (isBackward) e.preventDefault();
    return;
  }

  e.preventDefault();
  const nextEl = navigable[targetIndex];
  nextEl.focus();
  if (
    typeof nextEl.select === "function" &&
    nextEl.tagName === "INPUT" &&
    ["text", "tel", "number", "search"].includes(nextEl.type)
  ) {
    nextEl.select();
  }
};
