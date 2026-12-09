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
    "Masukkan botol plastik atau kaleng satu per satu ke lubang sensor RVM.",
    "Tunggu 15 detik setelah sampah terakhir dimasukkan hingga layar mesin memunculkan 4-digit kode klaim.",
    "Ketik 4-digit kode tersebut pada kotak Klaim Poin di halaman Beranda untuk menambah saldo poin Anda."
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

function formatHistoryDate(ts) {
  if (!ts) return "Baru saja";
  const d = new Date(Number(ts));
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const day = String(d.getDate()).padStart(2, "0");
  const mon = months[d.getMonth()];
  const yr = d.getFullYear();
  const hr = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${day} ${mon} ${yr} · ${hr}.${min} WIB`;
}

function renderUserHistory(historyObj) {
  const latestEl = $('#latest-deposit-list');
  const fullEl = $('#full-history-list');

  if (!historyObj || Object.keys(historyObj).length === 0) {
    latestEl.innerHTML = '<li><div class="b"><b>Belum ada setoran</b><small>Masukkan kode 4-digit setelah menyetor sampah di RVM.</small></div></li>';
    fullEl.innerHTML = '<li><div class="b"><b>Belum ada riwayat setoran</b><small>Riwayat transaksi klaim poin Anda akan tampil di sini.</small></div></li>';
    return;
  }

  const items = Object.values(historyObj).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  const buildItemHTML = (item) => {
    const parts = [];
    if (item.plastic > 0) parts.push(`${item.plastic} botol plastik`);
    if (item.can > 0) parts.push(`${item.can} kaleng`);
    const detail = parts.length > 0 ? parts.join(', ') : 'Setoran sampah RVM';
    const unitLabel = item.mac === 'B8BB118461D8' ? 'FIT Telkom University' : (item.locationname || 'Unit RVM VTelYU');

    return `
      <li>
        <div class="b">
          <b>${unitLabel}</b>
          <small class="mono">${formatHistoryDate(item.timestamp)}</small>
          <small>${detail}</small>
        </div>
        <span class="pt">+${item.points || 0}</span>
      </li>
    `;
  };

  latestEl.innerHTML = buildItemHTML(items[0]);
  fullEl.innerHTML = items.map(buildItemHTML).join('');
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

      renderUserHistory(data.history);
    });
  } else {
    showLoggedOutState();
  }
});

// Sinkronisasi realtime kapasitas unit FIT Telkom University & Notifikasi
db.ref('devices').on('value', snap => {
  const devices = snap.val();
  if (!devices) return;
  const list = Object.values(devices);
  const fit = devices['B8BB118461D8'] || list.find(d => (d.locationname || '').toLowerCase().includes('fit')) || list[0];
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

  // Perbarui tab Notifikasi berdasarkan kapasitas unit realtime
  const notifEl = $('#notif-list');
  const notifRows = [];
  list.forEach(dev => {
    const name = dev.locationname || 'Unit RVM';
    const pv = Math.round(Number(dev.plasticVolume ?? 0));
    const cv = Math.round(Number(dev.canVolume ?? 0));
    if (pv >= 90 || cv >= 90) {
      notifRows.push(`<li><span class="d bad"></span><div><b>RVM ${name} penuh</b><p>Kapasitas plastik ${pv}%, kaleng ${cv}%. Silakan gunakan unit lain.</p></div><time>Aktif</time></li>`);
    } else {
      notifRows.push(`<li><span class="d"></span><div><b>RVM ${name} siap digunakan</b><p>Kapasitas plastik ${pv}%, kaleng ${cv}%.</p></div><time>Aktif</time></li>`);
    }
  });
  if (notifRows.length > 0) notifEl.innerHTML = notifRows.join('');
});

// 5. Klaim Token 4-Digit dari Mesin RVM
const claimForm = $('#claim-form');
const inputClaimToken = $('#input-claim-token');
const btnSubmitClaim = $('#btn-submit-claim');
const claimFeedback = $('#claim-feedback');

claimForm.onsubmit = async e => {
  e.preventDefault();
  const user = auth.currentUser;
  if (!user) return;

  const token = inputClaimToken.value.trim();
  claimFeedback.className = 'claim-feedback';

  if (!/^\d{4}$/.test(token)) {
    claimFeedback.classList.add('bad');
    claimFeedback.textContent = "Masukkan 4 digit angka kode klaim yang valid.";
    inputClaimToken.focus();
    return;
  }

  btnSubmitClaim.disabled = true;
  claimFeedback.textContent = "Memverifikasi kode...";

  try {
    const txnRef = db.ref(`transactions/${token}`);
    const snap = await txnRef.once('value');

    if (!snap.exists()) {
      throw new Error("Kode tidak ditemukan. Periksa angka pada layar mesin RVM.");
    }

    const txn = snap.val();

    if (txn.status !== "PENDING_CLAIM") {
      throw new Error("Kode ini sudah pernah diklaim.");
    }

    // Validasi masa berlaku 3 menit (180.000 ms)
    if (txn.created_at && (Date.now() - Number(txn.created_at) > 180000)) {
      await txnRef.update({ status: "EXPIRED" });
      throw new Error("Kode sudah kedaluwarsa (melebihi 3 menit).");
    }

    // 1. Tandai transaksi selesai diklaim
    await txnRef.update({
      status: "COMPLETED",
      claimed_by: user.uid,
      claimed_at: firebase.database.ServerValue.TIMESTAMP
    });

    // 2. Tambahkan poin secara aman ke akun user
    await db.ref(`users/${user.uid}/points`).transaction(currentPts => {
      return (currentPts || 0) + (Number(txn.points) || 0);
    });

    // 3. Simpan riwayat transaksi ke akun user
    await db.ref(`users/${user.uid}/history`).push({
      token: token,
      mac: txn.mac || "B8BB118461D8",
      plastic: Number(txn.plastic) || 0,
      can: Number(txn.can) || 0,
      points: Number(txn.points) || 0,
      timestamp: firebase.database.ServerValue.TIMESTAMP
    });

    claimFeedback.classList.add('ok');
    claimFeedback.textContent = `Berhasil! +${txn.points} poin ditambahkan ke akun Anda.`;
    inputClaimToken.value = "";
  } catch (err) {
    claimFeedback.classList.add('bad');
    claimFeedback.textContent = err.message || "Gagal memproses kode klaim.";
  } finally {
    btnSubmitClaim.disabled = false;
  }
};

// 6. Submit Form Masuk / Daftar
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

// 7. Keluar Akun
$('#logout').onclick = async () => {
  try {
    await auth.signOut();
  } finally {
    showLoggedOutState();
  }
};