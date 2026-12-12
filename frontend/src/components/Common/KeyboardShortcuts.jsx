import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

/**
 * Global Keyboard Shortcuts Manager
 * 
 * Shortcuts:
 * - Ctrl + L: Go to /calculator (lock page, preserving redirect)
 * - 1: Go to /dashboard
 * - 2: Go to /analytics
 * - 3: Go to /risk-assessment
 * - 4: Go to /settings
 * - 5: Go to /unsecured (routes to /unsecured-loan)
 * - Ctrl + C: Add customer on secured and unsecured pages (when no text is selected)
 * - Esc: Close any open modal / popup window
 * - Alt + R: Focus and select search bar (if current page supports search)
 */
export default function KeyboardShortcuts() {
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        const isModalOpen = () => {
            return (
                document.querySelectorAll(
                    '.modal-backdrop, .rates-modal-backdrop, .ch-modal-overlay, .dz-modal-backdrop, [role="dialog"], .security-popup-container, .manage-loans-container, .pay-kisht-modal, .add-unsecured-modal, .pb-overlay, .risk-detail-overlay, .recover-modal-overlay'
                ).length > 0
            );
        };

        const isEditable = (el) => {
            if (!el || el === document || el === window) return false;
            const tag = el.tagName ? el.tagName.toLowerCase() : "";
            if (
                tag === "input" ||
                tag === "textarea" ||
                tag === "select" ||
                el.isContentEditable ||
                el.getAttribute?.("role") === "textbox"
            ) {
                return true;
            }
            return Boolean(el.closest?.('input, textarea, select, [contenteditable="true"]'));
        };

        const handleKeyDown = (e) => {
            // ----------------------------------------------------
            // 1. ESC: Close any pop-up window / modal
            // ----------------------------------------------------
            if (e.key === "Escape" || e.code === "Escape") {
                const modals = document.querySelectorAll(
                    '.modal-backdrop, .rates-modal-backdrop, .ch-modal-overlay, .dz-modal-backdrop, [role="dialog"], .security-popup-container'
                );

                if (modals.length > 0) {
                    e.preventDefault();
                    e.stopPropagation();
                    const topModal = modals[modals.length - 1];

                    // Look for known close buttons
                    const closeBtn =
                        topModal.querySelector(
                            '.modal-close-btn, .security-popup-btn-cancel, .rates-modal-close-btn, .ch-btn-close, .modal-close-cross, .btn-modal-back, .dz-modal-close, [aria-label="Close"], button.close'
                        ) ||
                        Array.from(topModal.querySelectorAll("button")).find((btn) => {
                            const text = (btn.innerText || "").trim().toLowerCase();
                            return text === "✕" || text === "×" || text === "cancel" || text === "close";
                        });

                    if (closeBtn) {
                        closeBtn.click();
                    } else if (typeof topModal.click === "function") {
                        topModal.click();
                    }
                    return;
                }

                // If mobile drawer is open, close it
                const mobileDrawer = document.querySelector(".obsidian-mobile-drawer");
                if (mobileDrawer) {
                    const menuTrigger = document.querySelector(".obsidian-menu-trigger");
                    if (menuTrigger) {
                        e.preventDefault();
                        e.stopPropagation();
                        menuTrigger.click();
                        return;
                    }
                }
            }

            // ----------------------------------------------------
            // 2. Ctrl + L: Go to /calculator (lock page)
            // ----------------------------------------------------
            if (
                (e.ctrlKey || e.metaKey) &&
                !e.altKey &&
                (e.key === "l" || e.key === "L" || e.code === "KeyL")
            ) {
                e.preventDefault();
                e.stopPropagation();
                navigate("/calculator", { state: { lockedFrom: location.pathname } });
                return;
            }

            // ----------------------------------------------------
            // 3. Alt + R: Search (if page supports search)
            // ----------------------------------------------------
            if (
                e.altKey &&
                !e.ctrlKey &&
                !e.metaKey &&
                (e.key === "r" || e.key === "R" || e.code === "KeyR")
            ) {
                const modals = document.querySelectorAll(
                    '.modal-backdrop, .rates-modal-backdrop, .ch-modal-overlay, .dz-modal-backdrop, [role="dialog"]'
                );
                let searchInput = null;

                // Check active modal first
                if (modals.length > 0) {
                    const topModal = modals[modals.length - 1];
                    searchInput = topModal.querySelector(
                        'input.search-input, .dz-search-input, input[type="search"], input[placeholder*="search" i], input[placeholder*="Search" i]'
                    );
                }

                // If not in modal, find on page
                if (!searchInput) {
                    searchInput = document.querySelector(
                        'input.search-input, .ledger-search-input, .dz-search-input, .risk-search-wrapper input, input[type="search"], input[placeholder*="search" i], input[placeholder*="Search" i], input[placeholder*="शोध" i], input[placeholder*="શોધો" i]'
                    );
                }

                if (searchInput) {
                    e.preventDefault();
                    e.stopPropagation();
                    searchInput.focus();
                    if (typeof searchInput.select === "function") {
                        searchInput.select();
                    }
                    return;
                }
            }

            // ----------------------------------------------------
            // 4. Ctrl + C: Add customer on secured and unsecured pages
            // ----------------------------------------------------
            if (
                (e.ctrlKey || e.metaKey) &&
                !e.altKey &&
                (e.key === "c" || e.key === "C" || e.code === "KeyC")
            ) {
                const selection = window.getSelection();
                const hasTextSelected = (selection && selection.toString().length > 0);
                const activeEl = document.activeElement;
                const isInputWithSelection =
                    activeEl &&
                    (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA") &&
                    typeof activeEl.selectionStart === "number" &&
                    activeEl.selectionStart !== activeEl.selectionEnd;

                // If user is copying selected text, do not hijack copy!
                if (hasTextSelected || isInputWithSelection) {
                    return;
                }

                // If a modal is already open, do not open add customer modal
                if (isModalOpen()) {
                    return;
                }

                const currentPath = (location.pathname || "").toLowerCase();
                const isSecuredOrUnsecuredPage = [
                    "/dashboard",
                    "/secure-folder",
                    "/unsecured-loan",
                    "/unsecured"
                ].some((p) => currentPath === p || currentPath.startsWith(p + "/"));

                const addCustomerBtn =
                    document.getElementById("nav-add-customer-btn") ||
                    document.querySelector('[data-action="add-customer"]');

                if (isSecuredOrUnsecuredPage && addCustomerBtn) {
                    e.preventDefault();
                    e.stopPropagation();
                    addCustomerBtn.click();
                    return;
                }
            }

            // ----------------------------------------------------
            // 5. Number keys (1, 2, 3, 4, 5): Page Navigation
            // Only when NOT editing inside an input/textarea and NO modal is open
            // ----------------------------------------------------
            if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
                const activeEl = document.activeElement;

                if (!isEditable(e.target) && !isEditable(activeEl) && !isModalOpen()) {
                    if (e.key === "1" || e.code === "Digit1" || e.code === "Numpad1") {
                        e.preventDefault();
                        navigate("/dashboard");
                        return;
                    }
                    if (e.key === "2" || e.code === "Digit2" || e.code === "Numpad2") {
                        e.preventDefault();
                        navigate("/analytics");
                        return;
                    }
                    if (e.key === "3" || e.code === "Digit3" || e.code === "Numpad3") {
                        e.preventDefault();
                        navigate("/risk-assessment");
                        return;
                    }
                    if (e.key === "4" || e.code === "Digit4" || e.code === "Numpad4") {
                        e.preventDefault();
                        navigate("/settings");
                        return;
                    }
                    if (e.key === "5" || e.code === "Digit5" || e.code === "Numpad5") {
                        e.preventDefault();
                        navigate("/unsecured-loan");
                        return;
                    }
                    if (e.key === "6" || e.code === "Digit6" || e.code === "Numpad6") {
                        e.preventDefault();
                        navigate("/lockers");
                        return;
                    }
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown, true);
        return () => {
            window.removeEventListener("keydown", handleKeyDown, true);
        };
    }, [navigate, location.pathname]);

    return null;
}
