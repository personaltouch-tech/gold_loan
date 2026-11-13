/**
 * Format loan duration into human-readable years, months, and days.
 * 
 * Rules:
 * - If daysElapsed >= 365:
 *   - At 365 days: "1y (365d)"
 *   - At 366 days: "1y 1d (366d)"
 *   - At 395 days: "1y 1m (395d)"
 *   - At 396 days: "1y 1m 1d (396d)"
 *   - At 730 days: "2y (730d)"
 * - If daysElapsed >= 30 and < 365:
 *   - At 30 days: "1m (30d)"
 *   - At 87 days: "2m 27d (87d)"
 * - If daysElapsed < 30:
 *   - If isMin15 && daysElapsed <= 15: "${daysElapsed}d (Min 15d)"
 *   - Else: "${daysElapsed}d"
 */
export function formatLoanDuration(data, isMin15 = true) {
    if (!data) return "0d";

    if (typeof data === "object" && data.prepaid_days_remaining > 0) {
        return `0d (${data.prepaid_days_remaining}d left for new interest)`;
    }

    const daysElapsed = typeof data === "number" ? data : (data.days_elapsed || 0);

    if (daysElapsed >= 365) {
        // Always compute from daysElapsed as the source of truth.
        // Only trust DB fields if they are internally consistent with daysElapsed
        // (guards against stale/default 0 values overwriting correct calculations).
        const calcYears = Math.floor(daysElapsed / 365);
        const dbYears = (data.completed_years !== undefined && data.completed_years !== null)
            ? data.completed_years
            : calcYears;
        // If dbYears is 0 but daysElapsed >= 365, the DB value is stale — fall back to calculated
        const years = dbYears > 0 ? dbYears : calcYears;

        const remDays = daysElapsed % 365;
        // Only trust DB months/days when DB year matches calculated year (data is fresh)
        const useDB = dbYears === calcYears
            && data.completed_months !== undefined && data.completed_months !== null
            && data.remaining_days !== undefined && data.remaining_days !== null;
        const months = useDB ? data.completed_months : Math.floor(remDays / 30);
        const days = useDB ? data.remaining_days : (remDays % 30);

        const parts = [`${years}y`];
        if (months > 0) parts.push(`${months}m`);
        if (days > 0) parts.push(`${days}d`);
        return `${parts.join(" ")} (${daysElapsed}d)`;
    }

    if (daysElapsed >= 30) {
        const months = data.completed_months !== undefined ? data.completed_months : Math.floor(daysElapsed / 30);
        const days = data.remaining_days !== undefined ? data.remaining_days : (daysElapsed % 30);
        const parts = [`${months}m`];
        if (days > 0) parts.push(`${days}d`);
        return `${parts.join(" ")} (${daysElapsed}d)`;
    }

    const isInitial = typeof data === "object" ? (data.is_initial_period !== false) : true;
    if (isMin15 && isInitial && daysElapsed <= 15) {
        return `${daysElapsed}d (Min 15d)`;
    }

    return `${daysElapsed}d`;
}
