/**
 * EMYRIS ONBOARD - APPLICANT PORTAL LOGIC
 * Standalone module for registration, onboarding form, and status tracking.
 */

let currentApplicant = null;
let companyData = {};
let currentStep = 1;
let activeUploads = 0;

// --- INITIALIZATION ---
document.addEventListener('DOMContentLoaded', initializeApp);

const POST_SUBMISSION_STATUSES = ['submitted', 'approved', 'onboarding', 'joined', 'confirmed', 'rejected'];
const OPTIONAL_DOCS = ["Medical Fitness Certificate", "Passport Photo"];

// Override shared-utils handlers to include portal-specific logic
async function showApplicantRegister() {
    console.log('🔄 Opening registration: Forcing real-time sync with Admin panel...');
    const divSel = document.getElementById('regDivision');
    if (divSel) divSel.innerHTML = '<option value="">⏳ Loading Divisions...</option>';
    
    await fetchCompanyData(); // Ensure global state is fresh
    await populateDropdowns(); // Populate UI
    updateView('applicantRegister');
}

async function initializeApp() {
    console.log('🚀 Applicant Portal initializing...');
    initBackgroundAnimations();
    initCardEffects(); // Magnetic/Glow effects for landing cards
    // PIN Code -> State Auto-Selection
    const pinInput = document.getElementById('pin');
    if (pinInput) {
        pinInput.addEventListener('input', async (e) => {
            const pin = e.target.value;
            if (pin.length === 6) {
                await fetchStateFromPin(pin);
            }
        });
    }

    await fetchCompanyData();
    populateAnniversaryDays();

    // Restore existing applicant session from localStorage if present
    try {
        const savedSession = localStorage.getItem('emyris_applicant_session');
        if (savedSession) {
            const { email, pin } = JSON.parse(savedSession);
            if (email && pin) {
                console.log('🔄 Restoring applicant session for:', email);
                const res = await fetch('/api/applicant-login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, pin })
                });
                const result = await res.json();
                if (result.success && result.applicant) {
                    currentApplicant = result.applicant;
                    resumeApplication();
                    return;
                } else {
                    localStorage.removeItem('emyris_applicant_session');
                }
            }
        }
    } catch (e) {
        console.warn('Session restoration failed:', e);
    }

    updateView('landingPage');
}

function populateAnniversaryDays() {
    const daySel = document.getElementById('anniversaryDay');
    if (!daySel) return;
    for (let i = 1; i <= 31; i++) {
        const val = i.toString().padStart(2, '0');
        const opt = document.createElement('option');
        opt.value = val;
        opt.innerText = val;
        daySel.appendChild(opt);
    }
}

function toggleAnniversaryField() {
    const status = document.getElementById('maritalStatus').value;
    const group = document.getElementById('anniversaryGroup');
    const dayIn = document.getElementById('anniversaryDay');
    const monthIn = document.getElementById('anniversaryMonth');
    
    if (status === 'Married') {
        group.classList.remove('hidden');
        dayIn.required = true;
        monthIn.required = true;
    } else {
        group.classList.add('hidden');
        dayIn.required = false;
        monthIn.required = false;
        dayIn.value = '';
        monthIn.value = '';
    }
}

async function fetchStateFromPin(pin) {
    try {
        const stateInput = document.getElementById('state');
        const cityInput = document.getElementById('city');
        if (!stateInput) return;

        stateInput.placeholder = "🔍 Detecting State...";
        const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
        const data = await res.json();
        
        if (data && data[0] && data[0].Status === "Success") {
            const details = data[0].PostOffice[0];
            stateInput.value = details.State;
            if (cityInput && !cityInput.value) {
                cityInput.value = details.District;
            }
            showToast(`Location detected: ${details.District}, ${details.State}`, "success");
        } else {
            stateInput.placeholder = "";
        }
    } catch (e) {
        console.warn("State detection failed", e);
    }
}

function initBackgroundAnimations() {
    // Already handled via CSS keyframes for .blob, 
    // but we can add more GSAP magic here if needed.
    console.log('🎨 Background animations active');
}

function initCardEffects() {
    document.addEventListener('mousemove', (e) => {
        const cards = document.querySelectorAll('.lcard');
        cards.forEach(card => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            card.style.setProperty('--x', `${x}px`);
            card.style.setProperty('--y', `${y}px`);
        });
    });
}

async function fetchCompanyData() {
    try {
        const res = await fetch('/api/company-data');
        if (!res.ok) throw new Error('Fetch failed');
        const data = await res.json();
        if (data) {
            companyData = data;
            applyCompanyData();
        }
    } catch (e) {
        console.error('❌ Failed to fetch company data', e);
        showToast("Error loading system configurations.", "error");
    }
}

function applyCompanyData() {
    const compName = companyData.name || "Emyris Biolifesciences";
    const dpName = document.getElementById('displayCompanyName');
    const headerCompName = document.getElementById('headerCompName');
    
    if (dpName) dpName.innerText = compName;
    if (headerCompName) headerCompName.innerText = compName;
    
    const logoImg = document.getElementById('displayLogo');
    const headerLogoImg = document.getElementById('headerLogoImg');
    const fallback = document.getElementById('landingLogoFallback');
    const headerFallback = document.getElementById('headerLogoLetter');
    
    if (companyData.logo) {
        const logoData = Array.isArray(companyData.logo) ? companyData.logo[companyData.logo.length - 1].data : companyData.logo;
        if (logoImg) {
            logoImg.src = logoData;
            logoImg.classList.remove('hidden');
        }
        if (headerLogoImg) {
            headerLogoImg.src = logoData;
            headerLogoImg.classList.remove('hidden');
        }
        if (fallback) fallback.classList.add('hidden');
        if (headerFallback) headerFallback.classList.add('hidden');
    } else {
        const nameStr = String(compName || "Emyris");
        const initials = nameStr.split(' ').filter(Boolean).slice(0,2).map(w => w[0].toUpperCase()).join('') || 'E';
        if (fallback) {
            fallback.innerText = initials;
            fallback.classList.remove('hidden');
        }
        if (headerFallback) {
            headerFallback.innerText = initials;
            headerFallback.classList.remove('hidden');
        }
        if (logoImg) logoImg.classList.add('hidden');
        if (headerLogoImg) headerLogoImg.classList.add('hidden');
    }

    /* Minimal & Secure Contact Restore with Color */
    const safetyBar = document.getElementById('emy-safety-contact-bar');
    if (safetyBar && companyData) {
        const accent = companyData.primaryColor || '#6366f1';
        safetyBar.innerHTML = `
            ${companyData.phone ? `<span><strong style="color:${accent};">Phone:</strong> ${companyData.phone}</span>` : ''}
            ${companyData.tollFree ? `<span><strong style="color:${accent};">Toll-Free:</strong> ${companyData.tollFree}</span>` : ''}
            ${companyData.website ? `<span><strong style="color:${accent};">Website:</strong> ${companyData.website.replace('https://', '')}</span>` : ''}
        `;
    }

    if (companyData.marqueeColor) {
        document.documentElement.style.setProperty('--accent-marquee', companyData.marqueeColor);
    }
    syncMarquee(companyData.marqueeText, companyData.marqueeColor, companyData.marqueeSpeed);
    populateDropdowns();

    // Apply branding to previewers if they are visible or when they open
    const offerFrame = document.getElementById('offerPreviewer');
    if (offerFrame) applyBrandingLayers(offerFrame);
}

function applyBrandingLayers(el) {
    if (!el) return;
    const lhAsset = companyData.letterheadImage?.[companyData.letterheadImage.length - 1];
    
    // Clean old branding
    const old = el.querySelectorAll('.a4-branding-layer');
    old.forEach(o => o.remove());
    
    if (lhAsset?.data) {
        // Calculate pages needed based on content height
        // Use a 10mm tolerance to prevent "ghost" pages from tiny overflows
        const pageH_px = 297 * 3.7795275591;
        const tolerance_px = 10 * 3.7795275591; 
        const totalH_px = el.scrollHeight;
        
        const pages = Math.max(1, Math.ceil((totalH_px - tolerance_px) / pageH_px));
        
        for (let i = 0; i < pages; i++) {
            const img = document.createElement('img');
            img.src = lhAsset.data;
            img.className = 'a4-branding-layer';
            img.style.position = 'absolute';
            img.style.top = `${i * 297}mm`;
            img.style.left = '0';
            img.style.width = '210mm';
            img.style.height = '297mm';
            img.style.zIndex = '-1';
            img.style.pointerEvents = 'none';
            el.appendChild(img);
        }
    }
}

async function populateDropdowns() {
    const divSel = document.getElementById('regDivision');
    const desSel = document.getElementById('regDesignation');
    const hqSel = document.getElementById('hq');

    if (!divSel) return;

    const divs = companyData.divisions || [];
    console.log('📊 Synchronized Divisions found:', divs.length);

    divSel.innerHTML = '<option value="">-- Select Division --</option>' +
        divs.map(d => {
            const name = typeof d === 'string' ? d : (d.name || "Unknown");
            return `<option value="${name}">${name}</option>`;
        }).join('');
            
    divSel.onchange = (e) => {
        const divName = e.target.value;
        const div = (companyData.divisions || []).find(d => d.name === divName);
        const picker = document.getElementById('regDesignationPicker');
        const hiddenIn = document.getElementById('regDesignation');
        
        let desgs = (div && div.designations && div.designations.length > 0) ? div.designations : (companyData.designations || []);
        
        if (desgs.length > 0 && picker) {
            const groups = {};
            desgs.forEach(ds => {
                const dept = (typeof ds === 'object' ? ds.department : 'SALES') || 'SALES';
                if (!groups[dept]) groups[dept] = [];
                groups[dept].push(typeof ds === 'string' ? ds : ds.title);
            });

            picker.innerHTML = Object.keys(groups).map(dept => `
                <div class="dept-strip" style="background: var(--accent); color: #000; font-size: 0.65rem; font-weight: 800; padding: 2px 8px; margin: 5px 0 2px 0; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.05em;">${dept}</div>
                <div style="display: flex; flex-wrap: wrap; gap: 4px;">
                    ${groups[dept].map(title => {
                        const safeTitle = String(title || 'Unknown');
                        return `
                            <div class="picker-chip" onclick="selectRegDesignation('${safeTitle.replace(/'/g, "\\'")}', this)" 
                                 style="background: rgba(255,255,255,0.05); color: white; padding: 4px 10px; border-radius: 20px; font-size: 0.75rem; cursor: pointer; border: 1px solid rgba(255,255,255,0.1); transition: all 0.2s;">
                                ${safeTitle}
                            </div>
                        `;
                    }).join('')}
                </div>
            `).join('');
            hiddenIn.value = ""; 
        } else if (divName && picker) {
            picker.innerHTML = '<p style="font-size: 0.75rem; color: #ef4444; text-align: center; margin: 10px 0;">⚠️ No designations available</p>';
            hiddenIn.value = "";
        } else if (picker) {
            picker.innerHTML = '<p style="font-size: 0.75rem; color: var(--text-muted); text-align: center; margin: 10px 0;">-- Select Division First --</p>';
            hiddenIn.value = "";
        }
    };

    if (hqSel) {
        hqSel.innerHTML = '<option value="">-- Select HQ --</option>' +
            (companyData.hqs || []).map(h => {
                const label = h.state ? `${h.name} (${h.state})` : h.name;
                return `<option value="${h.name}">${label}</option>`;
            }).join('');
    }
}

function selectRegDesignation(title, el) {
    document.getElementById('regDesignation').value = title;
    document.querySelectorAll('#regDesignationPicker .picker-chip').forEach(c => {
        c.style.background = 'rgba(255,255,255,0.05)';
        c.style.borderColor = 'rgba(255,255,255,0.1)';
        c.style.color = 'white';
    });
    el.style.background = 'var(--accent)';
    el.style.borderColor = 'var(--accent)';
    el.style.color = '#000';
}

// --- AUTH HANDLERS ---


async function handleApplicantRegister(e) {
    e.preventDefault();
    const data = {
        title: document.getElementById('regTitle').value,
        fullName: document.getElementById('regName').value,
        division: document.getElementById('regDivision').value,
        designation: document.getElementById('regDesignation').value,
        email: document.getElementById('regEmail').value.trim().toLowerCase(),
        phone: document.getElementById('regPhone').value.trim()
    };

    if (!data.division || !data.designation) {
        showToast("Please select Division and Designation", "warning");
        return;
    }

    try {
        lockUI("✨ Creating Secure Profile...");
        const res = await fetch('/api/register-applicant', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        const result = await res.json();
        if (result.success || result.needsRecovery) {
            document.getElementById('securePinDisplay').innerText = result.pin;
            updateView('pinDisplay');
        } else if (result.isReturning) {
            // Intelligent Recovery: Pre-fill login and switch
            showToast(result.message, "success");
            const loginEmail = document.getElementById('loginEmail');
            if (loginEmail) loginEmail.value = data.email;
            setTimeout(() => updateView('applicantLogin'), 1500);
        } else {
            showToast(result.message, "error");
        }
    } catch (err) {
        showToast("Registration failed. Try again.", "error");
    } finally {
        unlockUI();
    }
}

async function handleApplicantLogin(e) {
    if (e) e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const pin = document.getElementById('loginPin').value.trim();

    try {
        lockUI("🔐 Verifying PIN...");
        const res = await fetch('/api/applicant-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, pin })
        });
        const result = await res.json();
        if (result.success && result.applicant) {
            currentApplicant = result.applicant;
            try {
                localStorage.setItem('emyris_applicant_session', JSON.stringify({ email, pin }));
            } catch (e) {}
            resumeApplication();
        } else {
            showToast(result.message, "error");
        }
    } catch (err) {
        console.error('❌ Login Error:', err);
        showToast("Login failed: " + err.message, "error");
    } finally {
        unlockUI();
    }
}

async function handleForgotPin() {
    const email = document.getElementById('loginEmail').value;
    if (!email) {
        showToast("Enter your email address first.", "warning");
        return;
    }
    if (!confirm(`Resend PIN to ${email}?`)) return;

    try {
        lockUI("📧 Resending PIN...");
        const res = await fetch('/api/resend-pin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        const result = await res.json();
        showToast(result.message, result.success ? "success" : "error");
    } catch (e) {
        showToast("Recovery failed.", "error");
    } finally {
        unlockUI();
    }
}

function logoutApplicant() {
    currentApplicant = null;
    try { localStorage.removeItem('emyris_applicant_session'); } catch (e) {}
    try { sessionStorage.clear(); } catch (e) {}
    
    if (window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (e) {}
        window.isLegacyTtsPlaying = false;
    }
    if (typeof window.stopLegacyVoiceRecording === 'function') {
        try { window.stopLegacyVoiceRecording(true); } catch (e) {}
    }

    // Ensure a completely fresh opening page on logout without showing any toast notification
    window.location.href = window.location.pathname ? window.location.pathname : 'index.html';
}

// --- ONBOARDING FLOW ---

// Statuses that mean "beyond the onboarding form" — show the hub dashboard

function renderPendingExamsUI(app) {
    if (!app) return;
    let pending = [];
    try {
        pending = typeof app.pendingExams === 'string' ? JSON.parse(app.pendingExams) : (app.pendingExams || []);
    } catch(e) { pending = []; }

    // 1. Sidebar Exam Container
    const sidebarContainer = document.getElementById('applicantExamContainer');
    if (sidebarContainer) {
        sidebarContainer.innerHTML = '';
        if (pending.length > 0) {
            pending.forEach(exam => {
                const btn = document.createElement('button');
                btn.className = 'btn btn-primary';
                btn.style.cssText = 'width:100%; margin-top: 0.75rem; background: linear-gradient(135deg, #10b981, #3b82f6); border: none; font-weight: 600; padding: 10px; border-radius: 8px;';
                btn.innerText = `📝 Take Scheduled Exam: ${exam.targetProduct}`;
                btn.onclick = () => launchOngoingExam(exam);
                sidebarContainer.appendChild(btn);
            });
        }
    }

    // 2. Main Dashboard Prominent Test Exam Block
    const mainContainer = document.getElementById('mainApplicantExamContainer');
    if (mainContainer) {
        mainContainer.innerHTML = '';
        if (pending.length > 0) {
            const buttonsHtml = pending.map((exam, idx) => `
                <button class="btn btn-primary" onclick="launchOngoingExam(currentApplicant.pendingExams[${idx}])" style="padding: 12px 24px; font-size: 1rem; font-weight: bold; border-radius: 10px; background: linear-gradient(135deg, #6366f1, #3b82f6); border: none; box-shadow: 0 4px 15px rgba(99,102,241,0.4); cursor: pointer;">
                    🚀 Launch ${exam.targetProduct} Assessment (${exam.mcqCount || 5} MCQs + Descriptive)
                </button>
            `).join('');

            mainContainer.innerHTML = `
                <div style="background: linear-gradient(135deg, #1e293b, #0f172a); border: 2px solid #6366f1; border-radius: 16px; padding: 1.5rem; color: #fff; box-shadow: 0 10px 25px rgba(99, 102, 241, 0.25); margin-top: 1rem;">
                    <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 15px;">
                        <div>
                            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
                                <span style="background: #ef4444; color: #fff; font-size: 0.75rem; font-weight: bold; padding: 3px 10px; border-radius: 999px;">MANDATORY TEST BLOCK</span>
                                <h3 style="margin: 0; font-size: 1.35rem; color: #fff;">${pending.map(e => e.targetProduct).join(', ')} Assessment Scheduled</h3>
                            </div>
                            <p style="margin: 0; color: #94a3b8; font-size: 0.95rem; line-height: 1.4;">Whether your offer letter is pending, issued, or accepted, completing this test exam block is a mandatory requirement.</p>
                        </div>
                        <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                            ${buttonsHtml}
                        </div>
                    </div>
                </div>
            `;
        }
    }

    // 3. Login Landing Card Alert
    const landingContainer = document.getElementById('landingExamAlertContainer');
    if (landingContainer) {
        landingContainer.innerHTML = '';
        if (pending.length > 0) {
            const landingButtonsHtml = pending.map((exam, idx) => `
                <button onclick="launchOngoingExam(currentApplicant.pendingExams[${idx}])" style="padding: 10px 18px; font-size: 0.95rem; font-weight: bold; border-radius: 8px; background: #ef4444; color: #fff; border: none; cursor: pointer; box-shadow: 0 2px 10px rgba(239, 68, 68, 0.4);">
                    🔴 Take ${exam.targetProduct} Assessment Now
                </button>
            `).join('');

            landingContainer.innerHTML = `
                <div style="background: rgba(239, 68, 68, 0.15); border: 1px solid #ef4444; border-radius: 12px; padding: 1.25rem; text-align: left;">
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px;">
                        <span style="font-size: 1.5rem;">⚠️</span>
                        <h4 style="margin: 0; color: #f87171; font-size: 1.1rem;">Mandatory Assessment Waiting</h4>
                    </div>
                    <p style="margin: 0 0 12px 0; color: #cbd5e1; font-size: 0.95rem;">You have <strong>${pending.length}</strong> mandatory test exam(s) waiting (${pending.map(e => e.targetProduct).join(', ')}). Please complete your exam to proceed:</p>
                    <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                        ${landingButtonsHtml}
                    </div>
                </div>
            `;
        }
    }
}

function resumeApplication() {
    const app = currentApplicant;
    if (!app) return;

    // Trigger exam sync in background to ensure latest exam block is loaded
    try {
        fetch('/api/applicant/sync-exam', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: app.email })
        }).then(res => res.json()).then(data => {
            if (data && data.success && data.applicant) {
                currentApplicant = data.applicant;
                localStorage.setItem('currentApplicant', JSON.stringify(currentApplicant));
                renderPendingExamsUI(currentApplicant);
            }
        }).catch(e => console.warn('Exam sync check failed:', e));
    } catch(err) {}

    // ── EXISTING STAFF BYPASS ──────────────────────────────────────────────
    if (app.isExistingStaff) {
        console.log('👤 [EXISTING STAFF] Bypassing rapid test and offer flow.');
        if (window.mountReactApp) {
            window.mountReactApp('dashboard', app);
            return;
        }
        updateView('loginLandingView');
        renderPendingExamsUI(app);
        return;
    }
    // ── END EXISTING STAFF BYPASS ──────────────────────────────────────────

    if (window.mountReactApp) {
        window.mountReactApp('dashboard', app);
        return;
    }

    if (!app.rapidTestCompleted) {
        startRapidTest();
        return;
    }

    if (!app.psychometricTestCompleted) {
        startPsychometricTest();
        return;
    }

    updateView('loginLandingView');
    renderPendingExamsUI(app);
}

function goToPersonalInfoUpdate() {
    if (window.mountReactApp) {
        window.mountReactApp('onboardingForm', typeof currentApplicant !== 'undefined' ? currentApplicant : null);
        return;
    }
    updateView('onboardingForm');
    currentStep = 1;
    populateDropdowns();
    renderStep(1);
    prefillForm();
    renderApplicantDocuments();
}


function prefillForm() {
    if (window.mountReactApp) return;
    const form = document.getElementById('onboardingForm');
    if (!form) return;

    // 1. Prefill from root properties
    if (currentApplicant.title) {
        const el = document.getElementById('onboardingTitle');
        if (el) el.value = currentApplicant.title;
    }
    
    const fullName = currentApplicant.fullName || "";
    const nameParts = fullName.split(' ');
    if (nameParts.length >= 1) {
        const el = document.getElementById('firstName');
        if (el) el.value = nameParts[0];
    }
    if (nameParts.length >= 3) {
        const ln = document.getElementById('lastName');
        const mn = document.getElementById('middleName');
        if (ln) ln.value = nameParts.pop();
        if (mn) mn.value = nameParts.slice(1).join(' ');
    } else if (nameParts.length === 2) {
        const ln = document.getElementById('lastName');
        if (ln) ln.value = nameParts[1];
    }

    if (currentApplicant.phone) {
        const el = document.getElementById('phone');
        if (el) el.value = currentApplicant.phone;
    }
    if (currentApplicant.email) {
        const el = document.getElementById('email');
        if (el) el.value = currentApplicant.email;
    }
    if (currentApplicant.hq) {
        const el = document.getElementById('hq');
        if (el) el.value = currentApplicant.hq;
    }
    
    // 2. Prefill from formData
    if (currentApplicant.formData) {
        for (const [key, val] of Object.entries(currentApplicant.formData)) {
            const field = form.elements[key];
            if (field) {
                if (field.type === 'checkbox') {
                    field.checked = val;
                } else if (field.type === 'date' && val && val.includes('-')) {
                    // Convert DD-MM-YYYY to YYYY-MM-DD for native date picker
                    const parts = val.split('-');
                    if (parts.length === 3 && parts[0].length === 2) {
                        field.value = `${parts[2]}-${parts[1]}-${parts[0]}`;
                    } else {
                        field.value = val;
                    }
                } else {
                    field.value = val;
                }
            }
        }
        // Sync salary words if prefilled
        if (currentApplicant.formData.salary) updateSalaryWords('salary', 'salary_words');
        
        // Prefill Experience
        if (currentApplicant.formData.totalExperience !== undefined) {
            const el = document.getElementById('totalExperience');
            if (el) el.value = currentApplicant.formData.totalExperience;
        }

        // Toggle anniversary based on prefilled marital status
        if (currentApplicant.formData.maritalStatus) {
            toggleAnniversaryField();
        }
    }
}

function nextStep(step) {
    // Basic validation for current step
    const currentSection = document.querySelector(`.form-step[data-step="${step - 1}"]`);
    if (currentSection) {
        const inputs = currentSection.querySelectorAll('[required]');
        for (let input of inputs) {
            if (!input.value) {
                showToast(`Please fill ${input.previousElementSibling?.innerText || 'all fields'}`, "warning");
                input.focus();
                return;
            }
        }
    }

    // Auto-save draft on every step transition
    saveProgress();

    renderStep(step);
}

async function saveProgress() {
    if (!currentApplicant) return;
    const form = document.getElementById('onboardingForm');
    if (!form) return;
    
    const formData = Object.fromEntries(new FormData(form).entries());
    try {
        await fetch('/api/applicant/save-draft', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: currentApplicant.email, formData })
        });
    } catch (e) { console.warn('Draft save failed'); }
}

async function saveProgressManual() {
    try {
        lockUI("💾 Saving Draft...");
        await saveProgress();
        showToast("✅ Progress saved successfully!", "success");
    } catch (e) {
        showToast("❌ Failed to save draft", "error");
    } finally {
        unlockUI();
    }
}

function prevStep(step) {
    renderStep(step);
}

function renderStep(step) {
    if (window.mountReactApp) return;
    currentStep = step;
    document.querySelectorAll('.form-step').forEach(s => {
        s.classList.remove('active');
        if (parseInt(s.getAttribute('data-step')) === step) s.classList.add('active');
    });
    
    // Progress bar
    const bar = document.getElementById('formProgress');
    if (bar) bar.style.width = `${(step / 6) * 100}%`;
    
    // Indicators
    document.querySelectorAll('.step').forEach(s => {
        const sStep = parseInt(s.getAttribute('data-step'));
        s.classList.remove('active', 'completed');
        if (sStep < step) s.classList.add('completed');
        else if (sStep === step) s.classList.add('active');
    });

    window.scrollTo(0, 0);

    if (step === 5) renderApplicantDocuments();
}

function showReview() {
    const form = document.getElementById('onboardingForm');
    const fd = new FormData(form);
    const reviewContent = document.getElementById('reviewContent');
    
    // Clear and prepare
    reviewContent.innerHTML = '';
    const docs = currentApplicant.documents || [];

    // Header with Profile Preview
    const headerHtml = `
        <div class="form-header-actions">
            <button class="btn-action-small" onclick="saveProgressManual()"><span>💾</span> Save Draft</button>
            <button class="btn-action-small btn-logout-danger" onclick="logoutApplicant()"><span>🚪</span> Logout</button>
        </div>
        <div class="review-section-group" style="background: linear-gradient(135deg, rgba(99, 102, 241, 0.1), rgba(6, 182, 212, 0.05)); border: 1px solid var(--primary); margin-bottom: 2rem;">
            <div style="display: flex; gap: 20px; align-items: center;">
                <div style="width: 60px; height: 60px; background: var(--primary); border-radius: 15px; display: flex; align-items: center; justify-content: center; font-size: 2rem; color: white; box-shadow: 0 10px 20px rgba(99, 102, 241, 0.3);">👤</div>
                <div>
                    <h3 style="margin: 0; color: white; letter-spacing: -0.5px;">${currentApplicant.fullName.toUpperCase()}</h3>
                    <p style="margin: 0; color: var(--text-muted); font-size: 0.85rem; font-weight: 600;">${currentApplicant.designation || currentApplicant.formData?.designation || 'Role Not Set'}</p>
                    <div style="display: flex; gap: 15px; margin-top: 5px;">
                        <span style="font-size: 0.75rem; color: var(--primary-light);">📧 ${currentApplicant.email}</span>
                        <span style="font-size: 0.75rem; color: var(--success);">🏢 ${currentApplicant.division || 'General'}</span>
                    </div>
                </div>
            </div>
        </div>
    `;

    const groups = {
        "👥 Personal Information": [
            { id: 'title', label: 'Title' },
            { id: 'firstName', label: 'First Name' },
            { id: 'middleName', label: 'Middle Name' },
            { id: 'lastName', label: 'Last Name' },
            { id: 'fatherName', label: "Father's Name" },
            { id: 'dob', label: 'Date of Birth', isDate: true },
            { id: 'gender', label: 'Gender' },
            { id: 'bloodGroup', label: 'Blood Group' },
            { id: 'maritalStatus', label: 'Marital Status' },
            { id: 'anniversaryDay', label: 'Anniversary Day', dependsOn: 'maritalStatus', dependsVal: 'Married' },
            { id: 'anniversaryMonth', label: 'Anniversary Month', dependsOn: 'maritalStatus', dependsVal: 'Married' }
        ],
        "💼 Employment & Location": [
            { id: 'joiningDate', label: 'Expected DOJ', isDate: true },
            { id: 'salary', label: 'Negotiated CTC', isMoney: true },
            { id: 'hq', label: 'HQ Preference' },
            { id: 'epfNumber', label: 'EPF Number' },
            { id: 'uanNumber', label: 'UAN Number' },
            { id: 'esiNumber', label: 'ESI Number' }
        ],
        "📍 Contact Details": [
            { id: 'phone', label: 'Contact Phone' },
            { id: 'address', label: 'Residential Address' },
            { id: 'city', label: 'City' },
            { id: 'state', label: 'State' },
            { id: 'pin', label: 'Pincode' }
        ],
        "🏦 Financial Details": [
            { id: 'bankName', label: 'Bank Name' },
            { id: 'accHolder', label: 'Account Holder' },
            { id: 'accNo', label: 'Account Number' },
            { id: 'ifsc', label: 'IFSC Code' }
        ]
    };

    let groupsHtml = '';
    for (const [name, fields] of Object.entries(groups)) {
        const items = fields.map(f => {
            let val = fd.get(f.id) || currentApplicant[f.id] || (currentApplicant.formData ? currentApplicant.formData[f.id] : null) || "N/A";
            
            // Handle conditional visibility in review
            if (f.dependsOn) {
                const parentVal = fd.get(f.dependsOn) || currentApplicant[f.dependsOn] || (currentApplicant.formData ? currentApplicant.formData[f.dependsOn] : null);
                if (parentVal !== f.dependsVal) return '';
            }

            if (f.isDate && val !== "N/A") {
                val = formatDateMMDDYYYY(val);
            }
            if (f.isMoney && val !== "N/A") val = `₹${parseFloat(val).toLocaleString('en-IN')}`;
            
            return `
                <div class="review-item">
                    <span class="review-label">${f.label}</span>
                    <span class="review-value">${val}</span>
                </div>
            `;
        }).join('');

        groupsHtml += `
            <div class="review-section-group" style="margin-bottom: 1.5rem;">
                <h4>${name}</h4>
                <div class="review-grid">
                    ${items}
                </div>
            </div>
        `;
    }

    // Documents Summary
    const reqDocs = companyData.requiredDocs || [];
    const docItems = reqDocs.map(dName => {
        const catDocs = docs.filter(u => u.category === dName);
        const has = catDocs.length > 0;
        const isOptional = OPTIONAL_DOCS.includes(dName);

        let statusText = has ? `✅ ${catDocs.length} FILES` : '⚠️ MISSING';
        if (isOptional && !has) statusText = '💡 OPTIONAL';

        return `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 15px; background: rgba(255, 255, 255, 0.03); border-radius: 12px; border: 1px solid ${has ? 'rgba(16, 185, 129, 0.1)' : (isOptional ? 'rgba(99, 102, 241, 0.1)' : 'rgba(239, 68, 68, 0.1)')};">
                <span style="font-size: 0.85rem; color: white; font-weight: 500;">${dName}${isOptional ? ' (Opt)' : ''}</span>
                <span style="font-size: 0.75rem; font-weight: bold; color: ${has ? 'var(--success)' : (isOptional ? 'var(--accent)' : '#ef4444')}">
                    ${statusText}
                </span>
            </div>
        `;
    }).join('');

    const isSigRequired = reqDocs.includes("Digital Signature");
    let sigHtml = '';
    if (isSigRequired) {
        const sig = docs.find(u => u.category === 'Digital Signature');
        sigHtml = `
            <div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 15px; background: rgba(255, 255, 255, 0.03); border-radius: 12px; border: 1px solid ${sig ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)'};">
                <span style="font-size: 0.85rem; color: white; font-weight: 500;">Digital Signature</span>
                <span style="font-size: 0.75rem; font-weight: bold; color: ${sig ? 'var(--success)' : '#ef4444'}">
                    ${sig ? '✅ UPLOADED' : '⚠️ MISSING'}
                </span>
            </div>
        `;
    }

    const docGroupHtml = `
        <div class="review-section-group">
            <h4>📁 Document Verification Status</h4>
            <div class="review-grid" style="grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));">
                ${docItems}
                ${sigHtml}
            </div>
            ${docs.length === 0 ? '<div class="dash-alert warning" style="margin-top: 1rem; border-radius: 10px;">⚠️ No documents detected. Please ensure all required files are uploaded in Step 5.</div>' : ''}
        </div>
    `;

    reviewContent.innerHTML = headerHtml + groupsHtml + docGroupHtml;
    
    reviewContent.innerHTML += `
        <p style="margin-top: 1.5rem; font-size: 0.82rem; color: var(--accent); background: rgba(99, 102, 241, 0.1); padding: 15px; border-radius: 12px; border: 1px solid rgba(99, 102, 241, 0.2);">
            ⚠️ <strong>Final Confirmation:</strong> Please review the above details and documents carefully. Once submitted, you cannot change them without admin intervention.
        </p>
    `;

    renderStep(6);
}

// --- DOCUMENT UPLOAD LOGIC ---

function renderApplicantDocuments() {
    if (window.mountReactApp) return;
    const container = document.getElementById('dynamicTestimonialUploads');
    if (!container) return;
    container.innerHTML = '';
    
    const required = companyData.requiredDocs || [];
    const existing = currentApplicant.documents || [];

    // Experience-based logic
    const expInput = document.getElementById('totalExperience');
    const totalExp = expInput ? parseFloat(expInput.value) || 0 : 0;
    const isExperienced = totalExp > 0;

    // Show warning note for experienced
    if (isExperienced) {
        const note = document.createElement('div');
        note.className = 'dash-alert warning';
        note.style.marginBottom = '1.5rem';
        note.innerHTML = `🛡️ <strong>Note for Experienced Candidate:</strong> Since you have ${totalExp} years of experience, uploading your <strong>Last Month Salary Slip</strong> and <strong>Previous Company Appointment/Experience letters</strong> is mandatory.`;
        container.appendChild(note);
    } else {
        const note = document.createElement('div');
        note.className = 'dash-alert success';
        note.style.marginBottom = '1.5rem';
        note.innerHTML = `✨ <strong>Note for Fresher:</strong> Since you are a fresher, previous employment documents (Salary slips, Experience letters) are optional for you.`;
        container.appendChild(note);
    }

    required.filter(d => d !== "Digital Signature").forEach(docName => {
        const safeId = docName.replace(/[^a-z0-9]/gi, '_');
        const categoryDocs = existing.filter(d => d.category === docName);
        const hasFiles = categoryDocs.length > 0;
        
        // DYNAMIC MANDATORY LOGIC
        const expDocs = ["Last Month Salary Slip", "Previous Company Appointment Letter", "Experience Letter - Previous Company", "Relieving Letter - Previous Company"];
        let isOptional = OPTIONAL_DOCS.includes(docName);
        
        if (expDocs.includes(docName)) {
            isOptional = !isExperienced;
        }

        const box = document.createElement('div');
        box.className = 'upload-box';
        
        let filesHtml = '';
        if (hasFiles) {
            filesHtml = `
                <div class="uploaded-files-list">
                    ${categoryDocs.map(d => `
                        <div class="file-item-pill" title="${d.name}">
                            <span>📄 ${truncateFilename(d.name, 25)}</span>
                            <button type="button" class="btn-remove-file" onclick="deleteApplicantDoc('${d.assetId}', '${docName}')">&times;</button>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        box.innerHTML = `
            <label>${docName}${isOptional ? ' <small>(Optional)</small>' : (hasFiles ? '' : '*')}</label>
            <div class="drop-zone ${hasFiles ? 'has-files' : ''}" onclick="document.getElementById('file_${safeId}').click()">
                <div class="progress-ribbon" id="ribbon_file_${safeId}" style="width: 0%"></div>
                <span class="drop-icon">${hasFiles ? '📁' : '➕'}</span>
                <span id="status_${safeId}" class="drop-label">${hasFiles ? 'Add More Files' : 'Upload'}</span>
                <input type="file" id="file_${safeId}" class="hidden" multiple accept="application/pdf,image/*">
            </div>
            ${filesHtml}
        `;
        container.appendChild(box);
        attachApplicantFileListener(`file_${safeId}`, docName);
    });

    // Signature - ONLY if required by Admin
    if (required.includes("Digital Signature")) {
        const sigDocs = existing.filter(d => d.category === 'Digital Signature');
        const hasSig = sigDocs.length > 0;
        const sigBox = document.createElement('div');
        sigBox.className = 'upload-box';
        sigBox.innerHTML = `
            <label>Digital Signature*</label>
            <div class="drop-zone ${hasSig ? 'has-files' : ''}" onclick="document.getElementById('file_Sig').click()">
                <div class="progress-ribbon" id="ribbon_file_Sig" style="width: 0%"></div>
                <span class="drop-icon">${hasSig ? '🖋️' : '➕'}</span>
                <span id="status_Sig" class="drop-label">${hasSig ? 'Change Signature' : 'Upload Sign'}</span>
                <input type="file" id="file_Sig" class="hidden" accept="image/*">
            </div>
            ${hasSig ? `<div class="uploaded-files-list"><div class="file-item-pill"><span>🖋️ Signature Saved</span><button type="button" class="btn-remove-file" onclick="deleteApplicantDoc('${sigDocs[0].assetId}', 'Digital Signature')">&times;</button></div></div>` : ''}
        `;
        container.appendChild(sigBox);
        attachApplicantFileListener('file_Sig', 'Digital Signature');
    }
}

function attachApplicantFileListener(inputId, category) {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.onchange = async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        // Prevent parallel uploads to ensure robust UX and no backend race conditions
        if (activeUploads > 0) {
            input.value = ''; // Reset selection
            return showToast("Wait, Uploading....", "warning");
        }

        const ribbon = document.getElementById(`ribbon_${inputId}`);
        const label = document.getElementById(`status_${inputId.replace('file_', '')}`);
        
        try {
            if (label) label.innerText = "Uploading...";
            if (ribbon) { ribbon.style.width = '30%'; ribbon.classList.add('active'); }
            
            activeUploads++;
            document.getElementById('globalUploadStatus').classList.add('show');

            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                if (label) label.innerText = `Uploading (${i + 1}/${files.length})...`;
                const isImage = file.type.startsWith('image/') || file.name.toLowerCase().endsWith('.jfif');
                const fileData = isImage ? await compressAndResize(file) : await new Promise(r => {
                    const reader = new FileReader();
                    reader.onload = (ev) => r(ev.target.result);
                    reader.readAsDataURL(file);
                });

                if (ribbon) ribbon.style.width = `${30 + Math.round(((i + 1) / files.length) * 50)}%`;

                const res = await fetch('/api/applicant/upload-document', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email: currentApplicant.email, category, fileName: file.name, fileData })
                });
                const result = await res.json();
                if (result.success) {
                    if (result.documents && Array.isArray(result.documents)) {
                        currentApplicant.documents = result.documents;
                    } else {
                        if (!currentApplicant.documents) currentApplicant.documents = [];
                        currentApplicant.documents.push({ category, name: file.name, assetId: result.assetId, sizeKB: Math.round(file.size / 1024), uploadedAt: new Date() });
                    }
                    showToast(`${category}: ${file.name} Uploaded!`);
                } else {
                    showToast(result.message || `Failed to upload ${file.name}`, "error");
                }
            }
            renderApplicantDocuments();
        } catch (err) {
            showToast("Upload failed.", "error");
        } finally {
            activeUploads = Math.max(0, activeUploads - 1);
            if (activeUploads === 0) document.getElementById('globalUploadStatus').classList.remove('show');
            if (ribbon) { ribbon.style.width = '0%'; ribbon.classList.remove('active'); }
        }
    };
}

async function deleteApplicantDoc(assetId, category) {
    if (!confirm("Remove this document?")) return;
    try {
        lockUI("Removing...");
        const res = await fetch('/api/applicant/delete-document', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: currentApplicant.email, assetId, category })
        });
        if ((await res.json()).success) {
            currentApplicant.documents = currentApplicant.documents.filter(d => d.assetId !== assetId);
            renderApplicantDocuments();
            showToast("Document deleted.");
        }
    } catch (e) {
        showToast("Deletion failed.", "error");
    } finally {
        unlockUI();
    }
}

// --- DASHBOARD RENDERING ---

function applyLetterheadStyles(elementId) {
    const frame = document.getElementById(elementId);
    if (!frame || !companyData) return;

    // 1. Configs from Company Data
    const size = companyData.letterFontSize || 11;
    const fontType = companyData.letterFontType || 'helvetica';
    const align = companyData.letterAlignment || 'left';
    const marginT = companyData.headerHeight || 65;
    const marginB = companyData.footerHeight || 25;

    let fontStack = "'Plus Jakarta Sans', sans-serif";
    if (fontType === 'times') fontStack = "'Times New Roman', Times, serif";
    
    frame.style.fontSize = `${size}pt`;
    frame.style.fontFamily = fontStack;
    frame.style.textAlign = align;

    if (companyData.letterheadImage && companyData.letterheadImage.length > 0) {
        const val = companyData.letterheadImage[companyData.letterheadImage.length - 1].data;
        frame.style.backgroundImage = `url(${val})`;
        frame.style.backgroundSize = '100% 100%';
        frame.style.backgroundRepeat = 'no-repeat';
        frame.style.backgroundPosition = 'center';
    }
}

function renderApplicantDashboard() {
    try {
        const app = currentApplicant;
        if (!app) return;

        if (document.getElementById('dash_fullName')) document.getElementById('dash_fullName').innerText = app.fullName || 'User';
        if (document.getElementById('dash_email')) document.getElementById('dash_email').innerText = app.email || '';
        
        const divEl = document.getElementById('dash_division');
        const desEl = document.getElementById('dash_designation');
        if (divEl) divEl.innerText = app.division || app.formData?.division || 'Division Not Set';
        if (desEl) desEl.innerText = app.designation || app.formData?.designation || 'Role Not Set';
        
        if (document.getElementById('applicantAvatar') && app.fullName) {
            document.getElementById('applicantAvatar').innerText = app.fullName[0].toUpperCase();
        }
        
        const badge = document.getElementById('dash_statusBadge');
        if (badge) {
            badge.innerText = (app.status || '').toUpperCase();
            badge.className = `badge ${app.status || 'draft'}`;
        }

        // Timeline
        const timeline = document.getElementById('onboardingTimeline');
        if (timeline) {
            const steps = [
                { label: 'Register', done: true },
                { label: 'Submit', done: !!app.submittedAt || ['submitted', 'approved', 'onboarding', 'joined', 'confirmed', 'rejected'].includes(app.status) },
                { label: 'Verify', done: app.status === 'approved' || !!app.offerLetterData },
                { label: 'Offer', done: !!app.offerLetterData },
                { label: 'Joined', done: !!app.offerAccepted && !!app.actualJoiningDate },
                { label: 'Appointed', done: !!app.apptLetterData },
                { label: 'Confirmed', done: app.status === 'confirmed' }
            ];
            timeline.innerHTML = steps.map((s, i) => `
                <div class="timeline-item-premium ${s.done ? 'done' : ''}">
                    <div class="timeline-dot-premium">${s.done ? '✓' : i + 1}</div>
                    <div class="timeline-label-premium">${s.label}</div>
                </div>
            `).join('');

            renderPendingExamsUI(app);
            
            // Global Progress Animation
            let completedSteps = steps.filter(s => s.done).length;
            let pct = Math.round((completedSteps / steps.length) * 100);
            setTimeout(() => {
                const gbar = document.getElementById('hubGlobalProgressBar');
                if (gbar) gbar.style.width = pct + '%';
                const gtext = document.getElementById('hubGlobalProgressText');
                if (gtext) gtext.innerText = pct + '% Completed';
            }, 100);
        }

        // Verification Deep Dive
        const statusTitle = document.getElementById('statusTitle');
        const statusDesc = document.getElementById('statusDesc');
        
        if (statusTitle && statusDesc) {
            if (app.status === 'submitted') {
                statusTitle.innerText = "Documents Under Verification";
                statusDesc.innerText = "Our compliance team is currently reviewing your uploaded credentials. You will be notified the moment your Offer Section is activated.";
            } else if (app.status === 'rejected') {
                statusTitle.innerText = "Action Required: Re-submission";
                statusDesc.innerText = "Some of your documents were not approved. Please check the list below and resubmit them.";
            } else if (app.status === 'approved') {
                statusTitle.innerText = "Welcome Aboard!";
                statusDesc.innerText = "Your application has been approved. Please review and accept your offer letter below.";
            }
        }

        // Document Status List
        const docsList = document.getElementById('dash_docsList');
        if (docsList) {
            const required = companyData.requiredDocs || [];
            const checks = app.verificationChecks || {};
            
            docsList.innerHTML = required.map(d => {
                const status = checks[d];
                const isApproved = status === true;
                const isRejected = status === 'rejected';
                return `
                    <div class="doc-status-row">
                        <div class="doc-info">
                            <span class="name">${d}</span>
                            <span class="tag ${isApproved ? 'approved' : (isRejected ? 'rejected' : 'pending')}">
                                ${isApproved ? 'Approved' : (isRejected ? 'Rejected' : 'Pending')}
                            </span>
                        </div>
                        ${isRejected ? `<button class="btn btn-sm btn-outline" onclick="triggerDocResubmit('${d}')">Resubmit</button>` : ''}
                    </div>
                `;
            }).join('');
        }

        // Offer Section
        if (app.offerLetterData) {
            const ols = document.getElementById('offerLetterSection');
            const wsc = document.getElementById('waitingStatusCard');
            if (ols) ols.classList.remove('hidden');
            if (wsc) wsc.classList.add('hidden');
            
            const previewer = document.getElementById('offerPreviewer');
            if (previewer) {
                if (app.offerLetterData.startsWith('data:application/pdf')) {
                    previewer.innerHTML = `<iframe src="${app.offerLetterData}" style="width:100%; height:400px; border:none; border-radius:8px;"></iframe>`;
                } else {
                    previewer.innerHTML = app.offerLetterData;
                    applyLetterheadStyles('offerPreviewer');
                }
            }
            
            if (app.offerAccepted) {
                const af = document.getElementById('acceptanceForm');
                const oas = document.getElementById('offerAcceptedStatus');
                const cjd = document.getElementById('confirmedJoiningDateText');
                if (af) af.classList.add('hidden');
                if (oas) oas.classList.remove('hidden');
                if (cjd) cjd.innerText = app.actualJoiningDate ? formatDateMMDDYYYY(app.actualJoiningDate) : 'Not recorded';
            }
        } else {
            const ols = document.getElementById('offerLetterSection');
            const wsc = document.getElementById('waitingStatusCard');
            if (ols) ols.classList.add('hidden');
            if (wsc) wsc.classList.remove('hidden');
        }

        // Appointment Section
        if (app.apptLetterData) {
            const als = document.getElementById('appointmentLetterSection');
            if (als) als.classList.remove('hidden');
            const previewer = document.getElementById('apptPreviewer');
            if (previewer) {
                if (app.apptLetterData.startsWith('data:application/pdf')) {
                    previewer.innerHTML = `<iframe src="${app.apptLetterData}" style="width:100%; height:400px; border:none; border-radius:8px;"></iframe>`;
                } else {
                    previewer.innerHTML = app.apptLetterData;
                    applyLetterheadStyles('apptPreviewer');
                }
            }
        } else {
            const als = document.getElementById('appointmentLetterSection');
            if (als) als.classList.add('hidden');
        }

        // Issued Letters Section
        if (app.issuedLetters && app.issuedLetters.length > 0) {
            const issuedSection = document.getElementById('issuedLettersSection');
            if (issuedSection) issuedSection.classList.remove('hidden');
            
            const issuedList = document.getElementById('issuedLettersList');
            if (issuedList) {
                issuedList.innerHTML = app.issuedLetters.map((letter, idx) => {
                    const letterLabel = (letter.type || 'Document').replace('_', ' ').toUpperCase();
                    const date = new Date(letter.issuedAt).toLocaleDateString();
                    return `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 1rem; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 8px;">
                            <div>
                                <h4 style="margin: 0; color: var(--text-main); font-size: 0.95rem;">${letterLabel}</h4>
                                <p style="margin: 4px 0 0; font-size: 0.75rem; color: var(--text-muted);">Issued on: ${date}</p>
                            </div>
                            <div style="display:flex; gap:8px; align-items:center;"><button class="btn btn-sm btn-outline" onclick="previewApplicantIssuedLetter(${idx})">👁️ View PDF</button><button class="btn btn-sm btn-outline" style="border-color: #ef4444; color: #ef4444;" onclick="deleteApplicantIssuedLetter(${idx})">🗑️ Delete</button></div>
                        </div>
                    `;
                }).join('');
            }
        } else {
            const issuedSection = document.getElementById('issuedLettersSection');
            if (issuedSection) issuedSection.classList.add('hidden');
        }

        // Fetch user's exam scoreboard history
        if (typeof fetchMyExamScores === 'function') {
            fetchMyExamScores();
        }
        if (typeof renderEmployeeWorkspaceTasks === 'function') {
            renderEmployeeWorkspaceTasks(app);
        }

    } catch (err) {
        console.error("Dashboard render error:", err);
        const container = document.getElementById('scoreboardContainer');
        if (container) {
            container.innerHTML = `<div style="text-align: center; color: #ef4444; padding: 30px;">
                Dashboard render error prevented scores from loading:<br>
                ${err.message}<br>
                ${err.stack}
            </div>`;
        }
    }
}

// --- EMPLOYEE WORKSPACE ASSIGNED TASKS ---
let _empWorkspaceMeetings = [];
let _empWorkspaceApp = null;

async function renderEmployeeWorkspaceTasks(app, customContainer) {
    _empWorkspaceApp = app || _empWorkspaceApp || currentApplicant;
    let box = customContainer || document.getElementById('employeeWorkspaceTasksSection');
    if (!box) {
        const anchor = document.getElementById('pendingExamsSection') || document.getElementById('onboardingTimeline')?.closest('.dash-card') || document.getElementById('applicantDashboard');
        if (!anchor) return;
        box = document.createElement('div');
        box.id = 'employeeWorkspaceTasksSection';
        box.className = 'dash-card';
        box.style.cssText = 'margin-top: 1.25rem; background: linear-gradient(135deg, rgba(15,23,42,0.95), rgba(30,41,59,0.95)); border: 1px solid rgba(16,185,129,0.35); border-radius: 14px; padding: 1.25rem;';
        anchor.parentNode.insertBefore(box, anchor.nextSibling);
    }

    box.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:10px;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
        <div>
            <span style="background:#059669;color:#fff;font-size:10px;font-weight:800;padding:3px 10px;border-radius:999px;text-transform:uppercase;">Workspace • Task Flow Sheet</span>
            <h3 style="margin:6px 0 0;color:#fff;font-size:1rem;">Assigned Meetings &amp; Tasks</h3>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <button class="btn btn-sm" style="background:#059669;color:#fff;border:none;font-weight:700;padding:6px 12px;border-radius:7px;cursor:pointer;" onclick="openEmpScheduleModal()">+ Schedule Team Meeting</button>
            <button class="btn btn-sm btn-outline" onclick="renderEmployeeWorkspaceTasks(_empWorkspaceApp, document.getElementById('empWsReactPanel') || document.getElementById('employeeWorkspaceTasksSection'))">🔄 Refresh</button>
        </div>
    </div><div id="empWsTasksList" style="color:#94a3b8;font-size:0.84rem;">Loading your assigned tasks...</div>`;

    try {
        const qs = new URLSearchParams({
            email: app?.email || '',
            name: app?.fullName || '',
            empCode: app?.empCode || ''
        });
        const res = await fetch('/api/applicant/workspace-tasks?' + qs.toString());
        const data = await res.json();
        _empWorkspaceMeetings = data.meetings || [];
        const listEl = document.getElementById('empWsTasksList');
        if (!listEl) return;

        if (_empWorkspaceMeetings.length === 0) {
            listEl.innerHTML = '<p style="color:#94a3b8;margin:0;">No tasks or meetings are assigned to you right now. Click <strong>+ Schedule Team Meeting</strong> to assign tasks to your team.</p>';
            return;
        }

        const pill = (st) => {
            if (st === 'closed') return '<span style="background:rgba(16,185,129,0.18);color:#6ee7b7;border:1px solid rgba(16,185,129,0.45);padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;white-space:nowrap;">Complete &amp; Closed</span>';
            if (st === 'postponed') return '<span style="background:rgba(249,115,22,0.18);color:#fdba74;border:1px solid rgba(249,115,22,0.45);padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;white-space:nowrap;">Postponed</span>';
            if (st === 'continuing') return '<span style="background:rgba(245,158,11,0.18);color:#fcd34d;border:1px solid rgba(245,158,11,0.45);padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;white-space:nowrap;">Continuing</span>';
            return '<span style="background:rgba(14,165,233,0.18);color:#7dd3fc;border:1px solid rgba(14,165,233,0.45);padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;white-space:nowrap;">Scheduled</span>';
        };

        const fmtDmy = (d) => {
            if (!d) return '-';
            const p = String(d).split('T')[0].split('-');
            return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d;
        };

        const rows = [];
        _empWorkspaceMeetings.forEach((m) => {
            (m.taskItems || []).forEach((t) => {
                rows.push({ m, t });
            });
        });

        listEl.innerHTML = `
        <div class="emp-ws-desktop-table" style="overflow-x:auto;border:1px solid #334155;border-radius:10px;background:#0f172a;">
            <table style="width:100%;border-collapse:collapse;text-align:left;font-size:12px;">
                <thead>
                    <tr style="background:#1e293b;color:#94a3b8;font-size:10px;text-transform:uppercase;border-bottom:1px solid #334155;">
                        <th style="padding:9px 10px;">#</th>
                        <th style="padding:9px 10px;">Assignment / Team</th>
                        <th style="padding:9px 10px;">Task Description</th>
                        <th style="padding:9px 10px;">Follow Up Dt</th>
                        <th style="padding:9px 10px;">Freq</th>
                        <th style="padding:9px 10px;">Status</th>
                        <th style="padding:9px 10px;">Next Dt &amp; Discussion</th>
                        <th style="padding:9px 10px;">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows.map(({ m, t }, idx) => {
                        const entries = getEmpTaskHistoryEntries(m, t);
                        return `
                        <tr style="border-top:1px solid #1e293b;">
                            <td style="padding:9px 10px;color:#94a3b8;font-family:monospace;">${idx + 1}</td>
                            <td style="padding:9px 10px;">
                                <div style="font-weight:700;color:#fff;">${m.title}</div>
                                <div style="font-size:11px;color:#94a3b8;">${m.assignedTo || ''}</div>
                                ${m.meetingWith ? `<div style="max-width:190px;max-height:32px;overflow-y:auto;font-size:10px;color:#6ee7b7;">(${m.meetingWith})</div>` : ''}
                            </td>
                            <td style="padding:9px 10px;color:#e2e8f0;font-weight:600;">${t.title}</td>
                            <td style="padding:9px 10px;color:#cbd5e1;white-space:nowrap;">${fmtDmy(t.followUpDate || m.meetingDate)}</td>
                            <td style="padding:9px 10px;color:#94a3b8;">${t.frequency || '-'}</td>
                            <td style="padding:9px 10px;">${pill(t.status)}</td>
                            <td style="padding:9px 10px;">
                                ${entries.length === 0 ? '<span style="color:#64748b;">-</span>' : `
                                    <div style="display:flex;align-items:center;gap:6px;">
                                        <div style="font-size:11px;color:#fcd34d;font-weight:700;">${fmtDmy(entries[entries.length - 1].date)}</div>
                                        <button type="button" onclick="openEmpTaskHistoryModal('${m.id}', '${t.id}')" style="background:#1e293b;border:1px solid #475569;color:#7dd3fc;border-radius:5px;padding:2px 7px;font-size:10px;font-weight:700;cursor:pointer;">History (${entries.length})</button>
                                    </div>
                                `}
                            </td>
                            <td style="padding:9px 10px;">
                                <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
                                    ${m.meetLink ? `<a href="${m.meetLink}" target="_blank" rel="noreferrer" style="background:#059669;color:#fff;padding:4px 8px;border-radius:5px;font-size:10px;font-weight:700;text-decoration:none;white-space:nowrap;">🎥 Meet</a>` : ''}
                                    <a href="https://wa.me/?text=${encodeURIComponent(['*Emyris Biolifesciences — Team Workspace*', `*Meeting:* ${m.title || ''}`, `*Date & Time:* ${fmtDmy(m.meetingDate)} at ${m.meetingTime || ''}`, m.assignedTo ? `*By:* ${m.assignedTo}` : '', m.meetingWith ? `*Team:* ${m.meetingWith}` : '', m.meetLink ? `*Google Meet:* ${m.meetLink}` : '', `*Task:* ${t.title}`, 'Track & update at: https://emyrishr.in'].filter(Boolean).join('\n'))}" target="_blank" rel="noreferrer" style="background:#15803d;color:#fff;padding:4px 8px;border-radius:5px;font-size:10px;font-weight:700;text-decoration:none;white-space:nowrap;">📲 WhatsApp</a>
                                    ${t.status !== 'closed' ? `<button type="button" style="background:#f59e0b;color:#0f172a;font-weight:700;border:none;padding:4px 9px;border-radius:5px;font-size:11px;cursor:pointer;" onclick="openEmpTaskUpdateModal('${m.id}', '${t.id}')">Update</button>` : '<span style="color:#6ee7b7;font-size:11px;font-weight:700;">Closed</span>'}
                                </div>
                            </td>
                        </tr>`;
                    }).join('')}
                </tbody>
            </table>
        </div>
        <div class="emp-ws-mobile-cards" style="display:none;gap:10px;">
            ${rows.map(({ m, t }, idx) => {
                const entries = getEmpTaskHistoryEntries(m, t);
                return `
                <div style="background:#0f172a;border:1px solid #334155;border-radius:10px;padding:11px;display:grid;gap:7px;">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
                        <div>
                            <div style="font-size:10px;color:#94a3b8;font-weight:700;">#${idx + 1} • ${m.title}</div>
                            <div style="font-size:13px;font-weight:700;color:#fff;margin-top:2px;">${t.title}</div>
                        </div>
                        ${pill(t.status)}
                    </div>
                    <div style="font-size:11px;color:#cbd5e1;display:flex;flex-wrap:wrap;gap:8px;">
                        <span>📅 ${fmtDmy(t.followUpDate || m.meetingDate)}</span>
                        ${t.frequency ? `<span>🔁 ${t.frequency}</span>` : ''}
                        ${m.assignedTo ? `<span>👤 ${m.assignedTo}</span>` : ''}
                    </div>
                    ${m.meetingWith ? `<div style="font-size:10px;color:#6ee7b7;">Team: ${m.meetingWith}</div>` : ''}
                    ${entries.length > 0 ? `<div style="font-size:11px;color:#fcd34d;">Latest (${fmtDmy(entries[entries.length - 1].date)}): <span style="color:#e2e8f0;">${entries[entries.length - 1].discussion || 'Updated'}</span></div>` : ''}
                    <div style="display:flex;flex-wrap:wrap;gap:6px;padding-top:4px;border-top:1px solid #1e293b;">
                        ${m.meetLink ? `<a href="${m.meetLink}" target="_blank" rel="noreferrer" style="background:#059669;color:#fff;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;">🎥 Meet</a>` : ''}
                        <a href="https://wa.me/?text=${encodeURIComponent(['*Emyris Biolifesciences — Team Workspace*', `*Meeting:* ${m.title || ''}`, `*Date & Time:* ${fmtDmy(m.meetingDate)} at ${m.meetingTime || ''}`, m.assignedTo ? `*By:* ${m.assignedTo}` : '', m.meetingWith ? `*Team:* ${m.meetingWith}` : '', m.meetLink ? `*Google Meet:* ${m.meetLink}` : '', `*Task:* ${t.title}`, 'Track & update at: https://emyrishr.in'].filter(Boolean).join('\n'))}" target="_blank" rel="noreferrer" style="background:#15803d;color:#fff;padding:6px 10px;border-radius:6px;font-size:11px;font-weight:700;text-decoration:none;">📲 WhatsApp</a>
                        ${entries.length > 0 ? `<button type="button" onclick="openEmpTaskHistoryModal('${m.id}', '${t.id}')" style="background:#1e293b;border:1px solid #475569;color:#7dd3fc;border-radius:6px;padding:6px 10px;font-size:11px;font-weight:700;cursor:pointer;">History (${entries.length})</button>` : ''}
                        ${t.status !== 'closed' ? `<button type="button" onclick="openEmpTaskUpdateModal('${m.id}', '${t.id}')" style="background:#f59e0b;color:#0f172a;font-weight:700;border:none;padding:6px 12px;border-radius:6px;font-size:11px;cursor:pointer;margin-left:auto;">Update</button>` : '<span style="color:#6ee7b7;font-size:11px;font-weight:700;margin-left:auto;">Closed</span>'}
                    </div>
                </div>`;
            }).join('')}
        </div>`;
    } catch (e) {
        console.error('Workspace tasks load error:', e);
    }
}

function getEmpTaskHistoryEntries(m, t) {
    const list = [];
    const seen = new Set();
    const pushItem = (item) => {
        const key = `${item.date || ''}|${String(item.discussion || '').trim().toLowerCase()}`;
        if (!item.discussion && !item.date) return;
        if (seen.has(key)) return;
        seen.add(key);
        list.push(item);
    };
    if (Array.isArray(t.history)) t.history.forEach(pushItem);
    const prefix = `[${String(t.title || '').trim()}]`;
    if (Array.isArray(m?.updatesLog)) {
        [...m.updatesLog].reverse().forEach((log) => {
            const text = String(log.discussion || '');
            if (prefix.length > 2 && text.includes(prefix)) {
                const cleaned = text.replace(prefix, '').replace(/^\s*\([^)]+\)\s*/, '').trim();
                pushItem({
                    date: log.meetingDate || (log.timestamp ? String(log.timestamp).split('T')[0] : t.followUpDate),
                    status: log.actionType === 'closed' ? 'closed' : 'continuing',
                    discussion: cleaned,
                    author: log.author || ''
                });
            }
        });
    }
    if (list.length === 0 && (t.nextDate || t.discussion)) {
        pushItem({ date: t.nextDate || t.followUpDate, status: t.status, discussion: t.discussion || '' });
    }
    return list;
}

function openEmpTaskHistoryModal(meetingId, taskId) {
    const m = _empWorkspaceMeetings.find((x) => x.id === meetingId);
    const t = m?.taskItems?.find((x) => x.id === taskId);
    if (!m || !t) return;
    const fmtDmy = (d) => {
        if (!d) return '-';
        const p = String(d).split('T')[0].split('-');
        return p.length === 3 ? `${p[2]}-${p[1]}-${p[0]}` : d;
    };
    const entries = getEmpTaskHistoryEntries(m, t);
    let modal = document.getElementById('empWsHistoryModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'empWsHistoryModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.75);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow-y:auto;';
    modal.innerHTML = `
        <div id="empWsHistoryCard" style="background:#1e293b;border:1px solid #334155;border-radius:14px;width:100%;max-width:480px;margin:16px auto;max-height:86vh;overflow-y:auto;padding:18px;color:#f8fafc;box-sizing:border-box;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;margin-bottom:12px;">
                <div>
                    <div style="font-size:10px;color:#38bdf8;font-weight:700;text-transform:uppercase;">Task Discussion History</div>
                    <strong style="font-size:14px;">${t.title}</strong>
                </div>
                <button onclick="document.getElementById('empWsHistoryModal').remove()" style="background:none;border:none;color:#94a3b8;font-size:18px;cursor:pointer;">✕</button>
            </div>
            <div style="display:grid;gap:8px;">
                ${entries.length === 0 ? '<p style="color:#94a3b8;font-size:12px;">No discussions recorded yet.</p>' : entries.map((h, idx) => `
                    <div style="background:#0f172a;border:1px solid #334155;border-radius:8px;padding:9px 11px;">
                        <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:#fcd34d;margin-bottom:3px;">
                            <span>#${idx + 1} • ${fmtDmy(h.date)}</span>
                            <span style="color:#94a3b8;font-weight:500;">${h.author || ''}</span>
                        </div>
                        <div style="font-size:12px;color:#e2e8f0;white-space:pre-line;">${h.discussion || 'Updated'}</div>
                    </div>
                `).join('')}
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;border-top:1px solid #334155;padding-top:10px;">
                ${t.status !== 'closed' ? `<button class="btn btn-sm" style="background:#f59e0b;color:#0f172a;font-weight:700;border:none;padding:6px 12px;border-radius:6px;cursor:pointer;" onclick="document.getElementById('empWsHistoryModal').remove();openEmpTaskUpdateModal('${m.id}','${t.id}')">+ Add New Update</button>` : ''}
                <button class="btn btn-sm btn-outline" onclick="document.getElementById('empWsHistoryModal').remove()">Close</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

let _empSchedTasks = [];
let _empSchedEmployees = [];
let _empSchedSelectedIds = [];

async function openEmpScheduleModal() {
    const app = _empWorkspaceApp || currentApplicant;
    const today = new Date().toISOString().split('T')[0];
    _empSchedTasks = [{ title: '', followUpDate: today, frequency: '' }];
    _empSchedSelectedIds = [];

    let modal = document.getElementById('empWsScheduleModal');
    if (modal) modal.remove();
    modal = document.createElement('div');
    modal.id = 'empWsScheduleModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.75);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow-y:auto;';
    modal.innerHTML = `
        <div id="empWsScheduleCard" style="background:#1e293b;border:1px solid #334155;border-radius:14px;width:100%;max-width:600px;margin:12px auto;max-height:90vh;overflow-y:auto;overflow-x:hidden;box-sizing:border-box;padding:18px;color:#f8fafc;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:10px;margin-bottom:12px;">
                <div>
                    <div style="font-size:10px;color:#34d399;font-weight:700;text-transform:uppercase;">Team Meeting • Auto-Marked to Admin</div>
                    <strong style="font-size:15px;">Schedule Team Meeting &amp; Add Tasks Serially</strong>
                </div>
                <button onclick="document.getElementById('empWsScheduleModal').remove()" style="background:none;border:none;color:#94a3b8;font-size:18px;cursor:pointer;">✕</button>
            </div>
            <div style="display:grid;gap:10px;">
                <div style="background:#0f172a;border:1px solid #334155;border-radius:8px;padding:8px 10px;display:flex;justify-content:space-between;font-size:12px;flex-wrap:wrap;gap:6px;">
                    <span><strong style="color:#94a3b8;font-size:10px;">ORGANIZED BY:</strong> <strong>${app?.fullName || 'Employee'}</strong></span>
                    <span style="color:#6ee7b7;font-family:monospace;font-size:11px;">${app?.email || ''}</span>
                </div>
                <div>
                    <label style="font-size:11px;color:#94a3b8;display:block;margin-bottom:4px;">MEETING / ASSIGNMENT TITLE *</label>
                    <input id="empSchedTitle" placeholder="e.g. Territory Review Meeting" style="width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;font-size:12px;" />
                </div>
                <div>
                    <label style="font-size:11px;color:#fbbf24;display:block;margin-bottom:4px;">INVITE TEAM PARTICIPANTS (TICK INDIVIDUAL OR ALL)</label>
                    <div id="empSchedEmpBox" style="max-height:140px;overflow-y:auto;background:#0f172a;border:1px solid #334155;border-radius:8px;padding:8px;font-size:12px;color:#94a3b8;">Loading employees...</div>
                </div>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                    <div>
                        <label style="font-size:11px;color:#94a3b8;display:block;margin-bottom:4px;">DATE *</label>
                        <input id="empSchedDate" type="date" value="${today}" style="width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;font-size:12px;" />
                    </div>
                    <div>
                        <label style="font-size:11px;color:#94a3b8;display:block;margin-bottom:4px;">TIME *</label>
                        <input id="empSchedTime" type="time" value="10:00" style="width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;font-size:12px;" />
                    </div>
                </div>
                <div style="background:#0f172a;border:1px solid #334155;border-radius:8px;padding:10px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                        <label style="font-size:11px;color:#fbbf24;font-weight:700;">TASKS (ADD SERIALLY 1 BY 1)</label>
                        <button type="button" onclick="addEmpSchedTaskRow()" style="background:none;border:none;color:#34d399;font-size:11px;font-weight:700;cursor:pointer;">+ Add Task Row</button>
                    </div>
                    <div id="empSchedTaskRows" style="display:grid;gap:6px;"></div>
                </div>
                <div>
                    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:4px;">
                        <label style="font-size:11px;color:#94a3b8;font-weight:700;">GOOGLE MEET LINK (${app?.hq || app?.headquarter || 'REGION'} DEFAULT)</label>
                        <div style="display:flex;gap:6px;align-items:center;">
                            <button type="button" id="empSaveRegLinkBtn" onclick="saveEmpRegionMeetLink()" style="background:#1e293b;border:1px solid #475569;color:#6ee7b7;border-radius:6px;padding:3px 8px;font-size:10px;font-weight:700;cursor:pointer;">Save for Region</button>
                            <a href="https://meet.google.com/new" target="_blank" rel="noreferrer" style="background:#059669;color:#fff;border-radius:6px;padding:3px 8px;font-size:10px;font-weight:700;text-decoration:none;">🎥 Create Instant Meet</a>
                        </div>
                    </div>
                    <input id="empSchedMeet" value="https://meet.google.com/gzo-dhjh-okf" style="width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#6ee7b7;font-family:monospace;font-size:12px;" />
                </div>
                <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#cbd5e1;cursor:pointer;">
                    <input id="empSchedSendEmail" type="checkbox" checked /> Send email invite to selected team &amp; Admin
                </label>
                <div style="display:flex;justify-content:flex-end;gap:8px;border-top:1px solid #334155;padding-top:10px;">
                    <button type="button" class="btn btn-sm btn-outline" onclick="document.getElementById('empWsScheduleModal').remove()">Cancel</button>
                    <button type="button" class="btn btn-sm btn-primary" style="background:#059669;border:none;font-weight:700;" onclick="submitEmpScheduleModal()">Save Team Meeting &amp; Tasks</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    renderEmpSchedTaskRows();

    try {
        const region = app?.hq || app?.headquarter || '';
        const res = await fetch('/api/applicant/workspace-employees?region=' + encodeURIComponent(region));
        const d = await res.json();
        _empSchedEmployees = d.employees || [];
        if (d.defaultMeetLink) {
            const meetEl = document.getElementById('empSchedMeet');
            if (meetEl) meetEl.value = d.defaultMeetLink;
        }
        const box = document.getElementById('empSchedEmpBox');
        if (box) {
            box.innerHTML = `<div style="display:flex;gap:6px;margin-bottom:6px;align-items:center;">
                <input id="empSchedSearch" oninput="filterEmpSchedList()" placeholder="Search employee..." style="flex:1;padding:5px 8px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:11px;" />
                <button type="button" onclick="toggleAllEmpSched()" style="background:#1e293b;border:1px solid #475569;color:#fcd34d;border-radius:6px;padding:4px 8px;font-size:11px;font-weight:700;cursor:pointer;">Select All</button>
                <button type="button" onclick="document.getElementById('empSchedListItems').style.display=document.getElementById('empSchedListItems').style.display==='none'?'grid':'none';this.textContent=this.textContent==='Done'?'Show':'Done';" style="background:#059669;border:none;color:#fff;border-radius:6px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;">Done</button>
            </div><div id="empSchedSelectedSummary" style="font-size:11px;color:#6ee7b7;margin-bottom:4px;"></div><div id="empSchedListItems" style="display:grid;gap:3px;"></div>`;
            filterEmpSchedList();
        }
    } catch {}
}

function filterEmpSchedList() {
    const q = (document.getElementById('empSchedSearch')?.value || '').trim().toLowerCase();
    const el = document.getElementById('empSchedListItems');
    if (!el) return;
    const filtered = q ? _empSchedEmployees.filter((e) => e.name.toLowerCase().includes(q) || (e.email || '').toLowerCase().includes(q)) : _empSchedEmployees;
    el.innerHTML = filtered.map((e) => `
        <label style="display:flex;align-items:center;gap:8px;padding:3px 4px;cursor:pointer;color:#f8fafc;">
            <input type="checkbox" ${_empSchedSelectedIds.includes(e.id) ? 'checked' : ''} onchange="toggleEmpSchedId('${e.id}')" />
            <span style="font-weight:600;">${e.name}</span>
            <span style="color:#94a3b8;font-size:11px;">${e.email || ''}</span>
        </label>
    `).join('');
}

function toggleEmpSchedId(id) {
    _empSchedSelectedIds = _empSchedSelectedIds.includes(id)
        ? _empSchedSelectedIds.filter((x) => x !== id)
        : [..._empSchedSelectedIds, id];
    const sumEl = document.getElementById('empSchedSelectedSummary');
    if (sumEl) {
        const names = _empSchedEmployees.filter((e) => _empSchedSelectedIds.includes(e.id)).map((e) => e.name);
        sumEl.textContent = names.length > 0 ? `Selected (${names.length}): ${names.join(', ')}` : '';
    }
}

function toggleAllEmpSched() {
    if (_empSchedSelectedIds.length === _empSchedEmployees.length) {
        _empSchedSelectedIds = [];
    } else {
        _empSchedSelectedIds = _empSchedEmployees.map((e) => e.id);
    }
    const sumEl = document.getElementById('empSchedSelectedSummary');
    if (sumEl) {
        const names = _empSchedEmployees.filter((e) => _empSchedSelectedIds.includes(e.id)).map((e) => e.name);
        sumEl.textContent = names.length > 0 ? `Selected (${names.length}): ${names.join(', ')}` : '';
    }
    filterEmpSchedList();
}

function renderEmpSchedTaskRows() {
    const el = document.getElementById('empSchedTaskRows');
    if (!el) return;
    el.innerHTML = _empSchedTasks.map((t, idx) => `
        <div class="emp-sched-task-row" style="display:grid;grid-template-columns:20px minmax(0,1fr) 115px 88px;gap:6px;align-items:center;">
            <span style="font-size:11px;color:#94a3b8;">${idx + 1}.</span>
            <input value="${(t.title || '').replace(/"/g, '&quot;')}" oninput="_empSchedTasks[${idx}].title=this.value" placeholder="Task description..." style="width:100%;min-width:0;box-sizing:border-box;padding:6px 8px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:12px;" />
            <input type="date" value="${t.followUpDate || ''}" onchange="_empSchedTasks[${idx}].followUpDate=this.value" style="width:100%;min-width:0;box-sizing:border-box;padding:6px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:11px;" />
            <select onchange="_empSchedTasks[${idx}].frequency=this.value" style="width:100%;min-width:0;box-sizing:border-box;padding:6px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#fff;font-size:11px;">
                <option value="" ${!t.frequency ? 'selected' : ''}>Once</option>
                <option value="Daily" ${t.frequency === 'Daily' ? 'selected' : ''}>Daily</option>
                <option value="Weekly" ${t.frequency === 'Weekly' ? 'selected' : ''}>Weekly</option>
                <option value="Bi-Weekly" ${t.frequency === 'Bi-Weekly' ? 'selected' : ''}>Bi-Weekly</option>
                <option value="Monthly" ${t.frequency === 'Monthly' ? 'selected' : ''}>Monthly</option>
            </select>
        </div>
    `).join('');
}

function addEmpSchedTaskRow() {
    const dt = document.getElementById('empSchedDate')?.value || new Date().toISOString().split('T')[0];
    _empSchedTasks.push({ title: '', followUpDate: dt, frequency: '' });
    renderEmpSchedTaskRows();
}

async function saveEmpRegionMeetLink() {
    const app = _empWorkspaceApp || currentApplicant;
    const meetLink = document.getElementById('empSchedMeet')?.value?.trim() || '';
    const region = app?.hq || app?.headquarter || 'Team';
    const btn = document.getElementById('empSaveRegLinkBtn');
    try {
        if (btn) btn.textContent = 'Saving...';
        const res = await fetch('/api/applicant/workspace-meet-link', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ meetLink, region })
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || 'Failed');
        if (btn) {
            btn.textContent = '✓ Saved for Region';
            setTimeout(() => { btn.textContent = 'Save for Region'; }, 2500);
        }
    } catch (err) {
        if (btn) btn.textContent = 'Save for Region';
        alert(err.message || 'Failed to save regional Meet link');
    }
}

async function submitEmpScheduleModal() {
    const app = _empWorkspaceApp || currentApplicant;
    const title = document.getElementById('empSchedTitle')?.value?.trim() || '';
    const meetingDate = document.getElementById('empSchedDate')?.value || '';
    const meetingTime = document.getElementById('empSchedTime')?.value || '10:00';
    const meetLink = document.getElementById('empSchedMeet')?.value?.trim() || '';
    const sendInvite = !!document.getElementById('empSchedSendEmail')?.checked;

    const chosen = _empSchedEmployees.filter((e) => _empSchedSelectedIds.includes(e.id));
    const meetingWith = chosen.map((e) => e.name).join(', ') || 'Team';
    const meetingWithEmail = chosen.map((e) => e.email).filter(Boolean).join(', ');

    try {
        const res = await fetch('/api/applicant/workspace-tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                title,
                assignedTo: app?.fullName || app?.email || 'Employee',
                assignedToEmail: app?.email || '',
                empCode: app?.empCode || '',
                region: app?.hq || app?.headquarter || 'Team',
                meetingWith,
                meetingWithEmail,
                meetingDate,
                meetingTime,
                meetLink,
                taskItems: _empSchedTasks,
                sendInvite
            })
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || 'Failed to save meeting');
        document.getElementById('empWsScheduleModal')?.remove();
        renderEmployeeWorkspaceTasks(app, document.getElementById('empWsReactPanel') || document.getElementById('employeeWorkspaceTasksSection'));
    } catch (err) {
        alert(err.message || 'Failed to schedule meeting');
    }
}

function openEmpTaskUpdateModal(meetingId, taskId) {
    const m = _empWorkspaceMeetings.find((x) => x.id === meetingId);
    const t = m?.taskItems?.find((x) => x.id === taskId);
    if (!m || !t) return;

    let modal = document.getElementById('empWsUpdateModal');
    if (modal) modal.remove();

    modal = document.createElement('div');
    modal.id = 'empWsUpdateModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.75);display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML = `
        <div style="background:#1e293b;border:1px solid #334155;border-radius:14px;width:100%;max-width:460px;padding:18px;color:#f8fafc;">
            <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #334155;padding-bottom:8px;margin-bottom:12px;">
                <div>
                    <div style="font-size:10px;color:#fbbf24;font-weight:700;text-transform:uppercase;">Update Assigned Task</div>
                    <strong style="font-size:15px;">${t.title}</strong>
                </div>
                <button onclick="document.getElementById('empWsUpdateModal').remove()" style="background:none;border:none;color:#94a3b8;font-size:18px;cursor:pointer;">✕</button>
            </div>
            <div style="display:grid;gap:10px;">
                <div>
                    <label style="font-size:11px;color:#94a3b8;display:block;margin-bottom:4px;">Status</label>
                    <select id="empWsStatus" style="width:100%;padding:8px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;">
                        <option value="continuing" ${t.status === 'continuing' ? 'selected' : ''}>Continuing</option>
                        <option value="postponed" ${t.status === 'postponed' ? 'selected' : ''}>Postponed</option>
                        <option value="closed" ${t.status === 'closed' ? 'selected' : ''}>Complete &amp; Closed</option>
                    </select>
                </div>
                <div>
                    <label style="font-size:11px;color:#94a3b8;display:block;margin-bottom:4px;">Next Follow-Up Date (if continuing/postponed)</label>
                    <input id="empWsNextDate" type="date" value="${t.nextDate || ''}" style="width:100%;padding:8px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;" />
                </div>
                <div>
                    <label style="font-size:11px;color:#94a3b8;display:block;margin-bottom:4px;">Task Update / Accomplishment Note *</label>
                    <textarea id="empWsNote" rows="3" placeholder="Write what you completed or next steps..." style="width:100%;padding:8px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;">${t.discussion || ''}</textarea>
                </div>
                <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#cbd5e1;cursor:pointer;">
                    <input id="empWsEmail" type="checkbox" checked /> Notify Admin &amp; Manager via Email
                </label>
                <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:6px;">
                    <button class="btn btn-sm btn-outline" onclick="document.getElementById('empWsUpdateModal').remove()">Cancel</button>
                    <button class="btn btn-sm btn-primary" style="background:#059669;border:none;" onclick="submitEmpTaskUpdate('${m.id}', '${t.id}')">Save Update</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
}

async function submitEmpTaskUpdate(meetingId, taskId) {
    const status = document.getElementById('empWsStatus')?.value || 'continuing';
    const nextDate = document.getElementById('empWsNextDate')?.value || '';
    const discussion = document.getElementById('empWsNote')?.value || '';
    const sendEmail = !!document.getElementById('empWsEmail')?.checked;

    try {
        const res = await fetch('/api/applicant/workspace-tasks/' + meetingId, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                taskId,
                email: _empWorkspaceApp?.email || '',
                name: _empWorkspaceApp?.fullName || '',
                empCode: _empWorkspaceApp?.empCode || '',
                author: _empWorkspaceApp?.fullName || _empWorkspaceApp?.email || 'Employee',
                status,
                nextDate,
                discussion,
                sendEmail
            })
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || 'Update failed');
        document.getElementById('empWsUpdateModal')?.remove();
        renderEmployeeWorkspaceTasks(_empWorkspaceApp);
    } catch (err) {
        alert(err.message || 'Failed to update task');
    }
}

// Inject "Assigned Tasks" into the React Applicant Portal Sidebar (#react-applicant-root)
function injectReactWorkspaceSidebarTab() {
    const root = document.getElementById('react-applicant-root');
    if (!root) return;

    // Compact headerCard: Welcome back on left, Email/Phone/Role/HQ in 2x2 grid on right
    const mainInit = root.querySelector('main');
    const dashContainerInit = mainInit ? mainInit.firstElementChild : null;
    const headerCardInit = dashContainerInit ? dashContainerInit.firstElementChild : null;
    if (headerCardInit && headerCardInit.children.length >= 2 && headerCardInit.dataset.wsGrid2x2 !== '1') {
        headerCardInit.dataset.wsGrid2x2 = '1';
        headerCardInit.style.display = 'flex';
        headerCardInit.style.justifyContent = 'space-between';
        headerCardInit.style.alignItems = 'center';
        headerCardInit.style.flexWrap = 'wrap';
        headerCardInit.style.gap = '12px 20px';
        headerCardInit.style.padding = '12px 18px';
        headerCardInit.style.marginBottom = '14px';
        const detailsGrid = headerCardInit.children[1];
        if (detailsGrid) {
            detailsGrid.style.display = 'grid';
            detailsGrid.style.gridTemplateColumns = 'repeat(2, minmax(165px, auto))';
            detailsGrid.style.gap = '4px 20px';
            detailsGrid.style.borderTop = 'none';
            detailsGrid.style.paddingTop = '0';
            detailsGrid.style.marginTop = '0';
            detailsGrid.style.fontSize = '0.78rem';
        }
    }

    const buttons = Array.from(root.querySelectorAll('button'));
    const manageLeaveBtn = buttons.find((b) => b.textContent && b.textContent.includes('Manage Leave'));
    if (manageLeaveBtn) manageLeaveBtn.remove();

    const assignedTestsBtn = buttons.find((b) => b.textContent && b.textContent.includes('Assigned Tests'));
    if (!assignedTestsBtn || !assignedTestsBtn.parentElement) return;

    const sidebar = assignedTestsBtn.parentElement;
    const asideEl = sidebar.closest('aside');
    if (asideEl && !document.getElementById('empWsSidebarCollapseBtn')) {
        asideEl.style.position = 'relative';
        asideEl.style.overflow = 'visible';
        asideEl.style.transition = 'width 0.25s ease, min-width 0.25s ease, padding 0.25s ease';
        const origWidth = asideEl.style.width || '';
        const origMinWidth = asideEl.style.minWidth || '';
        const origPadding = asideEl.style.padding || '';

        const collapseBtn = document.createElement('button');
        collapseBtn.id = 'empWsSidebarCollapseBtn';
        collapseBtn.type = 'button';
        collapseBtn.title = 'Collapse / Expand sidebar';
        collapseBtn.innerHTML = '‹';
        collapseBtn.style.cssText = 'position:absolute;right:-12px;top:20px;width:24px;height:24px;border-radius:999px;background:#1e293b;border:1px solid #475569;color:#e2e8f0;font-size:16px;line-height:1;display:flex;align-items:center;justify-content:center;cursor:pointer;z-index:50;box-shadow:0 2px 8px rgba(0,0,0,0.45);padding:0;';

        collapseBtn.addEventListener('click', () => {
            const collapsed = asideEl.dataset.wsCollapsed === '1';
            if (!collapsed) {
                asideEl.dataset.wsCollapsed = '1';
                asideEl.style.width = '64px';
                asideEl.style.minWidth = '64px';
                asideEl.style.padding = '14px 8px';
                collapseBtn.innerHTML = '›';
                asideEl.querySelectorAll('h2, p').forEach((el) => { el.style.display = 'none'; });
                asideEl.querySelectorAll('nav button, > button').forEach((b) => {
                    if (b.id === 'empWsSidebarCollapseBtn') return;
                    b.style.justifyContent = 'center';
                    b.style.padding = '10px 6px';
                    b.querySelectorAll('span').forEach((s) => { s.style.display = 'none'; });
                });
            } else {
                delete asideEl.dataset.wsCollapsed;
                asideEl.style.width = origWidth;
                asideEl.style.minWidth = origMinWidth;
                asideEl.style.padding = origPadding;
                collapseBtn.innerHTML = '‹';
                asideEl.querySelectorAll('h2, p').forEach((el) => { el.style.display = ''; });
                asideEl.querySelectorAll('nav button, > button').forEach((b) => {
                    if (b.id === 'empWsSidebarCollapseBtn') return;
                    b.style.justifyContent = 'flex-start';
                    b.style.padding = '10px 14px';
                    b.querySelectorAll('span').forEach((s) => {
                        if (s.id === 'empWsBadgeCount') {
                            s.style.display = Number(s.textContent || '0') > 0 ? 'inline-block' : 'none';
                        } else {
                            s.style.display = '';
                        }
                    });
                });
            }
        });

        asideEl.appendChild(collapseBtn);
    }

    if (document.getElementById('empWsSidebarBtn')) return;

    // Main content column: <main> -> <div style={styles.dashboardContainer}>
    const mainEl = root.querySelector('main');
    const contentCol = mainEl ? mainEl.firstElementChild : null;

    // Inject sharp XLA-matching typography across Applicant Portal & Assigned Tasks
    if (!document.getElementById('empWsSharpTypography')) {
        const styleEl = document.createElement('style');
        styleEl.id = 'empWsSharpTypography';
        styleEl.textContent = `
            #react-applicant-root, #react-applicant-root * {
                font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif !important;
                -webkit-font-smoothing: antialiased;
                -moz-osx-font-smoothing: grayscale;
            }
            #react-applicant-root aside h2 { font-size: 0.98rem !important; font-weight: 700 !important; letter-spacing: -0.01em; }
            #react-applicant-root aside p { font-size: 0.72rem !important; }
            #react-applicant-root aside button { font-size: 0.8rem !important; padding: 8px 12px !important; font-weight: 600 !important; }
            #react-applicant-root main h2 { font-size: 1.15rem !important; font-weight: 700 !important; letter-spacing: -0.01em; }
            #react-applicant-root main h3 { font-size: 0.95rem !important; font-weight: 700 !important; }
            #empWsReactPanel, #employeeWorkspaceTasksSection { font-size: 0.8rem !important; }
            #empWsReactPanel h3, #employeeWorkspaceTasksSection h3 { font-size: 0.95rem !important; font-weight: 700 !important; }
            #empWsReactPanel strong, #employeeWorkspaceTasksSection strong { font-size: 0.82rem !important; font-weight: 600 !important; }
            #empWsReactPanel .btn, #employeeWorkspaceTasksSection .btn { font-size: 0.74rem !important; padding: 5px 10px !important; font-weight: 600 !important; }
            .emp-ws-mobile-bar { display: none; }
            .emp-ws-desktop-tip { display: none; }
            @media (max-width: 768px) {
                #empWsSidebarCollapseBtn { display: none !important; }
                .emp-ws-desktop-table { display: none !important; }
                .emp-ws-mobile-cards { display: grid !important; }
                .emp-ws-mobile-bar { display: flex !important; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between; background: #1e293b; border: 1px solid rgba(16,185,129,0.45); border-radius: 10px; padding: 9px 12px; margin-bottom: 10px; }
                .emp-ws-desktop-tip { display: flex !important; align-items: center; justify-content: space-between; gap: 8px; background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.45); color: #fde68a; border-radius: 8px; padding: 8px 11px; font-size: 11px; margin-bottom: 10px; }
                #empWsScheduleModal, #empWsHistoryModal, #empWsUpdateModal { padding: 0 !important; }
                #empWsScheduleCard, #empWsHistoryCard, #empWsUpdateCard { max-width: 100% !important; width: 100% !important; min-height: 100dvh !important; max-height: none !important; margin: 0 !important; border-radius: 0 !important; border: none !important; overflow: visible !important; padding: 14px !important; }
                .emp-sched-task-row { grid-template-columns: 18px minmax(0, 1fr) !important; }
                .emp-sched-task-meta { grid-column: 2 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
            }
        `;
        document.head.appendChild(styleEl);
    }

    const wsBtn = document.createElement('button');
    wsBtn.id = 'empWsSidebarBtn';
    wsBtn.type = 'button';
    const inactiveRef = buttons.find((b) => b.textContent && b.textContent.includes('Confirmation Process')) || assignedTestsBtn;
    wsBtn.style.cssText = inactiveRef.style.cssText;
    wsBtn.style.fontFamily = "'Inter', system-ui, -apple-system, sans-serif";
    wsBtn.style.background = 'transparent';
    wsBtn.style.border = 'none';
    wsBtn.innerHTML = `📋 <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Assigned Tasks</span> <span id="empWsBadgeCount" style="display:none;background:#10b981;color:#fff;padding:1px 7px;border-radius:12px;font-size:0.72rem;margin-left:auto;font-weight:800;">0</span>`;

    // Pre-fetch count for badge
    const appCtx = _empWorkspaceApp || currentApplicant || (() => {
        try { return JSON.parse(localStorage.getItem('currentApplicant') || 'null'); } catch { return null; }
    })() || (() => {
        const text = root.innerText || '';
        const emailMatch = text.match(/Email:\s*([^\s]+@[^\s]+)/i);
        const nameMatch = text.match(/Welcome back,\s*([^\n!]+)/i);
        return emailMatch ? { email: emailMatch[1].trim(), fullName: nameMatch ? nameMatch[1].trim() : '' } : null;
    })();
    if (appCtx) {
        _empWorkspaceApp = appCtx;
        const qs = new URLSearchParams({ email: appCtx.email || '', name: appCtx.fullName || '', empCode: appCtx.empCode || '' });
        fetch('/api/applicant/workspace-tasks?' + qs.toString())
            .then((r) => r.json())
            .then((d) => {
                const openCount = (d.meetings || []).reduce((acc, m) => acc + (m.taskItems || []).filter((t) => t.status !== 'closed').length, 0);
                const badge = document.getElementById('empWsBadgeCount');
                if (badge && openCount > 0) {
                    badge.textContent = String(openCount);
                    badge.style.display = 'inline-block';
                }
            })
            .catch(() => {});
    }

    const restoreReactContent = () => {
        const panel = document.getElementById('empWsReactPanel');
        if (panel) panel.style.display = 'none';
        wsBtn.style.background = 'transparent';
        wsBtn.style.boxShadow = 'none';
        const currentMain = root.querySelector('main');
        const targetCol = (currentMain && currentMain.firstElementChild) || contentCol;
        if (targetCol) {
            const headerCard = targetCol.firstElementChild;
            if (headerCard && headerCard.dataset.empWsCompact === '1') {
                headerCard.style.padding = headerCard.dataset.empWsOrigPad || '';
                headerCard.style.marginBottom = headerCard.dataset.empWsOrigMargin || '';
                const h2 = headerCard.querySelector('h2');
                if (h2) h2.style.fontSize = h2.dataset.empWsOrigSize || '';
                delete headerCard.dataset.empWsCompact;
            }
            Array.from(targetCol.children).forEach((ch) => {
                if (ch.id !== 'empWsReactPanel' && ch.dataset.empWsHidden === '1') {
                    ch.style.display = ch.dataset.empWsPrevDisplay || '';
                    delete ch.dataset.empWsHidden;
                }
            });
        }
        buttons.forEach((b) => {
            if (b.id !== 'empWsSidebarBtn' && b.dataset.empWsOrigBg !== undefined) {
                b.style.background = b.dataset.empWsOrigBg;
                b.style.boxShadow = b.dataset.empWsOrigShadow || '';
                delete b.dataset.empWsOrigBg;
                delete b.dataset.empWsOrigShadow;
            }
        });
    };

    // Inject Mobile Quick-Access Bar + Desktop-mode tip banner on mobile viewports
    if (dashContainerInit && !document.getElementById('empWsMobileQuickBar')) {
        const mobBar = document.createElement('div');
        mobBar.id = 'empWsMobileQuickBar';
        mobBar.className = 'emp-ws-mobile-bar';
        mobBar.innerHTML = `
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <button type="button" onclick="document.getElementById('empWsSidebarBtn')?.click()" style="background:#059669;color:#fff;border:none;border-radius:7px;padding:6px 11px;font-size:11px;font-weight:700;cursor:pointer;">📋 Assigned Tasks</button>
                <button type="button" onclick="openEmpScheduleModal()" style="background:#1e293b;color:#6ee7b7;border:1px solid #059669;border-radius:7px;padding:6px 10px;font-size:11px;font-weight:700;cursor:pointer;">+ Schedule</button>
            </div>
            <span style="font-size:10px;color:#fde68a;">💻 Other menus: best in Desktop mode</span>
        `;
        dashContainerInit.insertBefore(mobBar, dashContainerInit.firstChild);
    }

    // Hide our panel when user clicks any native React sidebar tab & show Desktop-mode tip on mobile
    buttons.forEach((b) => {
        if (b.id !== 'empWsSidebarBtn' && !b.dataset.empWsBound) {
            b.dataset.empWsBound = '1';
            b.addEventListener('click', () => {
                restoreReactContent();
                if (window.innerWidth <= 768 && dashContainerInit && !document.getElementById('empWsDesktopTipBanner')) {
                    const tip = document.createElement('div');
                    tip.id = 'empWsDesktopTipBanner';
                    tip.className = 'emp-ws-desktop-tip';
                    tip.innerHTML = `<span>💻 <strong>Desktop Mode Advised:</strong> Open other menu sections in Desktop mode for better view &amp; full accessibility. <strong>Assigned Tasks</strong> is mobile-ready.</span><button type="button" onclick="this.parentElement.remove()" style="background:none;border:none;color:#fde68a;font-weight:700;cursor:pointer;font-size:13px;">✕</button>`;
                    dashContainerInit.insertBefore(tip, dashContainerInit.children[1] || null);
                }
            });
        }
    });

    wsBtn.addEventListener('click', () => {
        const currentMain = root.querySelector('main');
        const targetCol = (currentMain && currentMain.firstElementChild) || contentCol;
        if (!targetCol) return;

        // Close mobile hamburger drawer if open so it doesn't block the view
        if (asideEl && asideEl.classList.contains('open')) {
            asideEl.classList.remove('open');
            const hamburgerBtn = root.querySelector('button[aria-label*="Menu" i], button[aria-label*="menu" i], .mobile-menu-toggle') ||
                Array.from(root.querySelectorAll('button')).find((b) => b.textContent && (b.textContent.trim() === '☰' || b.textContent.trim() === '✕' || b.textContent.includes('Applicant Portal')));
            if (hamburgerBtn && window.innerWidth <= 768) {
                try { hamburgerBtn.click(); } catch {}
            }
        }
        document.getElementById('empWsDesktopTipBanner')?.remove();

        // Clear active highlight from other sidebar buttons
        buttons.forEach((b) => {
            if (b.id !== 'empWsSidebarBtn' && (b.style.background.includes('6366f1') || b.style.background.includes('rgb(99, 102, 241)'))) {
                b.dataset.empWsOrigBg = b.style.background;
                b.dataset.empWsOrigShadow = b.style.boxShadow;
                b.style.background = 'transparent';
                b.style.boxShadow = 'none';
            }
        });

        // Highlight Assigned Tasks button
        wsBtn.style.background = 'linear-gradient(135deg, #059669, #10b981)';
        wsBtn.style.color = '#fff';
        wsBtn.style.boxShadow = '0 4px 15px rgba(16,185,129,0.35)';

        // Compact the "Welcome back" header card so Assigned Tasks gets maximum screen space
        const headerCard = targetCol.firstElementChild;
        if (headerCard && headerCard.dataset.empWsCompact !== '1') {
            headerCard.dataset.empWsCompact = '1';
            headerCard.dataset.empWsOrigPad = headerCard.style.padding;
            headerCard.dataset.empWsOrigMargin = headerCard.style.marginBottom;
            headerCard.style.padding = '10px 18px';
            headerCard.style.marginBottom = '12px';
            const h2 = headerCard.querySelector('h2');
            if (h2) {
                h2.dataset.empWsOrigSize = h2.style.fontSize;
                h2.style.fontSize = '1.08rem';
                h2.style.margin = '0';
            }
        }

        // Hide native React tab cards below header
        Array.from(targetCol.children).forEach((ch, idx) => {
            if (idx > 0 && ch.id !== 'empWsReactPanel') {
                ch.dataset.empWsPrevDisplay = ch.style.display;
                ch.dataset.empWsHidden = '1';
                ch.style.display = 'none';
            }
        });

        let panel = document.getElementById('empWsReactPanel');
        if (!panel) {
            panel = document.createElement('div');
            panel.id = 'empWsReactPanel';
            panel.style.cssText = "font-family:'Inter',system-ui,-apple-system,sans-serif;background:#0f172a;border:1px solid rgba(16,185,129,0.4);border-radius:14px;padding:16px;box-shadow:0 10px 30px rgba(0,0,0,0.4);margin-top:8px;";
            targetCol.appendChild(panel);
        }
        panel.style.display = 'block';
        renderEmployeeWorkspaceTasks(_empWorkspaceApp || currentApplicant, panel);
    });

    assignedTestsBtn.insertAdjacentElement('afterend', wsBtn);
}

if (typeof window !== 'undefined' && typeof MutationObserver !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
        const root = document.getElementById('react-applicant-root');
        if (root) {
            const obs = new MutationObserver(() => injectReactWorkspaceSidebarTab());
            obs.observe(root, { childList: true, subtree: true });
            setTimeout(injectReactWorkspaceSidebarTab, 600);
        }
    });
}

// --- LEGACY VOICE DETAILING STUDIO (AI LAB & SELF-MODULATION PLAYER) ---
let legacyMediaRecorder = null;
let legacyAudioChunks = [];
let legacyRecognition = null;
let legacyTranscript = "";

window.DEFAULT_LEGACY_SCRIPTS = {
  'ALOMOS GOLD': {
    id: 'alomos-gold',
    name: 'ALOMOS GOLD',
    tagline: 'The Gold-Standard 5-in-1 Clinical Nutrition Formula',
    hook: "Good Morning/Afternoon Doctor! Today, I am proud to introduce Emyris Biolifesciences' ALOMOS GOLD — The Gold-Standard 5-in-1 Clinical Nutrition Formula engineered specifically to Empower Surgical Recovery, Critical Care, and Muscle Synthesis without the GI distress common in standard protein supplements.",
    need: "Doctor, whether in Post-Surgical Recovery, Post-Bariatric surgery, Critical Care ICU, Cancer Cachexia, or Geriatric Sarcopenia, your patients desperately require rapid tissue repair and positive nitrogen balance without bloating or malabsorption.",
    pillars: [
      "Ultra-High Protein Density (25g WPI per 30g scoop) with 4,706 mg BCAAs: Triggers rapid Muscle Protein Synthesis (MPS) and preserves lean body mass.",
      "Maximal Bioavailability with Zero GI Distress (300mg DigeZyme® + 13.88B CFU Probiotics + 12g Prebiotic Fiber): A proprietary 5-enzyme matrix plus multi-strain probiotics ensuring complete protein breakdown without lactose sensitivity or bloating.",
      "Anti-Inflammatory Recovery (150mg Curcumin Extract): Natural antioxidant support reducing post-surgical swelling and oxidative stress."
    ],
    closing: "Best of all, Doctor, ALOMOS GOLD is completely Sugar-Free and Gluten-Free, enriched with 26 essential vitamins and minerals, and comes in a delicious Chocolate Flavour. Please prescribe ALOMOS GOLD — 1 level scoop (30g) in 200–250ml cold water or milk twice daily for your recovering patients.",
    fullText: "Good Morning Doctor! Today, I am proud to introduce Emyris Biolifesciences' ALOMOS GOLD — The Gold-Standard 5-in-1 Clinical Nutrition Formula engineered specifically to Empower Surgical Recovery, Critical Care, and Muscle Synthesis without GI distress. Doctor, whether in Post-Surgical Recovery, Post-Bariatric surgery, Critical Care ICU, Cancer Cachexia, or Geriatric Sarcopenia, your patients require rapid tissue repair without bloating. First, it delivers Ultra-High Protein Density with 25 grams of 100% Whey Protein Isolate and 4,706 milligrams of BCAAs per scoop to trigger rapid Muscle Protein Synthesis. Second, it guarantees maximal bioavailability with zero GI distress using 300 milligrams of DigeZyme 5-enzyme matrix and 13.88 Billion CFU Probiotics with 12 grams Prebiotic Fiber. Third, it provides anti-inflammatory recovery through 150 milligrams of Curcumin Extract. Best of all, ALOMOS GOLD is completely Sugar-Free and Gluten-Free, fortified with 26 vitamins and minerals in a palatable Chocolate Flavour. Please prescribe ALOMOS GOLD — 1 level scoop (30g) in 200 to 250 millilitres of cold water twice daily."
  },
  'GLOWVIT-60K': {
    id: 'glowvit-60k',
    name: 'GLOWVIT-60K',
    tagline: 'Advanced Vitamin D3 Nano Formula Oral Shot',
    hook: "Good Morning Doctor! I am pleased to present GLOWVIT-60K, our advanced ready-to-use Vitamin D3 Nano Oral Solution delivering 60,000 IU for rapid bone mineralization and systemic clinical support.",
    need: "Doctor, standard D3 tablets often suffer from poor intestinal absorption and delayed onset in severe osteopenia, osteoporosis, and elderly patients.",
    pillars: [
      "Advanced Nano-Emulsion Technology: Ensures 95%+ bioavailability and 3x faster absorption directly into circulation compared to conventional oil granules or tablets.",
      "Ready-to-Use 5ml Oral Shot: Zero mixing needed, ensuring 100% patient compliance especially in elderly and post-menopausal women.",
      "Pleasant Palatability: Delivers robust support for bone density, muscular strength, and insulin sensitivity without any metallic aftertaste."
    ],
    closing: "Please prescribe GLOWVIT-60K 5ml oral shot once weekly for 6 to 8 weeks for rapid deficiency correction, and once monthly for maintenance.",
    fullText: "Good Morning Doctor! I am pleased to present GLOWVIT-60K, our advanced ready-to-use Vitamin D3 Nano Oral Solution delivering 60,000 IU for rapid bone mineralization and systemic clinical support. Doctor, standard D3 tablets often suffer from poor intestinal absorption and delayed onset in severe osteopenia, osteoporosis, and elderly patients. First, GLOWVIT-60K utilizes Advanced Nano-Emulsion Technology, ensuring 95% bioavailability and 3 times faster absorption directly into circulation compared to conventional oil granules. Second, it is presented in a ready-to-use 5 millilitre oral shot requiring zero mixing, guaranteeing 100% patient compliance. Third, beyond calcium absorption, it significantly supports skeletal muscle strength and insulin sensitivity. Please prescribe GLOWVIT-60K 5 millilitre oral shot once weekly for 6 to 8 weeks for rapid deficiency correction."
  },
  'Emystein': {
    id: 'emystein',
    name: 'Emystein 3miu',
    tagline: 'Broad-Spectrum Colistimethate Sodium for ICU Infection',
    hook: "Good Morning Doctor! I am introducing Emystein 3 MIU, our critical-care Colistimethate Sodium injection engineered for life-saving efficacy against multi-drug resistant Gram-negative pathogens.",
    need: "Doctor, in Intensive Care Units, Pseudomonas aeruginosa and Acinetobacter infections demand immediate, bactericidal action where conventional beta-lactams fail.",
    pillars: [
      "Targeted Bactericidal Action: Rapidly disrupts bacterial cell membranes of multi-drug resistant Gram-negative organisms.",
      "Optimized 3 MIU Strength: Provides exact clinical titration for IV and aerosolized administration in ventilator-associated pneumonia.",
      "High Purity & Safety Profile: Manufactured under strict lyophilization standards to minimize nephrotoxicity risks when dosed per renal guidelines."
    ],
    closing: "Please consider Emystein 3 MIU as your trusted first-line defense in critical ICU multi-drug resistant infections.",
    fullText: "Good Morning Doctor! I am introducing Emystein 3 MIU, our critical-care Colistimethate Sodium injection engineered for life-saving efficacy against multi-drug resistant Gram-negative pathogens. Doctor, in Intensive Care Units, Pseudomonas aeruginosa and Acinetobacter infections demand immediate, bactericidal action where conventional beta-lactams fail. First, Emystein delivers targeted bactericidal action that rapidly disrupts bacterial cell membranes of resistant Gram-negative organisms. Second, its optimized 3 Million International Units strength allows exact clinical titration for IV and aerosolized administration. Third, it is manufactured under strict lyophilization standards to ensure high purity and consistent ICU performance. Please prescribe Emystein 3 MIU as your trusted defense in critical ICU infections."
  }
};

window.currentLegacyScript = window.DEFAULT_LEGACY_SCRIPTS['ALOMOS GOLD'];

window.renderLegacyVoiceStudioProduct = function(prodName) {
    const scripts = (window.companyData && window.companyData.detailingScripts && Object.keys(window.companyData.detailingScripts).length > 0)
        ? window.companyData.detailingScripts
        : window.DEFAULT_LEGACY_SCRIPTS;
    const script = scripts[prodName] || scripts['ALOMOS GOLD'] || window.DEFAULT_LEGACY_SCRIPTS['ALOMOS GOLD'];
    window.currentLegacyScript = script;

    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.isLegacyTtsPlaying = false;
        const ttsBtn = document.getElementById('ttsAlomosBtn');
        if (ttsBtn) ttsBtn.innerHTML = '<span>🔊 Listen to Sample Pitch (`Standard Female Voice`)</span>';
    }

    // Render tabs
    const tabsContainer = document.getElementById('legacyVoiceProductTabs');
    if (tabsContainer) {
        tabsContainer.innerHTML = Object.keys(scripts).map(p => `
            <button onclick="renderLegacyVoiceStudioProduct('${p}')" style="padding: 10px 20px; border-radius: 8px; border: none; background: ${p === prodName ? '#6366f1' : 'transparent'}; color: #fff; font-weight: ${p === prodName ? '700' : '500'}; cursor: pointer; display: flex; align-items: center; gap: 6px; box-shadow: ${p === prodName ? '0 4px 15px rgba(99, 102, 241, 0.4)' : 'none'}; transition: all 0.2s;">
                📖 ${p}
            </button>
        `).join('');
    }

    // Populate 4-step cards & full text
    const titleEl = document.getElementById('legacyScriptTitle');
    const hookEl = document.getElementById('legacyScriptHook');
    const needEl = document.getElementById('legacyScriptNeed');
    const pillarsEl = document.getElementById('legacyScriptPillars');
    const closingEl = document.getElementById('legacyScriptClosing');
    const fullTextEl = document.getElementById('legacyScriptFullText');

    if (titleEl) titleEl.innerHTML = `${script.name} — <span style="font-size: 0.9rem; color: #a855f7;">${script.tagline || ''}</span>`;
    if (hookEl) hookEl.textContent = script.hook || '';
    if (needEl) needEl.textContent = script.need || '';
    if (pillarsEl && Array.isArray(script.pillars)) {
        pillarsEl.innerHTML = `<ul style="color: #cbd5e1; font-size: 0.88rem; line-height: 1.6; margin: 6px 0 0 16px; padding: 0;">` +
            script.pillars.map(pill => `<li style="margin-bottom: 6px;">${pill}</li>`).join('') +
            `</ul>`;
    }
    if (closingEl) closingEl.textContent = script.closing || '';
    if (fullTextEl) fullTextEl.textContent = script.fullText || '';

    // Reset scorecard and audio
    const scoreCard = document.getElementById('legacyScoreCard');
    if (scoreCard) scoreCard.style.display = 'none';
    const audioWrap = document.getElementById('legacyAudioPlaybackWrap');
    if (audioWrap) audioWrap.style.display = 'none';
    const transcriptText = document.getElementById('legacyTranscriptText');
    if (transcriptText) transcriptText.textContent = "Your spoken pitch words will appear here live as you speak into the microphone...";
};

window.toggleGlobalVoiceStudioLegacy = function() {
    const modal = document.getElementById('globalVoiceStudioModal');
    if (!modal) return;
    const isHidden = modal.style.display === 'none' || !modal.style.display;
    
    const landing = document.getElementById('landingPage');
    const appShell = document.getElementById('appShell');
    const reactRoot = document.getElementById('react-root');
    const stickyBtn = document.getElementById('stickyStudioBtn');

    if (isHidden) {
        // OPENING VOICE STUDIO: Save previous visibility state
        window._lastDashboardVisibility = {
            landingHidden: landing ? landing.classList.contains('hidden') || landing.style.display === 'none' : true,
            appShellHidden: appShell ? appShell.classList.contains('hidden') || appShell.style.display === 'none' : true,
            reactRootHidden: reactRoot ? reactRoot.classList.contains('hidden') || reactRoot.style.display === 'none' : true
        };

        // Omit / hide dashboard and landing containers completely while Voice Studio is open
        if (landing) {
            landing.classList.add('hidden');
            landing.style.display = 'none';
        }
        if (appShell) {
            appShell.classList.add('hidden');
            appShell.style.display = 'none';
        }
        if (reactRoot && reactRoot.children.length > 0) {
            reactRoot.style.display = 'none';
        }

        // Show Voice Studio modal and update top bar button
        modal.style.display = 'block';
        if (stickyBtn) {
            stickyBtn.innerHTML = `<span>← Return to Dashboard</span>`;
            stickyBtn.style.background = 'linear-gradient(135deg, #10b981, #059669)';
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
        // Initialize dynamic detailing tabs and reading box on open
        if (typeof window.renderLegacyVoiceStudioProduct === 'function') {
            window.renderLegacyVoiceStudioProduct((window.currentLegacyScript && window.currentLegacyScript.name) || 'ALOMOS GOLD');
        }
    } else {
        // CLOSING VOICE STUDIO
        modal.style.display = 'none';

        // Stop any active audio or speech recognition when closing
        if (typeof window.stopLegacyVoiceRecording === 'function') {
            try { window.stopLegacyVoiceRecording(true); } catch (e) {}
        }
        if (window.speechSynthesis) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
            window.isLegacyTtsPlaying = false;
            const ttsBtn = document.getElementById('ttsAlomosBtn');
            if (ttsBtn) ttsBtn.innerHTML = '<span>🔊 Listen to Sample Pitch (`Standard Female Voice`)</span>';
        }

        // Restore dashboard containers exactly as they were before opening
        const prev = window._lastDashboardVisibility || { landingHidden: true, appShellHidden: false, reactRootHidden: true };
        
        if (landing && !prev.landingHidden) {
            landing.classList.remove('hidden');
            landing.style.display = '';
        }
        if (appShell && !prev.appShellHidden) {
            appShell.classList.remove('hidden');
            appShell.style.display = '';
        }
        if (reactRoot && !prev.reactRootHidden && reactRoot.children.length > 0) {
            reactRoot.style.display = '';
        }

        // Reset top bar button text
        if (stickyBtn) {
            stickyBtn.innerHTML = `<span>🎙️ Voice Studio (\`AI Lab\`) & Test Bank</span>`;
            stickyBtn.style.background = 'linear-gradient(135deg, #a855f7, #6366f1)';
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
};

window.pronounceAlomosGoldLegacy = function() {
    if (!('speechSynthesis' in window)) {
        showToast("Text-to-Speech is not supported in your browser.", "error");
        return;
    }
    const btn = document.getElementById('ttsAlomosBtn');
    
    // If currently playing or speaking, stop/cancel on 2nd click
    if (window.isLegacyTtsPlaying || window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        window.isLegacyTtsPlaying = false;
        if (btn) btn.innerHTML = '<span>🔊 Listen to Sample Pitch (`Standard Female Voice`)</span>';
        return;
    }

    window.speechSynthesis.cancel();
    
    const script = window.currentLegacyScript || window.DEFAULT_LEGACY_SCRIPTS['ALOMOS GOLD'];
    const pronounceableText = (script.fullText || '')
        .replace(/ALOMOS GOLD/gi, 'Alomos Gold')
        .replace(/ALOMOS HP ADVANCED/gi, 'Alomos H P Advanced')
        .replace(/ALOMOS DM/gi, 'Alomos D M')
        .replace(/ALOMOS MAMA/gi, 'Alomos Mama')
        .replace(/ALOMOS/gi, 'Alomos')
        .replace(/GLOWVIT-60K/gi, 'Glowvit Sixty K')
        .replace(/GulpCDZ/gi, 'Gulp C D Z');

    const utterance = new SpeechSynthesisUtterance(pronounceableText);
    utterance.lang = 'en-IN';
    
    // Standardize to Female voice identical to Admin
    const voices = window.speechSynthesis.getVoices();
    const femaleVoice = voices.find(v => (v.lang.includes('IN') || v.lang.includes('en-GB') || v.lang.includes('en-US')) && (v.name.includes('Heera') || v.name.includes('Female') || v.name.includes('Google English (India)') || v.name.includes('Zira')))
                     || voices.find(v => v.name.includes('Female') || v.name.includes('Heera') || v.name.includes('Google'))
                     || voices.find(v => v.lang.includes('IN'))
                     || voices[0];
    if (femaleVoice) {
        utterance.voice = femaleVoice;
    }
    
    const rateSelect = document.getElementById('ttsRateSelect');
    if (rateSelect) {
        utterance.rate = parseFloat(rateSelect.value) || 1.0;
    }
    
    window.isLegacyTtsPlaying = true;
    if (btn) btn.innerHTML = '<span>⏹️ Stop Playing Pitch (`Click to Stop`)</span>';
    
    utterance.onend = () => {
        window.isLegacyTtsPlaying = false;
        if (btn) btn.innerHTML = '<span>🔊 Listen to Sample Pitch (`Standard Female Voice`)</span>';
    };
    utterance.onerror = () => {
        window.isLegacyTtsPlaying = false;
        if (btn) btn.innerHTML = '<span>🔊 Listen to Sample Pitch (`Standard Female Voice`)</span>';
    };
    
    window.speechSynthesis.speak(utterance);
};

window.startLegacyVoiceRecording = async function() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        legacyAudioChunks = [];
        legacyTranscript = "";
        
        // Start MediaRecorder for Self-Modulation Audio Playback
        legacyMediaRecorder = new MediaRecorder(stream);
        legacyMediaRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) legacyAudioChunks.push(e.data);
        };
        
        legacyMediaRecorder.onstop = () => {
            const audioBlob = new Blob(legacyAudioChunks, { type: 'audio/webm' });
            const audioUrl = URL.createObjectURL(audioBlob);
            const player = document.getElementById('legacyAudioPlayer');
            const wrap = document.getElementById('legacyAudioPlaybackWrap');
            if (player && wrap) {
                player.src = audioUrl;
                wrap.style.display = 'block';
            }
            stream.getTracks().forEach(t => t.stop());
        };
        
        legacyMediaRecorder.start();
        
        // Start Speech Recognition for Real-time AI Keyword Scoring
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            legacyRecognition = new SpeechRecognition();
            legacyRecognition.lang = 'en-IN';
            legacyRecognition.continuous = true;
            legacyRecognition.interimResults = true;
            legacyRecognition.onresult = (e) => {
                let finalStr = "";
                for (let i = e.resultIndex; i < e.results.length; ++i) {
                    finalStr += e.results[i][0].transcript;
                }
                legacyTranscript = finalStr;
                const txtEl = document.getElementById('legacyTranscriptText');
                if (txtEl) txtEl.textContent = finalStr || "Listening to your voice...";
            };
            legacyRecognition.start();
        }
        
        document.getElementById('startLegacyRecBtn').style.display = 'none';
        document.getElementById('stopLegacyRecBtn').style.display = 'inline-flex';
        const scoreCard = document.getElementById('legacyScoreCard');
        if (scoreCard) scoreCard.style.display = 'none';
        
        const boxWrap = document.getElementById('legacyTranscriptBoxWrap');
        if (boxWrap) {
            boxWrap.style.border = '2px solid #06b6d4';
            boxWrap.style.boxShadow = '0 0 20px rgba(6, 182, 212, 0.4)';
        }
        const txtEl = document.getElementById('legacyTranscriptText');
        if (txtEl) txtEl.textContent = "🎙️ Listening... Speak your pitch clearly aloud!";
        
        showToast("🎙️ Recording started! Speak your detailing pitch clearly.", "success");
    } catch (e) {
        console.error("Mic access error:", e);
        showToast("Could not access microphone. Please allow mic permissions in your browser.", "error");
    }
};

window.stopLegacyVoiceRecording = function(silent = false) {
    const wasActive = legacyMediaRecorder && legacyMediaRecorder.state !== 'inactive';
    if (wasActive) {
        legacyMediaRecorder.stop();
    }
    if (legacyRecognition) {
        try { legacyRecognition.stop(); } catch(e){}
    }
    
    // If called silently during logout or view change, return immediately without scoring or toast
    if (silent === true) {
        return;
    }

    const startBtn = document.getElementById('startLegacyRecBtn');
    const stopBtn = document.getElementById('stopLegacyRecBtn');
    if (startBtn) startBtn.style.display = 'inline-flex';
    if (stopBtn) stopBtn.style.display = 'none';
    
    const boxWrap = document.getElementById('legacyTranscriptBoxWrap');
    if (boxWrap) {
        boxWrap.style.border = '2px dashed #475569';
        boxWrap.style.boxShadow = 'none';
    }

    // If Stop button clicked when no recording was actually active, don't show "recording analyzed" toast
    if (!wasActive) {
        return;
    }
    
    // Calculate Score against current script targets
    const script = window.currentLegacyScript || window.DEFAULT_LEGACY_SCRIPTS['ALOMOS GOLD'];
    let targetWords = ["Alomos", "Gold", "Protein", "Scoop", "DigeZyme", "Probiotics", "Curcumin", "Twice Daily", "Surgical"];
    if (script && Array.isArray(script.keywords) && script.keywords.length > 0) {
        targetWords = script.keywords.map(k => typeof k === 'string' ? k : k.word);
    } else if (script && script.name) {
        targetWords = script.name.split(' ').concat(script.fullText ? script.fullText.split(' ').filter(w => w.length > 5).slice(0, 10) : []);
    }

    const textLower = (legacyTranscript || "").toLowerCase();
    const matched = [];
    const missed = [];
    
    targetWords.forEach(kw => {
        const cleanWord = kw.trim();
        if (!cleanWord) return;
        if (textLower.includes(cleanWord.toLowerCase())) {
            matched.push(cleanWord);
        } else {
            const parts = cleanWord.toLowerCase().split(' ');
            if (parts.some(p => p.length > 3 && textLower.includes(p))) {
                matched.push(cleanWord);
            } else {
                missed.push(cleanWord);
            }
        }
    });
    
    const accuracy = Math.min(100, Math.round((matched.length / Math.max(1, targetWords.length)) * 100));
    
    const accBadge = document.getElementById('legacyAccuracyBadge');
    const matchedBox = document.getElementById('legacyMatchedKeywordsBox');
    const missedBox = document.getElementById('legacyMissedKeywordsBox');
    const txtEl = document.getElementById('legacyTranscriptText');
    const scoreCard = document.getElementById('legacyScoreCard');
    
    if (accBadge) {
        accBadge.textContent = `${accuracy}%`;
        accBadge.style.background = accuracy >= 70 ? 'linear-gradient(135deg, #10b981, #059669)' : accuracy >= 40 ? 'linear-gradient(135deg, #f59e0b, #d97706)' : 'linear-gradient(135deg, #ef4444, #dc2626)';
    }
    
    if (txtEl) {
        txtEl.textContent = legacyTranscript ? `"${legacyTranscript}"` : '"Audio recorded successfully! Listen to your own voice below to modulate and practice."';
    }
    
    if (matchedBox) {
        matchedBox.innerHTML = matched.length > 0 
            ? matched.map(kw => `<span style="background: rgba(16, 185, 129, 0.2); border: 1px solid #10b981; color: #34d399; padding: 6px 12px; border-radius: 20px; font-size: 0.82rem; font-weight: 600;">✓ ${kw}</span>`).join('')
            : `<span style="color: #64748b; font-size: 0.82rem;">No exact keyword matches detected in audio</span>`;
    }
    
    if (missedBox) {
        missedBox.innerHTML = missed.length > 0 
            ? missed.map(kw => `<span style="background: rgba(239, 68, 68, 0.2); border: 1px solid #ef4444; color: #f87171; padding: 6px 12px; border-radius: 20px; font-size: 0.82rem; font-weight: 600;">✕ ${kw}</span>`).join('')
            : `<span style="color: #34d399; font-size: 0.82rem;">🎉 Perfect delivery! You pronounced all target keywords clearly!</span>`;
    }
    
    if (scoreCard) scoreCard.style.display = 'block';
    showToast("🎯 Recording analyzed! Listen to your audio playback below.", "success");
};

window.launchLegacyQualificationTest = function() {
    // Scroll or trigger assessment
    const examSec = document.getElementById('applicantScoreboardCard');
    if (examSec) {
        examSec.scrollIntoView({ behavior: 'smooth' });
        showToast("Choose your product test below or launch an attempt from your scoreboard!", "info");
    } else {
        showToast("Qualification test options are loading...", "info");
    }
};

function toggleApptPreview() {
    document.getElementById('apptPreviewer').classList.toggle('hidden');
}

function toggleOfferPreview() {
    const modal = document.getElementById('offerModal');
    modal.classList.remove('hidden');
    const el = document.getElementById('offerPreviewer');
    applyBrandingLayers(el);
}

function closeOfferModal() {
    document.getElementById('offerModal').classList.add('hidden');
}


window.deleteApplicantIssuedLetter = async function(idx) {
    const app = currentApplicant;
    if (!app || !app.issuedLetters || !app.issuedLetters[idx]) return;
    const letter = app.issuedLetters[idx];
    const typeLabel = (letter.type || 'Document').replace('_', ' ').toUpperCase();
    if (!confirm(`Are you sure you want to delete this ${typeLabel} letter? This will remove it permanently to save database storage.`)) return;

    try {
        const res = await fetch('/api/applicant/delete-issued-letter', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: app.email, index: idx, issuedAt: letter.issuedAt })
        });
        const data = await res.json();
        if (data.success) {
            app.issuedLetters.splice(idx, 1);
            if (typeof showToast === 'function') showToast('Letter deleted successfully', 'success');
            // Re-render
            const issuedList = document.getElementById('issuedLettersList');
            if (issuedList) {
                if (app.issuedLetters.length === 0) {
                    const issuedSection = document.getElementById('issuedLettersSection');
                    if (issuedSection) issuedSection.classList.add('hidden');
                } else {
                    issuedList.innerHTML = app.issuedLetters.map((l, i) => `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 1rem; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); border-radius: 8px;">
                            <div>
                                <h4 style="margin: 0; color: var(--text-main); font-size: 0.95rem;">${(l.type || 'Document').replace('_', ' ').toUpperCase()}</h4>
                                <p style="margin: 4px 0 0; font-size: 0.75rem; color: var(--text-muted);">Issued on: ${new Date(l.issuedAt).toLocaleDateString()}</p>
                            </div>
                            <div style="display:flex; gap:8px; align-items:center;">
                                <button class="btn btn-sm btn-outline" onclick="previewApplicantIssuedLetter(${i})">👁️ View PDF</button>
                                <button class="btn btn-sm btn-outline" style="border-color: #ef4444; color: #ef4444;" onclick="deleteApplicantIssuedLetter(${i})">🗑️ Delete</button>
                            </div>
                        </div>
                    `).join('');
                }
            }
        } else {
            alert(data.message || 'Failed to delete letter');
        }
    } catch (e) {
        alert('Error deleting letter: ' + e.message);
    }
};

window.previewApplicantIssuedLetter = function(idx) {
    const app = currentApplicant;
    if (!app || !app.issuedLetters || !app.issuedLetters[idx]) return;
    
    const letter = app.issuedLetters[idx];
    const win = window.open('', '_blank');
    win.document.write(`
        <html>
            <head>
                <title>Document Preview: ${letter.type.toUpperCase()}</title>
                <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
                <style>
                    body { font-family: 'Plus Jakarta Sans', sans-serif; padding: 40px; background: #f1f5f9; color: #1e293b; line-height: 1.1; }
                    .container { background: white; padding: 50px; border-radius: 8px; box-shadow: 0 10px 25px rgba(0,0,0,0.05); max-width: 800px; margin: 0 auto; min-height: auto; }
                </style>
            </head>
            <body>
                <div class="container">${letter.data}</div>
            </body>
        </html>
    `);
    win.document.close();
};

async function acceptOfferLetter() {
    const adoj = document.getElementById('actualJoiningDateInput').value;
    if (!adoj) { showToast("Select joining date", "warning"); return; }
    if (!confirm("Confirm acceptance?")) return;

    try {
        lockUI("Accepting...");
        const res = await fetch('/api/applicant/accept-offer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: currentApplicant.email, actualJoiningDate: adoj })
        });
        const data = await res.json();
        if (data.success) {
            currentApplicant.offerAccepted = true;
            currentApplicant.actualJoiningDate = adoj;
            if (data.pendingExams !== undefined) {
                currentApplicant.pendingExams = data.pendingExams;
            }
            renderApplicantDashboard();
            showToast("Welcome aboard!");
        }
    } catch (e) {
        showToast("Error accepting offer.", "error");
    } finally {
        unlockUI();
    }
}

async function downloadMyLetter(type) {
    const container = document.getElementById(type === 'offer' ? 'offerPreviewer' : 'apptPreviewer');
    const app = currentApplicant;
    if (!app) return;

    const data = type === 'offer' ? app.offerLetterData : app.apptLetterData;
    if (!data) return showToast("Letter not available.", "warning");

    // If it's already a PDF data URI, just download it
    if (data.startsWith('data:application/pdf')) {
        const a = document.createElement('a');
        a.href = data;
        a.download = `EMYRIS_${type.toUpperCase()}_${app.fullName.replace(/\s+/g, '_')}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        return;
    }

    // Otherwise, generate PDF from the styled HTML container
    showToast("Generating Multi-page PDF...");
    lockUI("⏳ Synthesizing PDF Document...");
    try {
        const isHidden = container.classList.contains('hidden');
        if (isHidden) {
            container.classList.remove('hidden');
            container.style.position = 'fixed';
            container.style.left = '-9999px';
            container.style.top = '0';
        }

        // 1. Measure actual A4 height in pixels for high-fidelity slicing
        const measureEl = document.createElement('div');
        measureEl.style.height = '297mm';
        measureEl.style.width = '210mm';
        measureEl.style.position = 'absolute';
        measureEl.style.visibility = 'hidden';
        document.body.appendChild(measureEl);
        const actualPageH_px = measureEl.offsetHeight;
        document.body.removeChild(measureEl);

        const A4_PX_W = 794; 
        const lhAsset = companyData.letterheadImage?.[companyData.letterheadImage.length - 1];

        // Clean capture: Ensure branding layers are removed from the capture itself
        const oldBranding = container.querySelectorAll('.a4-branding-layer');
        oldBranding.forEach(b => b.remove());

        const canvas = await html2canvas(container, { 
            scale: 2,
            useCORS: true,
            logging: false,
            width: A4_PX_W,
            windowWidth: A4_PX_W,
            backgroundColor: null, // CRITICAL: Transparency for multi-page branding
            onclone: (clonedDoc) => {
                const clonedFrame = clonedDoc.getElementById(container.id);
                if (clonedFrame) {
                    clonedFrame.style.width = '794px';
                    clonedFrame.style.padding = '65mm 20mm 25mm'; 
                    clonedFrame.style.margin = '0';
                    clonedFrame.style.boxShadow = 'none';
                    clonedFrame.style.borderRadius = '0';
                    clonedFrame.style.background = 'transparent'; // CRITICAL: Transparency
                    clonedFrame.style.minHeight = 'auto'; // Prevent 2nd page blank overflow
                }
            }
        });

        // Restore branding for UI preview
        applyBrandingLayers(container);
        if (isHidden) {
            container.classList.add('hidden');
            container.style.position = '';
            container.style.left = '';
        }

        const canvasW = canvas.width;
        const canvasH = canvas.height;
        const finalSliceH = actualPageH_px * 2; 
        const tolerance_px = (10 * (actualPageH_px / 297)) * 2; 

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');
        
        let cursorY = 0;
        let pageCount = 0;

        while (cursorY < canvasH - tolerance_px) {
            if (pageCount > 0) pdf.addPage();
            
            // Add branding manually
            if (lhAsset?.data) {
                pdf.addImage(lhAsset.data, 'PNG', 0, 0, 210, 297, undefined, 'FAST');
            }

            const sliceH = Math.min(finalSliceH, canvasH - cursorY);
            const sliceCanvas = document.createElement('canvas');
            sliceCanvas.width = canvasW;
            sliceCanvas.height = sliceH;
            
            const sCtx = sliceCanvas.getContext('2d');
            sCtx.drawImage(canvas, 0, cursorY, canvasW, sliceH, 0, 0, canvasW, sliceH);
            
            const sliceData = sliceCanvas.toDataURL('image/png', 1.0);
            pdf.addImage(sliceData, 'PNG', 0, 0, 210, (sliceH / canvasW) * 210, undefined, 'FAST');
            
            cursorY += finalSliceH;
            pageCount++;
        }

        pdf.save(`EMYRIS_${type.toUpperCase()}_${app.fullName.replace(/\s+/g, '_')}.pdf`);
        showToast("PDF Downloaded!", "success");
    } catch (e) {
        console.error("PDF Generation Error:", e);
        showToast("Failed to generate PDF.", "error");
    } finally {
        unlockUI();
    }
}

async function triggerDocResubmit(category) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf,image/*';
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        lockUI(`Resubmitting ${category}...`);
        const fileData = await new Promise(r => {
            const reader = new FileReader();
            reader.onload = (ev) => r(ev.target.result);
            reader.readAsDataURL(file);
        });
        const res = await fetch('/api/applicant/resubmit-document', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: currentApplicant.email, category, data: fileData, name: file.name })
        });
        if ((await res.json()).success) {
            showToast("Resubmitted! Refreshing...");
            location.reload();
        } else {
            showToast("Resubmit failed.", "error");
            unlockUI();
        }
    };
    input.click();
}

// --- FINAL SUBMISSION ---

async function downloadCandidateDossier() {
    if (!currentApplicant) return;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const app = currentApplicant;
    const fd = app.formData || {};

    // Header
    doc.setFontSize(22);
    doc.setTextColor(99, 102, 241);
    doc.text("CANDIDATE ONBOARDING PROFILE", 105, 20, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 105, 27, { align: 'center' });

    // Personal Details Section
    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text("1. PERSONAL INFORMATION", 14, 40);
    
    const personalRows = [
        ["Full Name", app.fullName || "N/A"],
        ["Father's Name", fd.fatherName || "N/A"],
        ["Date of Birth", fd.dob ? formatDatePretty(fd.dob) : "N/A"],
        ["Gender", fd.gender || "N/A"],
        ["Blood Group", fd.bloodGroup || "N/A"],
        ["Marital Status", app.maritalStatus || fd.maritalStatus || "N/A"],
        ["Anniversary Date", app.anniversaryDate || (fd.maritalStatus === 'Married' ? `${fd.anniversaryDay || '??'}-${fd.anniversaryMonth || '??'}` : "N/A")],
        ["Current Address", app.address || fd.address || "N/A"],
        ["PIN Code", app.pin || fd.pin || "N/A"],
        ["State", app.state || fd.state || "N/A"],
        ["Email", app.email || "N/A"],
        ["Phone", app.phone || "N/A"]
    ];

    doc.autoTable({
        startY: 45,
        body: personalRows,
        theme: 'striped',
        styles: { fontSize: 10, cellPadding: 3 },
        columnStyles: { 0: { fontStyle: 'bold', width: 60 } }
    });

    // Professional & Bank Details
    doc.text("2. PROFESSIONAL & BANKING DETAILS", 14, doc.lastAutoTable.finalY + 15);
    const profRows = [
        ["Proposed Designation", app.designation || fd.designation || "N/A"],
        ["Expected DOJ", fd.joiningDate ? formatDateMMDDYYYY(fd.joiningDate) : "N/A"],
        ["Negotiated CTC", fd.salary ? `Rs. ${parseFloat(fd.salary).toLocaleString('en-IN')}` : "N/A"],
        ["HQ Preference", fd.hq || "N/A"],
        ["EPF Number", app.epfNumber || fd.epfNumber || "N/A"],
        ["UAN Number", app.uanNumber || fd.uanNumber || "N/A"],
        ["ESI Number", app.esiNumber || fd.esiNumber || "N/A"],
        ["Bank Name", fd.bankName || "N/A"],
        ["Account Number", fd.accNo || "N/A"],
        ["IFSC Code", fd.ifsc || "N/A"]
    ];

    doc.autoTable({
        startY: doc.lastAutoTable.finalY + 20,
        body: profRows,
        theme: 'striped',
        styles: { fontSize: 10, cellPadding: 3 },
        columnStyles: { 0: { fontStyle: 'bold', width: 60 } }
    });

    // Testimonials List
    doc.text("3. UPLOADED TESTIMONIALS", 14, doc.lastAutoTable.finalY + 15);
    const docs = app.documents || [];
    const docRows = docs.map(d => [d.category, d.name, new Date(d.uploadedAt).toLocaleDateString()]);
    if (docRows.length === 0) docRows.push(["No documents uploaded", "", ""]);

    doc.autoTable({
        startY: doc.lastAutoTable.finalY + 20,
        head: [["Category", "Filename", "Date"]],
        body: docRows,
        theme: 'grid',
        styles: { fontSize: 9 },
        headStyles: { fillStyle: 'f', fillColor: [99, 102, 241] }
    });

    // Save
    doc.save(`EMYRIS_PROFILE_${app.fullName.replace(/\s+/g, '_')}.pdf`);
    showToast("Profile Downloaded successfully!");
}

let consentGiven = false;

function showConsentModal() {
    const form = document.getElementById('onboardingForm');
    if (!form.reportValidity()) return;
    
    if (!document.getElementById('agree').checked) {
        showToast("Please agree to the initial declaration first.", "warning");
        return;
    }

    if (localStorage.getItem('finalConsentAccepted_' + currentApplicant.email) === 'true') {
        consentGiven = true;
        const obForm = document.getElementById('onboardingForm');
    if (obForm) {
        obForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
        return;
    }

    document.getElementById('consentModal').classList.remove('hidden');
}

function closeConsentModal() {
    document.getElementById('consentModal').classList.add('hidden');
}

function acceptConsentAndSubmit() {
    consentGiven = true;
    localStorage.setItem('finalConsentAccepted_' + currentApplicant.email, 'true');
    closeConsentModal();
    const obForm = document.getElementById('onboardingForm');
    if (obForm) {
        obForm.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
}

document.addEventListener('submit', async (e) => {
    if (!e.target || e.target.id !== 'onboardingForm') return;
    e.preventDefault();
    if (!document.getElementById('agree').checked) {
        showToast("Please agree to the declaration.", "warning");
        return;
    }
    if (!consentGiven) {
        if (localStorage.getItem('finalConsentAccepted') === 'true') {
            consentGiven = true;
        } else {
            showToast("Security Check: You must accept the Data Privacy Consent before submitting.", "error");
            showConsentModal();
            return;
        }
    }
    
    // Clear flag for future re-submissions if necessary
    consentGiven = false;

    // 1. Mandatory Document Validation
    const docs = currentApplicant.documents || [];
    const reqDocs = companyData.requiredDocs || [];
    
    const expEl = document.getElementById('experience');
    const expVal = expEl ? parseFloat(expEl.value) : (currentApplicant.formData?.experience ? parseFloat(currentApplicant.formData.experience) : 0);
    const isExperienced = expVal > 0;
    const expDocs = ["Last Month Salary Slip", "Previous Company Appointment Letter", "Experience Letter - Previous Company", "Relieving Letter - Previous Company"];

    const missingMandatory = reqDocs.filter(d => {
        let isOptional = OPTIONAL_DOCS.includes(d);
        if (expDocs.includes(d)) {
            isOptional = !isExperienced;
        }
        return !isOptional && !docs.find(u => u.category === d);
    });
    
    if (missingMandatory.length > 0) {
        showToast(`⚠️ Mandatory documents missing: ${missingMandatory.join(', ')}`, "error");
        renderStep(5);
        return;
    }



    const formData = Object.fromEntries(new FormData(e.target).entries());
    
    try {
        lockUI("Submitting Application...");
        const res = await fetch('/api/submit-onboarding', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: currentApplicant.email, formData })
        });
        const result = await res.json();
        if (result.success) {
            document.getElementById('appEmail').innerText = currentApplicant.email;
            updateView('successView');
        } else {
            showToast(result.message, "error");
        }
    } catch (err) {
        showToast("Submission failed.", "error");
    } finally {
        unlockUI();
    }
});



// --- RAPID TEST LOGIC ---
let rapidTestTimer;
let rapidTestQuestions = [];
let rapidTestAnswers = {};

async function startRapidTest() {
    try {
        lockUI("Loading Rapid Assessment...");
        const res = await fetch('/api/applicant/test-questions');
        const data = await res.json();
        if (data.success) {
            rapidTestQuestions = data.questions;
            rapidTestAnswers = {};
            renderRapidTestUI();
            updateView('rapidTestView');
            const rTime = data.rapidTime || 25;
            startRapidTestTimer(rTime * 60);
        } else {
            showToast("Failed to load test.", "error");
        }
    } catch (e) {
        showToast("Error loading test.", "error");
    } finally {
        unlockUI();
    }
}

function startRapidTestTimer(seconds) {
    const display = document.getElementById('rapidTestTimerDisplay');
    if (!display) return;
    
    let timeLeft = seconds;
    if (rapidTestTimer) clearInterval(rapidTestTimer);
    rapidTestTimer = setInterval(() => {
        timeLeft--;
        const m = Math.floor(timeLeft / 60).toString().padStart(2, '0');
        const s = (timeLeft % 60).toString().padStart(2, '0');
        display.innerText = `${m}:${s}`;
        
        if (timeLeft <= 0) {
            clearInterval(rapidTestTimer);
            showToast("Time's up! Auto-submitting...", "warning");
            submitRapidTest();
        }
    }, 1000);
}

function renderRapidTestUI() {
    const container = document.getElementById('rapidTestQuestionsContainer');
    if (!container) return;
    
    let html = '';
    rapidTestQuestions.forEach((q, idx) => {
        html += `<div class="question-card" id="qcard_${q._id}" style="margin-bottom: 1.5rem; background: rgba(0,0,0,0.25); padding: 18px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.08); transition: all 0.3s ease;">`;
        html += `<h4 style="margin-bottom: 12px; color: #fff; font-size: 1.05rem; line-height: 1.4;">Q${idx + 1}. ${q.text}</h4>`;
        html += `<div id="qoptions_${q._id}">`;
        q.options.forEach((opt, optIdx) => {
            html += `
                <div id="optbox_${q._id}_${optIdx}" style="margin-bottom: 8px; padding: 10px 14px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.06); background: rgba(255,255,255,0.02); transition: all 0.2s ease;">
                    <label style="cursor: pointer; color: var(--text-secondary); display: flex; align-items: center; justify-content: space-between; width: 100%; font-size: 0.95rem; margin: 0;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <input type="radio" name="qt_${q._id}" value="${optIdx}" style="accent-color: var(--primary);" onchange="selectRapidAnswer('${q._id}', ${optIdx}, ${q.correctAnswerIndex})">
                            <span>${opt}</span>
                        </div>
                        <span id="optbadge_${q._id}_${optIdx}" style="font-weight: 700; font-size: 0.85rem;"></span>
                    </label>
                </div>
            `;
        });
        html += `</div></div>`;
    });
    container.innerHTML = html;
}

function selectRapidAnswer(qId, selectedIdx, correctIdx) {
    rapidTestAnswers[qId] = selectedIdx;
    
    // Provide immediate educational feedback
    const card = document.getElementById(`qcard_${qId}`);
    if (card) {
        card.style.borderColor = selectedIdx === correctIdx ? 'rgba(34, 197, 94, 0.4)' : 'rgba(239, 68, 68, 0.4)';
    }

    const optionsContainer = document.getElementById(`qoptions_${qId}`);
    if (!optionsContainer) return;

    // Block re-attempts: disable all radio buttons for this question
    const allRadios = optionsContainer.querySelectorAll('input[type="radio"]');
    allRadios.forEach(radio => radio.disabled = true);
    // Also disable pointer events on the container so they can't click labels
    optionsContainer.style.pointerEvents = 'none';

    // Reset and style options
    const optionBoxes = optionsContainer.querySelectorAll('[id^="optbox_"]');
    optionBoxes.forEach((box, idx) => {
        const badge = document.getElementById(`optbadge_${qId}_${idx}`);
        if (idx === correctIdx) {
            // Correct answer
            box.style.background = 'rgba(34, 197, 94, 0.15)';
            box.style.borderColor = 'rgba(34, 197, 94, 0.6)';
            box.style.color = '#4ade80';
            if (badge) badge.innerHTML = '✅ Correct Answer';
        } else if (idx === selectedIdx && selectedIdx !== correctIdx) {
            // Selected wrong answer
            box.style.background = 'rgba(239, 68, 68, 0.15)';
            box.style.borderColor = 'rgba(239, 68, 68, 0.6)';
            box.style.color = '#f87171';
            if (badge) badge.innerHTML = '❌ Incorrect';
        } else {
            // Unselected wrong answer
            box.style.background = 'rgba(255,255,255,0.02)';
            box.style.borderColor = 'rgba(255,255,255,0.06)';
            box.style.color = 'var(--text-secondary)';
            if (badge) badge.innerHTML = '';
        }
    });
}

async function submitRapidTest() {
    if (rapidTestTimer) clearInterval(rapidTestTimer);
    try {
        lockUI("Evaluating answers...");
        const res = await fetch('/api/applicant/submit-test', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: currentApplicant.email, answers: rapidTestAnswers })
        });
        const data = await res.json();
        unlockUI();
        
        if (data.success) {
            currentApplicant.rapidTestCompleted = true;
            currentApplicant.rapidTestScore = data.score;
            
            // Show score explicitly using native alert for simplicity, then route
            alert(`Assessment Complete!\n\nYour Score: ${data.score} / 20\n\nThank you. You will now be forwarded to your onboarding dashboard.`);
            resumeApplication(); 
        } else {
            showToast(data.error || "Failed to submit", "error");
        }
    } catch (e) {
        showToast("Error submitting test", "error");
        unlockUI();
    }
}

// --- PHASE 2: PSYCHOMETRIC & MINDSET ASSESSMENT LOGIC ---
let psychometricQuestions = [];
let psychometricAnswers = {};
let psychometricTimer = null;

async function startPsychometricTest() {
    try {
        lockUI("Loading Phase 2: Candidate Mindset & Psychometric Assessment...");
        const res = await fetch('/api/applicant/psychometric-questions');
        const data = await res.json();
        if (data.success && data.questions) {
            psychometricQuestions = data.questions;
            psychometricAnswers = {};
            renderPsychometricTestUI();
            updateView('psychometricTestView');
            const pTime = data.timeLimitMinutes || 30;
            startPsychometricTestTimer(pTime * 60);
        } else {
            showToast("Failed to load psychometric assessment.", "error");
        }
    } catch (e) {
        showToast("Error loading psychometric assessment.", "error");
    } finally {
        unlockUI();
    }
}

function startPsychometricTestTimer(seconds) {
    const display = document.getElementById('psychometricTimerDisplay');
    if (!display) return;
    
    let timeLeft = seconds;
    if (psychometricTimer) clearInterval(psychometricTimer);
    psychometricTimer = setInterval(() => {
        timeLeft--;
        const m = Math.floor(timeLeft / 60).toString().padStart(2, '0');
        const s = (timeLeft % 60).toString().padStart(2, '0');
        display.innerText = `${m}:${s}`;
        
        if (timeLeft <= 0) {
            clearInterval(psychometricTimer);
            showToast("Time's up! Auto-submitting psychometric assessment...", "warning");
            submitPsychometricTest();
        }
    }, 1000);
}

function renderPsychometricTestUI() {
    const container = document.getElementById('psychometricQuestionsContainer');
    if (!container) return;
    
    const counter = document.getElementById('psychometricProgressCounter');
    if (counter && psychometricQuestions) counter.innerText = `0 / ${psychometricQuestions.length} Answered`;

    let html = '';
    psychometricQuestions.forEach((q, idx) => {
        html += `<div class="question-card" id="psycard_${q._id}" style="margin-bottom: 1.5rem; background: rgba(0,0,0,0.25); padding: 18px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.08); transition: all 0.3s ease;">`;
        html += `<div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 8px;">`;
        html += `<span style="font-size: 0.75rem; background: rgba(168, 85, 247, 0.2); color: #d8b4fe; padding: 3px 10px; border-radius: 12px; font-weight: 600;">Dimension: ${q.dimension}</span>`;
        html += `</div>`;
        html += `<h4 style="margin-bottom: 12px; color: #fff; font-size: 1.05rem; line-height: 1.4;">Q${idx + 1}. ${q.text}</h4>`;
        html += `<div id="psyoptions_${q._id}">`;
        q.options.forEach((opt, optIdx) => {
            html += `
                <div id="psyoptbox_${q._id}_${optIdx}" style="margin-bottom: 8px; padding: 10px 14px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.06); background: rgba(255,255,255,0.02); transition: all 0.2s ease;">
                    <label style="cursor: pointer; color: var(--text-secondary); display: flex; align-items: center; justify-content: space-between; width: 100%; font-size: 0.95rem; margin: 0;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <input type="radio" name="psyt_${q._id}" value="${optIdx}" style="accent-color: #a855f7;" onchange="selectPsychometricAnswer('${q._id}', ${optIdx})">
                            <span>${opt}</span>
                        </div>
                    </label>
                </div>
            `;
        });
        html += `</div></div>`;
    });
    container.innerHTML = html;
}

function selectPsychometricAnswer(qId, selectedIdx) {
    psychometricAnswers[qId] = selectedIdx;
    
    const card = document.getElementById(`psycard_${qId}`);
    if (card) {
        card.style.borderColor = 'rgba(168, 85, 247, 0.6)';
        const boxes = card.querySelectorAll(`[id^="psyoptbox_${qId}_"]`);
        boxes.forEach((b, i) => {
            if (i === selectedIdx) {
                b.style.background = 'rgba(168, 85, 247, 0.15)';
                b.style.borderColor = '#a855f7';
            } else {
                b.style.background = 'rgba(255,255,255,0.02)';
                b.style.borderColor = 'rgba(255,255,255,0.06)';
            }
        });
    }

    const counter = document.getElementById('psychometricProgressCounter');
    if (counter && psychometricQuestions) {
        const answeredCount = Object.keys(psychometricAnswers).length;
        counter.innerText = `${answeredCount} / ${psychometricQuestions.length} Answered`;
    }
}

async function submitPsychometricTest() {
    if (psychometricTimer) clearInterval(psychometricTimer);
    if (!currentApplicant || !currentApplicant.email) {
        showToast("Session missing applicant email", "error");
        return;
    }
    
    const answeredCount = Object.keys(psychometricAnswers).length;
    if (answeredCount < psychometricQuestions.length && answeredCount < 15) {
        if (!confirm(`You have only answered ${answeredCount} of ${psychometricQuestions.length} questions. Are you sure you want to submit?`)) {
            return;
        }
    }

    try {
        lockUI("Analyzing Candidate Mindset & Psychometric Profile...");
        const res = await fetch('/api/applicant/submit-psychometric', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: currentApplicant.email, answers: psychometricAnswers })
        });
        const data = await res.json();
        unlockUI();
        
        if (data.success) {
            currentApplicant.psychometricTestCompleted = true;
            currentApplicant.psychometricScores = data.mindsetReport ? data.mindsetReport.traitPercentiles : {};
            currentApplicant.mindsetReport = data.mindsetReport;
            
            alert(`🧠 Psychometric Assessment Complete!\n\nOverall Mindset Index: ${data.overallPercentile}%\nArchetype: ${data.archetype}\n\nThank you for completing Phase 2. You will now be forwarded to your onboarding dashboard.`);
            resumeApplication();
        } else {
            showToast(data.error || "Failed to submit psychometric assessment", "error");
        }
    } catch (e) {
        showToast("Error submitting psychometric assessment", "error");
        unlockUI();
    }
}

// --- ONGOING EXAM LOGIC ---
let ongoingExamQuestions = [];
let ongoingExamAnswers = {};
let ongoingExamTimerInterval;
let ongoingExamPhase = 1;
let currentOngoingExamContext = null;

function launchOngoingExam(exam) {
    currentOngoingExamContext = exam;
    updateView('ongoingExamView');
    document.getElementById('examIntroSection').classList.remove('hidden');
    document.getElementById('examQuestionsContainer').classList.add('hidden');
    document.getElementById('floatingExamTimer').style.display = 'none';
}

let ongoingExamMcqTime = 15;
let ongoingExamDescTime = 15;

async function startOngoingExam() {
    lockUI('🚀 Preparing your exam...');
    try {
        const res = await fetch('/api/applicant/exam-questions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: currentApplicant.email })
        });
        const data = await res.json();
        
        if (data.success && data.questions && data.questions.length > 0) {
            ongoingExamQuestions = data.questions;
            ongoingExamAnswers = {};
            ongoingExamPhase = 1;
            
            ongoingExamMcqTime = data.mcqTime || 15;
            ongoingExamDescTime = data.descTime || 15;
            
            renderOngoingExamQuestions();
            
            document.getElementById('examIntroSection').classList.add('hidden');
            document.getElementById('examQuestionsContainer').classList.remove('hidden');
            
            const submitBtn = document.getElementById('submitExamBtn');
            submitBtn.classList.remove('hidden');
            submitBtn.innerText = 'Submit MCQ & Continue';
            submitBtn.removeAttribute('onclick');
            submitBtn.onclick = submitPhase1;
            
            document.getElementById('floatingExamTimer').style.display = 'flex';
            startOngoingExamTimer(ongoingExamMcqTime * 60); 
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
            alert(data.message || 'No questions available for today.');
        }
    } catch (e) {
        console.error(e);
        alert('Error loading exam. Please check your connection.');
    } finally {
        unlockUI();
    }
}

function submitPhase1() {
    let mcqTotal = 0;
    let mcqScore = 0;
    
    ongoingExamQuestions.forEach(q => {
        if (q.questionType === 'mcq') {
            mcqTotal++;
            if (ongoingExamAnswers[q._id] !== undefined && Number(ongoingExamAnswers[q._id]) === q.correctAnswerIndex) {
                mcqScore++;
            }
        }
    });

    alert(`Phase 1 Complete!\nYour MCQ Score: ${mcqScore} out of ${mcqTotal}\n\nYou will now proceed to the Descriptive Assessment.`);

    ongoingExamPhase = 2;
    renderOngoingExamQuestions();
    
    const submitBtn = document.getElementById('submitExamBtn');
    submitBtn.innerText = 'Submit Final Exam';
    submitBtn.onclick = submitOngoingExam;
    
    startOngoingExamTimer(ongoingExamDescTime * 60); // Use custom descriptive time
    window.scrollTo({ top: 0, behavior: 'smooth' });
    alert('Phase 1 Submitted! You now have 15 minutes for the Descriptive section. You cannot return to the previous section.');
}

function renderOngoingExamQuestions() {
    const list = document.getElementById('examQuestionsList');
    list.innerHTML = '';
    
    let displayedIndex = 0;
    ongoingExamQuestions.forEach((q) => {
        if (ongoingExamPhase === 1 && q.questionType !== 'mcq') return;
        if (ongoingExamPhase === 2 && q.questionType === 'mcq') return;
        displayedIndex++;
        const qContainer = document.createElement('div');
        qContainer.style.background = 'rgba(255,255,255,0.02)';
        qContainer.style.border = '1px solid var(--glass-border)';
        qContainer.style.borderRadius = '12px';
        qContainer.style.padding = '1.5rem';
        qContainer.style.marginBottom = '1.5rem';
        
        let qTypeLabel = q.questionType === 'descriptive' ? '<span style="color:#818cf8; font-size:0.75rem; font-weight:bold; margin-right:8px;">[DESCRIPTIVE]</span>' : '';
        
        let html = `
            <h4 style="margin-top:0; color:var(--text-main); font-size:1.1rem; line-height:1.4;">
                <span style="color:var(--primary); font-weight:800; margin-right:8px;">Q${displayedIndex}.</span>
                ${qTypeLabel}
                ${q.text}
            </h4>
        `;
        
        if (q.questionType === 'descriptive') {
            const inputsContainer = document.createElement('div');
            inputsContainer.style.display = 'flex';
            inputsContainer.style.flexDirection = 'column';
            inputsContainer.style.gap = '10px';
            inputsContainer.style.marginTop = '15px';
            
            if (q.inputFields && q.inputFields.length > 0) {
                q.inputFields.forEach(label => {
                    const wrap = document.createElement('div');
                    const lbl = document.createElement('label');
                    lbl.innerText = label;
                    lbl.style.display = 'block';
                    lbl.style.fontSize = '0.85rem';
                    lbl.style.color = 'var(--text-muted)';
                    lbl.style.marginBottom = '4px';
                    
                    const inp = document.createElement('input');
                    inp.type = 'text';
                    inp.className = 'form-input';
                    inp.style.width = '100%';
                    inp.oninput = (e) => saveOngoingAnswer(q._id, label, e.target.value);
                    
                    wrap.appendChild(lbl);
                    wrap.appendChild(inp);
                    inputsContainer.appendChild(wrap);
                });
            } else {
                const txa = document.createElement('textarea');
                txa.className = 'form-input';
                txa.style.width = '100%';
                txa.rows = 4;
                txa.oninput = (e) => saveOngoingAnswer(q._id, 'default', e.target.value);
                inputsContainer.appendChild(txa);
            }
            
            qContainer.innerHTML = html;
            qContainer.appendChild(inputsContainer);
        } else {
            let optsHtml = `<div id="examOpts_${q._id}" style="display:flex; flex-direction:column; gap:10px; margin-top:15px;">`;
            (q.options || []).forEach((opt, oIdx) => {
                optsHtml += `
                    <label id="examOptLbl_${q._id}_${oIdx}" style="display:flex; align-items:center; gap:10px; padding:12px 16px; background:rgba(0,0,0,0.2); border:1px solid rgba(255,255,255,0.05); border-radius:8px; cursor:pointer; transition:all 0.2s;"
                           onmouseenter="this.style.background='rgba(99,102,241,0.1)'"
                           onmouseleave="if(!this.querySelector('input').checked) this.style.background='rgba(0,0,0,0.2)'">
                        <input type="radio" name="exam_q_${q._id}" value="${oIdx}" onclick="selectOngoingMcqAnswer('${q._id}', ${oIdx}, ${q.correctAnswerIndex})">
                        <span>${opt}</span>
                    </label>
                `;
            });
            optsHtml += `</div>`;
            qContainer.innerHTML = html + optsHtml;
        }
        
        list.appendChild(qContainer);
    });
}

function selectOngoingMcqAnswer(qId, selectedIdx, correctIdx) {
    saveOngoingAnswer(qId, 'mcq', selectedIdx);
    
    const container = document.getElementById(`examOpts_${qId}`);
    if (!container) return;
    
    container.style.pointerEvents = 'none';
    const radios = container.querySelectorAll('input[type="radio"]');
    radios.forEach(r => r.disabled = true);
    
    const labels = container.querySelectorAll('label');
    labels.forEach((lbl, idx) => {
        if (idx === correctIdx) {
            lbl.style.background = 'rgba(34, 197, 94, 0.15)';
            lbl.style.borderColor = 'rgba(34, 197, 94, 0.6)';
            lbl.style.color = '#4ade80';
        } else if (idx === selectedIdx && selectedIdx !== correctIdx) {
            lbl.style.background = 'rgba(239, 68, 68, 0.15)';
            lbl.style.borderColor = 'rgba(239, 68, 68, 0.6)';
            lbl.style.color = '#f87171';
        } else {
            lbl.style.opacity = '0.5';
        }
    });
}

function saveOngoingAnswer(qId, key, value) {
    if (!ongoingExamAnswers[qId]) {
        if (key === 'mcq' || key === 'default') {
            ongoingExamAnswers[qId] = value;
        } else {
            ongoingExamAnswers[qId] = { [key]: value };
        }
    } else {
        if (key === 'mcq' || key === 'default') {
            ongoingExamAnswers[qId] = value;
        } else {
            ongoingExamAnswers[qId][key] = value;
        }
    }
}

function startOngoingExamTimer(seconds) {
    clearInterval(ongoingExamTimerInterval);
    const display = document.getElementById('examTimerDisplay');
    
    display.style.color = '';
    display.parentElement.style.borderColor = '';
    display.parentElement.style.animation = '';
    
    ongoingExamTimerInterval = setInterval(() => {
        seconds--;
        const m = Math.floor(seconds / 60).toString().padStart(2, '0');
        const s = (seconds % 60).toString().padStart(2, '0');
        display.innerText = `${m}:${s}`;
        
        if (seconds <= 60) {
            display.style.color = '#ff4444';
            display.parentElement.style.borderColor = '#ff4444';
            display.parentElement.style.animation = 'pulseError 1s infinite';
        }
        
        if (seconds <= 0) {
            clearInterval(ongoingExamTimerInterval);
            if (ongoingExamPhase === 1) {
                alert("Time Over! Moving to Descriptive Section.");
                submitPhase1();
            } else {
                alert("Time Over, Submit");
                submitOngoingExam();
            }
        }
    }, 1000);
}

async function submitOngoingExam() {
    clearInterval(ongoingExamTimerInterval);
    lockUI('🚀 Submitting your exam...');
    try {
        const res = await fetch('/api/applicant/submit-exam', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: currentApplicant.email,
                name: (currentApplicant.firstName || '') + ' ' + (currentApplicant.lastName || ''),
                hq: currentApplicant.hq || 'Not Specified',
                division: currentApplicant.division || 'Not Specified',
                examDate: currentOngoingExamContext ? currentOngoingExamContext.examDate : new Date().toISOString().split('T')[0],
                targetProduct: currentOngoingExamContext ? currentOngoingExamContext.targetProduct : '',
                totalQuestions: ongoingExamQuestions.length,
                answers: ongoingExamAnswers
            })
        });
        const data = await res.json();
        if (data.success) {
            alert('Your exam has been submitted successfully! Your final result will be declared after the Admin reviews your Descriptive Assessment.');
            window.location.reload();
        } else {
            alert(data.message || 'Failed to submit exam.');
        }
    } catch (e) {
        console.error(e);
        alert('Error submitting exam.');
    } finally {
        unlockUI();
    }
}



// --- APPLICANT SCOREBOARD & REVIEW LOGIC ---
let myScoresData = [];
let myScoresQuestions = [];

async function fetchMyExamScores() {
    if (!currentApplicant || !currentApplicant.email) return;
    
    try {
        const res = await fetch(`/api/applicant/my-scores/${currentApplicant.email}`);
        const data = await res.json();
        
        if (data.success) {
            myScoresData = data.exams;
            myScoresQuestions = data.questions;
            renderScoreboard();
        } else {
            const container = document.getElementById('scoreboardContainer');
            if (container) container.innerHTML = '<div style="text-align: center; color: #ef4444; padding: 30px;">Failed to load scores: API returned an error.</div>';
        }
    } catch (e) {
        console.error("Error fetching scores:", e);
        const container = document.getElementById('scoreboardContainer');
        if (container) container.innerHTML = '<div style="text-align: center; color: #ef4444; padding: 30px;">Connection failed. Is the Node.js backend server running?</div>';
    }
}

function renderScoreboard() {
    const container = document.getElementById('scoreboardContainer') || document.getElementById('myScoresScoreboard');
    if (!container) return;
    
    if (myScoresData.length === 0) {
        container.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 30px; background: rgba(0,0,0,0.2); border-radius: 12px; border: 1px dashed var(--glass-border);">No past exams or questionnaire sessions found.</div>';
        return;
    }
    
    const formatCleanDate = (val, fallback) => {
        if (!val && fallback) val = fallback;
        if (!val) return 'Recently';
        if (typeof val === 'string') {
            if (/^\d{4}-\d{2}-\d{2}/.test(val)) {
                const parts = val.split(/[-T]/);
                const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
                if (!isNaN(d.getTime())) return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            }
            if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}/.test(val)) {
                const parts = val.split(/[-/]/);
                const d = new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0]));
                if (!isNaN(d.getTime())) return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            }
        }
        const d = new Date(val);
        if (!isNaN(d.getTime()) && d.getFullYear() > 1970) {
            return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        }
        if (typeof fallback === 'string') return fallback;
        return 'Recently';
    };

    let html = `
    <div style="background: #0f172a; border: 1px solid #334155; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.4);">
        <div style="overflow-x: auto;">
            <table style="width: 100%; border-collapse: collapse; text-align: left; color: #e2e8f0; font-size: 0.92rem;">
                <thead>
                    <tr style="background: #1e293b; border-bottom: 1px solid #334155; font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.5px; color: #94a3b8;">
                        <th style="padding: 12px 18px; font-weight: 700;">Questionnaire / Assessment</th>
                        <th style="padding: 12px 18px; font-weight: 700;">Submitted Date</th>
                        <th style="padding: 12px 18px; font-weight: 700;">Score / Badge</th>
                        <th style="padding: 12px 18px; font-weight: 700; text-align: right;">Action</th>
                    </tr>
                </thead>
                <tbody>`;
            
    myScoresData.forEach((exam, idx) => {
        const dStr = formatCleanDate(exam.submittedAt, exam.examDate);
        const isGraded = exam.status === 'graded';
        const prodName = exam.testedProduct || 'General Assessment';
        const isPsychometric = prodName.toLowerCase().includes('psychometric') || prodName.toLowerCase().includes('phase 2');
        const isRapid = prodName.toLowerCase().includes('rapid') || prodName.toLowerCase().includes('phase 1');
        
        let scoreCell = '';
        if (isPsychometric) {
            const badge = exam.answers?.['Executive Archetype Badge'] || '🌟 The Scientific Strategist';
            scoreCell = `<div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">
                <span style="padding: 3px 10px; background: rgba(168,85,247,0.18); border: 1px solid rgba(168,85,247,0.4); color: #d8b4fe; border-radius: 6px; font-weight: 700; font-size: 0.8rem;">Index: ${exam.autoScore || 85}%</span>
                <span style="padding: 3px 10px; background: rgba(236,72,153,0.18); border: 1px solid rgba(236,72,153,0.4); color: #f472b6; border-radius: 6px; font-weight: 700; font-size: 0.8rem;">${badge}</span>
            </div>`;
        } else if (isRapid) {
            scoreCell = `<span style="padding: 3px 12px; background: rgba(16,185,129,0.18); border: 1px solid rgba(16,185,129,0.4); color: #34d399; border-radius: 6px; font-weight: 700; font-size: 0.82rem;">Score: ${exam.autoScore} / ${exam.totalQuestions || 20}</span>`;
        } else if (isGraded) {
            scoreCell = `<div style="display: flex; gap: 6px; align-items: center; font-size: 0.8rem;">
                <span style="background: rgba(99,102,241,0.18); border: 1px solid rgba(99,102,241,0.4); padding: 2px 8px; border-radius: 6px; color: #818cf8;">MCQ: <strong>${exam.autoScore}</strong></span>
                <span style="background: rgba(34,197,94,0.18); border: 1px solid rgba(34,197,94,0.4); padding: 2px 8px; border-radius: 6px; color: #4ade80;">Desc: <strong>${exam.manualScore}</strong></span>
                <span style="background: #1e293b; border: 1px solid #475569; padding: 2px 8px; border-radius: 6px; color: #fff; font-weight: 800;">Total: ${exam.totalScore} / ${exam.totalQuestions}</span>
            </div>`;
        } else {
            scoreCell = `<span style="padding: 3px 10px; background: rgba(234,179,8,0.18); border: 1px solid rgba(234,179,8,0.4); color: #facc15; border-radius: 6px; font-size: 0.8rem; font-weight: 600;">Pending Review</span>`;
        }
        
        const rowBg = idx % 2 === 0 ? '#0f172a' : '#131d31';
        html += `
            <tr style="background: ${rowBg}; border-bottom: 1px solid #1e293b; transition: background 0.2s;"
                onmouseover="this.style.background='#1e293b'"
                onmouseout="this.style.background='${rowBg}'">
                <td style="padding: 12px 18px; font-weight: 600; font-size: 0.93rem; color: #f8fafc;">${prodName}</td>
                <td style="padding: 12px 18px; color: #94a3b8; font-size: 0.85rem; white-space: nowrap;">${dStr}</td>
                <td style="padding: 12px 18px;">${scoreCell}</td>
                <td style="padding: 12px 18px; text-align: right; white-space: nowrap;">
                    <button class="btn btn-sm" style="background: #6366f1; border: 1px solid #818cf8; color: #fff; font-weight: 600; padding: 6px 14px; border-radius: 8px; font-size: 0.8rem; box-shadow: 0 2px 8px rgba(99,102,241,0.25); cursor: pointer;" onclick="openReviewModal('${exam._id}')">View Details</button>
                </td>
            </tr>
        `;
    });
    
    html += `</tbody></table></div></div>`;
    container.innerHTML = html;
}

function openReviewModal(examId) {
    const exam = myScoresData.find(e => e._id === examId);
    if (!exam) return;
    
    const prodName = exam.testedProduct || 'General';
    const isPsychometric = prodName.toLowerCase().includes('psychometric') || prodName.toLowerCase().includes('phase 2');
    const isRapid = prodName.toLowerCase().includes('rapid') || prodName.toLowerCase().includes('phase 1');
    
    document.getElementById('reviewExamProduct').innerText = prodName;
    
    const mcqWrap = document.getElementById('reviewMcqScore')?.parentElement;
    const descWrap = document.getElementById('reviewDescScore')?.parentElement;
    
    if (isPsychometric) {
        if (mcqWrap) { mcqWrap.style.display = 'block'; mcqWrap.querySelector('span').innerText = 'Mindset Index'; document.getElementById('reviewMcqScore').innerText = `${exam.autoScore}%`; }
        if (descWrap) { descWrap.style.display = 'block'; descWrap.querySelector('span').innerText = 'Archetype Badge'; document.getElementById('reviewDescScore').innerText = exam.answers?.['Executive Archetype Badge'] || '🌟 Scientific Strategist'; }
    } else if (isRapid) {
        if (mcqWrap) { mcqWrap.style.display = 'block'; mcqWrap.querySelector('span').innerText = 'Rapid Fire Score'; document.getElementById('reviewMcqScore').innerText = `${exam.autoScore} / ${exam.totalQuestions || 20} Points`; }
        if (descWrap) { descWrap.style.display = 'none'; }
    } else {
        if (mcqWrap) { mcqWrap.style.display = 'block'; mcqWrap.querySelector('span').innerText = 'MCQ Score'; document.getElementById('reviewMcqScore').innerText = exam.autoScore; }
        if (descWrap) { descWrap.style.display = 'block'; descWrap.querySelector('span').innerText = 'Descriptive Score'; document.getElementById('reviewDescScore').innerText = exam.status === 'graded' ? exam.manualScore : 'Pending'; }
    }
    
    const list = document.getElementById('reviewExamAnswersList');
    list.innerHTML = '';
    
    if (isPsychometric && exam.answers) {
        const radarBox = document.createElement('div');
        radarBox.style.background = '#18132e';
        radarBox.style.border = '1px solid #6b21a8';
        radarBox.style.borderRadius = '14px';
        radarBox.style.padding = '18px';
        radarBox.style.marginBottom = '18px';
        
        let radarHtml = `<h4 style="color: #ffffff; font-size: 1.05rem; font-weight: 700; margin: 0 0 14px 0;">📊 6-Dimension Competency Radar Breakdown</h4>
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-bottom: 16px;">`;
        
        const dims = [
            'Clinical Integrity & Ethics',
            'Resilience & Grit Under Pressure',
            'Empathy & Relationship Building',
            'Autonomy & Self-Motivation',
            'Scientific Adaptability',
            'Collaborative Communication'
        ];
        
        dims.forEach(dim => {
            const valStr = exam.answers[dim] || '85%';
            const num = parseInt(valStr) || 85;
            radarHtml += `<div style="background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 12px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <span style="color: #cbd5e1; font-size: 0.85rem; font-weight: 600;">${dim}</span>
                    <span style="color: #d8b4fe; font-weight: 800; font-size: 0.95rem;">${num}%</span>
                </div>
                <div style="width: 100%; height: 6px; background: #0f172a; border-radius: 3px; overflow: hidden;">
                    <div style="width: ${num}%; height: 100%; background: linear-gradient(90deg, #a855f7, #ec4899); border-radius: 3px;"></div>
                </div>
            </div>`;
        });
        radarHtml += `</div>`;
        
        if (exam.answers['Coaching & Mentorship Tips']) {
            radarHtml += `<h4 style="color: #ffffff; font-size: 1rem; font-weight: 700; margin: 10px 0 8px 0;">💡 Coaching & Mentorship Tips</h4>
            <div style="background: #131929; border-left: 4px solid #a855f7; padding: 12px 16px; border-radius: 8px; color: #e2e8f0; font-size: 0.9rem; line-height: 1.6;">
                ${exam.answers['Coaching & Mentorship Tips'].split(' | ').map(t => `<div style="margin-bottom: 6px;">• ${t}</div>`).join('')}
            </div>`;
        }
        radarBox.innerHTML = radarHtml;
        list.appendChild(radarBox);
    }
    
    // Display all answers / questions
    let foundAnyQ = false;
    for (const [qId, ans] of Object.entries(exam.answers || {})) {
        if (['Overall Readiness Index', 'Executive Archetype Badge', 'Clinical Integrity & Ethics', 'Resilience & Grit Under Pressure', 'Empathy & Relationship Building', 'Autonomy & Self-Motivation', 'Scientific Adaptability', 'Collaborative Communication', 'Coaching & Mentorship Tips'].includes(qId)) {
            continue;
        }
        
        const q = myScoresQuestions.find(qu => qu._id === qId || qu.text === qId);
        if (q) {
            foundAnyQ = true;
            const wrap = document.createElement('div');
            wrap.style.background = '#1e293b';
            wrap.style.padding = '16px';
            wrap.style.borderRadius = '12px';
            wrap.style.border = '1px solid #334155';
            wrap.style.boxShadow = '0 2px 10px rgba(0,0,0,0.2)';
            
            let isCorrectHtml = '';
            let ansText = '';
            
            if (q.questionType === 'mcq' || q.options || q.weights) {
                const isCorrect = Number(ans) === q.correctAnswerIndex || (q.weights && q.weights[Number(ans)] === 5);
                isCorrectHtml = isCorrect 
                    ? '<span style="color: #4ade80; font-size: 0.8rem; font-weight: 700; background: rgba(74,222,128,0.15); padding: 4px 10px; border-radius: 6px; margin-left: 10px;">✓ CORRECT (1 Mark)</span>'
                    : '<span style="color: #f87171; font-size: 0.8rem; font-weight: 700; background: rgba(248,113,113,0.15); padding: 4px 10px; border-radius: 6px; margin-left: 10px;">✗ INCORRECT (0 Marks)</span>';
                
                ansText = (q.options && q.options[Number(ans)]) ? q.options[Number(ans)] : (typeof ans === 'string' ? ans : 'Option ' + (Number(ans) + 1));
            } else {
                isCorrectHtml = '<span style="color: #60a5fa; font-size: 0.8rem; font-weight: 700; background: rgba(96,165,250,0.15); padding: 4px 10px; border-radius: 6px; margin-left: 10px;">DESCRIPTIVE</span>';
                if (typeof ans === 'object') {
                    ansText = Object.entries(ans).map(([k, v]) => `<strong>${k}:</strong> ${v}`).join('<br>');
                } else {
                    ansText = ans;
                }
            }
            
            wrap.innerHTML = `
                <div style="font-size: 0.98rem; font-weight: 600; color: #f8fafc; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-start;">
                    <span>Q: ${q.text}</span> ${isCorrectHtml}
                </div>
                <div style="font-size: 0.92rem; color: #cbd5e1; background: #0f172a; padding: 12px 16px; border-radius: 8px; border-left: 4px solid #6366f1;">
                    <span style="color: #94a3b8; font-size: 0.8rem; display: block; margin-bottom: 4px;">Selected Answer:</span>
                    ${ansText || '<em>No answer provided</em>'}
                </div>
            `;
            list.appendChild(wrap);
        }
    }
    
    if (!foundAnyQ && !isPsychometric) {
        const noQ = document.createElement('div');
        noQ.style.background = '#1e293b';
        noQ.style.padding = '24px';
        noQ.style.borderRadius = '12px';
        noQ.style.border = '1px solid #334155';
        noQ.style.textAlign = 'center';
        noQ.style.color = '#94a3b8';
        noQ.innerHTML = 'Individual question choices were not recorded for this historical test session.';
        list.appendChild(noQ);
    }
    
    document.getElementById('reviewExamModal').classList.remove('hidden');
}

function closeReviewModal() {
    document.getElementById('reviewExamModal').classList.add('hidden');
}
