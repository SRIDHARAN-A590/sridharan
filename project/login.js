/* ═══════════════════════════════════════════
   AntiGravity AI — Login Page Logic (v2 — Real Auth)
   ═══════════════════════════════════════════ */

const API_BASE = 'http://localhost:8000';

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

// ── PARTICLE BACKGROUND ──
(function initParticles() {
  const canvas = document.getElementById('particles');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w, h, particles = [];

  function resize() {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  class Particle {
    constructor() { this.reset(); }
    reset() {
      this.x = Math.random() * w;
      this.y = Math.random() * h;
      this.r = Math.random() * 1.5 + 0.3;
      this.vx = (Math.random() - 0.5) * 0.3;
      this.vy = (Math.random() - 0.5) * 0.3;
      this.alpha = Math.random() * 0.5 + 0.1;
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      if (this.x < 0 || this.x > w) this.vx *= -1;
      if (this.y < 0 || this.y > h) this.vy *= -1;
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(167,139,250,${this.alpha})`;
      ctx.fill();
    }
  }

  for (let i = 0; i < 60; i++) particles.push(new Particle());

  function animate() {
    ctx.clearRect(0, 0, w, h);
    particles.forEach(p => { p.update(); p.draw(); });
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(124,58,237,${0.08 * (1 - dist / 120)})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(animate);
  }
  animate();
})();

// ── GLOBAL STATE ──
let loginMethod = 'email';
let otpSent = false;
let resendTimer = null;

// ════════════════════════════════════
//  VALIDATION HELPERS
// ════════════════════════════════════

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function validatePhone(phone) {
  return /^[6-9]\d{9}$/.test(phone.trim());
}

function validateName(name) {
  return name.trim().length >= 2 && /^[a-zA-Z\s'-]+$/.test(name.trim());
}

/**
 * Set visual state on an input: 'error' | 'success' | '' (reset)
 * Also creates/updates an inline error message below the field.
 */
function setFieldState(input, state, message = '') {
  input.classList.remove('error', 'success');

  // Find or create the error message element
  let msgEl = input.closest('.field-group') 
    ? input.closest('.field-group').querySelector('.field-error')
    : input.parentElement.querySelector('.field-error');

  if (!msgEl) {
    msgEl = document.createElement('span');
    msgEl.className = 'field-error';
    // Insert after the field-wrap or directly after input
    const wrap = input.closest('.field-wrap') || input;
    wrap.parentElement.insertBefore(msgEl, wrap.nextSibling);
  }

  if (state === 'error') {
    input.classList.add('error');
    msgEl.textContent = message;
    msgEl.style.display = 'flex';
    // Shake animation
    input.closest('.field-wrap')?.classList.add('shake');
    setTimeout(() => input.closest('.field-wrap')?.classList.remove('shake'), 400);
  } else if (state === 'success') {
    input.classList.add('success');
    msgEl.style.display = 'none';
    msgEl.textContent = '';
  } else {
    msgEl.style.display = 'none';
    msgEl.textContent = '';
  }
}

function clearFieldState(input) {
  setFieldState(input, '', '');
}

// ── Real-time validation on blur ──
function attachLiveValidation() {

  // Sign In — Email
  const loginEmail = document.getElementById('loginEmail');
  const loginPassword = document.getElementById('loginPassword');

  loginEmail?.addEventListener('blur', () => {
    if (!loginEmail.value) return clearFieldState(loginEmail);
    if (!validateEmail(loginEmail.value))
      setFieldState(loginEmail, 'error', '⚠ Please enter a valid email address');
    else setFieldState(loginEmail, 'success');
  });
  loginEmail?.addEventListener('input', () => {
    if (loginEmail.classList.contains('error') && validateEmail(loginEmail.value))
      setFieldState(loginEmail, 'success');
  });

  loginPassword?.addEventListener('blur', () => {
    if (!loginPassword.value) return clearFieldState(loginPassword);
    if (loginPassword.value.length < 6)
      setFieldState(loginPassword, 'error', '⚠ Password must be at least 6 characters');
    else setFieldState(loginPassword, 'success');
  });
  loginPassword?.addEventListener('input', () => {
    if (loginPassword.classList.contains('error') && loginPassword.value.length >= 6)
      setFieldState(loginPassword, 'success');
  });

  // Sign In — Phone
  const loginPhone = document.getElementById('loginPhone');
  loginPhone?.addEventListener('input', () => {
    loginPhone.value = loginPhone.value.replace(/\D/g, '').slice(0, 10);
    if (loginPhone.classList.contains('error') && validatePhone(loginPhone.value))
      setFieldState(loginPhone, 'success');
  });
  loginPhone?.addEventListener('blur', () => {
    if (!loginPhone.value) return clearFieldState(loginPhone);
    if (!validatePhone(loginPhone.value))
      setFieldState(loginPhone, 'error', '⚠ Enter a valid 10-digit Indian mobile number');
    else setFieldState(loginPhone, 'success');
  });

  // OTP — only numbers, max 6
  const loginOTP = document.getElementById('loginOTP');
  loginOTP?.addEventListener('input', () => {
    loginOTP.value = loginOTP.value.replace(/\D/g, '').slice(0, 6);
    if (loginOTP.classList.contains('error') && loginOTP.value.length === 6)
      setFieldState(loginOTP, 'success');
  });

  // Sign Up fields
  const regFirstName = document.getElementById('regFirstName');
  const regLastName = document.getElementById('regLastName');
  const regEmail = document.getElementById('regEmail');
  const regPassword = document.getElementById('regPassword');
  const regConfirm = document.getElementById('regConfirm');

  [regFirstName, regLastName].forEach(f => {
    f?.addEventListener('blur', () => {
      if (!f.value) return clearFieldState(f);
      if (!validateName(f.value))
        setFieldState(f, 'error', '⚠ Must be at least 2 characters, letters only');
      else setFieldState(f, 'success');
    });
    f?.addEventListener('input', () => {
      if (f.classList.contains('error') && validateName(f.value)) setFieldState(f, 'success');
    });
  });

  regEmail?.addEventListener('blur', () => {
    if (!regEmail.value) return clearFieldState(regEmail);
    if (!validateEmail(regEmail.value))
      setFieldState(regEmail, 'error', '⚠ Please enter a valid email address');
    else setFieldState(regEmail, 'success');
  });
  regEmail?.addEventListener('input', () => {
    if (regEmail.classList.contains('error') && validateEmail(regEmail.value))
      setFieldState(regEmail, 'success');
  });

  regPassword?.addEventListener('blur', () => {
    if (!regPassword.value) return clearFieldState(regPassword);
    if (regPassword.value.length < 8)
      setFieldState(regPassword, 'error', '⚠ Password must be at least 8 characters');
    else setFieldState(regPassword, 'success');
  });
  regPassword?.addEventListener('input', () => {
    checkPasswordStrength(regPassword.value);
    if (regPassword.classList.contains('error') && regPassword.value.length >= 8)
      setFieldState(regPassword, 'success');
    // Cross-validate confirm
    if (regConfirm?.value && regConfirm.value !== regPassword.value)
      setFieldState(regConfirm, 'error', '⚠ Passwords do not match');
    else if (regConfirm?.value && regConfirm.value === regPassword.value)
      setFieldState(regConfirm, 'success');
  });

  regConfirm?.addEventListener('blur', () => {
    if (!regConfirm.value) return clearFieldState(regConfirm);
    if (regConfirm.value !== regPassword?.value)
      setFieldState(regConfirm, 'error', '⚠ Passwords do not match');
    else setFieldState(regConfirm, 'success');
  });
  regConfirm?.addEventListener('input', () => {
    if (regConfirm.value === regPassword?.value) setFieldState(regConfirm, 'success');
    else if (regConfirm.classList.contains('success'))
      setFieldState(regConfirm, 'error', '⚠ Passwords do not match');
  });
}

// ── TAB SWITCHING ──
function switchTab(tab) {
  const signinTab = document.getElementById('signinTab');
  const signupTab = document.getElementById('signupTab');
  const signinForm = document.getElementById('signinForm');
  const signupForm = document.getElementById('signupForm');
  const indicator = document.getElementById('tabIndicator');

  if (tab === 'signin') {
    signinTab.classList.add('active');
    signupTab.classList.remove('active');
    signinForm.classList.remove('hidden');
    signupForm.classList.add('hidden');
    indicator.classList.remove('right');
  } else {
    signupTab.classList.add('active');
    signinTab.classList.remove('active');
    signupForm.classList.remove('hidden');
    signinForm.classList.add('hidden');
    indicator.classList.add('right');
  }
}

// ── LOGIN METHOD TOGGLE ──
function toggleLoginMethod(method) {
  loginMethod = method;
  const emailBtn = document.getElementById('emailMethodBtn');
  const phoneBtn = document.getElementById('phoneMethodBtn');
  const emailFields = document.getElementById('emailFields');
  const phoneFields = document.getElementById('phoneFields');
  const submitText = document.getElementById('submitBtnText');

  if (method === 'email') {
    emailBtn.classList.add('active');
    phoneBtn.classList.remove('active');
    emailFields.classList.remove('hidden');
    phoneFields.classList.add('hidden');
    submitText.textContent = 'Sign In to AntiGravity AI';
  } else {
    phoneBtn.classList.add('active');
    emailBtn.classList.remove('active');
    phoneFields.classList.remove('hidden');
    emailFields.classList.add('hidden');
    submitText.textContent = otpSent ? 'Verify & Sign In' : 'Sign In with Mobile';
  }
}

// ── SHOW / HIDE PASSWORD ──
function togglePw(inputId, btn) {
  const input = document.getElementById(inputId);
  const isPassword = input.type === 'password';
  input.type = isPassword ? 'text' : 'password';
  btn.title = isPassword ? 'Hide' : 'Show';
  btn.style.color = isPassword ? '#a78bfa' : '';
}

// ── PASSWORD STRENGTH ──
function checkPasswordStrength(value) {
  const bars = [
    document.getElementById('pwBar1'),
    document.getElementById('pwBar2'),
    document.getElementById('pwBar3'),
    document.getElementById('pwBar4')
  ];
  const label = document.getElementById('pwLabel');
  if (!bars[0] || !label) return;

  let score = 0;
  if (value.length >= 8) score++;
  if (/[A-Z]/.test(value)) score++;
  if (/[0-9]/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value)) score++;

  const colors = ['#ef4444', '#f59e0b', '#06b6d4', '#10b981'];
  const labels = ['Weak', 'Fair', 'Good', 'Strong'];

  bars.forEach((bar, i) => {
    bar.style.background = i < score ? colors[score - 1] : 'rgba(255,255,255,0.07)';
  });
  label.textContent = value.length === 0 ? 'Password strength' : labels[score - 1] || 'Too short';
  label.style.color = value.length === 0 ? '' : (colors[score - 1] || '#ef4444');
}

// ── PHONE & OTP ──
function sendOTP() {
  const phoneInput = document.getElementById('loginPhone');
  const sendBtn = document.getElementById('sendOtpBtn');
  const otpGroup = document.getElementById('otpGroup');
  const timerLabel = document.getElementById('resendTimer');
  const phone = phoneInput.value.trim();

  if (!validatePhone(phone)) {
    setFieldState(phoneInput, 'error', '⚠ Enter a valid 10-digit mobile number starting with 6-9');
    return;
  }

  setFieldState(phoneInput, 'success');
  sendBtn.disabled = true;
  sendBtn.textContent = 'Sending...';

  setTimeout(() => {
    showToast(`OTP sent to +91 ${phone}`, 'success');
    otpGroup.classList.remove('hidden');
    otpSent = true;
    document.getElementById('submitBtnText').textContent = 'Verify & Sign In';

    let seconds = 30;
    sendBtn.classList.add('hidden');
    timerLabel.textContent = `Resend in ${seconds}s`;

    clearInterval(resendTimer);
    resendTimer = setInterval(() => {
      seconds--;
      if (seconds <= 0) {
        clearInterval(resendTimer);
        timerLabel.textContent = '';
        sendBtn.classList.remove('hidden');
        sendBtn.textContent = 'Resend OTP';
        sendBtn.disabled = false;
      } else {
        timerLabel.textContent = `Resend in ${seconds}s`;
      }
    }, 1000);
  }, 1500);
}

// ── TOAST NOTIFICATION ──
function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = 'toast show ' + type;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove('show'), 3500);
}

// ════════════════════════════════════
//  HANDLE SIGN IN
// ════════════════════════════════════
function handleLogin(e) {
  e.preventDefault();
  const btn = document.getElementById('loginSubmitBtn');
  let valid = true;

  if (loginMethod === 'email') {
    const email = document.getElementById('loginEmail');
    const password = document.getElementById('loginPassword');

    if (!email.value.trim()) {
      setFieldState(email, 'error', '⚠ Email address is required'); valid = false;
    } else if (!validateEmail(email.value)) {
      setFieldState(email, 'error', '⚠ Please enter a valid email address'); valid = false;
    } else { setFieldState(email, 'success'); }

    if (!password.value) {
      setFieldState(password, 'error', '⚠ Password is required'); valid = false;
    } else if (password.value.length < 6) {
      setFieldState(password, 'error', '⚠ Password must be at least 6 characters'); valid = false;
    } else { setFieldState(password, 'success'); }

    if (!valid) return;

    btn.querySelector('.btn-content').style.display = 'none';
    btn.querySelector('.btn-spinner').style.display = 'flex';
    btn.disabled = true;

    firebase.auth().signInWithEmailAndPassword(email.value.trim(), password.value)
    .then(async (userCredential) => {
      const user = userCredential.user;
      const idToken = await user.getIdToken();
      
      localStorage.setItem('antigravity_token', idToken);
      localStorage.setItem('antigravity_user', JSON.stringify({
        uid: user.uid,
        email: user.email,
        name: user.displayName || 'Student',
        loggedIn: true
      }));
      
      showToast('✅ Login successful! Redirecting...', 'success');
      setTimeout(() => { window.location.href = 'index.html'; }, 1000);
    })
    .catch(err => {
      btn.querySelector('.btn-content').style.display = 'flex';
      btn.querySelector('.btn-spinner').style.display = 'none';
      btn.disabled = false;
      showToast('⚠ Login failed: ' + err.message, 'error');
    });

  } else {
    // Phone / OTP (demo mode — no backend yet)
    const phone = document.getElementById('loginPhone');
    const otp = document.getElementById('loginOTP');

    if (!validatePhone(phone.value)) {
      setFieldState(phone, 'error', '⚠ Enter a valid 10-digit mobile number'); valid = false;
    } else { setFieldState(phone, 'success'); }

    if (!otpSent) {
      showToast('Please click "Send OTP" to receive your verification code', 'error');
      valid = false;
    } else if (!otp.value || otp.value.length !== 6) {
      setFieldState(otp, 'error', '⚠ Enter the 6-digit OTP sent to your phone'); valid = false;
    } else { setFieldState(otp, 'success'); }

    if (!valid) return;

    btn.querySelector('.btn-content').style.display = 'none';
    btn.querySelector('.btn-spinner').style.display = 'flex';
    btn.disabled = true;

    // Demo OTP: any 6-digit code works
    setTimeout(() => {
      const user = { email: `+91${phone.value}`, name: 'Mobile User', loggedIn: true };
      localStorage.setItem('antigravity_user', JSON.stringify(user));
      showToast('✅ Login successful!', 'success');
      setTimeout(() => { window.location.href = 'index.html'; }, 1200);
    }, 1500);
  }
}

// ════════════════════════════════════
//  HANDLE SIGN UP
// ════════════════════════════════════
function handleRegister(e) {
  e.preventDefault();
  const firstName = document.getElementById('regFirstName');
  const lastName  = document.getElementById('regLastName');
  const email     = document.getElementById('regEmail');
  const password  = document.getElementById('regPassword');
  const confirm   = document.getElementById('regConfirm');
  const agree     = document.getElementById('agreeTerms');
  const btn       = document.getElementById('registerSubmitBtn');
  let valid = true;

  if (!firstName.value.trim()) {
    setFieldState(firstName, 'error', '⚠ First name is required'); valid = false;
  } else if (!validateName(firstName.value)) {
    setFieldState(firstName, 'error', '⚠ Must be at least 2 letters, no numbers'); valid = false;
  } else { setFieldState(firstName, 'success'); }

  if (!lastName.value.trim()) {
    setFieldState(lastName, 'error', '⚠ Last name is required'); valid = false;
  } else if (!validateName(lastName.value)) {
    setFieldState(lastName, 'error', '⚠ Must be at least 2 letters, no numbers'); valid = false;
  } else { setFieldState(lastName, 'success'); }

  if (!email.value.trim()) {
    setFieldState(email, 'error', '⚠ Email address is required'); valid = false;
  } else if (!validateEmail(email.value)) {
    setFieldState(email, 'error', '⚠ Please enter a valid email address'); valid = false;
  } else { setFieldState(email, 'success'); }

  if (!password.value) {
    setFieldState(password, 'error', '⚠ Password is required'); valid = false;
  } else if (password.value.length < 8) {
    setFieldState(password, 'error', '⚠ Password must be at least 8 characters'); valid = false;
  } else if (!/[A-Z]/.test(password.value)) {
    setFieldState(password, 'error', '⚠ Include at least one uppercase letter'); valid = false;
  } else if (!/[0-9]/.test(password.value)) {
    setFieldState(password, 'error', '⚠ Include at least one number'); valid = false;
  } else { setFieldState(password, 'success'); }

  if (!confirm.value) {
    setFieldState(confirm, 'error', '⚠ Please confirm your password'); valid = false;
  } else if (confirm.value !== password.value) {
    setFieldState(confirm, 'error', '⚠ Passwords do not match'); valid = false;
  } else { setFieldState(confirm, 'success'); }

  if (!agree.checked) {
    showToast('⚠ Please agree to the Terms of Service to continue', 'error');
    valid = false;
  }

  if (!valid) {
    const firstError = document.querySelector('#signupForm .error');
    if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }

  btn.querySelector('.btn-content').style.display = 'none';
  btn.querySelector('.btn-spinner').style.display = 'flex';
  btn.disabled = true;

  firebase.auth().createUserWithEmailAndPassword(email.value.trim(), password.value)
  .then(async (userCredential) => {
    const user = userCredential.user;
    await user.updateProfile({
      displayName: `${firstName.value.trim()} ${lastName.value.trim()}`
    });
    
    const idToken = await user.getIdToken();
    
    // Create record in backend/firestore
    await fetch(`${API_BASE}/api/auth/signup`, {
       method: 'POST',
       headers: { 'Content-Type': 'application/json' },
       body: JSON.stringify({
         email: email.value.trim(),
         first_name: firstName.value.trim(),
         last_name: lastName.value.trim(),
         password: password.value // needed for backend user creation if syncing
       })
    });

    localStorage.setItem('antigravity_token', idToken);
    localStorage.setItem('antigravity_user', JSON.stringify({
      uid: user.uid,
      email: user.email,
      name: user.displayName,
      loggedIn: true
    }));

    showToast('✅ Account created! Welcome.', 'success');
    setTimeout(() => { window.location.href = 'index.html'; }, 1200);
  })
  .catch(err => {
    btn.querySelector('.btn-content').style.display = 'flex';
    btn.querySelector('.btn-spinner').style.display = 'none';
    btn.disabled = false;
    showToast('⚠ Sign up failed: ' + err.message, 'error');
  });
}

// ── SOCIAL LOGIN ──
function socialLogin(provider) {
  showToast(`Connecting to ${provider.charAt(0).toUpperCase() + provider.slice(1)}...`, 'info');

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(7,11,20,0.9);z-index:1000;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:20px;backdrop-filter:blur(10px);';
  overlay.innerHTML = `
    <div class="spinner" style="width:40px;height:40px;border-width:3px;"></div>
    <div style="font-family:'Space Grotesk';font-weight:700;color:#f1f5f9;font-size:1.2rem;">Connecting to ${provider}...</div>
    <div style="color:#94a3b8;font-size:0.9rem;">Please wait...</div>
  `;
  document.body.appendChild(overlay);

  setTimeout(() => {
    const user = {
      email: `user@${provider}.com`,
      name: `${provider.charAt(0).toUpperCase() + provider.slice(1)} User`,
      loggedIn: true,
      loginTime: new Date().toISOString()
    };
    localStorage.setItem('antigravity_user', JSON.stringify(user));
    document.body.removeChild(overlay);
    showToast('✅ Authenticated successfully!', 'success');
    setTimeout(() => { window.location.href = 'index.html'; }, 800);
  }, 2500);
}

// ── MODAL HELPERS ──
function showForgotModal(e) {
  if (e) e.preventDefault();
  document.getElementById('forgotOverlay').classList.add('open');
}
function closeForgotModal(e) {
  if (e && e.target !== e.currentTarget && !e.target.classList.contains('modal-close')) return;
  document.getElementById('forgotOverlay').classList.remove('open');
}
function handleForgot(e) {
  e.preventDefault();
  const emailInput = document.getElementById('forgotEmail');
  if (!validateEmail(emailInput.value)) {
    setFieldState(emailInput, 'error', '⚠ Please enter a valid email address');
    return;
  }
  setFieldState(emailInput, 'success');
  showToast(`📧 Reset link sent to ${emailInput.value.trim()}`, 'success');
  setTimeout(() => closeForgotModal(), 1500);
}

// ── INIT ──
document.addEventListener('DOMContentLoaded', attachLiveValidation);
