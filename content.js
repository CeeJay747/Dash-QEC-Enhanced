// QEC Form Auto-Filler Content Script
// SILENT VERSION: All alert() calls removed.
//
// Supports both QEC portals:
//   1. Legacy portal : portals.au.edu.pk/qec/*          (ASP.NET WebForms)
//   2. Kamra portal  : aackportals.au.edu.pk/Kamra_QEC/* (ASP.NET Core MVC)

const QEC_PORTALS = {
    legacy: {
        id: 'legacy',
        formOrder: ['Teacher', 'Online', 'Course'],
        urls: {
            Teacher: 'https://portals.au.edu.pk/qec/p10.aspx',
            Online: 'https://portals.au.edu.pk/qec/p10a_learning_online_form.aspx',
            Course: 'https://portals.au.edu.pk/qec/p1.aspx'
        }
    },
    kamra: {
        id: 'kamra',
        formOrder: ['Course', 'Teacher', 'Online'],
        urls: {
            Course: 'https://aackportals.au.edu.pk/Kamra_QEC/Student_Perfomas/P1',
            Teacher: 'https://aackportals.au.edu.pk/Kamra_QEC/Student_Perfomas/P10',
            Online: 'https://aackportals.au.edu.pk/Kamra_QEC/Student_Perfomas/P10a_learning_online_form'
        }
    }
};

function detectPortalId() {
    const host = window.location.hostname.toLowerCase();
    if (host === 'portals.au.edu.pk') return 'legacy';
    if (host === 'aackportals.au.edu.pk') return 'kamra';
    return null;
}

// Native alert suppression is now handled by inject.js in the MAIN world via manifest.json

(async function() {
    console.log('🟢 QEC Auto-Filler content script loaded');
    console.log('📍 Current URL:', window.location.href);
    
    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
        console.log('⏳ Waiting for DOM...');
        await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve));
    }
    console.log('✅ DOM ready');

    // Check if automation is enabled
    const data = await chrome.storage.local.get(['automationState', 'defaultGrade', 'exceptions', 'enableReport']);
    const state = data.automationState;

    // Route to the correct portal adapter. The Kamra portal is a completely
    // different application with different URLs and markup.
    const portalId = detectPortalId();
    if (!portalId) {
        console.log('❌ Not a supported QEC portal');
        return;
    }
    if (portalId === 'kamra') {
        // Only run in the top frame to avoid duplicate submissions.
        if (window.top !== window.self) return;
        await initKamraAutomation(data);
        return;
    }
    if (state && state.portal && state.portal !== 'legacy') {
        console.log('❌ Automation was started on a different portal');
        return;
    }

    // Force enable report for verification as requested
    const enableReport = true;
    
    console.log('🔍 Automation state:', JSON.stringify(state));
    console.log('🔍 Default grade:', data.defaultGrade);
    console.log('🔍 Exceptions:', JSON.stringify(data.exceptions));

    if (!state || !state.isRunning) {
        console.log('❌ Automation not running');
        return;
    }
    
    console.log('✅ Automation IS running!');

    // Detect current page type
    const currentPage = detectPageType();
    console.log('📄 Detected page type:', currentPage);
    
    if (!currentPage) {
        console.log('❌ Not on a QEC form page');
        return;
    }

    console.log(`✅ Page type confirmed: ${currentPage}`);
    
    // Show status on page title
    document.title = '🤖 Filling ' + currentPage + ' form...';

    // Run automation after short delay to ensure page is loaded
    console.log('⏳ Waiting 2s before starting automation...');
    setTimeout(() => {
        console.log('🚀 Starting automation NOW!');
        createDebugOverlay();
        updateDebugOverlay('Starting...', false, currentPage);
        runAutomation(currentPage, data);
    }, 2000);
})();

function createDebugOverlay() {
    const div = document.createElement('div');
    div.id = 'qec-debug-overlay';
    div.style.cssText = 'position: fixed; top: 10px; right: 10px; background: rgba(0,0,0,0.9); color: white; padding: 15px; border-radius: 8px; z-index: 999999; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 13px; width: 280px; border: 1px solid #555; box-shadow: 0 8px 24px rgba(0,0,0,0.5);';
    div.innerHTML = `
        <div style="font-weight: bold; border-bottom: 1px solid #555; margin-bottom: 10px; padding-bottom: 6px; display: flex; justify-content: space-between; align-items: center;">
            <span>🤖 QEC DEBUGGER</span>
            <span id="qec-debug-form" style="background: #3b82f6; color: white; padding: 2px 8px; border-radius: 4px; font-size: 10px; text-transform: uppercase;">-</span>
        </div>
        <div id="qec-debug-content" style="line-height: 1.4;">Initializing...</div>
    `;
    document.body.appendChild(div);
}

function updateDebugOverlay(msg, isMatch = false, formType = null, grade = null) {
    const content = document.getElementById('qec-debug-content');
    const formBadge = document.getElementById('qec-debug-form');
    
    if (formBadge && formType) {
        formBadge.textContent = formType;
        const colors = { 'Teacher': '#3b82f6', 'Online': '#8b5cf6', 'Course': '#ec4899' };
        formBadge.style.background = colors[formType] || '#3b82f6';
    }

    if (content) {
        const color = isMatch ? '#10b981' : '#fff';
        const gradeMap = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
        const gradeLabel = grade ? `<span style="float: right; background: #444; padding: 0 6px; border-radius: 3px; font-weight: bold;">${gradeMap[grade] || grade}</span>` : '';
        content.innerHTML = `<div style="color: ${color}">${msg}${gradeLabel}</div>`;
    }
}



async function updateProgress(pageType, current, total, itemName = '', grade = '') {
    const formOrder = ['Teacher', 'Online', 'Course'];
    const formIndex = formOrder.indexOf(pageType);
    
    // Calculate overall progress
    const baseProgress = (formIndex / formOrder.length) * 100;
    const currentFormProgress = (current / total) * (100 / formOrder.length);
    const overallProgress = Math.round(baseProgress + currentFormProgress);

    const gradeMap = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
    const gradeLabel = gradeMap[grade] || grade;
    
    let detail = `[${pageType}] Processing: ${current} of ${total}`;
    if (itemName && gradeLabel) {
        detail = `[${pageType}] Assigned ${gradeLabel} to ${itemName}`;
    }

    await chrome.storage.local.set({
        automationProgress: {
            percent: overallProgress,
            detail: detail,
            currentForm: pageType,
            currentCount: current,
            totalCount: total
        }
    });
}

function detectPageType() {
    const url = window.location.href;
    
    if (url.includes('p10.aspx') || document.querySelector('#ctl00_ContentPlaceHolder2_ddlTeacher')) {
        return 'Teacher';
    } else if (url.includes('p10a_learning_online_form.aspx') || document.querySelector('#ctl00_ContentPlaceHolder1_cmb_courses')) {
        return 'Online';
    } else if (url.includes('p1.aspx') || document.querySelector('#ctl00_ContentPlaceHolder2_cmb_courses')) {
        return 'Course';
    } else if (url.includes('student-perfomas.aspx')) {
        return 'MainPage';
    }
    
    return null;
}

async function runAutomation(pageType, data) {
    const state = data.automationState || {};
    const defaultGrade = data.defaultGrade || '2';
    const allExceptions = data.exceptions || [];
    const enableReport = data.enableReport || false;

    if (pageType === 'MainPage') {
        // Navigate to the appropriate form
        await navigateToForm(state.currentForm || 'Teacher');
        return;
    }

    // Check if we're on the expected form type
    if (pageType !== state.currentForm) {
        console.log(`Page mismatch: expected ${state.currentForm}, got ${pageType}`);
        // Update state to match current page
        state.currentForm = pageType;
        state.currentIndex = 0;
        await chrome.storage.local.set({ automationState: state });
    }

    // Get dropdown element based on page type
    const dropdownInfo = getDropdownElement(pageType);
    if (!dropdownInfo) {
        console.log('Dropdown not found');
        return;
    }

    const { element: dropdown, totalOptions } = dropdownInfo;
    
    // Initial progress update for the page
    await updateProgress(pageType, 1, totalOptions + 1);

    // Check if we've processed all items in this form
    if (totalOptions <= 0) {
        console.log(`No items to process in ${pageType} form`);
        // Ensure progress shows 100% for this section before moving
        await updateProgress(pageType, 1, 1);
        await moveToNextForm(pageType, state);
        return;
    }

    // Process current item
    const itemName = dropdown.options[1].text; // Always select the first available option (index 1, since 0 is "--Select--")
    console.log(`Processing item: ${itemName} (${totalOptions} remaining)`);

    // Get grade for this item
    const categoryExceptions = allExceptions.filter(ex => ex.category === pageType);
    const grade = getGradeFor(itemName, categoryExceptions, defaultGrade, pageType);
    
    console.log(`[FINAL DECISION] Item: "${itemName}", Assigned Grade: ${grade}`);

    // Log evaluation
    await logEvaluation(itemName, grade, pageType);

    // Update progress with specific item and grade
    await updateProgress(pageType, 1, totalOptions + 1, itemName, grade);

    // Fill the form
    await fillForm(pageType, dropdown, grade);
}

function getDropdownElement(pageType) {
    let element = null;
    
    if (pageType === 'Teacher') {
        element = document.querySelector('#ctl00_ContentPlaceHolder2_ddlTeacher');
    } else if (pageType === 'Online') {
        element = document.querySelector('#ctl00_ContentPlaceHolder1_cmb_courses');
    } else if (pageType === 'Course') {
        element = document.querySelector('#ctl00_ContentPlaceHolder2_cmb_courses');
    }

    if (!element) return null;

    // Count actual options (excluding the first "--Select--" option)
    const totalOptions = Array.from(element.options).filter(opt => opt.value && opt.value !== "0" && opt.text.trim() !== "").length;
    
    return { element, totalOptions };
}

function getGradeFor(name, exceptions, defaultGrade, formType) {
    if (!name) return defaultGrade;
    
    const itemName = name.toLowerCase().trim();
    console.log(`[DEBUG] Checking item: "${itemName}" against ${exceptions.length} exceptions`);
    updateDebugOverlay(`Checking: "${itemName}"...`, false, formType);

    // Try exact match first
    let exception = exceptions.find(ex => {
        const exName = ex.name.toLowerCase().trim();
        return exName === itemName;
    });
    
    // Try partial match if no exact match
    if (!exception) {
        exception = exceptions.find(ex => {
            const exName = ex.name.toLowerCase().trim();
            // Use a more robust partial match: check if one contains the other
            return itemName.includes(exName) || exName.includes(itemName);
        });
    }
    
    if (exception) {
        console.log(`[DEBUG] MATCH FOUND! Item: "${itemName}", Exception: "${exception.name}", Grade: ${exception.grade}`);
        updateDebugOverlay(`Match: "${exception.name}"`, true, formType, exception.grade);
        return exception.grade;
    }
    
    console.log(`[DEBUG] NO MATCH for "${itemName}". Using default: ${defaultGrade}`);
    updateDebugOverlay(`No Match (Default)`, false, formType, defaultGrade);
    return defaultGrade;
}

async function logEvaluation(name, gradeValue, formType) {
    const gradeMap = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
    const entry = {
        name: name,
        grade: gradeMap[gradeValue] || gradeValue,
        type: formType,
        time: new Date().toLocaleTimeString()
    };

    const data = await chrome.storage.local.get(['evaluationLog']);
    const log = data.evaluationLog || [];
    log.push(entry);
    await chrome.storage.local.set({ evaluationLog: log });
}

async function fillForm(pageType, dropdown, gradeValue) {
    const grade = parseInt(gradeValue);

    if (pageType === 'Teacher') {
        await fillTeacherForm(dropdown, grade);
    } else if (pageType === 'Online') {
        await fillOnlineForm(dropdown, grade);
    } else if (pageType === 'Course') {
        await fillCourseForm(dropdown, grade);
    }
}

async function fillTeacherForm(dropdown, grade) {
    // Select first teacher
    dropdown.selectedIndex = 1;
    
    // Trigger ASP.NET postback to load courses
    if (typeof __doPostBack !== 'undefined') {
        __doPostBack('ctl00$ContentPlaceHolder2$ddlTeacher', '');
    }

    // Wait for course dropdown to load
    await sleep(1500);

    // Fill radio buttons
    const selector = "#ctl00_ContentPlaceHolder2_q{VAR}_{OPTION}";
    for (let i = 1; i <= 16; i++) {
        const el = document.querySelector(selector.replace("{VAR}", i).replace("{OPTION}", grade));
        if (el) el.click();
    }

    // Fill text areas
    const q20 = document.querySelector("#ctl00_ContentPlaceHolder2_q20");
    const q21 = document.querySelector("#ctl00_ContentPlaceHolder2_q21");
    if (q20) q20.value = "Excellent instruction";
    if (q21) q21.value = "Very well organized";

    // Submit form
    await sleep(500);
    const submitBtn = document.querySelector("#ctl00_ContentPlaceHolder2_btnSave");
    if (submitBtn) {
        console.log('Submitting teacher form...');
        submitBtn.click();
    }
}

async function fillOnlineForm(dropdown, grade) {
    // Select first course
    dropdown.selectedIndex = 1;
    
    // Trigger ASP.NET postback
    if (typeof __doPostBack !== 'undefined') {
        __doPostBack('ctl00$ContentPlaceHolder1$cmb_courses', '');
    }

    // Wait for form to load
    await sleep(1500);

    // Fill radio buttons
    const selector = "#ctl00_ContentPlaceHolder1_q{VAR}_{OPTION}";
    for (let i = 1; i <= 15; i++) {
        const el = document.querySelector(selector.replace("{VAR}", i).replace("{OPTION}", grade));
        if (el) el.click();
    }

    // Fill text area
    const q20 = document.querySelector("#ctl00_ContentPlaceHolder1_q20");
    if (q20) q20.value = "Great online experience";

    // Submit form
    await sleep(500);
    const submitBtn = document.querySelector("#ctl00_ContentPlaceHolder1_btnSave");
    if (submitBtn) {
        console.log('Submitting online form...');
        submitBtn.click();
    }
}

async function fillCourseForm(dropdown, grade) {
    // Select first course
    dropdown.selectedIndex = 1;

    // Fill radio buttons
    const selector = "#ctl00_ContentPlaceHolder2_q{VAR}_{OPTION}";
    for (let i = 1; i <= 12; i++) {
        const el = document.querySelector(selector.replace("{VAR}", i).replace("{OPTION}", grade));
        if (el) el.click();
    }

    // Submit form
    await sleep(500);
    const submitBtn = document.querySelector("#ctl00_ContentPlaceHolder2_btnSave");
    if (submitBtn) {
        console.log('Submitting course form...');
        submitBtn.click();
    }
}

async function moveToNextForm(currentFormType, state) {
    const formOrder = ['Teacher', 'Online', 'Course'];
    const currentIndex = formOrder.indexOf(currentFormType);

    // Check if we've completed all forms
    if (currentIndex === formOrder.length - 1) {
        console.log('🎉 All forms completed!');
        
        // Ensure progress shows 100%
        await chrome.storage.local.set({
            automationProgress: {
                percent: 100,
                detail: '🎉 All forms completed! Opening report...',
                currentForm: 'Complete'
            }
        });

        await chrome.storage.local.set({
            automationState: { isRunning: false, isCompleted: true }
        });

        console.log('✅ Completion state set. User can now view report from popup.');
        return;
    }

    // Move to next form
    const nextForm = formOrder[currentIndex + 1];
    state.currentForm = nextForm;
    state.currentIndex = 0;
    await chrome.storage.local.set({ automationState: state });

    // Navigate to next form
    await navigateToForm(nextForm);
}

async function navigateToForm(formType) {
    console.log(`Navigating to ${formType} form...`);

    const formUrls = {
        'Teacher': 'https://portals.au.edu.pk/qec/p10.aspx',
        'Online': 'https://portals.au.edu.pk/qec/p10a_learning_online_form.aspx',
        'Course': 'https://portals.au.edu.pk/qec/p1.aspx'
    };

    const url = formUrls[formType];
    if (url) {
        window.location.href = url;
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ===========================================================================
// Kamra portal adapter (aackportals.au.edu.pk/Kamra_QEC)
// ===========================================================================

async function initKamraAutomation(data) {
    const state = data.automationState;

    console.log('🔍 [Kamra] Automation state:', JSON.stringify(state));
    if (!state || !state.isRunning) {
        console.log('❌ [Kamra] Automation not running');
        return;
    }

    const ctx = detectKamraContext();
    if (!ctx) {
        console.log('❌ [Kamra] Could not detect page context');
        return;
    }

    // If the URL does not carry a form name (e.g. a thank-you page), fall back
    // to the form currently being processed.
    if (!ctx.formType && state.currentForm) {
        ctx.formType = state.currentForm;
    }

    console.log('📄 [Kamra] Context:', JSON.stringify(ctx));

    if (ctx.stage === 'login') {
        return; // Never try to automate the login page.
    }

    document.title = '🤖 Filling ' + (ctx.formType || 'QEC') + ' form...';

    setTimeout(() => {
        createDebugOverlay();
        updateDebugOverlay('Starting ' + (ctx.formType || '') + '...', false, ctx.formType);
        runKamraAutomation(ctx, data);
    }, 1500);
}

function detectKamraContext() {
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    const lower = path.toLowerCase();
    const base = '/kamra_qec';

    if (!lower.startsWith(base)) return null;

    // The login page is served at /Kamra_QEC and posts to /Accounts/Login.
    if (document.querySelector('form[action*="/Accounts/Login"], input#RegId, input[name="RegId"]')) {
        return { portal: 'kamra', formType: 'Login', stage: 'login' };
    }

    if (lower === base || lower === base + '/student_perfomas' || lower === base + '/student_perfomas/index') {
        return { portal: 'kamra', formType: 'MainPage', stage: 'main' };
    }

    let formType = null;
    if (lower.includes('p10a_learning_online_form') || lower.includes('p10a_learning_online')) {
        formType = 'Online';
    } else if (/(^|\/)p10($|\/)/.test(lower)) {
        formType = 'Teacher';
    } else if (/(^|\/)p1($|\/)/.test(lower)) {
        formType = 'Course';
    }

    if (!formType && !lower.includes('/student_perfomas')) {
        return null;
    }

    const questionnaire = hasQuestionnaireControls();
    const selectionSelect = questionnaire ? null : findKamraSelectionSelect();
    const stage = questionnaire ? 'questionnaire' : (selectionSelect ? 'selection' : 'unknown');

    return { portal: 'kamra', formType, stage };
}

function isElementVisible(el) {
    if (!el) return false;
    try {
        if (el.getClientRects().length === 0) return false;
        const style = window.getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden';
    } catch (e) {
        return false;
    }
}

function hasQuestionnaireControls() {
    // Kamra keeps the questionnaire in the same page and reveals it after a
    // subject/teacher is selected. The radios themselves are visually hidden
    // behind labels, so check the container instead of the radios.
    const questions = document.querySelector('#questions');
    if (questions) {
        if (!isElementVisible(questions)) return false;
        return questions.querySelectorAll('input[type="radio"]').length >= 2 ||
               questions.querySelectorAll('textarea').length > 0;
    }

    const radios = Array.from(document.querySelectorAll('input[type="radio"]')).filter(isUsable);
    if (radios.length >= 2) return true;

    const textareas = Array.from(document.querySelectorAll('textarea')).filter(isUsable);
    if (textareas.length > 0) return true;

    const questionSelects = Array.from(document.querySelectorAll('select')).filter(sel => {
        if (!isUsable(sel)) return false;
        return /(^|[_\-])q\d+($|[_\-])|question|rating|answer|response/i.test(sel.name + ' ' + sel.id);
    });
    return questionSelects.length >= 2;
}

function isUsable(el) {
    if (!el || el.disabled) return false;
    if (el.type === 'hidden') return false;
    return isElementVisible(el);
}

function isRadioUsable(el) {
    return !!el && el.type === 'radio' && !el.disabled;
}

function getRealOptions(select) {
    if (!select) return [];
    return Array.from(select.options).filter(opt => {
        const text = (opt.text || '').trim();
        if (!text) return false;
        if (opt.value === '' || opt.value === '0') return false;
        if (/^[-–—\s]*(select|choose|please select)/i.test(text)) return false;
        return true;
    });
}

function findKamraPendingSelect() {
    const selects = Array.from(document.querySelectorAll('select')).filter(isUsable);
    const candidates = selects.map(select => {
        const opts = getRealOptions(select);
        if (!opts.length) return null;

        const selected = select.options[select.selectedIndex];
        const selectedText = (selected?.text || '').trim();
        const selectedValue = (select.value || '').trim();
        const isPlaceholder = !selectedValue ||
            /^[-–—\s]*(select|choose|please select)/i.test(selectedText);
        if (!isPlaceholder) return null; // already chosen

        let score = opts.length;
        const first = (select.options[0]?.text || '').trim().toLowerCase();
        if (/^[-–—\s]*select/.test(first) || /choose/.test(first)) score += 100;
        const idName = (select.id + ' ' + select.name).toLowerCase();
        if (/course|teacher|subject|faculty|employee/.test(idName)) score += 50;
        return { select, opts, score };
    }).filter(Boolean);

    candidates.sort((a, b) => b.score - a.score);
    return candidates[0] || null;
}

function hasRealSelection(select) {
    if (!select) return false;
    const selected = select.options[select.selectedIndex];
    const text = (selected?.text || '').trim();
    const value = (select.value || '').trim();
    return !!value && !/^[-–—\s]*(select|choose|please select)/i.test(text);
}

function findKamraSelectionSelect() {
    const pending = findKamraPendingSelect();
    if (pending) return pending.select;

    // Fall back to a visible select that has real options. Prefer the last one
    // that is already selected: on P10 the course dropdown comes after the
    // teacher dropdown, and re-triggering the course is what reveals questions.
    const selects = Array.from(document.querySelectorAll('select')).filter(isUsable);
    const candidates = selects.map(select => {
        const opts = getRealOptions(select);
        return { select, opts, selected: hasRealSelection(select) };
    }).filter(c => c.opts.length > 0);

    const alreadySelected = candidates.filter(c => c.selected).pop();
    return (alreadySelected || candidates[0])?.select || null;
}

function parseKamraRemaining() {
    const totalEl = document.querySelector('#totalCourses, #totalTeachers');
    if (totalEl) {
        const n = parseInt((totalEl.textContent || '').trim(), 10);
        if (!isNaN(n)) return n;
    }

    const text = document.body ? document.body.innerText : '';
    const m = text.match(/Total\s+(?:Courses?|Teachers?|Subjects?)\s+Left\s*(?:are|is|:)?\s*(\d+)/i);
    return m ? parseInt(m[1], 10) : null;
}

async function runKamraAutomation(ctx, data) {
    const state = data.automationState || {};
    let formType = ctx.formType || state.currentForm || QEC_PORTALS.kamra.formOrder[0];

    if (ctx.stage === 'main' || formType === 'MainPage') {
        await handleKamraDashboard(state);
        return;
    }

    if (!QEC_PORTALS.kamra.formOrder.includes(formType)) {
        formType = state.currentForm || QEC_PORTALS.kamra.formOrder[0];
    }

    if (state.currentForm !== formType) {
        state.currentForm = formType;
        await chrome.storage.local.set({ automationState: state });
    }

    if (ctx.stage === 'selection') {
        await runKamraSelection(formType, data, state);
    } else if (ctx.stage === 'questionnaire') {
        await runKamraQuestionnaire(formType, data, state);
    } else {
        const bodyText = document.body ? document.body.innerText : '';
        if (/thank you|submitted successfully|feedback.*submitted|already submitted/i.test(bodyText)) {
            await navigateToKamraForm(formType);
        } else if (/Feedback Questionnaires|Feedback Progress/i.test(bodyText)) {
            await handleKamraDashboard(state);
        } else {
            updateDebugOverlay('Unknown page — waiting', false, formType);
        }
    }
}

async function handleKamraDashboard(state) {
    const pending = findPendingKamraForm();

    if (pending === 'DONE') {
        await completeKamraAutomation();
        return;
    }

    if (pending) {
        state.currentForm = pending;
        state.currentItem = '';
        state.currentPosition = 0;
        await chrome.storage.local.set({ automationState: state });
        await navigateToKamraForm(pending);
        return;
    }

    const order = QEC_PORTALS.kamra.formOrder;
    const target = state.currentForm && order.includes(state.currentForm) ? state.currentForm : order[0];
    await navigateToKamraForm(target);
}

function findPendingKamraForm() {
    // The Kamra dashboard renders one card per form:
    //   <div class="feedback-status pending">
    //     <div class="feedback-content"><h6>Teacher Evaluation Form</h6></div>
    //     <div class="status-right"><span class="status-badge">Pending</span></div>
    //     <a href="/Kamra_QEC/Student_Perfomas/P10"></a>
    //   </div>
    const cards = Array.from(document.querySelectorAll('.feedback-status'));
    if (cards.length > 0) {
        const pending = [];
        let foundAny = false;

        for (const card of cards) {
            const link = card.querySelector('a[href]');
            const href = (link ? link.getAttribute('href') : '').toLowerCase();
            const heading = (card.querySelector('h6, h5, .feedback-content h6')?.textContent || '').toLowerCase();
            const segment = href.split('?')[0].split('/').filter(Boolean).pop() || '';

            let type = null;
            if (segment === 'p10a_learning_online_form' || heading.includes('online learning')) {
                type = 'Online';
            } else if (segment === 'p10' || heading.includes('teacher evaluation')) {
                type = 'Teacher';
            } else if (segment === 'p1' || heading.includes('course evaluation')) {
                type = 'Course';
            }
            if (!type) continue;

            foundAny = true;
            const badge = (card.querySelector('.status-badge')?.textContent || '').trim();
            const className = (card.className || '').toLowerCase();
            const isPending = /pending/i.test(badge) || /(^|\s)pending(\s|$)/.test(className);
            if (isPending) pending.push(type);
        }

        if (foundAny) return pending[0] || 'DONE';
    }

    // Fallback for a dashboard without the card markup.
    const text = document.body ? document.body.innerText : '';
    const definitions = [
        { type: 'Course', re: /Student\s+Course\s+Evaluation\s+Questionnaire[\s\S]{0,160}?(Pending|Completed|Submitted)/i },
        { type: 'Teacher', re: /Teacher\s+Evaluation\s+Form[\s\S]{0,160}?(Pending|Completed|Submitted)/i },
        { type: 'Online', re: /Online\s+Learning\s+Feedback\s+(?:Proforma|Form)[\s\S]{0,160}?(Pending|Completed|Submitted)/i }
    ];

    const pending = [];
    let foundAny = false;

    for (const def of definitions) {
        const m = text.match(def.re);
        if (!m) continue;
        foundAny = true;
        if (/pending/i.test(m[1])) pending.push(def.type);
    }

    if (foundAny && pending.length === 0) return 'DONE';
    return pending[0] || null;
}

async function completeKamraAutomation() {
    console.log('🎉 [Kamra] All forms completed!');
    await chrome.storage.local.set({
        automationProgress: {
            percent: 100,
            detail: '🎉 All forms completed!',
            currentForm: 'Complete'
        },
        automationState: { isRunning: false, isCompleted: true, portal: 'kamra' }
    });
    updateDebugOverlay('All forms completed!', false, 'Complete');
}

async function runKamraSelection(formType, data, state) {
    const remaining = parseKamraRemaining();

    if (remaining === 0) {
        console.log('[Kamra] No items remaining for', formType);
        await updateProgressWithOrder(formType, 1, 1, '', '', QEC_PORTALS.kamra.formOrder);
        await moveToNextKamraForm(formType, state);
        return;
    }

    if (!state.formTotals) state.formTotals = {};
    if (state.formTotals[formType] == null) {
        state.formTotals[formType] = remaining != null ? remaining : 1;
    }
    if (remaining != null && remaining > state.formTotals[formType]) {
        state.formTotals[formType] = remaining;
    }

    const total = state.formTotals[formType];
    const processed = remaining != null ? Math.max(0, total - remaining) : 0;
    const current = Math.min(total, processed + 1);
    state.currentPosition = current;

    // Each page load starts a fresh selection cycle. If a teacher was already
    // chosen (for example after a reload), recover it so P10 exceptions still
    // match the teacher instead of the course.
    state.currentItem = '';
    state.currentKey = '';
    state.currentTeacher = '';
    state.currentCourse = '';
    state.formStep = '';

    const teacherSelect = document.querySelector('#cmb_teachers');
    if (teacherSelect && hasRealSelection(teacherSelect)) {
        const selected = teacherSelect.options[teacherSelect.selectedIndex];
        state.currentItem = (selected.textContent || '').trim();
        state.currentTeacher = state.currentItem;
        state.currentKey = formType + '::' + (teacherSelect.value || state.currentItem);
        state.formStep = 'teacher';
    }

    // A form can have more than one selector. P10 first asks for a teacher and
    // then loads a course dropdown for that teacher.
    for (let step = 0; step < 5; step++) {
        if (hasQuestionnaireControls()) break;

        let pending = null;
        for (let attempt = 0; attempt < 25; attempt++) {
            pending = findKamraPendingSelect();
            if (pending) break;
            await sleep(300);
        }

        if (!pending) break;

        const { select, opts } = pending;
        const option = opts[0];
        const optionText = option.text.trim();
        const selectKey = (select.id + ' ' + select.name).toLowerCase();
        const isTeacherSelect = /teacher|faculty|employee/.test(selectKey);

        if (isTeacherSelect) {
            // Teacher form: the teacher is the primary item for exceptions and
            // reporting.
            state.currentItem = optionText;
            state.currentKey = formType + '::' + (option.value || optionText);
            state.currentTeacher = optionText;
            state.formStep = 'teacher';
        } else if (/course|subject/.test(selectKey)) {
            if (state.formStep === 'teacher') {
                // Second step of P10. Keep the teacher as currentItem so
                // exception matching and the report use the teacher name.
                state.currentCourse = optionText;
                state.currentKey = (state.currentKey || (formType + '::' + state.currentItem)) +
                    '::' + (option.value || optionText);
            } else {
                // P1 and P10a: the course is the primary item.
                state.currentItem = optionText;
                state.currentCourse = optionText;
                state.currentKey = formType + '::' + (option.value || optionText);
                state.formStep = 'course';
            }
        } else if (!state.currentItem) {
            state.currentItem = optionText;
            state.currentKey = formType + '::' + (option.value || optionText);
            state.formStep = 'other';
        }

        await chrome.storage.local.set({ automationState: state });

        const categoryExceptions = (data.exceptions || []).filter(ex => ex.category === formType);
        const grade = getGradeFor(state.currentItem, categoryExceptions, data.defaultGrade || '2', formType);

        await updateProgressWithOrder(formType, current, total, state.currentItem, grade, QEC_PORTALS.kamra.formOrder);
        updateDebugOverlay('Selecting: ' + optionText, false, formType, grade);

        console.log('[Kamra] Selecting', select.id || select.name, '=', optionText);
        select.value = option.value;
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));

        // Wait for the AJAX handler to reveal the questions or the next dropdown.
        for (let attempt = 0; attempt < 30; attempt++) {
            await sleep(300);
            if (hasQuestionnaireControls()) break;
            if (findKamraPendingSelect()) break;
        }
    }

    if (hasQuestionnaireControls()) {
        const categoryExceptions = (data.exceptions || []).filter(ex => ex.category === formType);
        const grade = getGradeFor(state.currentItem || formType, categoryExceptions, data.defaultGrade || '2', formType);
        await updateProgressWithOrder(formType, current, total, state.currentItem, grade, QEC_PORTALS.kamra.formOrder);
        await runKamraQuestionnaire(formType, data, state);
        return;
    }

    // If a previous run left the dropdown chosen but the questions never
    // appeared, re-trigger the change handler once.
    const anySelect = findKamraSelectionSelect();
    if (anySelect) {
        console.log('[Kamra] Re-triggering change on', anySelect.id || anySelect.name);
        anySelect.dispatchEvent(new Event('change', { bubbles: true }));
        await sleep(1500);
        if (hasQuestionnaireControls()) {
            await runKamraQuestionnaire(formType, data, state);
            return;
        }
    }

    updateDebugOverlay('Waiting for the form to load...', false, formType);
}

async function updateProgressWithOrder(pageType, current, total, itemName, grade, order) {
    const formOrder = order || QEC_PORTALS.legacy.formOrder;
    const formIndex = Math.max(0, formOrder.indexOf(pageType));
    const baseProgress = (formIndex / formOrder.length) * 100;
    const currentFormProgress = total > 0 ? (Math.min(current, total) / total) * (100 / formOrder.length) : 0;
    const overallProgress = Math.round(baseProgress + currentFormProgress);

    const gradeMap = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
    const gradeLabel = gradeMap[grade] || grade;

    let detail = `[${pageType}] Processing: ${current} of ${total}`;
    if (itemName && gradeLabel) {
        detail = `[${pageType}] Assigned ${gradeLabel} to ${itemName}`;
    }

    await chrome.storage.local.set({
        automationProgress: {
            percent: overallProgress,
            detail: detail,
            currentForm: pageType,
            currentCount: current,
            totalCount: total
        }
    });
}

async function navigateToKamraForm(formType) {
    const url = QEC_PORTALS.kamra.urls[formType];
    if (url) {
        console.log('[Kamra] Navigating to', formType, url);
        window.location.href = url;
    }
}

async function moveToNextKamraForm(currentFormType, state) {
    const order = QEC_PORTALS.kamra.formOrder;
    const currentIndex = order.indexOf(currentFormType);

    if (currentIndex === order.length - 1) {
        await completeKamraAutomation();
        return;
    }

    const nextForm = order[currentIndex + 1];
    state.currentForm = nextForm;
    state.currentItem = '';
    state.currentPosition = 0;
    await chrome.storage.local.set({ automationState: state });
    await navigateToKamraForm(nextForm);
}

async function runKamraQuestionnaire(formType, data, state) {
    const itemName = state.currentItem || findKamraItemName() || (formType + ' evaluation');
    const categoryExceptions = (data.exceptions || []).filter(ex => ex.category === formType);
    const grade = getGradeFor(itemName, categoryExceptions, data.defaultGrade || '2', formType);

    updateDebugOverlay('Filling: ' + itemName, false, formType, grade);

    // Log each item only once even if the page reloads or is paginated.
    if (!state.loggedItems) state.loggedItems = {};
    const logKey = state.currentKey || (formType + '::' + itemName);
    if (!state.loggedItems[logKey]) {
        await logEvaluation(itemName, grade, formType);
        state.loggedItems[logKey] = true;
        await chrome.storage.local.set({ automationState: state });
    }

    // Safety valve: if the portal keeps returning the same questionnaire, stop
    // instead of submitting it forever.
    if (!state.submitAttempts) state.submitAttempts = {};
    const attempts = (state.submitAttempts[logKey] || 0) + 1;
    if (attempts > 5) {
        console.log('[Kamra] Submission keeps failing, stopping.');
        updateDebugOverlay('Submission failed repeatedly — stopping', false, formType);
        await chrome.storage.local.set({
            automationState: { ...state, isRunning: false }
        });
        return;
    }
    state.submitAttempts[logKey] = attempts;
    await chrome.storage.local.set({ automationState: state });

    const total = state.formTotals ? state.formTotals[formType] : null;
    const current = state.currentPosition || 1;
    if (total) {
        await updateProgressWithOrder(formType, current, total, itemName, grade, QEC_PORTALS.kamra.formOrder);
    }

    const filled = fillKamraQuestionnaire(formType, grade);
    console.log('[Kamra] Filled radio groups/questions:', filled);

    if (!filled) {
        updateDebugOverlay('No questions found — check page', false, formType);
        return;
    }

    await sleep(500);

    const firstRadio = Array.from(document.querySelectorAll('#questions input[type="radio"]')).find(isRadioUsable);
    const form = (firstRadio && firstRadio.closest('form')) ||
        document.querySelector('#feedbackForm, #p10aForm, form');
    const submit = findSubmitControl(form || document);

    if (submit) {
        console.log('[Kamra] Clicking questionnaire submit');
        submit.click();
        return;
    }

    if (form) {
        console.log('[Kamra] Submitting questionnaire form');
        if (typeof form.requestSubmit === 'function') form.requestSubmit();
        else form.submit();
    }
}

function fillKamraQuestionnaire(formType, gradeValue) {
    const grade = parseInt(gradeValue, 10) || 2;
    let filled = 0;
    const root = document.querySelector('#questions') || document;

    // The rating radios are hidden behind clickable A/B/C/D labels, so do not
    // filter them by visibility.
    const radios = Array.from(root.querySelectorAll('input[type="radio"]')).filter(isRadioUsable);
    const groups = new Map();

    radios.forEach(radio => {
        if (!radio.name) return;
        if (!groups.has(radio.name)) groups.set(radio.name, []);
        groups.get(radio.name).push(radio);
    });

    groups.forEach(group => {
        if (group.length === 0) return;
        const chosen = chooseKamraRadio(group, grade);
        if (!chosen) return;
        chosen.click();
        chosen.checked = true;
        chosen.dispatchEvent(new Event('input', { bubbles: true }));
        chosen.dispatchEvent(new Event('change', { bubbles: true }));
        filled++;

        // Keep the custom label UI in sync as well.
        try {
            const label = chosen.id ? document.querySelector('label[for="' + CSS.escape(chosen.id) + '"]') : null;
            if (label && !label.classList.contains('active')) label.classList.add('active');
        } catch (e) { /* ignore */ }
    });

    // Some surveys use dropdowns for ratings instead of radio buttons.
    root.querySelectorAll('select').forEach(select => {
        if (!isUsable(select)) return;
        const key = (select.name + ' ' + select.id).toLowerCase();
        if (!/(^|[_\-])q\d+($|[_\-])|question|rating|answer|response/i.test(key)) return;
        const option = chooseSelectOption(select, grade);
        if (!option) return;
        select.value = option.value;
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
        filled++;
    });

    // Fill required comment boxes with neutral positive feedback.
    const comments = {
        Teacher: [
            'Excellent instruction and very clear explanations.',
            'Very well organized and helpful throughout the course.',
            'The teacher is approachable and explains concepts clearly.'
        ],
        Online: [
            'Great online learning experience with well organized material.',
            'The online course was easy to follow and the resources were helpful.',
            'The online platform and course delivery were very good.'
        ],
        Course: [
            'The course was well structured and informative.',
            'Very well organized course with useful learning materials.',
            'The course content and delivery were excellent.'
        ]
    };

    const textareas = Array.from(root.querySelectorAll('textarea')).filter(isUsable);
    textareas.forEach((textarea, index) => {
        if (textarea.value && textarea.value.trim()) return;
        const list = comments[formType] || comments.Course;
        textarea.value = list[index % list.length];
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        textarea.dispatchEvent(new Event('change', { bubbles: true }));
        filled++;
    });

    // Tick obvious consent/agreement checkboxes if the form requires them.
    root.querySelectorAll('input[type="checkbox"]').forEach(cb => {
        if (!isUsable(cb) || cb.checked) return;
        const label = getLabelText(cb).toLowerCase();
        if (/agree|consent|confirm|understand/.test(label)) cb.click();
    });

    return filled;
}

function chooseKamraRadio(radios, grade) {
    const n = radios.length;
    if (!n) return null;

    const targetIndex = Math.min(Math.max(grade - 1, 0), n - 1);
    const labels = radios.map(getLabelText);

    // Explicit A/B/C/D labels or values.
    const letterLabels = labels.map(l => l.trim().toUpperCase());
    if (letterLabels.every(l => /^[A-D](\b|\.|\))/.test(l))) {
        const target = ['A', 'B', 'C', 'D'][Math.min(grade - 1, 3)];
        const match = radios.find((r, i) => letterLabels[i].startsWith(target));
        if (match) return match;
    }

    const values = radios.map(r => (r.value || '').trim());
    if (values.every(v => /^[A-D]$/i.test(v))) {
        const target = ['A', 'B', 'C', 'D'][Math.min(grade - 1, 3)];
        const match = radios.find(r => r.value.toUpperCase() === target);
        if (match) return match;
    }

    // Work out whether the first or last option is the best one.
    const joined = labels.join(' ').toLowerCase();
    const bestWords = /strongly agree|excellent|outstanding|very good|always|very satisfied|agree/;
    const worstWords = /strongly disagree|poor|very poor|never|very dissatisfied|disagree/;
    let bestLast = false;
    let bestFirst = false;

    if (bestWords.test(joined) || worstWords.test(joined)) {
        const first = (labels[0] || '').toLowerCase();
        const last = (labels[n - 1] || '').toLowerCase();
        if (bestWords.test(last) && !bestWords.test(first)) bestLast = true;
        else if (bestWords.test(first) && !bestWords.test(last)) bestFirst = true;
        else if (worstWords.test(first) && !worstWords.test(last)) bestLast = true;
        else if (worstWords.test(last) && !worstWords.test(first)) bestFirst = true;
    }

    // Numeric scales. Most surveys use a higher number for a better answer,
    // but labels can reveal the reverse (e.g. 1 = Excellent).
    const nums = values.map(v => Number(v)).filter(v => Number.isFinite(v));
    if (nums.length === n && n > 1) {
        const max = Math.max(...nums);
        const min = Math.min(...nums);
        if (max > min) {
            let bestLow = false;
            const firstNum = Number(values[0]);
            const lastNum = Number(values[n - 1]);

            if (bestFirst && Number.isFinite(firstNum) && Number.isFinite(lastNum)) {
                bestLow = firstNum < lastNum;
            } else if (bestLast && Number.isFinite(firstNum) && Number.isFinite(lastNum)) {
                bestLow = lastNum < firstNum;
            }

            const targetValue = bestLow
                ? min + Math.min(grade - 1, max - min)
                : max - Math.min(grade - 1, max - min);

            const match = radios.find(r => Number(r.value) === targetValue);
            if (match) return match;
        }
    }

    const index = bestLast ? (n - 1 - targetIndex) : targetIndex;
    return radios[Math.min(Math.max(index, 0), n - 1)];
}

function chooseSelectOption(select, grade) {
    const options = getRealOptions(select);
    if (!options.length) return null;

    const nums = options.map(o => Number(o.value)).filter(v => Number.isFinite(v));
    if (nums.length === options.length && options.length > 1) {
        const max = Math.max(...nums);
        const min = Math.min(...nums);
        if (max > min) {
            const target = max - Math.min(grade - 1, max - min);
            return options.find(o => Number(o.value) === target) || options[0];
        }
    }

    return options[Math.min(grade - 1, options.length - 1)];
}

function getLabelText(el) {
    if (!el) return '';
    try {
        if (el.id) {
            const label = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
            if (label) return (label.textContent || '').trim();
        }
    } catch (e) { /* ignore */ }

    const parentLabel = el.closest && el.closest('label');
    if (parentLabel) return (parentLabel.textContent || '').trim();

    const parent = el.parentElement;
    return parent ? (parent.textContent || '').trim().slice(0, 120) : '';
}

function findSubmitControl(root) {
    const scope = (root && root.querySelectorAll) ? root : document;
    const candidates = Array.from(scope.querySelectorAll('button, input[type="submit"], input[type="button"], a.btn, [role="button"]'))
        .filter(isUsable);

    return candidates.find(el => {
        const label = ((el.innerText || '') + ' ' + (el.value || '')).trim();
        return el.type === 'submit' || /submit|save|finish|complete|next|continue|proceed|start/i.test(label);
    }) || candidates.find(el => el.type === 'submit') || null;
}

function findKamraItemName() {
    const selected = document.querySelector('#cmb_teachers option:checked, #cmb_courses option:checked');
    if (selected) {
        const text = (selected.textContent || '').trim();
        if (text && !/select|choose/i.test(text)) return text;
    }

    const text = document.body ? document.body.innerText : '';
    const m = text.match(/(?:Subject|Course|Teacher)\s*[:\-]\s*([^\n]{3,120})/i);
    if (m && !/select|choose/i.test(m[1])) return m[1].trim();
    return '';
}
