/**
 * Input sanitization and validation utilities for Gold Loan System.
 * Ensures strict field-wise data integrity:
 * - Names and Item names: Strictly letters and spaces only.
 * - Mobile numbers: Strictly integer digits (0-9), max 10 digits.
 * - Numerical inputs: Positive numbers/decimals only.
 * - Blocks unwanted symbols: ` ' " ; < > \ etc. across all inputs.
 */

// ==========================================
// 1. REAL-TIME INPUT SANITIZERS (onChange)
// ==========================================

/**
 * Capitalize the first character and every character immediately after a space.
 * Preserves existing uppercase letters (e.g. "MG Road").
 */
export function capitalizeAfterSpace(value) {
    if (!value) return "";
    return value.replace(/(^|\s)([a-z])/g, (_, prefix, ch) => prefix + ch.toUpperCase());
}

/**
 * Filter Customer Name:
 * - Allows ONLY alphabetic characters (A-Z, a-z) and spaces.
 * - Blocks all digits, symbols (` ' " . ; , etc.), and special characters.
 * - Disallows multiple consecutive spaces.
 * - Capitalizes the first character and every character after a space.
 */
export function sanitizeCustomerName(value) {
    if (!value) return "";
    const cleaned = value
        .replace(/[^a-zA-Z\s]/g, "")
        .replace(/^\s+/, "")
        .replace(/\s{2,}/g, " ");
    return capitalizeAfterSpace(cleaned);
}

/**
 * Filter Mobile Number:
 * - Allows ONLY digits (0-9).
 * - Caps at 10 digits (Standard Indian Mobile Number).
 * - Blocks letters, spaces, decimals, quotes, and symbols.
 */
export function sanitizeMobile(value) {
    if (!value) return "";
    return value.replace(/\D/g, "").slice(0, 10);
}

/**
 * Filter Gold / Silver Item Name:
 * - User requirement: "if the text box i use for gold itam so only string data"
 * - Allows ONLY alphabetic characters (A-Z, a-z) and spaces.
 * - Blocks numbers, quotes, punctuation, symbols (` ' " . ; etc.).
 * - Capitalizes the first character and every character after a space.
 */
export function sanitizeItemName(value) {
    if (!value) return "";
    const cleaned = value
        .replace(/[^a-zA-Z\s]/g, "")
        .replace(/^\s+/, "")
        .replace(/\s{2,}/g, " ");
    return capitalizeAfterSpace(cleaned);
}

/**
 * Filter Address:
 * - Blocks dangerous and unwanted symbols (` ' " ; < > \).
 * - Allows letters, numbers, spaces, and standard address punctuation (,, ., -, /, #).
 * - Capitalizes the first character and every character after a space.
 */
export function sanitizeAddress(value) {
    if (!value) return "";
    const cleaned = value
        .replace(/[`'";<>\\]/g, "")
        .replace(/^\s+/, "")
        .replace(/\s{2,}/g, " ");
    return capitalizeAfterSpace(cleaned);
}

/**
 * Filter Locker Name:
 * - Blocks dangerous symbols (` ' " ; < > \).
 * - Allows letters, numbers, spaces, and hyphens/underscores.
 * - Capitalizes the first character and every character after a space.
 */
export function sanitizeLockerName(value) {
    if (!value) return "";
    const cleaned = value
        .replace(/[`'";<>\\]/g, "")
        .replace(/^\s+/, "")
        .replace(/\s{2,}/g, " ");
    return capitalizeAfterSpace(cleaned);
}

/**
 * Filter Positive Decimal Numbers (Weights, Rates, Amounts, Percentages):
 * - Allows ONLY digits and at most ONE decimal point.
 * - Blocks negative signs, letters, quotes, semicolons, and other symbols.
 * - Optionally limits decimal precision.
 */
export function sanitizeDecimal(value, maxDecimals = 3) {
    if (value === null || value === undefined) return "";
    const str = String(value);
    
    // Remove all characters except digits and period
    let cleaned = str.replace(/[^0-9.]/g, "");
    
    // Allow at most one decimal point
    const parts = cleaned.split(".");
    if (parts.length > 2) {
        cleaned = parts[0] + "." + parts.slice(1).join("");
    }
    
    // Limit decimal places if maxDecimals specified
    if (maxDecimals !== undefined && parts.length === 2) {
        cleaned = parts[0] + "." + parts[1].slice(0, maxDecimals);
    }
    
    return cleaned;
}

/**
 * Filter Integer (Tenure in Months, etc.):
 * - Allows ONLY digits (0-9).
 * - Blocks decimals, negative signs, letters, and symbols.
 */
export function sanitizeInteger(value, maxDigits = 3) {
    if (value === null || value === undefined) return "";
    return String(value).replace(/\D/g, "").slice(0, maxDigits);
}


// ==========================================
// 2. VALIDATION CHECKERS (Returns error string or null)
// ==========================================

export function validateCustomerName(name) {
    if (!name || !name.trim()) {
        return "Customer name is required.";
    }
    const trimmed = name.trim();
    if (!/^[a-zA-Z\s]+$/.test(trimmed)) {
        return "Customer name must contain only letters and spaces.";
    }
    if (trimmed.length < 2) {
        return "Customer name must be at least 2 characters long.";
    }
    if (trimmed.length > 80) {
        return "Customer name cannot exceed 80 characters.";
    }
    return null;
}

export function validateMobileNumber(mobile) {
    if (!mobile || !mobile.trim()) {
        return "Mobile number is required.";
    }
    const trimmed = mobile.trim();
    if (!/^\d{10}$/.test(trimmed)) {
        return "Mobile number must be exactly 10 digits (0-9).";
    }
    return null;
}

export function validateAddress(address) {
    if (!address || !address.trim()) {
        return "Address is required.";
    }
    const trimmed = address.trim();
    if (trimmed.length < 3) {
        return "Address must be at least 3 characters long.";
    }
    if (/[`;'<>\\]/.test(trimmed)) {
        return "Address contains invalid symbols (` ' ; < >).";
    }
    return null;
}

export function validateItemName(itemName) {
    if (!itemName || !itemName.trim()) {
        return "Item name is required.";
    }
    const trimmed = itemName.trim();
    if (!/^[a-zA-Z\s]+$/.test(trimmed)) {
        return "Item name must contain only letters and spaces (e.g. Ring, Gold Chain).";
    }
    if (trimmed.length < 2) {
        return "Item name must be at least 2 characters long.";
    }
    return null;
}

export function validateGrossWeight(gross, stone = 0) {
    const g = parseFloat(gross);
    if (isNaN(g) || g <= 0) {
        return "Gross weight must be greater than 0.";
    }
    const s = parseFloat(stone) || 0;
    if (s >= g) {
        return "Gross weight must be strictly greater than stone weight.";
    }
    return null;
}

export function validateStoneWeight(stone, gross = 0) {
    const s = parseFloat(stone) || 0;
    if (s < 0) {
        return "Stone weight cannot be negative.";
    }
    const g = parseFloat(gross) || 0;
    if (g > 0 && s >= g) {
        return "Stone weight must be less than gross weight.";
    }
    return null;
}

export function validatePurity(purity) {
    const p = parseFloat(purity);
    if (isNaN(p) || p <= 0 || p > 100) {
        return "Purity percentage must be between 0.1% and 100%.";
    }
    return null;
}

export function validateSecurityMargin(security) {
    const s = parseFloat(security);
    if (isNaN(s) || s < 0 || s > 100) {
        return "Security margin must be between 0% and 100%.";
    }
    return null;
}

export function validateInterestRate(rate) {
    const r = parseFloat(rate);
    if (isNaN(r) || r < 0 || r > 100) {
        return "Monthly interest rate must be between 0% and 100%.";
    }
    return null;
}

export function validateTenure(months) {
    const m = parseInt(months, 10);
    if (isNaN(m) || m < 1 || m > 240) {
        return "Tenure must be between 1 and 240 months.";
    }
    return null;
}

export function validateLoanAmount(amount) {
    if (amount === "" || amount === null || amount === undefined) {
        return null; // Empty means default suggested will be applied
    }
    const a = parseFloat(amount);
    if (isNaN(a) || a < 0) {
        return "Loan amount must be a positive number.";
    }
    return null;
}

export function validateLockerName(locker) {
    if (!locker || !locker.trim()) {
        return "Locker location is required.";
    }
    if (/[`;'<>\\]/.test(locker)) {
        return "Locker name contains invalid symbols.";
    }
    return null;
}
