/**
 * presetService.js - Management of dynamic Gold Items, Silver Items, and Purity % Presets.
 * Allows shopkeepers to customize product categories and purity options dynamically.
 */

const STORAGE_KEYS = {
    GOLD_ITEMS: "app_preset_gold_items",
    SILVER_ITEMS: "app_preset_silver_items",
    PURITY_PRESETS: "app_preset_purity_list",
};

export const DEFAULT_GOLD_ITEMS = [
    "Ring",
    "Chain",
    "Bangles",
    "Necklace",
    "Earrings",
    "Pendant",
    "Mangalsutra",
    "Coin",
    "Kada",
    "Bracelet"
];

export const DEFAULT_SILVER_ITEMS = [
    "Ring",
    "Bracelet",
    "Payal (Anklet)",
    "Chain",
    "Kada",
    "Utensils",
    "Coin",
    "Idol (Murti)"
];

export const DEFAULT_PURITY_PRESETS = [
    "99.9",
    "91.6",
    "84.0",
    "75.0",
    "70.0",
    "58.5"
];

const notifyChange = () => {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("presetsUpdated"));
    }
};

export const getGoldItemPresets = () => {
    try {
        const stored = localStorage.getItem(STORAGE_KEYS.GOLD_ITEMS);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
    } catch (e) {
        console.error("Failed to read gold item presets:", e);
    }
    return DEFAULT_GOLD_ITEMS;
};

export const saveGoldItemPresets = (items) => {
    const clean = Array.from(new Set(items.map(s => String(s).trim()).filter(Boolean)));
    localStorage.setItem(STORAGE_KEYS.GOLD_ITEMS, JSON.stringify(clean));
    notifyChange();
    return clean;
};

export const addGoldItemPreset = (item) => {
    const current = getGoldItemPresets();
    const clean = String(item).trim();
    if (!clean) return current;
    if (!current.some(i => i.toLowerCase() === clean.toLowerCase())) {
        const updated = [...current, clean];
        saveGoldItemPresets(updated);
        return updated;
    }
    return current;
};

export const removeGoldItemPreset = (item) => {
    const current = getGoldItemPresets();
    const updated = current.filter(i => i.toLowerCase() !== String(item).toLowerCase());
    saveGoldItemPresets(updated);
    return updated;
};

export const getSilverItemPresets = () => {
    try {
        const stored = localStorage.getItem(STORAGE_KEYS.SILVER_ITEMS);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
    } catch (e) {
        console.error("Failed to read silver item presets:", e);
    }
    return DEFAULT_SILVER_ITEMS;
};

export const saveSilverItemPresets = (items) => {
    const clean = Array.from(new Set(items.map(s => String(s).trim()).filter(Boolean)));
    localStorage.setItem(STORAGE_KEYS.SILVER_ITEMS, JSON.stringify(clean));
    notifyChange();
    return clean;
};

export const addSilverItemPreset = (item) => {
    const current = getSilverItemPresets();
    const clean = String(item).trim();
    if (!clean) return current;
    if (!current.some(i => i.toLowerCase() === clean.toLowerCase())) {
        const updated = [...current, clean];
        saveSilverItemPresets(updated);
        return updated;
    }
    return current;
};

export const removeSilverItemPreset = (item) => {
    const current = getSilverItemPresets();
    const updated = current.filter(i => i.toLowerCase() !== String(item).toLowerCase());
    saveSilverItemPresets(updated);
    return updated;
};

export const getPurityPresets = () => {
    try {
        const stored = localStorage.getItem(STORAGE_KEYS.PURITY_PRESETS);
        if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
    } catch (e) {
        console.error("Failed to read purity presets:", e);
    }
    return DEFAULT_PURITY_PRESETS;
};

export const savePurityPresets = (list) => {
    const clean = Array.from(new Set(list.map(s => String(s).trim()).filter(Boolean)));
    localStorage.setItem(STORAGE_KEYS.PURITY_PRESETS, JSON.stringify(clean));
    notifyChange();
    return clean;
};

export const addPurityPreset = (val) => {
    const current = getPurityPresets();
    const clean = String(val).trim();
    if (!clean || isNaN(parseFloat(clean))) return current;
    const formatted = parseFloat(clean).toFixed(1);
    if (!current.includes(formatted)) {
        const updated = [...current, formatted].sort((a, b) => parseFloat(b) - parseFloat(a));
        savePurityPresets(updated);
        return updated;
    }
    return current;
};

export const removePurityPreset = (val) => {
    const current = getPurityPresets();
    const clean = String(val).trim();
    const updated = current.filter(p => p !== clean && parseFloat(p) !== parseFloat(clean));
    savePurityPresets(updated);
    return updated;
};

export const resetPresetsToDefault = () => {
    localStorage.setItem(STORAGE_KEYS.GOLD_ITEMS, JSON.stringify(DEFAULT_GOLD_ITEMS));
    localStorage.setItem(STORAGE_KEYS.SILVER_ITEMS, JSON.stringify(DEFAULT_SILVER_ITEMS));
    localStorage.setItem(STORAGE_KEYS.PURITY_PRESETS, JSON.stringify(DEFAULT_PURITY_PRESETS));
    notifyChange();
    return {
        goldItems: DEFAULT_GOLD_ITEMS,
        silverItems: DEFAULT_SILVER_ITEMS,
        purityList: DEFAULT_PURITY_PRESETS,
    };
};

export const getPurityLabel = (val) => {
    const num = parseFloat(val);
    if (isNaN(num)) return "";
    if (Math.abs(num - 99.9) < 0.1 || Math.abs(num - 100) < 0.1) return "(24K Pure)";
    if (Math.abs(num - 91.6) < 0.1) return "(22K - 916)";
    if (Math.abs(num - 84.0) < 0.1) return "(20K)";
    if (Math.abs(num - 75.0) < 0.1) return "(18K - 750)";
    if (Math.abs(num - 70.0) < 0.1) return "(16K)";
    if (Math.abs(num - 58.5) < 0.1) return "(14K - 585)";
    return "";
};

