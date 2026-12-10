const FULL_MONTHS = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
];

const DEFAULT_EPF_POLICY = {
    effectiveMonth: 'November',
    effectiveYear: '2026',
    newCap: 3000,
    oldCap: 1800,
    circularRef: 'EPFO S.O. 5109(E)',
    noticeDismissed: false
};

function getMonthIndex(monthStr) {
    if (!monthStr) return 0;
    const s = String(monthStr).trim().toLowerCase();
    const idx = FULL_MONTHS.findIndex(m => m.toLowerCase() === s || m.toLowerCase().startsWith(s.slice(0, 3)));
    return idx >= 0 ? idx : 0;
}

function getEpfPolicy(company) {
    const saved = company?.templateSettings?.epfPolicy || {};
    return {
        effectiveMonth: saved.effectiveMonth || DEFAULT_EPF_POLICY.effectiveMonth,
        effectiveYear: String(saved.effectiveYear || DEFAULT_EPF_POLICY.effectiveYear),
        newCap: saved.newCap !== undefined ? Number(saved.newCap) : DEFAULT_EPF_POLICY.newCap,
        oldCap: saved.oldCap !== undefined ? Number(saved.oldCap) : DEFAULT_EPF_POLICY.oldCap,
        circularRef: saved.circularRef || DEFAULT_EPF_POLICY.circularRef,
        noticeDismissed: Boolean(saved.noticeDismissed)
    };
}

function getEpfCapForMonth(month, year, company) {
    const policy = getEpfPolicy(company);
    const targetYM = (parseInt(year, 10) || 0) * 12 + getMonthIndex(month);
    const effectiveYM = (parseInt(policy.effectiveYear, 10) || 2026) * 12 + getMonthIndex(policy.effectiveMonth);
    return targetYM >= effectiveYM ? policy.newCap : policy.oldCap;
}

module.exports = {
    FULL_MONTHS,
    DEFAULT_EPF_POLICY,
    getEpfPolicy,
    getEpfCapForMonth
};
