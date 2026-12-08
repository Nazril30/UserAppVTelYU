const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];

const firebaseConfig = {
  apiKey: "AIzaSyBGM19XQWBU3QLQD8hOE2AFJxYg5AdaRNI",
  authDomain: "vtelyu-3207b.firebaseapp.com",
  databaseURL: "https://vtelyu-3207b-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "vtelyu-3207b",
  storageBucket: "vtelyu-3207b.firebasestorage.app",
  messagingSenderId: "10248841919",
  appId: "1:10248841919:web:9acf435571a836eea2b40a",
  measurementId: "G-1KKRKTJE28"
};

const ADMIN_EMAILS = ["admin@fit.com"];

const userApp = firebase.apps.find(a => a.name === "UserApp") || firebase.initializeApp(firebaseConfig, "UserApp");
const auth = userApp.auth();
const db = userApp.database();

let authMode = "masuk";

// 1. Navigasi Tab
function show(t) {
  $$('.view').forEach(v => v.hidden = v.id !== 'v-' + t);
  $$('.tabs button[role=tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
  window.scrollTo(0, 0);
}
$$('.tabs button[role=tab]').forEach(b => b.onclick = () => show(b.dataset.tab));
$$('[data-go]').forEach(b => b.onclick = () => show(b.dataset.go));

// 2. Dialog Informasi (Petunjuk RVM & Tukar Poin)
function openInfo(title, desc, steps = []) {
  $('#info-title').textContent = title;
  $('#info-desc').textContent = desc;
  const list = $('#info-steps');
  list.innerHTML = '';
  if (steps.length > 0) {
    list.hidden = false;
    steps.forEach(s => {
      const li = document.createElement('li');
      li.textContent = s;
      list.appendChild(li);
    });
  } else {
    list.hidden = true;
  }
  if (!$('#info-dialog').open) $('#info-dialog').showModal();
}

$('#btn-guide').onclick = () => openInfo(
  "Petunjuk RVM",
  "Langkah menyetor botol plastik dan kaleng di unit RVM.",
  [
    "Pastikan botol plastik atau kaleng minuman dalam keadaan kosong.",
    "Pindai kode QR pada layar mesin RVM menggunakan ponsel untuk mengakses akun Anda.",
    "Masukkan botol atau kaleng satu per satu ke lubang sensor RVM.",
    "Periksa penambahan poin pada halaman Beranda setelah selesai."
  ]
);

const showRedeem = () => openInfo(
  "Tukar poin",
  "Penukaran poin akan segera hadir."
);
$('#btn-redeem-card').onclick = showRedeem;
$('#btn-redeem-list').onclick = showRedeem;
$('#info-close').onclick = () => $('#info-dialog').close();
$('#info-dialog').onclick = e => { if (e.target === $('#info-dialog')) $('#info-dialog').close(); };

// 3. Mode Masuk / Daftar
function setMode(mode) {
  authMode = mode;
  $('#auth-error').textContent = '';
  $$('.seg button').forEach(x => x.setAttribute('aria-selected', x.dataset.mode === mode));
  const isDaftar = mode === 'daftar';
  $('#nm').hidden = !isDaftar;
  $('#auth-password').setAttribute('autocomplete', isDaftar ? 'new-password' : 'current-password');
  $('#go').textContent = isDaftar ? 'Buat akun' : 'Masuk';
}
$$('.seg button').forEach(b => b.onclick = () => setMode(b.dataset.mode));

$('#auth').addEventListener('cancel', e => {
  if (!auth.currentUser) e.preventDefault();
});

function getInitials(name) {
  const parts = (name || "User VTelYU").trim().split(/\s+/);
  return parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : (parts[0][0] + parts[1][0]).toUpperCase();
}

function showLoggedOutState(message = "") {
  $('#app-shell').hidden = true;
  $('#auth-form').reset();
  setMode('masuk');
  if (message) $('#auth-error').textContent = message;
  show('home');
  if (!$('#auth').open) $('#auth').showModal();
}

// 4. Listener Autentikasi & Data Pengguna
auth.onAuthStateChanged(user => {
  if (user) {
    if (ADMIN_EMAILS.includes(user.email)) {
      showLoggedOutState("Sesi Admin terdeteksi. Silakan masuk menggunakan akun pengguna.");
      return;
    }

    if ($('#auth').open) $('#auth').close();
    $('#app-shell').hidden = false;

    db.ref('users/' + user.uid).on('value', snap => {
      const data = snap.val() || {};
      const nama = data.name || user.displayName || "User VTelYU";
      const poin = data.points !== undefined ? data.points : 0;

      $('#header-user-name').textContent = nama;
      $('#profile-name').textContent = nama;
      $('#profile-email').textContent = user.email;
      $('#account-avatar').textContent = getInitials(nama);
      $('#display-points').textContent = poin;
    });
  } else {
    showLoggedOutState();
  }
});

// Sinkronisasi realtime kapasitas unit FIT Telkom University
db.ref('devices').on('value', snap => {
  const devices = snap.val();
  if (!devices) return;
  const list = Object.values(devices);
  const fit = list.find(d => (d.locationname || '').toLowerCase().includes('fit')) || list[0];
  if (!fit) return;

  const pPct = Math.max(0, Math.min(100, Math.round(Number(fit.plasticVolume ?? 45))));
  const cPct = Math.max(0, Math.min(100, Math.round(Number(fit.canVolume ?? 20))));
  const isOnline = fit.status === 'online';

  $('#unit-name').textContent = fit.locationname || 'FIT Telkom University';
  $('#unit-dot').className = isOnline ? '' : 'bad';
  $('#unit-status-text').textContent = isOnline ? 'Online' : 'Offline';

  $('#plastic-pct').textContent = pPct + '%';
  $('#plastic-track').style.setProperty('--lv', pPct + '%');

  $('#can-pct').textContent = cPct + '%';
  $('#can-track').style.setProperty('--lv', cPct + '%');

  $('#unit-availability').textContent = (pPct >= 90 || cPct >= 90) ? 'Penuh' : 'Tersedia';
});

// 5. Submit Form Masuk / Daftar
$('#auth-form').onsubmit = async e => {
  e.preventDefault();
  $('#auth-error').textContent = '';

  const name = $('#auth-name').value.trim();
  const email = $('#auth-email').value.trim();
  const password = $('#auth-password').value.trim();

  if (authMode === 'daftar' && !name) {
    $('#auth-error').textContent = "Nama wajib diisi.";
    $('#auth-name').focus();
    return;
  }
  if (!email || !password) {
    $('#auth-error').textContent = "Email dan kata sandi wajib diisi.";
    return;
  }
  if (ADMIN_EMAILS.includes(email)) {
    $('#auth-error').textContent = "Akun operator tidak dapat masuk di aplikasi pengguna.";
    return;
  }

  try {
    if (authMode === 'masuk') {
      await auth.signInWithEmailAndPassword(email, password);
    } else {
      const cred = await auth.createUserWithEmailAndPassword(email, password);
      await db.ref('users/' + cred.user.uid).set({
        name: name,
        email: email,
        points: 0
      });
    }
  } catch (err) {
    $('#auth-error').textContent = authMode === 'masuk'
      ? "Gagal masuk. Periksa kembali email dan kata sandi."
      : "Pendaftaran gagal. Pastikan kata sandi minimal 6 karakter.";
  }
};

// 6. Keluar Akun
$('#logout').onclick = async () => {
  try {
    await auth.signOut();
  } finally {
    showLoggedOutState();
  }
};