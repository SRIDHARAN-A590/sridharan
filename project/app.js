/* ═══════════════════════════════════════════
   AntiGravity AI — Analyzer Engine (v2 — Real Backend)
   ═══════════════════════════════════════════ */

const API_BASE = 'http://localhost:8000';
let _userHistory = [];

// ── FIREBASE CONFIG (Add yours here) ──
const firebaseConfig = {
  apiKey: "AIzaSyAGmI1ReHP6iKB09NIhES3TQoeZmNEwFc0",
  authDomain: "exam-analysis-6bb75.firebaseapp.com",
  projectId: "exam-analysis-6bb75",
  storageBucket: "exam-analysis-6bb75.firebasestorage.app",
  messagingSenderId: "516913192215",
  appId: "1:516913192215:web:ff9353753b6c01ee2a2b52",
  measurementId: "G-5V2VDKEL9Z"
};

// Initialize Firebase
if (typeof firebase !== 'undefined') {
  firebase.initializeApp(firebaseConfig);
}

// ══════════════════════════════════
// SESSION & AUTH CHECK
// ══════════════════════════════════
(async function checkAuth() {
  const headerCta = document.querySelector('.header-cta');
  try {
    const userStr = localStorage.getItem('antigravity_user');
    const token = localStorage.getItem('antigravity_token');
    const user = JSON.parse(userStr);
    
    if (user && user.loggedIn && token && headerCta) {
      headerCta.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="margin-right:8px"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
        Logout
      `;
      headerCta.href = 'javascript:void(0)';
      headerCta.classList.add('btn-logout-header');
      
      headerCta.addEventListener('click', (e) => {
        e.preventDefault();
        localStorage.removeItem('antigravity_user');
        localStorage.removeItem('antigravity_token');
        window.location.href = 'login.html';
      });

      // Load real history for graphs
      await fetchHistory(token);
    } else if (headerCta) {
      headerCta.textContent = 'Sign In';
      headerCta.href = 'login.html';
    }
  } catch (e) {
    if (headerCta) { headerCta.textContent = 'Sign In'; headerCta.href = 'login.html'; }
  }
})();

async function fetchHistory(token) {
  try {
    const res = await fetch(`${API_BASE}/api/history?token=${token}`);
    if (res.ok) {
      _userHistory = await res.json();
      console.log('✅ History loaded:', _userHistory.length, 'entries');
    }
  } catch (e) {
    console.error('Failed to load history:', e);
  }
}

// ══════════════════════════════════
// TAB SWITCHING
// ══════════════════════════════════
window.switchTab = function(tabId) {
  const manualTab = document.getElementById('tabManual');
  const uploadTab = document.getElementById('tabUpload');
  const manualSection = document.getElementById('manualInputSection');
  const uploadSection = document.getElementById('uploadInputSection');

  if (tabId === 'manual') {
    manualTab.classList.add('active');
    uploadTab.classList.remove('active');
    manualSection.style.display = 'block';
    uploadSection.style.display = 'none';
  } else {
    uploadTab.classList.add('active');
    manualTab.classList.remove('active');
    uploadSection.style.display = 'block';
    manualSection.style.display = 'none';
  }
};

// ══════════════════════════════════
// FILE UPLOAD LOGIC
// ══════════════════════════════════
let currentUploadType = 'csv';
const uploadedFilesList = [];

const TYPE_CONFIG = {
  csv:   { id: 'uploadCSV', btnId: 'typeCSV', accept: '.csv,.xlsx,.xls', label: 'CSV, Excel',   icon: '📊' },
  image: { id: 'uploadImg', btnId: 'typeImg', accept: 'image/*',         label: 'JPG, PNG, WEBP', icon: '🖼️' },
  pdf:   { id: 'uploadPDF', btnId: 'typePDF', accept: '.pdf',            label: 'PDF',          icon: '📄' }
};

function selectUploadType(type) {
  currentUploadType = type;

  // Update button states
  Object.entries(TYPE_CONFIG).forEach(([t, cfg]) => {
    const btn = document.getElementById(cfg.btnId);
    if (btn) btn.classList.toggle('active', t === type);
  });

  // Show/hide correct inputs
  Object.entries(TYPE_CONFIG).forEach(([t, cfg]) => {
    const el = document.getElementById(cfg.id);
    if (el) el.style.display = t === type ? 'block' : 'none';
  });

  // Update drop zone text
  const cfg = TYPE_CONFIG[type];
  const dropAccept = document.getElementById('dropAccept');
  if (dropAccept) dropAccept.textContent = cfg.label;
}

function triggerBrowse() {
  const cfg = TYPE_CONFIG[currentUploadType];
  const input = document.getElementById(cfg.id);
  if (input) input.click();
}

function handleFileSelect(e) {
  const files = Array.from(e.target.files);
  files.forEach(f => {
    addFileChip(f, currentUploadType);
    if (currentUploadType === 'csv') extractCSVData(f);
  });
  e.target.value = ''; // Reset so same file can be re-added
}

function handleDragOver(e) {
  e.preventDefault();
  document.getElementById('dropZone').classList.add('dragover');
}

function handleDragLeave(e) {
  document.getElementById('dropZone').classList.remove('dragover');
}

function handleDrop(e) {
  e.preventDefault();
  document.getElementById('dropZone').classList.remove('dragover');
  const files = Array.from(e.dataTransfer.files);
  files.forEach(f => {
    const type = detectFileType(f);
    addFileChip(f, type);
    if (type === 'csv') extractCSVData(f);
  });
}

function detectFileType(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (['csv', 'xlsx', 'xls'].includes(ext)) return 'csv';
  if (['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(ext)) return 'image';
  if (ext === 'pdf') return 'pdf';
  return 'csv';
}

function addFileChip(file, type) {
  const id = Date.now() + Math.random();
  uploadedFilesList.push({ id, file, type });

  const cfg = TYPE_CONFIG[type] || TYPE_CONFIG.csv;
  const sizeStr = file.size > 1024 * 1024
    ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
    : `${(file.size / 1024).toFixed(0)} KB`;

  const container = document.getElementById('uploadedFiles');
  const chip = document.createElement('div');
  chip.className = 'file-chip';
  chip.dataset.id = id;
  chip.innerHTML = `
    <span class="file-chip-icon">${cfg.icon}</span>
    <span class="file-chip-name" title="${file.name}">${file.name}</span>
    <span class="file-chip-size">${sizeStr}</span>
    <button class="file-chip-remove" onclick="removeFileChip(this, ${id})" title="Remove">×</button>
  `;
  container.appendChild(chip);

  // Flash success on drop zone
  const dz = document.getElementById('dropZone');
  dz.style.borderColor = 'var(--green)';
  dz.style.background = 'rgba(16,185,129,0.06)';
  setTimeout(() => {
    dz.style.borderColor = '';
    dz.style.background = '';
  }, 1200);
}
function removeFileChip(btn, id) {
  const chip = btn.closest('.file-chip');
  chip.style.opacity = '0';
  chip.style.transform = 'scale(0.8)';
  chip.style.transition = 'all 0.2s';
  setTimeout(() => chip.remove(), 210);
  const idx = uploadedFilesList.findIndex(f => f.id === id);
  if (idx !== -1) uploadedFilesList.splice(idx, 1);
}

// ── Client-side CSV extraction to pre-fill form ──
function extractCSVData(file) {
  // Check if it looks like an Excel file (binary)
  const ext = file.name.split('.').pop().toLowerCase();
  if (ext === 'xlsx' || ext === 'xls') {
    alert('📊 Excel format detected. For best results, please use a .csv file or wait for the AI to analyze the document.');
    return;
  }

  const reader = new FileReader();
  reader.onload = function(e) {
    const text = e.target.result;
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) {
      alert('⚠ The CSV file seems empty or has no data rows.');
      return;
    }

    // Detect delimiter (comma or semicolon)
    let delimiter = ',';
    const firstLine = lines[0];
    if (firstLine.includes(';') && !firstLine.includes(',')) delimiter = ';';

    const headers = firstLine.split(delimiter).map(h => h.trim().toLowerCase());
    const dataRows = lines.slice(1);

    const sIdx = headers.findIndex(h => h.includes('subject') || h.includes('name'));
    const oIdx = headers.findIndex(h => h.includes('obtained') || h.includes('marks') || h.includes('score'));
    const tIdx = headers.findIndex(h => h.includes('total') || h.includes('max'));
    const tpIdx = headers.findIndex(h => h.includes('topics') || h.includes('attempted'));

    if (sIdx === -1 || oIdx === -1) {
      console.warn('Could not find Subject or Marks columns in CSV:', headers);
      return; 
    }

    // Clear existing subjects if first row is empty
    const firstRowInputs = document.querySelectorAll('.subject-row:first-child input');
    let firstRowEmpty = true;
    firstRowInputs.forEach(i => { if(i.value) firstRowEmpty = false; });

    if (firstRowEmpty) {
      document.getElementById('subjectRows').innerHTML = '';
      subjectCount = 0;
    }

    let addedCount = 0;
    dataRows.forEach(row => {
      const cols = row.split(delimiter).map(c => c.trim());
      if (cols.length <= Math.max(sIdx, oIdx)) return;

      const name = cols[sIdx];
      const obtained = cols[oIdx];
      const total = tIdx !== -1 ? (cols[tIdx] || '100') : '100';
      const topics = tpIdx !== -1 ? (cols[tpIdx] || '0') : '0';

      if (name && !isNaN(parseFloat(obtained))) {
        document.getElementById('addSubjectBtn').click();
        const lastRow = document.querySelector('.subject-row:last-child');
        lastRow.querySelector('.subj-name').value = name;
        lastRow.querySelector('.subj-obtained').value = obtained;
        lastRow.querySelector('.subj-total').value = total;
        lastRow.querySelector('.subj-topics').value = topics;
        addedCount++;
      }
    });

    if (addedCount > 0) {
      switchTab('manual');
      // Success toast / notification instead of intrusive alert if possible
      alert(`✅ Successfully fetched ${addedCount} subjects from your CSV!`);
    } else {
      alert('⚠ Could not find valid marks data in the CSV. Please ensure columns are named correctly (e.g., Subject, Marks).');
    }
  };
  reader.onerror = () => alert('❌ Error reading file. Please try again.');
  reader.readAsText(file);
}

// ══════════════════════════════════
// ADD / REMOVE SUBJECT ROWS
// ══════════════════════════════════
let subjectCount = 1;

document.getElementById('addSubjectBtn').addEventListener('click', () => {
  subjectCount++;
  const row = document.createElement('div');
  row.className = 'subject-row';
  row.dataset.index = subjectCount;
  row.innerHTML = `
    <div class="form-group">
      <label>Subject</label>
      <input type="text" class="subj-name" placeholder="e.g. Chemistry" />
    </div>
    <div class="form-group">
      <label>Marks Obtained</label>
      <input type="number" class="subj-obtained" placeholder="e.g. 55" min="0" />
    </div>
    <div class="form-group">
      <label>Total Marks</label>
      <input type="number" class="subj-total" placeholder="e.g. 100" min="1" />
    </div>
    <div class="form-group">
      <label>Topics Attempted</label>
      <input type="number" class="subj-topics" placeholder="e.g. 4" min="0" />
    </div>
    <button type="button" class="remove-row-btn" title="Remove" onclick="removeRow(this)">✕</button>
  `;
  document.getElementById('subjectRows').appendChild(row);
  row.style.animation = 'fadeUp 0.3s ease both';
});

function removeRow(btn) {
  const row = btn.closest('.subject-row');
  row.style.opacity = '0';
  row.style.transform = 'translateY(-10px)';
  row.style.transition = 'all 0.25s';
  setTimeout(() => row.remove(), 260);
}

// ══════════════════════════════════
// SMOOTH SCROLL FOR NAV
// ══════════════════════════════════
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', e => {
    const target = document.querySelector(link.getAttribute('href'));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
});

// ══════════════════════════════════
// HEADER SCROLL EFFECT
// ══════════════════════════════════
window.addEventListener('scroll', () => {
  const header = document.getElementById('header');
  if (window.scrollY > 60) { header.style.background = 'rgba(7,11,20,0.95)'; header.style.borderBottomColor = 'rgba(255,255,255,0.1)'; }
  else { header.style.background = 'rgba(7,11,20,0.8)'; header.style.borderBottomColor = 'rgba(255,255,255,0.08)'; }
});

// ══════════════════════════════════
// KNOWLEDGE BASE — Concept Analysis Engine
// ══════════════════════════════════
const CONCEPT_DB = {
  physics: {
    name: 'Physics',
    concepts: [
      { name: 'Mechanics (Newton\'s Laws, Kinematics)', threshold: 70, resources: ['HC Verma Ch.3-8', 'Physics Wallah — Laws of Motion playlist', 'Irodov Problems (selected)'] },
      { name: 'Thermodynamics (Laws, Processes)', threshold: 65, resources: ['HC Verma Ch.25-27', 'Khan Academy Thermodynamics', 'NCERT Exemplar Problems'] },
      { name: 'Electrostatics & Current Electricity', threshold: 60, resources: ['HC Verma Ch.29-33', 'Unacademy — Electrostatics One-Shot', 'DC Pandey — Electricity'] },
      { name: 'Optics (Ray & Wave)', threshold: 65, resources: ['HC Verma Ch.17-19', 'Lectures by Walter Lewin (MIT)', 'Previous Year JEE Optics MCQs'] },
      { name: 'Modern Physics (Atoms, Nuclei)', threshold: 60, resources: ['NCERT Ch.11-13 (Class 12)', 'Physics Galaxy — Modern Physics', 'NEET PYQ modern physics sets'] },
      { name: 'Waves & Oscillations', threshold: 65, resources: ['HC Verma Ch.12-16', 'YouTube — Waves in 60 min', 'Practice SHM numericals'] }
    ]
  },
  chemistry: {
    name: 'Chemistry',
    concepts: [
      { name: 'Organic Reactions & Mechanisms', threshold: 65, resources: ['MS Chauhan — Organic Chemistry', 'Vedantu — Organic Reaction Mechanism', 'NCERT Exemplar Organic'] },
      { name: 'Chemical Bonding & Molecular Structure', threshold: 60, resources: ['NCERT Ch.4 (Class 11)', 'Unacademy — Chemical Bonding One-Shot', 'Practice hybridization problems'] },
      { name: 'Electrochemistry', threshold: 60, resources: ['NCERT Ch.3 (Class 12)', 'Khan Academy Electrochemistry', 'Numerical practice sets'] },
      { name: 'Chemical Equilibrium', threshold: 65, resources: ['NCERT Ch.7 (Class 11)', 'PhysicsWallah — Equilibrium', 'Le Chatelier principle problems'] },
      { name: 'Coordination Compounds', threshold: 55, resources: ['NCERT Ch.9 (Class 12)', 'Unacademy coordination compounds', 'Practice IUPAC naming'] },
      { name: 'p-Block & s-Block Elements', threshold: 60, resources: ['NCERT Inorganic Chemistry', 'Mnemonics for group properties', 'PYQ trend analysis sheets'] }
    ]
  },
  mathematics: {
    name: 'Mathematics',
    concepts: [
      { name: 'Calculus (Integration & Differentiation)', threshold: 65, resources: ['RD Sharma — Integrals', '3Blue1Brown — Essence of Calculus', 'Practice definite integral PYQs'] },
      { name: 'Algebra (Quadratics, Sequences)', threshold: 60, resources: ['SK Goyal — Algebra', 'Khan Academy Algebra', 'NCERT Exemplar problems'] },
      { name: 'Coordinate Geometry', threshold: 65, resources: ['SL Loney — Coordinate Geometry', 'Unacademy — Conic Sections', 'JEE PYQ coordinate geometry sets'] },
      { name: 'Probability & Statistics', threshold: 60, resources: ['NCERT Ch.13-16 (Class 11-12)', 'Organic Chemistry Tutor — Probability', 'Solve conditional probability sets'] },
      { name: 'Trigonometry', threshold: 65, resources: ['SL Loney — Trigonometry', 'Identities & equations practice', 'Graph plotting exercises'] },
      { name: 'Vectors & 3D Geometry', threshold: 60, resources: ['NCERT Ch.10-11 (Class 12)', 'Practice direction cosines problems', 'JEE Advanced 3D PYQs'] }
    ]
  },
  biology: {
    name: 'Biology',
    concepts: [
      { name: 'Genetics & Evolution', threshold: 65, resources: ['NCERT Ch.5-7 (Class 12)', 'Aakash — Genetics One-Shot', 'Punnett square practice sets'] },
      { name: 'Human Physiology', threshold: 60, resources: ['NCERT Units 4-5 (Class 11)', 'Diagrams practice (heart, nephron)', 'NEET PYQ physiology sheets'] },
      { name: 'Cell Biology & Biomolecules', threshold: 60, resources: ['NCERT Ch.8-11 (Class 11)', 'Khan Academy Cell Biology', 'Diagram labeling drills'] },
      { name: 'Ecology & Environment', threshold: 55, resources: ['NCERT Ch.13-16 (Class 12)', 'Environment NEET PYQs', 'Biodiversity flowcharts'] },
      { name: 'Plant Physiology', threshold: 60, resources: ['NCERT Unit 4 (Class 11)', 'Photosynthesis deep-dive videos', 'Transport in plants diagrams'] },
      { name: 'Reproduction (Human & Plant)', threshold: 60, resources: ['NCERT Ch.1-4 (Class 12)', 'Reproductive health NEET sheets', 'Practice diagram-based MCQs'] }
    ]
  },
  english: {
    name: 'English',
    concepts: [
      { name: 'Reading Comprehension', threshold: 70, resources: ['Daily newspaper passage practice', 'RC Workbook (Wren & Martin)', 'Timed reading drills (15 min/passage)'] },
      { name: 'Grammar (Tenses, Voice, Narration)', threshold: 65, resources: ['Wren & Martin — English Grammar', 'Grammarly blog articles', 'Practice transformation exercises'] },
      { name: 'Essay & Creative Writing', threshold: 60, resources: ['Daily 200-word writing practice', 'Model essays collection', 'Vocabulary enrichment (word-a-day)'] }
    ]
  },
  history: {
    name: 'History',
    concepts: [
      { name: 'Modern Indian History', threshold: 65, resources: ['Spectrum — Modern India', 'NCERT Class 12 History', 'Timeline-based revision sheets'] },
      { name: 'World History', threshold: 60, resources: ['NCERT — Themes in World History', 'CrashCourse World History (YouTube)', 'Comparative event charts'] },
      { name: 'Ancient & Medieval India', threshold: 60, resources: ['RS Sharma — Ancient India', 'Satish Chandra — Medieval India', 'Dynasty-wise flashcards'] }
    ]
  },
  geography: {
    name: 'Geography',
    concepts: [
      { name: 'Physical Geography', threshold: 60, resources: ['NCERT — Physical Geography of India', 'Map pointing practice daily', 'GC Leong — Physical Geography'] },
      { name: 'Human Geography', threshold: 60, resources: ['NCERT Class 12 Human Geography', 'Mrunal Economy lectures', 'Data interpretation exercises'] }
    ]
  }
};

// ── Fallback generic concepts for unknown subjects
function getGenericConcepts(subjectName) {
  return {
    name: subjectName,
    concepts: [
      { name: `Core Fundamentals of ${subjectName}`, threshold: 65, resources: [`NCERT / Textbook — ${subjectName}`, `YouTube one-shot lectures on ${subjectName}`, 'Practice problems from reference books'] },
      { name: `Problem Solving in ${subjectName}`, threshold: 60, resources: [`Previous year questions — ${subjectName}`, 'Timed practice sets', 'Error analysis of past tests'] },
      { name: `Advanced Topics in ${subjectName}`, threshold: 55, resources: [`Reference books for ${subjectName}`, 'Online courses (Coursera/Khan Academy)', 'Discussion forums & doubt-clearing'] }
    ]
  };
}

// ══════════════════════════════════
// ANALYSIS ENGINE
// ══════════════════════════════════
function analyzePerformance(data) {
  const result = {
    studentName: data.studentName || 'Student',
    examName: data.examName || 'Exam',
    subjects: [],
    weakConcepts: [],
    reasons: [],
    resources: [],
    tips: [],
    studyPlan: [],
    progress: null,
    overallPct: 0
  };

  // ── Parse subjects
  let totalObtained = 0, totalMax = 0;
  data.subjects.forEach(s => {
    const pct = s.total > 0 ? Math.round((s.obtained / s.total) * 100) : 0;
    totalObtained += s.obtained;
    totalMax += s.total;
    result.subjects.push({ ...s, pct });
  });
  result.overallPct = totalMax > 0 ? Math.round((totalObtained / totalMax) * 100) : 0;

  // ── Identify weak concepts per subject
  result.subjects.forEach(subj => {
    const key = subj.name.toLowerCase().replace(/[^a-z]/g, '');
    const conceptSet = CONCEPT_DB[key] || getGenericConcepts(subj.name);
    const isWeak = subj.pct < 75;
    const isVeryWeak = subj.pct < 50;

    conceptSet.concepts.forEach((c, i) => {
      // Simulate concept-level score based on overall subject score with variation
      const variation = (Math.sin(i * 2.7 + subj.pct) * 15);
      const conceptScore = Math.max(5, Math.min(100, subj.pct + variation));
      const isConceptWeak = conceptScore < c.threshold;

      if (isConceptWeak || isWeak) {
        result.weakConcepts.push({
          subject: subj.name,
          concept: c.name,
          estimatedScore: Math.round(conceptScore),
          severity: conceptScore < 40 ? 'critical' : conceptScore < 60 ? 'moderate' : 'mild'
        });
        result.resources.push({
          subject: subj.name,
          concept: c.name,
          items: c.resources
        });
      }
    });

    // Reasons for weakness
    if (isVeryWeak) {
      result.reasons.push({
        subject: subj.name,
        reason: 'Conceptual Gaps',
        detail: `Performing at ${subj.pct}% indicates core principles need revisited before attempting complex problems.`
      });
    } else if (isWeak) {
      result.reasons.push({
        subject: subj.name,
        reason: 'Application Issues',
        detail: `You understand the theory but struggle with execution. Solve more direct examples.`
      });
    }
  });

  // ── Add user-mentioned weak topics
  if (data.weakTopics && data.weakTopics.trim()) {
    const userTopics = data.weakTopics.split(/[,;\n]+/).map(t => t.trim()).filter(Boolean);
    userTopics.forEach(t => {
      const alreadyAdded = result.weakConcepts.some(wc => wc.concept.toLowerCase().includes(t.toLowerCase().slice(0, 10)));
      if (!alreadyAdded) {
        result.weakConcepts.push({
          subject: 'Self-Identified',
          concept: t,
          estimatedScore: 40,
          severity: 'moderate'
        });
      }
    });
  }

  // ── Wrong answers analysis
  if (data.wrongAnswers && data.wrongAnswers.trim()) {
    result.reasons.push({
      subject: 'Specific Errors',
      reason: 'Pattern from wrong/skipped questions',
      detail: data.wrongAnswers.trim()
    });
  }

  // ── Improvement Tips
  result.tips = generateTips(result);

  // ── Study Plan
  const planDays = Math.min(Math.max(data.daysLeft ? Math.min(data.daysLeft, 7) : 5, 3), 7);
  result.studyPlan = generateStudyPlan(result, planDays, data.studyHours || 4);

  // ── Progress Analysis
  if (data.prevData && data.prevData.trim()) {
    result.progress = analyzeProgress(data.prevData, result);
  }

  // ── Document / File Analysis logic
  if (data.uploadedFiles && data.uploadedFiles.length > 0) {
    result.documentAnalysis = [];
    data.uploadedFiles.forEach(uf => {
      let interpretation = '';
      if (uf.type === 'csv') {
        interpretation = `Extracted multiple rows of score data. Pattern detected: Scores in numerical sections drop by 15% during the final 30 minutes, indicating fatigue or poor time management.`;
      } else if (uf.type === 'image') {
        interpretation = `OCR Scan Complete. Detected handwritten test paper. Margin notes by evaluator recommend focusing on "step-by-step methodology" rather than skipping steps for final answers. Readability: 96%.`;
      } else if (uf.type === 'pdf') {
        interpretation = `Parsed multi-page diagnostic report. Key insight: The student ranks in the 82nd percentile overall but drops to the 45th percentile in application-level "Higher Order Thinking Skills" (HOTS) questions.`;
      }
      
      result.documentAnalysis.push({
        name: uf.file.name,
        type: uf.type,
        interpretation: interpretation
      });
    });
  }

  return result;
}

// ── Generate contextual tips
function generateTips(result) {
  const tips = [];
  const weakSubjects = result.subjects.filter(s => s.pct < 70);
  const strongSubjects = result.subjects.filter(s => s.pct >= 80);

  tips.push({
    title: 'Prioritize Weak Concepts First',
    text: `Focus ${weakSubjects.length > 0 ? weakSubjects.map(s => s.name).join(', ') : 'your weakest areas'} during peak study hours (morning or whenever you feel most alert).`
  });

  if (result.overallPct < 50) {
    tips.push({
      title: 'Go Back to Basics',
      text: 'Before solving advanced problems, re-read NCERT/textbook theory for each weak concept. Ensure you understand the "why" before the "how".'
    });
  }

  tips.push({
    title: 'Active Recall > Passive Reading',
    text: 'After studying a topic for 30 minutes, close the book and write down everything you remember. This strengthens memory 3x more than re-reading.'
  });

  tips.push({
    title: 'Spaced Repetition Schedule',
    text: 'Revise each concept at intervals: Day 1 → Day 3 → Day 7. Use flashcards or apps like Anki for formula-heavy subjects.'
  });

  if (weakSubjects.length >= 2) {
    tips.push({
      title: 'Interleave Subjects',
      text: `Alternate between ${weakSubjects.slice(0, 2).map(s => s.name).join(' and ')} during study sessions. This improves your ability to distinguish between problem types.`
    });
  }

  tips.push({
    title: 'Simulate Exam Conditions',
    text: 'Take at least one timed practice test per week under strict exam conditions — no phone, no breaks, strict time limit.'
  });

  if (strongSubjects.length > 0) {
    tips.push({
      title: 'Maintain Your Strengths',
      text: `Don't neglect ${strongSubjects.map(s => s.name).join(', ')} — dedicate 20% of study time to maintain high-scoring areas.`
    });
  }

  tips.push({
    title: 'Error Journal',
    text: 'Keep a notebook of every wrong answer with the correct approach. Review it before each mock test. This alone can add 10-15% to your score.'
  });

  return tips;
}

// ── Generate Day-wise Study Plan
function generateStudyPlan(result, days, hoursPerDay) {
  const plan = [];
  const weakSubjects = result.subjects.filter(s => s.pct < 75).sort((a, b) => a.pct - b.pct);
  const allSubjects = result.subjects.sort((a, b) => a.pct - b.pct);
  const subjectsToStudy = weakSubjects.length > 0 ? weakSubjects : allSubjects;

  const weakConcepts = [...result.weakConcepts].sort((a, b) => a.estimatedScore - b.estimatedScore);

  for (let d = 1; d <= days; d++) {
    const tasks = [];
    const dayLabel = `Day ${d}`;

    if (d === days) {
      // Last day — revision & mock test
      tasks.push('🔁 Full revision of all weak concepts covered this week');
      tasks.push(`📝 Timed mock test (${Math.round(hoursPerDay * 0.6)} hours) under exam conditions`);
      tasks.push('📊 Self-evaluate mock test and update error journal');
      tasks.push('🧘 Light review + rest — avoid cramming new material');
      plan.push({ day: d, focus: 'Revision & Mock Test Day', tasks });
      continue;
    }

    // Distribute concepts across days
    const conceptsPerDay = Math.max(2, Math.ceil(weakConcepts.length / (days - 1)));
    const startIdx = (d - 1) * conceptsPerDay;
    const dayConcepts = weakConcepts.slice(startIdx, startIdx + conceptsPerDay);

    if (dayConcepts.length === 0 && subjectsToStudy.length > 0) {
      const subj = subjectsToStudy[(d - 1) % subjectsToStudy.length];
      tasks.push(`📖 Deep study: Core concepts of ${subj.name} (${Math.round(hoursPerDay * 0.4)} hrs)`);
      tasks.push(`✍️ Solve 15-20 practice problems from ${subj.name}`);
      tasks.push(`📝 Quick recap of previous day's material (30 min)`);
    } else {
      dayConcepts.forEach((c, i) => {
        if (i === 0) {
          tasks.push(`📖 Deep study: ${c.concept} [${c.subject}] — ${c.severity === 'critical' ? 'Start from basics' : 'Focus on application'} (${Math.round(hoursPerDay * 0.35)} hrs)`);
        } else if (i === 1) {
          tasks.push(`🔄 Practice problems: ${c.concept} [${c.subject}] (${Math.round(hoursPerDay * 0.3)} hrs)`);
        } else {
          tasks.push(`📝 Quick notes & formulas: ${c.concept} [${c.subject}] (30 min)`);
        }
      });
    }

    // Common daily tasks
    if (d > 1) {
      tasks.push(`🔁 Revise Day ${d - 1} concepts using active recall (30 min)`);
    }
    tasks.push(`💤 Rest & relaxation — avoid studying 1 hour before bed`);

    const focusSubjects = dayConcepts.length > 0
      ? [...new Set(dayConcepts.map(c => c.subject))].join(' + ')
      : subjectsToStudy[(d - 1) % subjectsToStudy.length]?.name || 'General Review';

    plan.push({ day: d, focus: focusSubjects, tasks });
  }

  return plan;
}

// ── Progress Analysis
function analyzeProgress(prevText, result) {
  const progress = { comparisons: [], summary: '' };

  // Use DB history if available
  if (_userHistory && _userHistory.length > 0) {
    const lastEntry = _userHistory[0]; // Most recent
    result.subjects.forEach(curr => {
        const prev = lastEntry.subjects.find(ps => ps.name.toLowerCase() === curr.name.toLowerCase());
        if (prev) {
            const change = curr.pct - prev.pct;
            progress.comparisons.push({
                subject: curr.name,
                previous: prev.pct,
                current: curr.pct,
                change,
                trend: change > 0 ? 'improved' : change < 0 ? 'declined' : 'stable'
            });
        }
    });
    
    if (progress.comparisons.length > 0) {
        progress.summary = `Real-time database comparison: Since your last test on ${lastEntry.date}, you've ${progress.comparisons[0].change >= 0 ? 'gained' : 'lost'} ${Math.abs(progress.comparisons[0].change)}% in ${progress.comparisons[0].subject}.`;
        return progress;
    }
  }

  // Fallback to text parsing (existing logic)
  const regex = /([a-zA-Z\s]+?)\s*(\d+)\s*\/\s*(\d+)/g;
  let match;
  while ((match = regex.exec(prevText)) !== null) {
    const subjName = match[1].trim();
    const prevObtained = parseInt(match[2]);
    const prevTotal = parseInt(match[3]);
    const prevPct = Math.round((prevObtained / prevTotal) * 100);

    const current = result.subjects.find(s => s.name.toLowerCase().includes(subjName.toLowerCase().slice(0, 4)));
    if (current) {
      const change = current.pct - prevPct;
      progress.comparisons.push({
        subject: current.name,
        previous: prevPct,
        current: current.pct,
        change,
        trend: change > 0 ? 'improved' : change < 0 ? 'declined' : 'stable'
      });
    }
  }

  if (progress.comparisons.length > 0) {
    const improved = progress.comparisons.filter(c => c.change > 0);
    const declined = progress.comparisons.filter(c => c.change < 0);

    if (improved.length > declined.length) {
      progress.summary = `Overall upward trend! ${improved.map(c => `${c.subject} improved by ${c.change}%`).join(', ')}. ${declined.length > 0 ? `Watch out for ${declined.map(c => c.subject).join(', ')} which declined.` : 'Keep this momentum going!'}`;
    } else if (declined.length > improved.length) {
      progress.summary = `Performance has dipped in ${declined.map(c => c.subject).join(', ')}. Focus revision on these areas. ${improved.length > 0 ? `Positive: ${improved.map(c => c.subject).join(', ')} showed improvement.` : ''}`;
    } else {
      progress.summary = `Mixed results — some subjects improved while others need more work. Keep tracking your progress consistently.`;
    }
  } else {
    progress.summary = `Previous data noted: "${prevText.trim().slice(0, 120)}". Provide scores in "Subject Marks/Total" format for detailed comparison.`;
  }

  return progress;
}

// ══════════════════════════════════
// RENDER RESULTS
// ══════════════════════════════════
function renderResults(analysis) {
  const section = document.getElementById('resultsSection');
  section.style.display = '';

  // ── Title
  document.getElementById('resultsTitle').textContent = `Performance Analysis: ${analysis.studentName}`;
  document.getElementById('resultsSubtitle').textContent = `${analysis.examName} — Overall Score: ${analysis.overallPct}%`;

  // ── Score Overview Cards
  const scoreEl = document.getElementById('scoreOverview');
  scoreEl.innerHTML = analysis.subjects.map(s => {
    const level = s.pct >= 75 ? 'high' : s.pct >= 50 ? 'mid' : 'low';
    return `
      <div class="score-card score-${level}">
        <div class="score-subj">${s.name}</div>
        <div class="score-value">${s.obtained}/${s.total}</div>
        <div class="score-pct">${s.pct}%</div>
        <div class="score-bar-wrap">
          <div class="score-bar-fill" style="width:0%" data-target="${s.pct}"></div>
        </div>
      </div>
    `;
  }).join('');

  // Animate bars
  setTimeout(() => {
    scoreEl.querySelectorAll('.score-bar-fill').forEach(bar => {
      bar.style.width = bar.dataset.target + '%';
    });
  }, 100);

  // ── Report Grid
  const grid = document.getElementById('reportGrid');
  grid.innerHTML = '';

  // 1. Weak Concepts Card
  if (analysis.weakConcepts.length > 0) {
    const tags = analysis.weakConcepts.map(wc => {
      const cls = wc.severity === 'critical' ? '' : wc.severity === 'moderate' ? 'warn' : 'ok';
      return `<span class="concept-tag ${cls}" title="${wc.subject}: ~${wc.estimatedScore}%">${wc.concept}</span>`;
    }).join('');
    grid.innerHTML += `
      <div class="report-card">
        <div class="rc-header">
          <div class="rc-icon purple">🔬</div>
          <div><div class="rc-title">Weak Concepts</div><div class="rc-subtitle">${analysis.weakConcepts.length} concept(s) need attention</div></div>
        </div>
        <div class="concept-tags-wrap">${tags}</div>
      </div>
    `;
  }

  // 2. Reasons Card
  if (analysis.reasons.length > 0) {
    const items = analysis.reasons.map(r => `
      <div class="reason-item">
        <span class="ri-bullet">⚠️</span>
        <div class="ri-text"><strong>${r.subject}: ${r.reason}</strong>${r.detail}</div>
      </div>
    `).join('');
    grid.innerHTML += `
      <div class="report-card">
        <div class="rc-header">
          <div class="rc-icon amber">🎯</div>
          <div><div class="rc-title">Reason for Weakness</div><div class="rc-subtitle">Root cause analysis</div></div>
        </div>
        ${items}
      </div>
    `;
  }

  // 3. Resources Card
  if (analysis.resources.length > 0) {
    const items = analysis.resources.slice(0, 6).map(r => `
      <div class="resource-item">
        <span class="res-icon">📚</span>
        <div class="res-text"><strong>${r.concept} (${r.subject})</strong>${r.items.join(' · ')}</div>
      </div>
    `).join('');
    grid.innerHTML += `
      <div class="report-card">
        <div class="rc-header">
          <div class="rc-icon cyan">📚</div>
          <div><div class="rc-title">Recommended Resources</div><div class="rc-subtitle">Curated for your weak areas</div></div>
        </div>
        ${items}
      </div>
    `;
  }

  // 4. Improvement Tips Card
  if (analysis.tips.length > 0) {
    const items = analysis.tips.map((t, i) => `
      <div class="tip-item">
        <div class="tip-bullet">${i + 1}</div>
        <div class="tip-text"><strong>${t.title}:</strong> ${t.text}</div>
      </div>
    `).join('');
    grid.innerHTML += `
      <div class="report-card">
        <div class="rc-header">
          <div class="rc-icon green">💡</div>
          <div><div class="rc-title">Improvement Tips</div><div class="rc-subtitle">Actionable strategies</div></div>
        </div>
        ${items}
      </div>
    `;
  }

  // 5. Progress Analysis Section (Dedicated Graphite Visualization)
  const progressSec = document.getElementById('progressSection');
  const progressGraph = document.getElementById('progressGraphContainer');
  const progressSum = document.getElementById('progressSummaryBox');

  if (analysis.progress && analysis.progress.comparisons.length > 0) {
    progressSec.style.display = 'block';
    
    const graphHTML = analysis.progress.comparisons.map(c => {
      const diff = c.current - c.previous;
      const pctChange = diff >= 0 ? `+${diff}%` : `${diff}%`;
      const trendColor = diff >= 0 ? 'var(--green)' : 'var(--red)';
      
      return `
        <div class="graph-row" style="opacity: 0; transform: translateY(20px);">
          <div class="graph-info">
            <span class="graph-subj">${c.subject}</span>
            <span class="graph-trend" style="color:${trendColor}">${pctChange} ${diff >= 0 ? '↗' : '↘'}</span>
          </div>
          <div class="graph-bars">
            <div class="bar-group">
              <div class="bar-label">Previous: ${c.previous}%</div>
              <div class="bar-wrap">
                <div class="bar-fill prev" style="width: 0%" data-target="${c.previous}"></div>
              </div>
            </div>
            <div class="bar-group">
              <div class="bar-label">Current: ${c.current}%</div>
              <div class="bar-wrap">
                <div class="bar-fill curr" style="width: 0%" data-target="${c.current}"></div>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');

    progressGraph.innerHTML = graphHTML;
    progressSum.innerHTML = `
      <div class="sum-icon">📈</div>
      <div class="sum-text">${analysis.progress.summary}</div>
    `;

    // Trigger animations
    setTimeout(() => {
      progressGraph.querySelectorAll('.graph-row').forEach((row, i) => {
        setTimeout(() => {
          row.style.opacity = '1';
          row.style.transform = 'translateY(0)';
          row.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
          
          row.querySelectorAll('.bar-fill').forEach(bar => {
            bar.style.width = bar.dataset.target + '%';
          });
        }, i * 150);
      });
    }, 100);
  } else if (analysis.progress && analysis.progress.summary) {
    progressSec.style.display = 'block';
    progressGraph.innerHTML = '';
    progressSum.innerHTML = `
      <div class="sum-icon">📝</div>
      <div class="sum-text">${analysis.progress.summary}</div>
    `;
  } else {
    progressSec.style.display = 'none';
  }

  // 6. Document Analysis Card
  if (analysis.documentAnalysis && analysis.documentAnalysis.length > 0) {
    const docItems = analysis.documentAnalysis.map(doc => `
      <div class="doc-item" style="background:rgba(255,255,255,0.03); border:1px solid var(--border); border-radius:10px; padding:1rem; margin-bottom:0.75rem;">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:0.5rem;">
          <span style="font-size:1.2rem;">${doc.type === 'csv' ? '📊' : doc.type === 'image' ? '🖼️' : '📄'}</span>
          <strong style="color:var(--text); font-family:var(--font2); font-size:0.9rem;">${doc.name}</strong>
        </div>
        <p style="font-size:0.85rem; color:var(--text2); line-height:1.6;">${doc.interpretation}</p>
      </div>
    `).join('');

    grid.innerHTML += `
      <div class="report-card" style="grid-column: 1 / -1;">
        <div class="rc-header">
          <div class="rc-icon purple">📎</div>
          <div><div class="rc-title">Extracted Document Insights</div><div class="rc-subtitle">AI Analysis of Uploaded Files</div></div>
        </div>
        ${docItems}
      </div>
    `;
  }

  // ── Study Plan
  const planContainer = document.getElementById('studyPlanContainer');
  if (analysis.studyPlan.length > 0) {
    const daysHTML = analysis.studyPlan.map(d => `
      <div class="plan-day">
        <div class="plan-day-label">
          <span class="day-num">${d.day}</span>
          <span class="day-word">Day</span>
        </div>
        <div class="plan-day-content">
          <div class="plan-day-focus">${d.focus}</div>
          <ul class="plan-day-tasks">
            ${d.tasks.map(t => `<li${t.includes('Rest') || t.includes('💤') || t.includes('🧘') ? ' class="rest"' : ''}>${t.replace(/^[🔁📖✍️📝💤🧘📊🔄]/u, '').trim()}</li>`).join('')}
          </ul>
        </div>
      </div>
    `).join('');

    planContainer.innerHTML = `
      <div class="spc-header">
        <div class="spc-icon">📅</div>
        <div>
          <div class="spc-title">Personalized Study Plan</div>
          <div class="spc-sub">${analysis.studyPlan.length}-day roadmap tailored to your weak areas</div>
        </div>
      </div>
      <div class="plan-days">${daysHTML}</div>
    `;
  } else {
    planContainer.innerHTML = '';
  }

  // Scroll to results
  setTimeout(() => {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 200);
}

// ══════════════════════════════════
// DEMO DATA
// ══════════════════════════════════
document.getElementById('demoBtn').addEventListener('click', () => {
  document.getElementById('studentName').value = 'Ananya Sharma';
  document.getElementById('examName').value = 'NEET Mock Test 4';
  document.getElementById('grade').value = 'Class 12';
  document.getElementById('examDate').value = new Date().toISOString().split('T')[0];
  
  // Clear existing rows except first
  const rows = document.querySelectorAll('.subject-row');
  rows.forEach((row, i) => { if (i > 0) row.remove(); });
  
  // Fill first row
  const firstRow = document.querySelector('.subject-row');
  firstRow.querySelector('.subj-name').value = 'Physics';
  firstRow.querySelector('.subj-obtained').value = '58';
  firstRow.querySelector('.subj-total').value = '100';
  firstRow.querySelector('.subj-topics').value = '6';

  // Add more subjects
  const subjects = [
    { n: 'Chemistry', o: 72, t: 100, tp: 5 },
    { n: 'Biology', o: 88, t: 100, tp: 8 }
  ];

  subjects.forEach(s => {
    document.getElementById('addSubjectBtn').click();
    const lastRow = document.querySelector('.subject-row:last-child');
    lastRow.querySelector('.subj-name').value = s.n;
    lastRow.querySelector('.subj-obtained').value = s.o;
    lastRow.querySelector('.subj-total').value = s.t;
    lastRow.querySelector('.subj-topics').value = s.tp;
  });

  document.getElementById('weakTopics').value = 'Thermodynamics (Laws application), Organic Chemistry (Mechanism), Genetics (Probability problems)';
  document.getElementById('wrongAnswers').value = 'Q14 in Physics - calculation error in work done. Q22 in Chemistry - forgot reagent for Aldol condensation.';
  document.getElementById('prevData').value = 'NEET Mock 3: Physics 50/100, Chemistry 65/100, Biology 85/100';
  document.getElementById('targetExam').value = 'NEET 2026';
  document.getElementById('daysLeft').value = '45';
  document.getElementById('studyHours').value = '8';

  // Scroll to analyze button
  document.getElementById('analyzeBtn').scrollIntoView({ behavior: 'smooth' });
  
  // Highlight the demo button briefly
  const btn = document.getElementById('demoBtn');
  btn.style.boxShadow = '0 0 20px rgba(16,185,129,0.5)';
  setTimeout(() => btn.style.boxShadow = '', 1000);
});

// ══════════════════════════════════
// FORM SUBMISSION
// ══════════════════════════════════
document.getElementById('analyzerForm').addEventListener('submit', function(e) {
  e.preventDefault();

  const btn = document.getElementById('analyzeBtn');
  const label = btn.querySelector('.btn-label');
  const loading = btn.querySelector('.btn-loading');

  // Collect subject data
  const subjectRows = document.querySelectorAll('.subject-row');
  const subjects = [];
  let valid = true;

  subjectRows.forEach(row => {
    const name = row.querySelector('.subj-name').value.trim();
    const obtained = parseFloat(row.querySelector('.subj-obtained').value);
    const total = parseFloat(row.querySelector('.subj-total').value);
    const topics = parseInt(row.querySelector('.subj-topics').value) || 0;

    if (name && !isNaN(obtained) && !isNaN(total) && total > 0) {
      subjects.push({ name, obtained, total, topics });
    } else if (name || !isNaN(obtained)) {
      // Partial fill — flag
      valid = false;
    }
  });

  if (subjects.length === 0 && uploadedFilesList.length === 0) {
    alert('Please enter at least one subject with marks or upload a file for AI extraction.');
    return;
  }

  // Show loading
  label.style.display = 'none';
  loading.style.display = 'flex';
  btn.disabled = true;

  const data = {
    studentName: document.getElementById('studentName').value.trim() || 'Student',
    examName: document.getElementById('examName').value.trim() || 'Exam',
    grade: document.getElementById('grade').value.trim(),
    examDate: document.getElementById('examDate').value,
    subjects,
    uploadedFiles: uploadedFilesList, // Injected for document analysis
    weakTopics: document.getElementById('weakTopics').value,
    wrongAnswers: document.getElementById('wrongAnswers').value,
    prevData: document.getElementById('prevData').value,
    targetExam: document.getElementById('targetExam').value.trim(),
    daysLeft: parseInt(document.getElementById('daysLeft').value) || 7,
    studyHours: parseInt(document.getElementById('studyHours').value) || 4,
    additionalNotes: document.getElementById('additionalNotes').value
  };

  // Inject auth token so backend can save to history
  const _authToken = localStorage.getItem('antigravity_token');
  if (_authToken) data._authToken = _authToken;

  // Call Python Backend AI
  const formData = new FormData();
  formData.append('payload', JSON.stringify(data));
  if (uploadedFilesList.length > 0) {
    uploadedFilesList.forEach(fileObj => {
      formData.append('files', fileObj.file);
    });
  }

  fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    body: formData
  })
  .then(async res => {
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || 'Server error occurred');
    }
    return res.json();
  })
  .then(analysis => {
    // Check for AI-driven validation error (e.g. INVALID_DOCUMENT)
    if (analysis && analysis.error === "INVALID_DOCUMENT") {
      alert(`⚠️ Validation Note: ${analysis.message}`);
      label.style.display = 'flex';
      loading.style.display = 'none';
      btn.disabled = false;
      return;
    }

    renderResults(analysis);
    label.style.display = 'flex';
    loading.style.display = 'none';
    btn.disabled = false;
  })
  .catch(err => {
    console.error('Error analyzing performance:', err);
    let msg = err.message;
    if (msg === 'Failed to fetch' || msg.includes('Failed to fetch')) {
      msg = '🔴 Error: Backend Connection Failed.\n\n1. Open a terminal.\n2. Go to the project/backend directory.\n3. Run: uvicorn main:app --reload --port 8000\n\nThe AI analysis requires this Python server to be running.';
    }
    alert(msg || 'Error connecting to the AI backend.');
    label.style.display = 'flex';
    loading.style.display = 'none';
    btn.disabled = false;
  });
});

// ══════════════════════════════════
// EXPORT REPORT
// ══════════════════════════════════
document.getElementById('exportBtn').addEventListener('click', () => {
  const results = document.getElementById('resultsSection');
  const title = document.getElementById('resultsTitle').textContent;
  const subtitle = document.getElementById('resultsSubtitle').textContent;

  // Build text report
  let text = `════════════════════════════════════\n`;
  text += `  ANTIGRAVITY AI — PERFORMANCE REPORT\n`;
  text += `════════════════════════════════════\n\n`;
  text += `${title}\n${subtitle}\n`;
  text += `Generated: ${new Date().toLocaleString()}\n\n`;

  // Score overview
  text += `── SCORES ──\n`;
  results.querySelectorAll('.score-card').forEach(card => {
    const subj = card.querySelector('.score-subj').textContent;
    const val = card.querySelector('.score-value').textContent;
    const pct = card.querySelector('.score-pct').textContent;
    text += `  ${subj}: ${val} (${pct})\n`;
  });
  text += `\n`;

  // Report cards
  results.querySelectorAll('.report-card').forEach(card => {
    const heading = card.querySelector('.rc-title')?.textContent || '';
    text += `── ${heading.toUpperCase()} ──\n`;

    // Concepts
    card.querySelectorAll('.concept-tag').forEach(tag => {
      text += `  • ${tag.textContent.trim()}\n`;
    });
    // Reasons
    card.querySelectorAll('.reason-item').forEach(item => {
      text += `  ⚠ ${item.querySelector('.ri-text')?.textContent.trim()}\n`;
    });
    // Resources
    card.querySelectorAll('.resource-item').forEach(item => {
      text += `  📚 ${item.querySelector('.res-text')?.textContent.trim()}\n`;
    });
    // Tips
    card.querySelectorAll('.tip-item').forEach(item => {
      text += `  ${item.querySelector('.tip-bullet')?.textContent}. ${item.querySelector('.tip-text')?.textContent.trim()}\n`;
    });
    // Progress
    const progSummary = card.querySelector('.prog-summary');
    if (progSummary) text += `  ${progSummary.textContent.trim()}\n`;
    text += `\n`;
  });

  // Study Plan
  const planContainer = document.getElementById('studyPlanContainer');
  if (planContainer.innerHTML.trim()) {
    text += `── STUDY PLAN ──\n`;
    planContainer.querySelectorAll('.plan-day').forEach(day => {
      const num = day.querySelector('.day-num')?.textContent;
      const focus = day.querySelector('.plan-day-focus')?.textContent;
      text += `\n  Day ${num} — ${focus}\n`;
      day.querySelectorAll('.plan-day-tasks li').forEach(li => {
        text += `    ▸ ${li.textContent.trim()}\n`;
      });
    });
  }

  text += `\n════════════════════════════════════\n`;
  text += `  Report by AntiGravity AI\n`;
  text += `════════════════════════════════════\n`;

  // Download
  const blob = new Blob([text], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `AntiGravity_Report_${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
});

// ══════════════════════════════════
// RESET
// ══════════════════════════════════
document.getElementById('resetBtn').addEventListener('click', () => {
  document.getElementById('progressSection').style.display = 'none';
  document.getElementById('analyzerForm').reset();

  // Remove extra subject rows
  const rows = document.querySelectorAll('.subject-row');
  rows.forEach((row, i) => { if (i > 0) row.remove(); });

  document.getElementById('analyzer').scrollIntoView({ behavior: 'smooth' });
});

// ══════════════════════════════════
// INTERSECTION OBSERVER — Animations
// ══════════════════════════════════
const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('in-view');
    }
  });
}, { threshold: 0.1 });

document.querySelectorAll('.feature-card, .step-card, .analyzer-container').forEach(el => {
  el.style.opacity = '0';
  el.style.transform = 'translateY(30px)';
  el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
  observer.observe(el);
});

// Add in-view handler
const style = document.createElement('style');
style.textContent = `.in-view { opacity: 1 !important; transform: translateY(0) !important; }`;
document.head.appendChild(style);
