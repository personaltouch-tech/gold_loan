import React from "react";

/**
 * SplitNumber component:
 * Renders a numeric value with the integer part (before '.') larger
 * and the decimal part (after '.') smaller for high precision and elegance.
 *
 * @param {string|number} value - The numeric value to format
 * @param {string} prefix - Optional prefix e.g. "₹" or "-₹"
 * @param {string} suffix - Optional suffix e.g. " g" or "%"
 * @param {string} className - Optional wrapper CSS class
 * @param {boolean} useGrouping - Whether to format integer with Indian thousand separators (default: false)
 */
export default function SplitNumber({
    value,
    prefix = "",
    suffix = "",
    className = "",
    useGrouping = false,
    padDecimals = 3
}) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    let strVal = typeof value === "number" ? value.toString() : String(value).trim();

    // Check for negative sign in value
    let isNeg = false;
    if (strVal.startsWith("-")) {
        isNeg = true;
        strVal = strVal.substring(1);
    }

    // Check if prefix already includes negative sign
    if (prefix.startsWith("-")) {
        isNeg = false; // already embedded in prefix
    }

    // Split on decimal point
    let [intPart, decPart] = strVal.split(".");

    if (padDecimals !== null && padDecimals !== undefined) {
        decPart = (decPart || "").padEnd(padDecimals, "0");
        if (decPart.length > padDecimals) {
            decPart = decPart.slice(0, padDecimals);
        }
    }

    if (useGrouping && !isNaN(Number(intPart))) {
        intPart = Number(intPart).toLocaleString("en-IN");
    }

    return (
        <span className={`split-num-wrapper ${className}`}>
            {isNeg && "-"}
            {prefix && <span className="split-num-prefix">{prefix}</span>}
            <span className="split-num-int">{intPart}</span>
            {decPart !== undefined && (
                <span className="split-num-dec">.{decPart}</span>
            )}
            {suffix && <span className="split-num-suffix">{suffix}</span>}
        </span>
    );
}
