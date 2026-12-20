/* Flux - FAKE demo data for the "טען נתוני דמו" button.
   Same content as demo-backup.json (keep the two in sync).
   Loaded as a <script> because browsers block fetch() of local JSON when index.html is opened from disk.
   Dates are shifted at load time so the latest month becomes the current month. */
window.FLUX_DEMO_DATA ={
  "incomes": [
    { "id": "inc-2609-salary", "amount": 13200, "date": "2026-09", "desc": "משכורת" },
    { "id": "inc-2610-salary", "amount": 13200, "date": "2026-10", "desc": "משכורת" },
    { "id": "inc-2610-free",   "amount": 1500,  "date": "2026-10", "desc": "פרילנס – עיצוב לוגו" },
    { "id": "inc-2611-salary", "amount": 13400, "date": "2026-11", "desc": "משכורת" }
  ],
  "expenses": [
    { "id": "exp-2609-01", "amount": 412.30, "date": "2026-09-02", "merchant": "שופרסל דיל",   "note": "", "category": "cat-food" },
    { "id": "exp-2609-02", "amount": 280.00, "date": "2026-09-04", "merchant": "פז",           "note": "", "category": "cat-transport" },
    { "id": "exp-2609-03", "amount": 64.00,  "date": "2026-09-06", "merchant": "קפה רוטשילד",  "note": "", "category": "cat-dining" },
    { "id": "exp-2609-04", "amount": 538.90, "date": "2026-09-09", "merchant": "רמי לוי",      "note": "", "category": "cat-food" },
    { "id": "exp-2609-05", "amount": 54.90,  "date": "2026-09-11", "merchant": "NETFLIX.COM",  "note": "", "category": "cat-subs" },
    { "id": "exp-2609-06", "amount": 650.00, "date": "2026-09-12", "merchant": "אלקטרו פלוס",  "note": "תשלום 1/6", "category": "cat-shopping" },
    { "id": "exp-2609-07", "amount": 126.40, "date": "2026-09-14", "merchant": "סופר פארם",    "note": "", "category": "cat-health" },
    { "id": "exp-2609-08", "amount": 118.00, "date": "2026-09-16", "merchant": "וולט",         "note": "", "category": "cat-dining" },
    { "id": "exp-2609-09", "amount": 465.20, "date": "2026-09-18", "merchant": "יוחננוף",      "note": "", "category": "cat-food" },
    { "id": "exp-2609-10", "amount": 265.00, "date": "2026-09-21", "merchant": "סונול",        "note": "", "category": "cat-transport" },
    { "id": "exp-2609-11", "amount": 212.00, "date": "2026-09-24", "merchant": "מסעדת הגפן",   "note": "", "category": "cat-dining" },
    { "id": "exp-2609-12", "amount": 327.60, "date": "2026-09-27", "merchant": "שופרסל שלי",   "note": "", "category": "cat-food" },
    { "id": "exp-2609-13", "amount": 225.00, "date": "2026-09-29", "merchant": "רב-קו",        "note": "חופשי חודשי", "category": "cat-transport" },

    { "id": "exp-2610-01", "amount": 502.70, "date": "2026-10-01", "merchant": "רמי לוי",      "note": "", "category": "cat-food" },
    { "id": "exp-2610-02", "amount": 295.00, "date": "2026-10-03", "merchant": "פז",           "note": "", "category": "cat-transport" },
    { "id": "exp-2610-03", "amount": 48.00,  "date": "2026-10-05", "merchant": "ארומה",        "note": "", "category": "cat-dining" },
    { "id": "exp-2610-04", "amount": 448.10, "date": "2026-10-08", "merchant": "שופרסל דיל",   "note": "", "category": "cat-food" },
    { "id": "exp-2610-05", "amount": 54.90,  "date": "2026-10-11", "merchant": "NETFLIX.COM",  "note": "", "category": "cat-subs" },
    { "id": "exp-2610-06", "amount": 23.90,  "date": "2026-10-12", "merchant": "SPOTIFY",      "note": "", "category": "cat-subs" },
    { "id": "exp-2610-07", "amount": 142.00, "date": "2026-10-14", "merchant": "וולט",         "note": "", "category": "cat-dining" },
    { "id": "exp-2610-08", "amount": 512.40, "date": "2026-10-16", "merchant": "יוחננוף",      "note": "", "category": "cat-food" },
    { "id": "exp-2610-09", "amount": 89.90,  "date": "2026-10-18", "merchant": "סופר פארם",    "note": "", "category": "cat-health" },
    { "id": "exp-2610-10", "amount": 349.00, "date": "2026-10-20", "merchant": "KSP",          "note": "אוזניות", "category": "cat-tech" },
    { "id": "exp-2610-11", "amount": 310.00, "date": "2026-10-22", "merchant": "דלק",          "note": "", "category": "cat-transport" },
    { "id": "exp-2610-12", "amount": 400.00, "date": "2026-10-25", "merchant": "בית הרהיט",    "note": "תשלום 1/3", "category": "cat-shopping" },
    { "id": "exp-2610-13", "amount": 246.00, "date": "2026-10-27", "merchant": "מסעדת הגפן",   "note": "", "category": "cat-dining" },
    { "id": "exp-2610-14", "amount": 361.20, "date": "2026-10-30", "merchant": "שופרסל שלי",   "note": "", "category": "cat-food" },

    { "id": "exp-2611-01", "amount": 534.80, "date": "2026-11-01", "merchant": "רמי לוי",      "note": "", "category": "cat-food" },
    { "id": "exp-2611-02", "amount": 305.00, "date": "2026-11-03", "merchant": "פז",           "note": "", "category": "cat-transport" },
    { "id": "exp-2611-03", "amount": 72.00,  "date": "2026-11-05", "merchant": "קפה רוטשילד",  "note": "", "category": "cat-dining" },
    { "id": "exp-2611-04", "amount": 476.30, "date": "2026-11-07", "merchant": "שופרסל דיל",   "note": "", "category": "cat-food" },
    { "id": "exp-2611-05", "amount": 156.00, "date": "2026-11-09", "merchant": "וולט",         "note": "", "category": "cat-dining" },
    { "id": "exp-2611-06", "amount": 54.90,  "date": "2026-11-10", "merchant": "NETFLIX.COM",  "note": "", "category": "cat-subs" },
    { "id": "exp-2611-07", "amount": 23.90,  "date": "2026-11-11", "merchant": "SPOTIFY",      "note": "", "category": "cat-subs" },
    { "id": "exp-2611-08", "amount": 134.50, "date": "2026-11-12", "merchant": "סופר פארם",    "note": "", "category": "cat-health" },
    { "id": "exp-2611-09", "amount": 118.00, "date": "2026-11-13", "merchant": "בורגר סאלון",  "note": "", "category": "cat-dining" }
  ],
  "fixed": [
    { "id": "fx-rent",      "name": "שכר דירה",       "amount": 3800, "category": "cat-home" },
    { "id": "fx-arnona",    "name": "ארנונה",         "amount": 420,  "category": "cat-home" },
    { "id": "fx-phone",     "name": "חבילת סלולר",    "amount": 59,   "category": "cat-subs" },
    { "id": "fx-gym",       "name": "מנוי חדר כושר",  "amount": 189,  "category": "cat-health" },
    { "id": "fx-insurance", "name": "ביטוח בריאות",   "amount": 115,  "category": "cat-health" },

    { "id": "fx-inst-fridge-2", "amount": 650, "merchant": "אלקטרו פלוס", "category": "cat-shopping", "note": "תשלום 2/6 · (אוטומטי)", "isAutoInstallment": true, "installmentRef": "2026-09-12", "installmentMonth": 2, "installmentTotal": 6, "activeMonth": "2026-10" },
    { "id": "fx-inst-fridge-3", "amount": 650, "merchant": "אלקטרו פלוס", "category": "cat-shopping", "note": "תשלום 3/6 · (אוטומטי)", "isAutoInstallment": true, "installmentRef": "2026-09-12", "installmentMonth": 3, "installmentTotal": 6, "activeMonth": "2026-11" },
    { "id": "fx-inst-fridge-4", "amount": 650, "merchant": "אלקטרו פלוס", "category": "cat-shopping", "note": "תשלום 4/6 · (אוטומטי)", "isAutoInstallment": true, "installmentRef": "2026-09-12", "installmentMonth": 4, "installmentTotal": 6, "activeMonth": "2026-12" },
    { "id": "fx-inst-fridge-5", "amount": 650, "merchant": "אלקטרו פלוס", "category": "cat-shopping", "note": "תשלום 5/6 · (אוטומטי)", "isAutoInstallment": true, "installmentRef": "2026-09-12", "installmentMonth": 5, "installmentTotal": 6, "activeMonth": "2027-01" },
    { "id": "fx-inst-fridge-6", "amount": 650, "merchant": "אלקטרו פלוס", "category": "cat-shopping", "note": "תשלום 6/6 · (אוטומטי)", "isAutoInstallment": true, "installmentRef": "2026-09-12", "installmentMonth": 6, "installmentTotal": 6, "activeMonth": "2027-02" },

    { "id": "fx-inst-sofa-2", "amount": 400, "merchant": "בית הרהיט", "category": "cat-shopping", "note": "תשלום 2/3 · (אוטומטי)", "isAutoInstallment": true, "installmentRef": "2026-10-25", "installmentMonth": 2, "installmentTotal": 3, "activeMonth": "2026-11" },
    { "id": "fx-inst-sofa-3", "amount": 400, "merchant": "בית הרהיט", "category": "cat-shopping", "note": "תשלום 3/3 · (אוטומטי)", "isAutoInstallment": true, "installmentRef": "2026-10-25", "installmentMonth": 3, "installmentTotal": 3, "activeMonth": "2026-12" }
  ],
  "categories": [
    { "id": "cat-food",      "name": "מזון וסופר",       "color": "#10b981", "icon": "🛒" },
    { "id": "cat-transport", "name": "תחבורה ודלק",      "color": "#3b82f6", "icon": "⛽" },
    { "id": "cat-dining",    "name": "אוכל בחוץ ובילויים", "color": "#f59e0b", "icon": "🍽️" },
    { "id": "cat-home",      "name": "דיור וחשבונות",    "color": "#8b5cf6", "icon": "🏠" },
    { "id": "cat-subs",      "name": "מנויים",           "color": "#ec4899", "icon": "📺" },
    { "id": "cat-health",    "name": "בריאות וספורט",    "color": "#14b8a6", "icon": "💊" },
    { "id": "cat-shopping",  "name": "קניות לבית",       "color": "#f97316", "icon": "🛋️" },
    { "id": "cat-tech",      "name": "טכנולוגיה",        "color": "#6366f1", "icon": "💻" }
  ],
  "settings": {
    "savingsGoal": 1500,
    "goalName": "חופשה משפחתית",
    "goalAmount": 12000,
    "goalDate": "2027-07"
  }
};
