// ============================================================
// Sổ Ao - script.js
// Mọi chức năng của website nằm trong file này. Các trang trong
// thư mục html/ và index.html đều dùng chung file này.
//
// Thứ tự trong file:
//   1. Cài đặt chung, hàm tiện ích
//   2. Tài khoản, dữ liệu, đồng bộ với Firebase, giao diện sáng/tối
//   3. Danh sách cố định (menu, loài nuôi, loại nhật ký, chi phí, giá)
//   4. Nội dung Cẩm nang kỹ thuật
//   5. Thành phần nhỏ dùng chung (tiêu đề trang, ô thống kê, biểu đồ)
//   6. Nguồn giá và nguồn cảnh báo tự động (đọc file JSON)
//   7. Các hàm vẽ từng trang (renderHome, renderPond, renderLog...)
//   8. Xử lý bấm nút (actions), chuyển trang (goTo), vẽ lại và khởi động
// ============================================================

// ===== 1. CÀI ĐẶT CHUNG, HÀM TIỆN ÍCH =====

// ROOT: đường dẫn về thư mục gốc ("../" khi trang nằm trong thư mục html/).
// FILES: trang nào nằm ở file riêng. THIS_PAGE: trang đang mở (data-page ở thẻ <body>).
const ROOT = document.body.dataset.root || '';

const FILES = document.body.dataset.single ? {} : { pond: 'ao-nuoi', log: 'nhat-ky', cost: 'chi-phi', price: 'gia', login: 'dang-nhap' };

const THIS_PAGE = document.body.dataset.page || 'home';

// Cấu hình Firebase: dán các giá trị trong firebaseConfig của dự án vào đây.
// Cách lấy: xem mục "Kết nối Firebase" trong README.md. Còn để trống thì chưa đăng nhập được.
// Các giá trị này không phải mật khẩu; dữ liệu được bảo vệ bằng luật trong firestore.rules.
const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCt6-JKXk_K_MJPf8mZbqyZLenl6R0ZMJw',
    authDomain: 'so-ao-63443.firebaseapp.com',
    projectId: 'so-ao-63443',
    appId: '1:675522213684:web:c76af9697b020876a65761'
};

const FIREBASE_VERSION = '12.9.0';

const firebaseReady = () => !!(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId);

// Rút gọn document.querySelector.
const $ = s => document.querySelector(s);

// Làm sạch chữ trước khi chèn vào HTML (tránh lỗi hiển thị và chèn mã độc).
const escapeHtml = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Định dạng số kiểu Việt Nam: 1234567 -> 1.234.567 (số tiền, làm tròn).
const formatNumber = n => new Intl.NumberFormat('vi-VN').format(Math.round(n));

// Định dạng số đo, giữ tối đa 2 chữ số thập phân: 6.5 -> 6,5.
const formatValue = n => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(+n);

// Đọc số gõ theo kiểu Việt Nam: "1.500" là 1500, "6,5" hoặc "6.5" là 6,5.
// Trả về { v: số } hoặc { error: lỗi }, ô trống thì {}. Nơi gọi thêm tên ô vào trước câu báo lỗi.
function parseNumber(text) {
    const s = String(text).trim();
    if (s === '')
        return {};
    // Dấu chấm chia từng nhóm 3 số là dấu phân cách hàng nghìn.
    if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(s))
        return { v: +s.replace(/\./g, '').replace(',', '.') };
    // "1,500" có thể là 1500 hoặc 1,5: hỏi lại chứ không đoán.
    if (/^[1-9]\d{0,2},\d{3}$/.test(s))
        return { error: `ghi "${s}" dễ nhầm, hãy gõ ${s.replace(',', '')} hoặc ${s.replace(/0+$/, '').replace(/,$/, '')}` };
    if (!/^(\d+[.,]?\d*|[.,]\d+)$/.test(s))
        return { error: 'phải là số, ví dụ 6,5' };
    return { v: +s.replace(',', '.') };
}

// Đọc số tiền: "1500000" hoặc "1.500.000". Trả về NaN nếu không phải số tiền.
const parseMoney = text => /^(\d+|\d{1,3}([., ]\d{3})+)$/.test(text.trim()) ? +text.replace(/\D/g, '') : NaN;

// Câu báo khi ô số tiền trống hoặc gõ sai.
const moneyError = text => text.trim() ? 'Số tiền phải là số, ví dụ 1.500.000' : 'Nhập số tiền';

// Số để điền sẵn vào ô nhập khi sửa: 6.5 -> "6,5".
const inputValue = n => String(n ?? '').replace('.', ',');

// Đổi ngày thành chuỗi năm-tháng-ngày theo giờ của máy (giờ Việt Nam).
const dateString = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Ngày hôm nay, dạng 2026-10-06.
const todayString = () => dateString(new Date());

// Giờ hiện tại, dạng 07:30.
const nowTime = () => new Date().toTimeString().slice(0, 5);

// Đổi 2026-10-06 thành 06/10/2026.
const formatDate = s => String(s || '').split('-').reverse().join('/');

// Số ngày giữa hai ngày dạng năm-tháng-ngày.
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

// "Hôm nay", "Hôm qua" hoặc ngày/tháng/năm.
const dayLabel = s => {
    const d = daysBetween(s, todayString());
    return d == 0 ? 'Hôm nay' : d == 1 ? 'Hôm qua' : formatDate(s);
};

// Bỏ dấu tiếng Việt để đặt tên file: "Độ mặn Ao 1" -> "do-man-ao-1".
const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Hiện thông báo nhỏ ở cuối màn hình.
function showToast(m) {
    document.querySelectorAll('.toast').forEach(x => x.remove());
    const box = document.createElement('div');
    box.className = 'toast';
    box.setAttribute('role', 'status');
    box.textContent = m;
    document.body.append(box);
    setTimeout(() => box.remove(), 2600);
}

// ===== 2. TÀI KHOẢN, DỮ LIỆU, GIAO DIỆN SÁNG/TỐI =====

// Dữ liệu trống của một tài khoản mới. prices (giá nhập tay) và watch (mức báo giá) là của bản
// cũ, không còn hiện trên trang nhưng vẫn giữ để không mất dữ liệu đã lưu của người dùng.
const emptyData = () => ({ ponds: [], logs: [], costs: [], prices: [], watch: {}, alerts: [], tips: [] });

// Dữ liệu chính nằm trên Firebase (Firestore). Trong trình duyệt có thêm một bản tạm để trang
// hiện ngay và vẫn ghi được khi mất mạng; có mạng lại thì phần chưa gửi được tự gửi lên.
//
// Bản tạm trong localStorage:
//   soao4        { cur: mã tài khoản đang đăng nhập, out: true nếu vừa bấm Đăng xuất }
//   soao4:<mã>   { name, email, d (dữ liệu), dirty (các mục chưa gửi lên), synced (lần tải về gần nhất) }
// Trong d còn có lastPond (ao đang chọn ở Nhật ký), lastType (loại nhật ký chọn lần trước),
// logMode (kiểu ghi: 'quick' ghi nhanh, 'single' ghi từng mục); ba mục này chỉ nhớ trên máy.
// Vụ nuôi: mỗi ao có crops = [{ id, name, start, end, sp, stock }], end rỗng là vụ đang nuôi;
// ao.crop là mã vụ đang nuôi (0 là ao đang nghỉ). Mỗi nhật ký, khoản chi có crop là mã vụ của nó.
//
// Trên Firestore:
//   users/<mã>                     { ponds, prices, tips, alerts, watch }
//   users/<mã>/months/<năm-tháng>  { logs, costs } của tháng đó (tách theo tháng để không quá lớn)
// Mỗi danh sách là một bảng { mã mục: nội dung }, nên hai máy ghi hai mục khác nhau không đè lên nhau.
const ACCOUNT_LISTS = ['ponds', 'prices', 'tips', 'alerts'];

const MONTH_LISTS = ['logs', 'costs'];

// Đọc một mục trong localStorage, lỗi hoặc không có thì trả về đối tượng rỗng.
function readLocal(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || {};
    }
    catch (e) {
        return {};
    }
}

// Ghi một mục vào localStorage. Trả về true nếu ghi được.
function writeLocal(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    }
    catch (e) {
        return false;
    }
}

// uid: mã tài khoản đang đăng nhập ('' là chưa đăng nhập). account: thông tin và dữ liệu của tài khoản.
// savedItems: các mục ở lần lưu gần nhất, để biết mục nào vừa thay đổi.
let uid = '';

let account = null;

let savedItems = {};

// Tài khoản đang đăng nhập (null nếu chưa đăng nhập).
const currentUser = () => account;

// Bổ sung phần còn thiếu của dữ liệu. Dữ liệu ghi trước khi có chức năng vụ nuôi được
// gom hết vào "Vụ 1" của ao đó.
function normalizeData(old) {
    const d = Object.assign(emptyData(), old || {});
    d.ponds.forEach(p => {
        const records = [...d.logs, ...d.costs].filter(r => r.pond == p.id);
        if (!Array.isArray(p.crops) || !p.crops.length) {
            const dates = records.map(r => r.date).concat(p.stock || [], todayString()).sort();
            p.crops = [{ id: p.id, name: 'Vụ 1', start: dates[0], end: '', sp: p.sp, stock: p.stock || '' }];
        }
        const open = p.crops.find(c => !c.end);
        p.crop = open ? open.id : 0;
        records.forEach(r => {
            if (!p.crops.some(c => c.id == r.crop))
                r.crop = p.crops[0].id;
        });
    });
    return d;
}

// Đổi một mục thành chuỗi với các khóa xếp theo thứ tự, để so sánh được hai bản với nhau.
const itemText = v => JSON.stringify(v, (k, x) => x && typeof x == 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(i => [i, x[i]])) : x);

// Tách dữ liệu thành từng mục riêng: { 'ponds/<mã>': nội dung, 'logs/<năm-tháng>/<mã>': nội dung... }.
function toItems(d) {
    const items = {};
    ACCOUNT_LISTS.forEach(k => d[k].forEach(x => items[`${k}/${x.id}`] = itemText(x)));
    MONTH_LISTS.forEach(k => d[k].forEach(x => items[`${k}/${String(x.date).slice(0, 7)}/${x.id}`] = itemText(x)));
    Object.keys(d.watch).forEach(n => items['watch/' + n] = itemText(d.watch[n]));
    return items;
}

// Ngược lại với toItems. Bỏ nhật ký, khoản chi của ao đã xóa trên máy khác.
function fromItems(items) {
    const d = emptyData();
    Object.keys(items).forEach(key => {
        const [list] = key.split('/');
        if (list == 'watch')
            d.watch[key.slice(6)] = JSON.parse(items[key]);
        else if (d[list])
            d[list].push(JSON.parse(items[key]));
    });
    [...ACCOUNT_LISTS, ...MONTH_LISTS].forEach(k => d[k].sort((a, b) => a.id - b.id));
    MONTH_LISTS.forEach(k => d[k] = d[k].filter(x => d.ponds.some(p => p.id == x.pond)));
    return d;
}

// Mở bản tạm của một tài khoản. info: { name, email } mới nhất lấy từ Firebase (nếu có).
function useAccount(id, info) {
    account = Object.assign({ name: '', email: '', dirty: [], synced: 0 }, readLocal('soao4:' + id), info);
    account.d = normalizeData(account.d);
    uid = id;
    savedItems = toItems(account.d);
}

const saveAccount = () => writeLocal('soao4:' + uid, account);

if (firebaseReady() && readLocal('soao4').cur)
    useAccount(readLocal('soao4').cur);

// Lưu dữ liệu: ghi bản tạm vào trình duyệt ngay, đánh dấu mục vừa đổi rồi hẹn gửi lên Firebase.
// Trả về true nếu ghi được vào trình duyệt.
const saveStore = () => {
    const items = toItems(account.d);
    const dirty = new Set(account.dirty);
    Object.keys({ ...savedItems, ...items }).forEach(k => {
        if (items[k] !== savedItems[k])
            dirty.add(k);
    });
    account.dirty = [...dirty];
    savedItems = items;
    const ok = saveAccount();
    if (!ok)
        showToast('Không lưu được, bộ nhớ trình duyệt có thể đã đầy');
    showSync();
    if (dirty.size)
        syncSoon();
    return ok;
};

// Lấy dữ liệu ao, nhật ký, chi phí, giá của tài khoản đang đăng nhập.
const getData = () => account.d;

// ----- KẾT NỐI FIREBASE -----

let firebase = null;

// Đang đăng nhập hoặc đăng ký bằng khung nhập (để watchUser không xử lý trùng).
let authBusy = false;

// Tải thư viện Firebase và mở kết nối (chỉ làm một lần).
function connectFirebase() {
    if (!firebase) {
        firebase = openFirebase();
        // Lỗi (thường do mất mạng) thì lần gọi sau thử lại.
        firebase.catch(() => {
            firebase = null;
        });
    }
    return firebase;
}

async function openFirebase() {
    if (!firebaseReady())
        throw { code: 'no-config' };
    const load = name => import(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-${name}.js`);
    const [appLib, authLib, dbLib] = await Promise.all(['app', 'auth', 'firestore-lite'].map(load));
    const app = appLib.initializeApp(FIREBASE_CONFIG);
    const auth = authLib.initializeAuth(app, { persistence: [authLib.indexedDBLocalPersistence, authLib.browserLocalPersistence] });
    auth.languageCode = 'vi';
    authLib.onAuthStateChanged(auth, user => watchUser(user, auth, authLib));
    return { auth, db: dbLib.getFirestore(app), authLib, dbLib };
}

// Tên và email của tài khoản Firebase.
const userInfo = user => ({ name: user.displayName || user.email.split('@')[0], email: user.email });

// Firebase báo trạng thái đăng nhập (lúc mở trang, hoặc khi phiên đăng nhập thay đổi).
function watchUser(user, auth, authLib) {
    if (authBusy)
        return;
    if (user && readLocal('soao4').out) {
        // Đã bấm Đăng xuất lúc mất mạng: giờ mới báo được cho Firebase.
        authLib.signOut(auth);
    }
    else if (user && user.uid != uid) {
        openAccount(user);
        renderPage();
        sync();
    }
    else if (!user && uid) {
        closeAccount();
        showToast('Phiên đăng nhập đã hết, hãy đăng nhập lại');
        renderPage();
    }
}

function openAccount(user) {
    useAccount(user.uid, userInfo(user));
    writeLocal('soao4', { cur: uid });
    saveAccount();
    showSync();
}

// Thoát tài khoản trên máy này. Phần chưa gửi lên thì vẫn giữ lại, lần sau đăng nhập sẽ gửi tiếp.
function closeAccount() {
    if (!account.dirty.length) {
        try {
            localStorage.removeItem('soao4:' + uid);
        }
        catch (e) { }
    }
    uid = '';
    account = null;
    savedItems = {};
    syncError = '';
    writeLocal('soao4', { cur: '', out: true });
    showSync();
}

// Đổi mã lỗi của Firebase thành câu tiếng Việt.
function firebaseError(e) {
    const code = String(e && e.code || '');
    const list = {
        'no-config': 'Website chưa kết nối Firebase. Người quản lý xem mục "Kết nối Firebase" trong README.',
        'auth/email-already-in-use': 'Email này đã có tài khoản, hãy đăng nhập',
        'auth/invalid-email': 'Email chưa đúng',
        'auth/missing-email': 'Nhập email',
        'auth/weak-password': 'Mật khẩu cần ít nhất 6 ký tự',
        'auth/invalid-credential': 'Sai email hoặc mật khẩu',
        'auth/wrong-password': 'Sai email hoặc mật khẩu',
        'auth/user-not-found': 'Sai email hoặc mật khẩu',
        'auth/user-disabled': 'Tài khoản này đã bị khóa',
        'auth/too-many-requests': 'Thử quá nhiều lần, hãy chờ vài phút rồi thử lại',
        'auth/operation-not-allowed': 'Firebase chưa bật đăng nhập bằng Email/Password (xem README)',
        'auth/configuration-not-found': 'Firebase chưa bật phần Authentication (xem README)',
        'permission-denied': 'Firebase từ chối truy cập dữ liệu. Kiểm tra đã tạo Firestore và dán luật trong firestore.rules (xem README).',
        'not-found': 'Chưa tạo cơ sở dữ liệu Firestore (xem README)',
        'resource-exhausted': 'Firebase đã hết lượt miễn phí hôm nay, mai sẽ tự gửi tiếp',
        'unauthenticated': 'Phiên đăng nhập đã hết, hãy đăng xuất rồi đăng nhập lại'
    };
    if (list[code])
        return list[code];
    if (code.startsWith('auth/api-key-not-valid') || code == 'auth/invalid-api-key')
        return 'apiKey trong FIREBASE_CONFIG chưa đúng (xem README)';
    if (!code || code == 'timeout' || code == 'unavailable' || code == 'unknown' || code == 'auth/network-request-failed')
        return 'Không kết nối được, hãy kiểm tra mạng rồi thử lại';
    return 'Có lỗi từ Firebase: ' + code;
}

// ----- ĐỒNG BỘ -----

// Khoảng cách tối thiểu giữa hai lần tự tải dữ liệu về (mili giây), để không tốn lượt đọc của Firebase.
const PULL_EVERY = 60000;

let syncing = null;

let syncAgain = false;

let syncTimer = 0;

let syncError = '';

// Chờ tối đa 20 giây, mạng yếu quá thì coi như lỗi để thử lại sau.
const withTimeout = work => Promise.race([work, new Promise((ok, fail) => setTimeout(() => fail({ code: 'timeout' }), 20000))]);

function syncSoon() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(sync, 600);
}

// Đồng bộ: gửi phần mới ghi lên, rồi tải phần ghi từ máy khác về. Mỗi lúc chỉ chạy một lượt.
// pullNow = true thì tải về ngay, không chờ đủ PULL_EVERY.
function sync(pullNow) {
    if (syncing) {
        syncAgain = true;
        return syncing;
    }
    syncing = runSync(pullNow === true).finally(() => {
        syncing = null;
        showSync();
        if (syncAgain) {
            syncAgain = false;
            if (!syncError)
                syncSoon();
        }
        // Gửi chưa được thì 30 giây sau tự thử lại.
        if (syncError && account && account.dirty.length) {
            clearTimeout(syncTimer);
            syncTimer = setTimeout(sync, 30000);
        }
    });
    showSync();
    return syncing;
}

async function runSync(pullNow) {
    const id = uid;
    if (!id || leaving)
        return;
    const firstTime = !account.synced;
    const oldError = syncError;
    try {
        const fb = await withTimeout(connectFirebase());
        await fb.auth.authStateReady();
        if (uid != id)
            return;
        if (!fb.auth.currentUser || fb.auth.currentUser.uid != id)
            throw { code: 'unauthenticated' };
        await pushChanges(fb, id);
        if (uid == id && (pullNow || Date.now() - account.synced > PULL_EVERY))
            await pullChanges(fb, id);
        syncError = '';
    }
    catch (e) {
        console.warn('Đồng bộ:', e);
        if (uid == id)
            syncError = firebaseError(e);
    }
    // Đang ở màn hình chờ tải dữ liệu lần đầu thì vẽ lại để hiện lỗi.
    if (firstTime && uid == id && !account.synced && syncError != oldError)
        renderPage();
}

// Gửi các mục trong account.dirty lên Firestore. Mục không còn trong dữ liệu là mục đã xóa.
async function pushChanges(fb, id) {
    const keys = account.dirty;
    if (!keys.length)
        return;
    const { doc, writeBatch, deleteField, FieldPath } = fb.dbLib;
    const sent = savedItems;
    const docs = {};
    keys.forEach(key => {
        const [list, ...rest] = key.split('/');
        const month = MONTH_LISTS.includes(list) ? rest.shift() : '';
        const name = rest.join('/');
        const target = docs[month] = docs[month] || { data: {}, fields: [] };
        target.data[list] = target.data[list] || {};
        target.data[list][name] = sent[key] === undefined ? deleteField() : JSON.parse(sent[key]);
        target.fields.push(new FieldPath(list, name));
    });
    const batch = writeBatch(fb.db);
    Object.keys(docs).forEach(month => {
        const path = month ? ['users', id, 'months', month] : ['users', id];
        batch.set(doc(fb.db, ...path), docs[month].data, { mergeFields: docs[month].fields });
    });
    await withTimeout(batch.commit());
    if (uid != id)
        return;
    // Mục nào vừa được sửa tiếp trong lúc gửi thì vẫn để lại, lượt sau gửi.
    const done = new Set(keys.filter(k => savedItems[k] === sent[k]));
    account.dirty = account.dirty.filter(k => !done.has(k));
    saveAccount();
}

// Tải dữ liệu về và trộn với phần chưa gửi trên máy này.
async function pullChanges(fb, id) {
    const { doc, getDoc, collection, getDocs } = fb.dbLib;
    const [main, months] = await withTimeout(Promise.all([
        getDoc(doc(fb.db, 'users', id)),
        getDocs(collection(fb.db, 'users', id, 'months'))
    ]));
    if (uid != id)
        return;
    // Trên mạng trống trơn mà máy này có dữ liệu (ví dụ cơ sở dữ liệu vừa tạo lại): gửi lên, không xóa.
    if (!main.exists() && months.empty && Object.keys(savedItems).length) {
        account.dirty = Object.keys(savedItems);
        account.synced = Date.now();
        saveAccount();
        await pushChanges(fb, id);
        return;
    }
    const items = {};
    const read = (lists, data, middle) => lists.forEach(k => Object.keys(data[k] || {}).forEach(n => items[k + '/' + middle + n] = itemText(data[k][n])));
    read([...ACCOUNT_LISTS, 'watch'], main.data() || {}, '');
    months.docs.forEach(m => read(MONTH_LISTS, m.data(), m.id + '/'));
    account.dirty.forEach(k => {
        if (savedItems[k] === undefined)
            delete items[k];
        else
            items[k] = savedItems[k];
    });
    const { lastPond, lastType, logMode } = account.d;
    const firstTime = !account.synced;
    const before = { items: savedItems, shape: pondShape() };
    account.d = normalizeData(Object.assign(fromItems(items), { lastPond, lastType, logMode }));
    account.synced = Date.now();
    savedItems = toItems(account.d);
    saveAccount();
    if (firstTime || itemText(savedItems) != itemText(before.items))
        showNewData(firstTime || before.shape != pondShape());
}

// Danh sách ao và vụ đang nuôi, để biết ao hoặc vụ có bị đổi từ máy khác không.
const pondShape = () => account.d.ponds.map(p => p.id + ':' + p.crop).join();

// Đang nhập dở trong trang (con trỏ nằm trong ô nhập, hoặc có ô đã sửa mà chưa lưu).
const isTyping = () => $('#app').contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)
    || [...document.querySelectorAll('#app input, #app textarea')].some(x => x.value != x.defaultValue);

// Vẽ lại trang sau khi có dữ liệu từ máy khác. Đang nhập dở thì để yên, trừ khi ao hoặc vụ đã đổi (force).
function showNewData(force) {
    if (!force && isTyping())
        return;
    const { ponds } = account.d;
    const pondOf = id => ponds.find(p => p.id == id);
    if (!pondOf(editPondId))
        editPondId = null;
    if (!pondOf(startCropPond) || pondOf(startCropPond).crop)
        startCropPond = null;
    if (costPond != 'all' && !pondOf(costPond))
        costPond = 'all';
    if (reportView && !(pondOf(reportView.pond) && pondOf(reportView.pond).crops.some(c => c.id == reportView.crop)))
        reportView = null;
    renderPage();
}

// Nút trạng thái đồng bộ trên thanh đầu trang.
function showSync() {
    const b = $('#sb');
    if (!b)
        return;
    b.hidden = !account;
    if (!account)
        return;
    const waiting = account.dirty.length;
    const text = syncError ? 'Chưa đồng bộ: ' + syncError : waiting ? 'Đang gửi dữ liệu lên mạng' : 'Đã đồng bộ';
    b.textContent = syncError ? '⚠️' : waiting ? '⏳' : '☁️';
    b.title = text;
    b.setAttribute('aria-label', text);
}

$('#tb').insertAdjacentHTML('beforebegin', '<button class="themeb" id="sb" data-act="syncNow" hidden></button>');

showSync();

addEventListener('online', () => sync());

document.addEventListener('visibilitychange', () => {
    if (!document.hidden)
        sync();
});

// Bấm nút Quay lại của trình duyệt có thể mở lại trang cũ còn trong bộ nhớ: tải lại cho đúng dữ liệu.
addEventListener('pageshow', e => {
    if (e.persisted)
        location.reload();
});

// Website đang mở ở một thẻ khác và vừa ghi dữ liệu hoặc đổi tài khoản.
addEventListener('storage', e => {
    if (e.key == 'soao4' && !authBusy)
        location.reload();
    if (uid && e.key == 'soao4:' + uid && e.newValue) {
        const before = { items: itemText(savedItems), shape: pondShape() };
        useAccount(uid);
        showSync();
        if (itemText(savedItems) != before.items)
            showNewData(before.shape != pondShape());
    }
});

// ----- DỮ LIỆU CỦA BẢN CŨ (khi tài khoản còn lưu riêng trên từng máy) -----
// Bản cũ lưu ở khóa 'soao3': { users: { số điện thoại: { name, pass (mã băm), d } }, cur, d }.
// Chỉ đọc, không sửa. Khóa 'soao4old' nhớ phần nào đã chuyển hoặc đã bỏ qua.

// Phần dữ liệu cũ đầu tiên chưa xử lý: { key, name, pass, d }, không có thì null.
function oldData() {
    const o = readLocal('soao3');
    const users = o.users && typeof o.users == 'object' ? o.users : {};
    const list = Object.keys(users).map(key => Object.assign({ key }, users[key]));
    if (o.d)
        list.push({ key: 'legacy', d: o.d });
    const done = readLocal('soao4old');
    return list.find(x => x.d && Array.isArray(x.d.ponds) && x.d.ponds.length && !done[x.key] && !done[x.key + '@' + uid]) || null;
}

// Khung hỏi chuyển dữ liệu cũ vào tài khoản đang đăng nhập.
function oldDataCard() {
    const x = oldData();
    if (!x)
        return '';
    return `<div class="card" id="oldCard">
      <h2>📦 Dữ liệu cũ trên máy này</h2>
      <p style="margin:0">Tìm thấy dữ liệu ${x.name ? `của <b>${escapeHtml(x.name)}</b>` : 'ghi trước đây'}: ${x.d.ponds.length} ao, ${(x.d.logs || []).length} lần ghi nhật ký, ${(x.d.costs || []).length} khoản chi phí. Đưa vào tài khoản này để dùng được trên mọi máy.</p>
      ${x.pass ? `<label>Mật khẩu cũ của ${escapeHtml(x.name || x.key)}<input id="ow" type="password" autocomplete="off"></label>` : ''}
      <div class="row2"><button class="btn" data-act="takeOld">Đưa vào tài khoản này</button><button class="btn alt" data-act="skipOld">Không phải của tôi</button></div></div>`;
}

const markOld = key => writeLocal('soao4old', Object.assign(readLocal('soao4old'), { [key]: 1 }));

// Băm mật khẩu theo cách của bản cũ, chỉ dùng để kiểm tra trước khi chuyển dữ liệu cũ.
async function hashPassword(phone, pass) {
    const text = 'soao:' + phone + ':' + pass;
    try {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    catch (e) {
        // Trình duyệt cũ không có crypto.subtle: dùng hàm băm đơn giản.
        let h = 5381;
        for (const ch of text)
            h = (h * 33 ^ ch.charCodeAt(0)) >>> 0;
        return 'x' + h.toString(16);
    }
}

// Giao diện sáng/tối. Chưa chọn thì theo cài đặt của máy; đã bấm nút thì nhớ lựa chọn
// trong trình duyệt (khóa 'soao3theme'). CSS đọc thuộc tính data-theme ở thẻ <html>.
const isDarkTheme = () => {
    const t = document.documentElement.dataset.theme;
    return t ? t == 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};

function applyTheme(t) {
    if (t)
        document.documentElement.dataset.theme = t;
    const b = $('#tb');
    if (b) {
        b.textContent = isDarkTheme() ? '☀️' : '🌙';
        b.title = isDarkTheme() ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';
    }
}

try {
    applyTheme(localStorage.getItem('soao3theme'));
}

catch (e) {
    applyTheme();
}

// Theo cài đặt máy thay đổi (khi chưa tự chọn) thì đổi biểu tượng nút cho đúng.
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    applyTheme();
    if (chartOpen)
        renderPage();
});

// ===== 3. DANH SÁCH CỐ ĐỊNH =====

// Danh sách trang trên menu: [mã trang, biểu tượng, tên đầy đủ, tên ngắn].
// Sắp theo thứ tự dùng hằng ngày: ao, nhật ký, chi phí, giá; rồi tới tra cứu.
const PAGES = [
    ['home', '🏠', 'Trang chủ', 'Trang chủ'],
    ['pond', '🐟', 'Quản lý ao nuôi', 'Ao nuôi'],
    ['log', '📒', 'Nhật ký nuôi', 'Nhật ký'],
    ['cost', '💰', 'Quản lý chi phí', 'Chi phí'],
    ['price', '📈', 'Giá thị trường', 'Giá'],
    ['guide', '📖', 'Cẩm nang kỹ thuật', 'Cẩm nang'],
    ['alert', '🚨', 'Cảnh báo dịch bệnh', 'Cảnh báo']
];

// Các trang hiện ở thanh menu dưới (điện thoại). Các trang còn lại nằm trong menu ☰.
const BOTTOM_MENU = ['home', 'log', 'pond', 'cost', 'guide'];

// Các loài nuôi chọn được khi thêm ao.
const SPECIES_LIST = ['Tôm thẻ chân trắng', 'Tôm sú', 'Cá tra', 'Cá lóc', 'Tôm - lúa', 'Khác'];

// Các loại ghi nhật ký.
//   num: có nhập số; sum: cộng dồn trong ngày (cho ăn, thay nước, thu hoạch); hint: gợi ý ghi chú;
//   max: số lớn nhất có thể có trong thực tế, lớn hơn là gõ nhầm nên không cho lưu.
const LOG_TYPES = {
    feed: { icon: '🍤', name: 'Cho ăn', unit: 'kg', num: 1, sum: 1, hint: 'Loại thức ăn, cữ mấy, tôm cá ăn hết hay dư...' },
    sal: { icon: '🧂', name: 'Độ mặn', unit: '‰', num: 1, max: 70, hint: 'Đo trong ao hay ngoài kênh, trước hay sau lấy nước...' },
    ph: { icon: '🧪', name: 'pH', unit: '', num: 1, max: 14, hint: 'Đo buổi sáng hay buổi chiều...' },
    temp: { icon: '🌡️', name: 'Nhiệt độ', unit: '°C', num: 1, max: 45, hint: 'Trời nắng, mưa, âm u...' },
    do: { icon: '💨', name: 'Oxy hòa tan', unit: 'mg/L', num: 1, max: 30, hint: 'Đo lúc mấy giờ, quạt đang chạy hay tắt...' },
    alk: { icon: '⚗️', name: 'Độ kiềm', unit: 'mg/L', num: 1, max: 1000, hint: 'Đo bằng bộ test hay máy...' },
    level: { icon: '🌊', name: 'Mực nước', unit: 'cm', num: 1, max: 1000, hint: '' },
    water: { icon: '💧', name: 'Thay nước', unit: '%', num: 1, max: 100, sum: 1, hint: 'Lấy nước từ đâu, đã lắng lọc chưa...' },
    harvest: { icon: '🧺', name: 'Thu hoạch', unit: 'kg', num: 1, sum: 1, hint: 'Cỡ con/kg, giá bán, thu tỉa hay thu hết...' },
    med: { icon: '💊', name: 'Thuốc, chế phẩm', unit: '', num: 0, hint: 'Tên sản phẩm, lý do dùng, ai hướng dẫn...' },
    sick: { icon: '⚠️', name: 'Bất thường', unit: '', num: 0, hint: 'Dấu hiệu: nổi đầu, bỏ ăn, đốm trắng, chết rải rác...' }
};

// Các chỉ số trong khung "Ghi nhanh một lần đo".
const QUICK_METRICS = ['ph', 'sal', 'temp', 'do'];

// Loại đang chọn ở thẻ "Cho ăn, mục khác" (không gồm các chỉ số đã có ở khung Ghi nhanh).
const singleType = data => LOG_TYPES[data.lastType] && !QUICK_METRICS.includes(data.lastType) ? data.lastType : 'feed';

// Các chỉ số hiện ở khung "Lần ghi gần nhất" của trang Nhật ký.
const LATEST_METRICS = ['feed', 'sal', 'ph', 'temp', 'do', 'alk', 'level'];

// Các khoản chi; khoản thu duy nhất là "Bán thu hoạch".
const INCOME = 'Bán thu hoạch';

const COST_CATEGORIES = ['Giống', 'Thức ăn', 'Thuốc, chế phẩm', 'Điện, dầu', 'Công lao động', 'Cải tạo ao', 'Sửa chữa, khác'];

// Các loại giá theo dõi: [tên, đơn vị].
const PRICE_ITEMS = [
    ['Tôm thẻ', 'đ/kg'],
    ['Tôm sú', 'đ/kg'],
    ['Cá tra', 'đ/kg'],
    ['Cá lóc', 'đ/kg'],
    ['Thức ăn tôm', 'đ/bao'],
    ['Thức ăn cá', 'đ/bao']
];

// Bệnh, vấn đề thường gặp (trang Cảnh báo): [tên, dấu hiệu, nên làm].
const DISEASES = [
    ['🦠 Đốm trắng', 'Vỏ có đốm trắng, tôm bơi lờ đờ, bỏ ăn, chết nhanh.', 'Báo ngay kỹ thuật viên hoặc cán bộ thú y thủy sản. Không xả nước ao bệnh ra kênh chung.'],
    ['💩 Phân trắng, chậm lớn (thường liên quan EHP)', 'Phân trắng nổi, tôm không đều cỡ, chậm lớn dù vẫn ăn.', 'Ghi lượng ăn và cỡ tôm theo tuần; lấy mẫu xét nghiệm tại cơ sở uy tín.'],
    ['🦐 Hoại tử gan tụy cấp (AHPND)', 'Tôm còn nhỏ (thường trong khoảng 1 tháng đầu) chết rải rác rồi tăng nhanh; gan tụy nhạt màu, teo.', 'Báo kỹ thuật viên, lấy mẫu xét nghiệm; không tự ý dùng kháng sinh.'],
    ['☀️ Sốc nắng nóng, sốc môi trường', 'Nổi đầu, giảm ăn, chết rải rác sau nắng gắt hoặc sau khi cấp nước.', 'Đo nhiệt độ, mặn, pH trước và sau khi cấp nước; hỏi kỹ thuật viên cách xử lý.'],
    ['🧂 Mặn lên nhanh (mùa khô)', 'Độ mặn kênh tăng nhanh vào kỳ triều cường.', 'Theo dõi bản tin mặn địa phương, tích nước sớm, đo mặn trước khi lấy nước.']
];

// ===== 4. NỘI DUNG CẨM NANG KỸ THUẬT =====
// Thông tin tham khảo từ tài liệu khuyến nông, nghiên cứu và quy chuẩn. Không đưa liều
// thuốc hay hóa chất. ranges: khoảng dùng để so với số đo trong Nhật ký ([thấp, cao],
// cao = null nghĩa là "từ mức thấp trở lên").

const GUIDE_UPDATED = '13/12/2026';

const SPECIES_GUIDE = {
    'Tôm thẻ chân trắng': {
        intro: 'Nuôi nhiều ở vùng nước lợ ven biển (Cà Mau, Bạc Liêu, Sóc Trăng, Trà Vinh, Bến Tre...). Lớn nhanh, vụ ngắn nhưng nhạy với biến động môi trường và dễ bệnh nếu nước ao xấu.',
        ranges: { sal: [5, 35], temp: [26, 32], ph: [7.5, 8.5], do: [4, null], alk: [80, 180] },
        params: [
            ['Độ mặn', '5–35‰, thích hợp khoảng 10–25‰'],
            ['Nhiệt độ', '26–32°C'],
            ['pH', '7,5–8,5; sáng và chiều không nên chênh quá 0,5'],
            ['Oxy hòa tan', 'từ 4 mg/L trở lên, không để thấp hơn 3,5 mg/L'],
            ['Độ kiềm', 'khoảng 80–180 mg/L; hỏi kỹ thuật viên mức hợp với mô hình nuôi'],
            ['Độ trong', 'khoảng 30–40 cm'],
            ['Thời gian một vụ', 'khoảng 3–4 tháng (thâm canh), tùy cỡ thu']
        ],
        stages: [
            ['Chuẩn bị ao', 'Sên vét bùn, phơi đáy, kiểm tra bờ và cống chống rò rỉ. Lấy nước qua túi lọc, để lắng. Gây màu nước và đo pH, độ kiềm, độ mặn ổn định vài ngày rồi mới thả.'],
            ['Thả giống', 'Chọn tôm giống ở cơ sở có giấy kiểm dịch, đã xét nghiệm bệnh (đốm trắng, EHP...). Thả lúc sáng sớm hoặc chiều mát. Ngâm bao giống trong ao 15–30 phút cho cân bằng nhiệt độ rồi mới thả từ từ.'],
            ['Tháng đầu', 'Cho ăn theo bảng của hãng thức ăn, chia nhiều cữ. Đặt nhá (sàng ăn) để tập kiểm tra sức ăn. Đây là giai đoạn dễ gặp bệnh gan tụy, cần theo dõi sát.'],
            ['Giữa vụ', 'Tăng giảm thức ăn theo nhá sau mỗi cữ. Chạy quạt nhiều hơn khi tôm lớn và vào ban đêm. Định kỳ xả đáy, xi-phông nếu ao có hố gom chất thải.'],
            ['Cuối vụ, thu hoạch', 'Theo dõi cỡ tôm và giá. Thu sớm nếu tôm có dấu hiệu bệnh, nắng nóng hoặc mưa kéo dài. Ngưng dùng thuốc, hóa chất đúng thời gian quy định trước khi thu.']
        ],
        care: [
            'Ghi lượng ăn từng cữ vào Nhật ký để thấy ngay khi tôm ăn mạnh lên hay giảm ăn.',
            'Giảm hoặc ngưng cữ ăn khi mưa lớn, nắng gắt, oxy thấp hoặc tôm lột xác đồng loạt.',
            'Tôm giảm ăn đột ngột là dấu hiệu sớm của bệnh hoặc nước xấu: đo nước ngay và báo kỹ thuật viên.'
        ],
        extra: ['QCVN 02-19:2014/BNNPTNT quy định điều kiện cơ sở nuôi tôm nước lợ về thú y, môi trường và an toàn thực phẩm.'],
        risks: ['Chậm lớn do EHP', 'Đốm trắng', 'Hoại tử gan tụy cấp', 'Sốc nắng nóng', 'Mặn thay đổi nhanh'],
        src: [
            ['Tạp chí KH&CN: nuôi thâm canh quy mô hộ', 'https://stdjsee.scienceandtechnology.com.vn/index.php/stdjsee/article/download/570/978'],
            ['Tạp chí Nông nghiệp: nhiệt độ thích hợp', 'https://tapchi.vaas.vn/sites/tapchi.vaas.vn/files/tapchi/2021-05/tapchi12-2012-34.pdf']
        ]
    },
    'Tôm sú': {
        intro: 'Nuôi theo nhiều mô hình: quảng canh cải tiến, tôm – rừng, tôm – lúa và thâm canh. Thời gian nuôi dài hơn tôm thẻ, tôm cỡ lớn, giá bán cao.',
        ranges: { sal: [10, 30], ph: [7.5, 8.5], do: [4, null] },
        params: [
            ['Độ mặn', '10–30‰'],
            ['Nhiệt độ', 'thích hợp khoảng 28–30°C; hỏi kỹ thuật viên theo mô hình nuôi'],
            ['pH', '7,5–8,5'],
            ['Oxy hòa tan', 'từ 4 mg/L trở lên'],
            ['Mật độ, thời gian vụ', 'khác nhau giữa quảng canh và thâm canh; hỏi khuyến nông địa phương']
        ],
        stages: [
            ['Chuẩn bị ao', 'Cải tạo ao, diệt tạp, lấy nước qua lọc. Ao gần cửa sông thường mặn cao, cần đo mặn trước khi lấy nước.'],
            ['Thả giống', 'Chọn giống có kiểm dịch; thả lúc trời mát và cân bằng nhiệt độ, độ mặn giữa bao giống và ao.'],
            ['Chăm sóc', 'Theo dõi sức ăn qua nhá; giữ mực nước ổn định, nhất là mùa khô. Đo mặn, pH thường xuyên vì nước dễ biến động.'],
            ['Thu hoạch', 'Mô hình quảng canh thường thu tỉa theo con nước; mô hình thâm canh thu một lần khi đạt cỡ.']
        ],
        care: [
            'Mùa khô độ mặn có thể lên cao, cần tích trữ nước và theo dõi sát.',
            'Giữ nước đáy ao sạch, tránh tích tụ thức ăn dư.'
        ],
        extra: ['Ao tôm sú thường gần cửa sông nên độ mặn cao hơn; mùa khô cần theo dõi mặn sát hơn.'],
        risks: ['Mặn và nhiệt độ biến động', 'Đốm trắng', 'Chất lượng nước đáy ao kém'],
        src: [['Tạp chí Công Thương: chỉ tiêu hóa lý ao tôm', 'https://tapchicongthuong.vn/danh-gia-mot-so-chi-tieu-hoa-ly-co-ban-trong-ao-nuoc-nuoi-tom-o-huyen-can-gio-74961.htm']]
    },
    'Cá tra': {
        intro: 'Nuôi trong ao đất ven sông Tiền, sông Hậu (Đồng Tháp, An Giang, Cần Thơ, Vĩnh Long...). Cá chịu được oxy thấp nhờ thở khí trời, nhưng mật độ cao làm nước ao nhanh xấu.',
        ranges: { ph: [6.5, 8.5], temp: [26, 32] },
        params: [
            ['Mật độ thả giống', '20–40 con/m² (quy định nuôi thâm canh đảm bảo an toàn thực phẩm)'],
            ['pH', '6,5–8,5'],
            ['Nhiệt độ', 'khoảng 26–32°C'],
            ['Nghỉ ao giữa các đợt', 'tối thiểu 1 tháng'],
            ['Thời gian một vụ', 'khoảng 6–8 tháng tùy cỡ giống và cỡ thu'],
            ['Theo dõi định kỳ', 'nhiệt độ, pH, oxy hòa tan']
        ],
        stages: [
            ['Chuẩn bị ao', 'Sên vét bùn, gia cố bờ, kiểm tra cống. Nghỉ ao ít nhất 1 tháng giữa hai đợt nuôi.'],
            ['Thả giống', 'Chọn cá giống đều cỡ, không dị hình, có nguồn gốc rõ ràng. Thả lúc trời mát.'],
            ['Chăm sóc', 'Cho ăn thức ăn viên theo cỡ cá, theo dõi sức ăn mỗi cữ. Thay nước theo con nước, ưu tiên lúc triều cường nước tốt.'],
            ['Thu hoạch', 'Ngưng cho ăn trước khi thu theo hướng dẫn của bên thu mua; ghi sản lượng vào Nhật ký để tính giá thành.']
        ],
        care: [
            'Ao mật độ cao cần thiết bị đo nhiệt độ, pH, oxy và máy cấp oxy, hút bùn phù hợp.',
            'Không xả nước, bùn thải ao nuôi trực tiếp ra sông khi chưa xử lý.'
        ],
        extra: [
            'Cơ sở cần có thiết bị đo nhiệt độ, pH, oxy hòa tan và thiết bị cấp oxy, hút bùn phù hợp mật độ nuôi.',
            'Thông tư 45/2012 là văn bản cũ; hãy hỏi chi cục thủy sản về quy định đang áp dụng.'
        ],
        risks: ['Thiếu oxy khi mật độ cao', 'Nước ao xấu', 'Xử lý nước và bùn thải'],
        src: [['Thông tư 45/2012/TT-BNNPTNT', 'https://vasep.com.vn/DATA/OLD/pic/files/TT45-BNN_(2-3-2012-1444).pdf']]
    },
    'Cá lóc': {
        intro: 'Nuôi trong ao đất, vèo đặt trong ao hoặc bể lót bạt. Cá thở được khí trời nên chịu nước xấu khá tốt, nhưng dễ hao hụt khi thời tiết thay đổi đột ngột.',
        ranges: { ph: [6.5, 8.5] },
        params: [
            ['Mật độ hộ nuôi ao đất (khảo sát)', 'khoảng 51–55 con/m²'],
            ['Thời gian một vụ (khảo sát)', 'khoảng 5–6 tháng'],
            ['pH', '6,5–8,5'],
            ['Lưu ý', 'số khảo sát thực tế, không phải khuyến cáo; hỏi kỹ thuật viên']
        ],
        stages: [
            ['Chuẩn bị ao, vèo', 'Gia cố bờ, giăng lưới chắn quanh ao vì cá lóc hay phóng ra ngoài. Kiểm tra vèo, bạt không rách.'],
            ['Thả giống', 'Chọn cá giống đều cỡ, khỏe; thả lúc trời mát. Tập cho cá ăn thức ăn viên từ sớm.'],
            ['Chăm sóc', 'Phân cỡ khi cá lớn không đều để hạn chế ăn nhau. Theo dõi thời tiết, che mát khi nắng gắt.'],
            ['Thu hoạch', 'Theo dõi giá, thu khi cá đạt cỡ; ghi sản lượng vào Nhật ký.']
        ],
        care: [
            'Thời tiết ảnh hưởng nhiều: hạn kéo dài, nóng mùa khô, chênh lệch nhiệt độ ngày đêm và đợt lạnh.',
            'Thay nước định kỳ, tránh để thức ăn dư thối trong ao.'
        ],
        extra: ['Thời tiết ảnh hưởng nhiều: hạn kéo dài, nóng mùa khô, nhiệt độ ngày đêm chênh lớn và đợt lạnh.'],
        risks: ['Hao hụt khi thời tiết đổi đột ngột', 'Cá ăn nhau khi lệch cỡ', 'Nước thải ao nuôi'],
        src: [
            ['Tạp chí KH Nông nghiệp: mô hình cá lóc ao đất', 'https://tapchi.vaas.vn/sites/tapchi.vaas.vn/files/tapchi/2021-08/tcs22-2018_1.pdf'],
            ['ĐH Cần Thơ: thời tiết và nuôi cá lóc', 'https://ctujsvn.ctu.edu.vn/index.php/ctujsvn/article/download/1858/1961/1961']
        ]
    },
    'Tôm - lúa': {
        intro: 'Mô hình luân canh tôm và lúa trên cùng ruộng, phổ biến ở Cà Mau, Bạc Liêu, Kiên Giang, Sóc Trăng. Mùa khô nuôi tôm khi nước mặn, mùa mưa rửa mặn để trồng lúa.',
        ranges: { sal: [5, 30] },
        params: [
            ['Mô hình', 'luân canh hoặc xen canh tôm và lúa trên cùng ruộng'],
            ['Đầu tư', 'thấp hơn nuôi thâm canh'],
            ['Việc quan trọng nhất', 'theo dõi độ mặn khi lấy nước, vận hành cống'],
            ['Lịch thời vụ', 'theo lịch của địa phương (thường nuôi tôm mùa khô, trồng lúa mùa mưa)']
        ],
        stages: [
            ['Chuẩn bị ruộng', 'Gia cố bờ bao, nạo vét mương. Lấy nước mặn qua cống, có lưới lọc.'],
            ['Nuôi tôm (mùa khô)', 'Thả giống theo lịch xã; theo dõi độ mặn, mực nước trên mương. Thu tỉa theo con nước.'],
            ['Rửa mặn', 'Cuối vụ tôm, khi có mưa thì rửa mặn ruộng; đo mặn trước khi cấy để lúa không bị chết.'],
            ['Trồng lúa (mùa mưa)', 'Dùng giống lúa chịu mặn theo khuyến cáo địa phương; giữ mương để nuôi tôm càng xanh hoặc cá nếu có.']
        ],
        care: [
            'Thời điểm lấy nước, thả giống và cấy lúa nên theo lịch mùa vụ của địa phương.',
            'Ghi độ mặn mỗi lần lấy nước vào Nhật ký để so sánh giữa các năm.'
        ],
        extra: ['Thời điểm lấy nước, thả giống và cấy lúa nên theo lịch mùa vụ của địa phương.'],
        risks: ['Mặn lên sớm hoặc xuống chậm', 'Thiếu nước ngọt rửa mặn', 'Thời tiết thất thường'],
        src: [['ĐH Cần Thơ: tôm càng xanh xen lúa', 'https://ctujsvn.ctu.edu.vn/index.php/ctujsvn/article/download/3877/3868']]
    }
};

// Việc cần làm mỗi ngày: [thời điểm, việc, chi tiết].
const DAILY_TASKS = [
    ['5–6 giờ sáng', 'Đi quanh ao', 'Xem tôm cá có nổi đầu, tấp mé không; nghe quạt, máy sục khí có chạy đều không. Đây là lúc oxy trong ao thấp nhất.'],
    ['6–7 giờ', 'Đo nước buổi sáng', 'Đo pH, nhiệt độ và oxy (nếu có máy đo). Ghi ngay vào Nhật ký.'],
    ['Mỗi cữ ăn', 'Cho ăn và kiểm tra', 'Cân thức ăn trước khi cho. Với tôm, kiểm tra nhá (sàng ăn) sau khoảng thời gian theo hướng dẫn của hãng thức ăn (thường 1–2 giờ) để điều chỉnh cữ sau.'],
    ['14–15 giờ', 'Đo nước buổi chiều', 'Đo pH, nhiệt độ lần hai. pH sáng và chiều chênh nhiều là nước đang biến động, nên báo kỹ thuật viên.'],
    ['Chiều tối', 'Kiểm tra bờ, cống', 'Xem rò rỉ, mực nước, lưới chắn; chuẩn bị quạt và máy phát điện cho ban đêm.'],
    ['Ban đêm', 'Giữ đủ oxy', 'Chạy quạt, sục khí, nhất là đêm trời âm u, sau mưa hoặc khi tôm cá đã lớn.']
];

// Việc cần làm mỗi tuần.
const WEEKLY_TASKS = [
    'Đo độ mặn và độ kiềm ít nhất 1–2 lần (đo hằng ngày khi mưa nhiều hoặc mùa mặn).',
    'Chài hoặc vó kiểm tra cỡ, tốc độ lớn để tính lại lượng ăn.',
    'Xem lại chi phí trong tuần ở mục Chi phí để nắm giá thành.',
    'Vệ sinh dụng cụ; không dùng chung dụng cụ giữa các ao khi có ao bị bệnh.'
];

// Lịch theo mùa ở ĐBSCL: [tên mùa, thời gian, các việc cần chú ý].
const SEASONS = [
    ['☀️ Mùa khô', 'khoảng tháng 12 – tháng 4', [
        'Nắng nóng, nước bốc hơi nhanh, độ mặn kênh rạch tăng và mặn xâm nhập sâu vào nội đồng.',
        'Theo dõi bản tin mặn của tỉnh; đo mặn trước mỗi lần lấy nước; tích trữ sẵn nước đã lắng.',
        'Giữ mực nước ao cao để nước đỡ nóng; cho ăn vào giờ mát.'
    ]],
    ['🌦️ Giao mùa', 'khoảng tháng 4 – tháng 6', [
        'Thời tiết thất thường: nắng gắt xen mưa đầu mùa, nhiệt độ ngày đêm chênh lệch lớn.',
        'Mưa đầu mùa có thể làm pH, độ mặn, độ kiềm trong ao giảm nhanh; đo lại sau mỗi trận mưa.',
        'Thời điểm tôm cá dễ sốc, dễ bệnh: theo dõi sức ăn sát hơn.'
    ]],
    ['🌧️ Mùa mưa', 'khoảng tháng 5 – tháng 11', [
        'Mưa lớn làm nước phân tầng, tầng đáy thiếu oxy; chạy quạt, sục khí trong và sau mưa.',
        'Giảm lượng ăn những ngày mưa dầm, trời âm u.',
        'Vùng tôm – lúa: rửa mặn, cấy lúa theo lịch thời vụ của địa phương.'
    ]],
    ['🌊 Mùa nước nổi', 'khoảng tháng 8 – tháng 11, vùng đầu nguồn', [
        'Gia cố, nâng bờ ao, giăng lưới chắn để tránh tràn bờ, thất thoát cá.',
        'Nước lũ đục, nhiều phù sa: hạn chế lấy nước trực tiếp từ sông khi nước đục.',
        'Chuẩn bị phương án thu hoạch sớm nếu bờ ao yếu.'
    ]]
];

// Xử lý nhanh tình huống: [tình huống, nguyên nhân thường gặp, các bước làm ngay].
const QUICK_FIXES = [
    ['🆘 Tôm cá nổi đầu lúc sáng sớm', 'Thường do thiếu oxy, nhất là sau đêm trời âm u hoặc mưa.', [
        'Mở hết quạt, máy sục khí ngay.',
        'Ngưng cữ ăn sáng cho đến khi tôm cá trở lại bình thường.',
        'Nếu có sẵn nước sạch đã lắng, cấp thêm nước từ từ.',
        'Kéo dài hoặc có chết: gọi kỹ thuật viên, ghi "Bất thường" vào Nhật ký.'
    ]],
    ['🌧️ Sau trận mưa lớn', 'Nước mưa làm giảm pH và độ mặn tầng mặt, nước ao phân tầng.', [
        'Chạy quạt để trộn đều nước tầng mặt và tầng đáy.',
        'Đo pH, độ mặn, độ kiềm và ghi Nhật ký.',
        'Giảm lượng ăn cữ kế tiếp, quan sát sức ăn.'
    ]],
    ['🔥 Nắng nóng kéo dài', 'Nước nóng làm tôm cá giảm ăn và oxy hòa tan giảm.', [
        'Giữ mực nước ao cao; chạy quạt thêm buổi trưa và ban đêm.',
        'Cho ăn vào sáng sớm và chiều mát, giảm cữ buổi trưa.',
        'Tránh thay nước, đánh bắt, vận chuyển vào giờ nắng gắt.'
    ]],
    ['🍽️ Tôm cá giảm ăn đột ngột', 'Dấu hiệu sớm của nước xấu, tôm lột xác đồng loạt hoặc bệnh.', [
        'Giảm lượng ăn, kiểm tra nhá (sàng ăn).',
        'Đo pH, oxy, nhiệt độ, độ mặn và so với các ngày trước trong Nhật ký.',
        'Bắt vài con xem màu sắc, ruột, gan tụy, vỏ; chụp ảnh gửi kỹ thuật viên.'
    ]],
    ['🟤 Nước đổi màu đậm, có mùi hôi', 'Có thể do tảo tàn, thức ăn dư, chất thải tích tụ ở đáy.', [
        'Giảm hoặc ngưng cho ăn một vài cữ.',
        'Tăng thời gian chạy quạt.',
        'Thay nước từ từ nếu nguồn nước bên ngoài tốt.',
        'Hỏi kỹ thuật viên trước khi dùng bất kỳ hóa chất, chế phẩm nào.'
    ]],
    ['🚫 Ao lân cận bị bệnh', 'Mầm bệnh lây qua nguồn nước chung, chim, dụng cụ.', [
        'Tạm ngưng lấy nước từ kênh chung.',
        'Không dùng chung dụng cụ, lưới, ghe với ao bệnh.',
        'Theo dõi sát sức ăn; báo ngay cán bộ thú y hoặc khuyến nông xã.'
    ]]
];

// ===== 5. THÀNH PHẦN NHỎ DÙNG CHUNG =====

// Tiêu đề đầu trang kèm một dòng mô tả.
const pageHead = (icon, title, sub) => `<div class="phead"><h1>${icon} ${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>`;

// Ô thống kê nhỏ (nhãn và con số). --n là số ký tự, CSS dùng để thu nhỏ chữ khi số dài.
const statBox = (l, v, c = '') => `<div class="stat ${c}"><span>${l}</span><b style="--n:${String(v).length}">${v}</b></div>`;

// Khung thông báo khi chưa có dữ liệu.
const emptyBox = t => `<p class="empty">${t}</p>`;

// Các thẻ <option> để chọn ao.
const pondOptions = (data, sel) => data.ponds.map(p => `<option value="${p.id}" ${p.id == sel ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('');

// Vụ của một ao theo mã (mặc định là vụ đang nuôi; null nếu ao đang nghỉ).
const cropOf = (pond, id = pond.crop) => pond.crops.find(c => c.id == id) || null;

// Chỉ lấy nhật ký hoặc khoản chi thuộc vụ đang nuôi của các ao.
const activeRecords = (data, list) => list.filter(r => data.ponds.some(p => p.crop && p.id == r.pond && p.crop == r.crop));

// Nhật ký của vụ đang nuôi ở một ao.
const activeLogs = (data, pid) => activeRecords(data, data.logs).filter(l => l.pond == pid);

// Số ngày tuổi tính từ ngày thả (âm nếu chưa tới ngày thả, null nếu chưa nhập ngày thả).
const pondAge = p => p.stock ? daysBetween(p.stock, todayString()) : null;

// Nhãn ngày tuổi của ao.
const ageTag = p => {
    if (!p.crop)
        return '<span class="tag warn">Đang nghỉ ao</span>';
    const a = pondAge(p);
    return a === null ? '<span class="tag warn">Chưa có ngày thả</span>' : a < 0 ? `<span class="tag warn">Thả ngày ${formatDate(p.stock)}</span>` : `<span class="tag">${a} ngày tuổi</span>`;
};

// Sắp nhật ký theo ngày, giờ, rồi thứ tự ghi.
const sortLog = (a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')) || a.id - b.id;

// So sánh hai mục để sắp xếp theo ngày.
const sortByDate = (x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : x.id - y.id;

// Lần ghi gần nhất của một loại nhật ký ở một ao.
const latestLog = (data, pid, type) => activeLogs(data, pid).filter(l => l.type == type && (!LOG_TYPES[type].num || l.val !== '')).sort(sortLog).pop();

// Khoảng tham khảo của một chỉ số theo loài nuôi của ao (null nếu không có).
const rangeOf = (pond, key) => {
    const g = pond && SPECIES_GUIDE[pond.sp];
    return g && g.ranges[key] || null;
};

// Chữ mô tả khoảng: "7,5–8,5" hoặc "từ 4".
const rangeText = r => r[1] == null ? 'từ ' + formatValue(r[0]) : formatValue(r[0]) + '–' + formatValue(r[1]);

// Nhãn so số đo với khoảng tham khảo.
const rangeTag = (v, r) => {
    if (!r)
        return '';
    if (v < r[0])
        return '<span class="tag bad">Thấp hơn khoảng TK</span>';
    if (r[1] != null && v > r[1])
        return '<span class="tag bad">Cao hơn khoảng TK</span>';
    return '<span class="tag">Trong khoảng TK</span>';
};

// Đọc số đo người dùng gõ và kiểm tra giới hạn. Trả về { v: số } hoặc { error: lỗi }, ô trống thì {}.
function parseMeasure(type, text) {
    const { name, unit, max } = LOG_TYPES[type];
    const { v, error } = parseNumber(text);
    if (error)
        return { error: name + ' ' + error };
    if (max && v > max)
        return { error: `${name} chỉ từ 0 đến ${formatValue(max)}${unit ? ' ' + unit : ''}, hãy kiểm tra lại` };
    return { v };
}

// Số đo có nằm ngoài khoảng tham khảo không.
const outOfRange = (v, r) => !!r && (v < r[0] || (r[1] != null && v > r[1]));

// Chữ hiển thị giá trị một lần ghi: "6,5 kg".
const logValue = l => {
    const t = LOG_TYPES[l.type];
    return l.val !== '' && l.val != null ? formatValue(l.val) + (t.unit ? ' ' + t.unit : '') : '';
};

// Tính tổng chi và tổng thu của danh sách khoản.
const calcTotals = costs => ({
    spent: costs.filter(c => c.cat != INCOME).reduce((a, c) => a + c.amt, 0),
    income: costs.filter(c => c.cat == INCOME).reduce((a, c) => a + c.amt, 0)
});

// Số liệu tổng kết một vụ nuôi. Giá thành và FCR là null khi chưa đủ số liệu.
function cropReport(data, pond, crop) {
    const mine = r => r.pond == pond.id && r.crop == crop.id;
    const logs = data.logs.filter(mine);
    const costs = data.costs.filter(mine);
    const sumOf = type => logs.filter(l => l.type == type).reduce((a, l) => a + (+l.val || 0), 0);
    const { spent, income } = calcTotals(costs);
    const feed = sumOf('feed');
    const harvest = sumOf('harvest');
    const byCat = {};
    costs.filter(c => c.cat != INCOME).forEach(c => byCat[c.cat] = (byCat[c.cat] || 0) + c.amt);
    return {
        spent, income, feed, harvest, byCat,
        net: income - spent,
        unitCost: spent && harvest ? spent / harvest : null,
        fcr: feed && harvest ? feed / harvest : null,
        days: Math.max(0, daysBetween(crop.stock || crop.start, crop.end || todayString()))
    };
}

// Vẽ biểu đồ cột ngang.
const barChart = a => {
    const mx = Math.max(...a.map(x => x[1]), 1);
    return a.map(x => `<div class="bar"><span>${escapeHtml(x[0])}</span><i style="width:${Math.max(2, x[1] / mx * 100)}%"></i><b>${formatNumber(x[1])}</b></div>`).join('');
};

// Biểu đồ đường nhỏ cho xu hướng giá.
function miniChart(a) {
    if (a.length < 2)
        return '';
    const mn = Math.min(...a);
    const mx = Math.max(...a);
    const w = 110;
    const h = 30;
    return `<svg width="${w}" height="${h}" role="img" aria-label="Xu hướng giá"><polyline fill="none" stroke="var(--pri)" stroke-width="2" points="${a.map((v, i) => (i * w / (a.length - 1)).toFixed(1) + ',' + (h - 3 - (mx == mn ? h / 2 - 1 : (v - mn) / (mx - mn) * (h - 6))).toFixed(1)).join(' ')}"/></svg>`;
}

// Biểu đồ đường (SVG) từ danh sách [ngày, giá trị].
// o: { title, unit, range (khoảng tham khảo, tô nền xanh) }.
// Màu được lấy sẵn từ giao diện đang dùng để ảnh tải về giống hệt trên màn hình.
function lineChart(a, o) {
    if (a.length < 2)
        return emptyBox(a.length ? `Mới có 1 ngày có số đo (${formatDate(a[0][0])}: ${formatValue(a[0][1])} ${o.unit}). Cần ít nhất 2 ngày để vẽ biểu đồ.` : 'Chưa có số đo nào trong khoảng thời gian này.');
    const cs = getComputedStyle(document.documentElement);
    const color = n => cs.getPropertyValue(n).trim();
    const C = { pri: color('--pri'), ink: color('--ink'), mute: color('--mute'), line: color('--line'), card: color('--card'), band: color('--okb'), ok: color('--ok') };
    const W = 640, H = 320, L = 60, R = 20, T = 68, B = 40;
    const vals = a.map(x => x[1]);
    let mn = Math.min(...vals), mx = Math.max(...vals);
    const r = o.range;
    if (r) {
        mn = Math.min(mn, r[0]);
        if (r[1] != null)
            mx = Math.max(mx, r[1]);
    }
    if (mn == mx) {
        mn -= 1;
        mx += 1;
    }
    const pad = (mx - mn) * 0.12;
    mn = Math.min(...vals) >= 0 ? Math.max(0, mn - pad) : mn - pad;
    mx += pad;
    const X = i => L + i * (W - L - R) / (a.length - 1);
    const Y = v => T + (mx - v) / (mx - mn) * (H - T - B);
    let s = `<rect width="${W}" height="${H}" rx="14" fill="${C.card}"/>`;
    s += `<text x="16" y="28" font-size="19" font-weight="700" fill="${C.ink}">${escapeHtml(o.title)}</text>`;
    s += `<text x="16" y="46" font-size="13" fill="${C.mute}">${formatDate(a[0][0])} – ${formatDate(a[a.length - 1][0])}${o.unit ? ' · đơn vị: ' + escapeHtml(o.unit) : ''}</text>`;
    if (r) {
        const top = Y(r[1] == null ? mx : Math.min(r[1], mx));
        const bot = Y(Math.max(r[0], mn));
        s += `<rect x="${L}" y="${top.toFixed(1)}" width="${W - L - R}" height="${Math.max(0, bot - top).toFixed(1)}" fill="${C.band}" opacity=".75"/>`;
        s += `<text x="${W - R - 4}" y="${(top + 14).toFixed(1)}" font-size="13" text-anchor="end" fill="${C.ok}">Khoảng tham khảo ${rangeText(r)}</text>`;
    }
    for (let i = 0; i <= 4; i++) {
        const v = mn + (mx - mn) * i / 4;
        const y = Y(v).toFixed(1);
        s += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="${C.line}" stroke-dasharray="3 4"/>`;
        s += `<text x="${L - 8}" y="${(+y + 4)}" font-size="13" text-anchor="end" fill="${C.mute}">${formatValue(+v.toFixed(2))}</text>`;
    }
    const step = Math.ceil(a.length / 6);
    a.forEach((x, i) => {
        const last = i == a.length - 1;
        if ((i % step == 0 && (last || a.length - 1 - i >= step / 2)) || last)
            s += `<text x="${X(i).toFixed(1)}" y="${H - 14}" font-size="13" text-anchor="middle" fill="${C.mute}">${formatDate(x[0]).slice(0, 5)}</text>`;
    });
    const pts = a.map((x, i) => X(i).toFixed(1) + ',' + Y(x[1]).toFixed(1));
    s += `<polygon points="${L},${Y(mn).toFixed(1)} ${pts.join(' ')} ${X(a.length - 1).toFixed(1)},${Y(mn).toFixed(1)}" fill="${C.pri}" opacity=".12"/>`;
    s += `<polyline fill="none" stroke="${C.pri}" stroke-width="3" stroke-linejoin="round" points="${pts.join(' ')}"/>`;
    a.forEach((x, i) => {
        s += `<circle cx="${X(i).toFixed(1)}" cy="${Y(x[1]).toFixed(1)}" r="4" fill="${C.card}" stroke="${C.pri}" stroke-width="2.5"/>`;
        if (a.length <= 12)
            s += `<text x="${X(i).toFixed(1)}" y="${(Y(x[1]) - 10).toFixed(1)}" font-size="13" font-weight="700" text-anchor="middle" fill="${C.ink}">${formatValue(+x[1].toFixed(2))}</text>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="width:100%;height:auto;display:block" font-family="Be Vietnam Pro, Segoe UI, Roboto, Arial, sans-serif" role="img" aria-label="${escapeHtml(o.title)}, từ ${formatDate(a[0][0])} đến ${formatDate(a[a.length - 1][0])}, thấp nhất ${formatValue(Math.min(...vals))}, cao nhất ${formatValue(Math.max(...vals))}">${s}</svg>`;
}

// Tải một tệp về máy.
function saveFile(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// Lưu biểu đồ đang hiện thành ảnh PNG (trình duyệt không hỗ trợ thì lưu dạng SVG).
function downloadChart(name) {
    const svg = $('#chart svg');
    if (!svg) {
        showToast('Chưa có biểu đồ để lưu');
        return;
    }
    const xml = new XMLSerializer().serializeToString(svg);
    const asSvg = () => saveFile(new Blob([xml], { type: 'image/svg+xml' }), name + '.svg');
    const img = new Image();
    img.onload = () => {
        try {
            const c = document.createElement('canvas');
            c.width = 1280;
            c.height = 640;
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            c.toBlob(b => b ? saveFile(b, name + '.png') : asSvg(), 'image/png');
        }
        catch (e) {
            asSvg();
        }
    };
    img.onerror = asSvg;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    showToast('Đang lưu ảnh biểu đồ...');
}

// ===== 6. NGUỒN GIÁ VÀ CẢNH BÁO TỰ ĐỘNG =====

// Nguồn giá tự động: file JSON do cán bộ cập nhật (xem README). Nếu không đọc được
// thì app dùng bản đã lưu ở lần xem trước.
const PRICE_FILE = 'prices.json';

// Trạng thái nguồn giá: items (danh sách giá), st (ok, cache, none).
let priceFeed = { items: [], src: '', upd: '', st: 'idle' };

// Các giá của một loại, xếp theo ngày.
const getPrices = n => priceFeed.items.filter(x => x.item == n).sort(sortByDate);

// Kiểm tra nội dung file giá, chỉ nhận mục hợp lệ.
function readPriceFeed(j) {
    const validItems = (j && Array.isArray(j.items) ? j.items : []).filter(x => x && PRICE_ITEMS.some(i => i[0] == x.item) && +x.v > 0).map((x, i) => ({
        id: 'f' + i,
        item: x.item,
        v: +x.v,
        where: String(x.where || '').slice(0, 80),
        date: /^\d{4}-\d\d-\d\d$/.test(x.date) ? x.date : todayString(),
        auto: 1
    }));
    priceFeed.items = validItems;
    priceFeed.src = String(j && j.source || '').slice(0, 80);
    priceFeed.upd = String(j && j.updated || '').slice(0, 40);
    return validItems.length;
}

// Vẽ lại trang khi tải xong giá hoặc cảnh báo. Màn hình thêm ao đầu tiên không hiện hai mục này,
// và đang nhập dở thì để yên, tránh xóa mất chữ vừa gõ.
function showFeed(page) {
    const locked = document.body.classList.contains('locked');
    if ((currentPage == page || currentPage == 'home') && !locked && !isTyping())
        renderPage();
}

// Tải file giá (prices.json).
async function loadPriceFeed() {
    try {
        const r = await fetch(ROOT + PRICE_FILE, { cache: 'no-store' });
        if (!r.ok)
            throw new Error('http');
        const j = await r.json();
        if (!readPriceFeed(j))
            throw new Error('rỗng');
        priceFeed.st = 'ok';
        try {
            localStorage.setItem('soao3feed', JSON.stringify(j));
        }
        catch (e) { }
    }
    catch (e) {
        priceFeed.items = [];
        priceFeed.st = 'none';
        try {
            const c = JSON.parse(localStorage.getItem('soao3feed') || 'null');
            if (c && readPriceFeed(c))
                priceFeed.st = 'cache';
        }
        catch (x) { }
    }
    showFeed('price');
}

// Nguồn cảnh báo: file JSON do chi cục hoặc cán bộ cập nhật. App không xác minh được nội dung file.
const ALERT_FILE = 'alerts.json';

// Trạng thái nguồn cảnh báo (giống priceFeed).
let alertFeed = { items: [], src: '', upd: '', st: 'idle' };

// Kiểm tra nội dung file cảnh báo, chỉ nhận mục hợp lệ.
function readAlertFeed(j) {
    const validItems = (j && Array.isArray(j.items) ? j.items : []).filter(x => x && x.kind && x.where).map((x, i) => ({
        id: 'a' + i,
        kind: String(x.kind).slice(0, 60),
        lv: ['Thông tin', 'Chú ý', 'Khẩn'].includes(x.lv) ? x.lv : 'Thông tin',
        where: String(x.where).slice(0, 80),
        note: String(x.note || '').slice(0, 300),
        url: /^https:\/\//.test(x.url || '') ? String(x.url).slice(0, 300) : '',
        date: /^\d{4}-\d\d-\d\d$/.test(x.date) ? x.date : todayString(),
        auto: 1
    }));
    alertFeed.items = validItems;
    alertFeed.src = String(j && j.source || '').slice(0, 80);
    alertFeed.upd = String(j && j.updated || '').slice(0, 40);
    return validItems.length;
}

// Tải file cảnh báo (alerts.json).
async function loadAlertFeed() {
    try {
        const r = await fetch(ROOT + ALERT_FILE, { cache: 'no-store' });
        if (!r.ok)
            throw new Error('http');
        const j = await r.json();
        if (!j || !Array.isArray(j.items))
            throw new Error('sai định dạng');
        readAlertFeed(j);
        alertFeed.st = 'ok';
        try {
            localStorage.setItem('soao3af', JSON.stringify(j));
        }
        catch (e) { }
    }
    catch (e) {
        alertFeed.items = [];
        alertFeed.st = 'none';
        try {
            const c = JSON.parse(localStorage.getItem('soao3af') || 'null');
            if (c && Array.isArray(c.items)) {
                readAlertFeed(c);
                alertFeed.st = 'cache';
            }
        }
        catch (x) { }
    }
    showFeed('alert');
}

// Cảnh báo từ file của cơ quan, mới nhất trước. (Cảnh báo do bà con tự nhập ở bản cũ chỉ
// lưu trên một máy, người khác không thấy, nên không còn dùng.)
const getAlerts = () => [...alertFeed.items].sort(sortByDate).reverse();

// Nhãn mức độ cảnh báo.
const levelTag = lv => `<span class="tag ${lv == 'Khẩn' ? 'bad' : lv == 'Chú ý' ? 'warn' : ''}">${escapeHtml(lv)}</span>`;

// ===== 7. CÁC TRANG =====

// Trạng thái giao diện (không lưu): trang đang mở, ao đang sửa, nhật ký vừa ghi,
// biểu đồ có đang mở không, chỉ số và số ngày của biểu đồ, số ngày nhật ký đang xem...
let currentPage = THIS_PAGE;

let editPondId = null;

let justSaved = [];

let reportView = null;

let startCropPond = null;

// Nhật ký hoặc khoản chi đang sửa, dạng 'logs:<mã>' hoặc 'costs:<mã>' ('' là không sửa gì).
let editKey = '';


let costScope = 'current';

let historyDays = 7;

let chartOpen = false;

let chartMetric = 'feed';

let chartDays = 30;

let costPond = 'all';

let costLimit = 20;

let guideTab = 'species';

let selectedSpecies = '';

let authMode = 'login';

let authEmail = '';

// Ao đang chọn ở trang Nhật ký (nhớ lần chọn trước, mặc định ao đầu tiên).
const currentPond = data => data.ponds.find(p => p.id == data.lastPond) || data.ponds[0];

// Thanh chọn ao (chỉ hiện khi có từ 2 ao).
const pondPicker = (data, pid, act) => data.ponds.length < 2 ? '' : `<div class="seg" role="group" aria-label="Chọn ao">${data.ponds.map(p => `<button class="chip ${p.id == pid ? 'on' : ''}" aria-pressed="${p.id == pid}" data-act="${act}" data-id="${p.id}">🐟 ${escapeHtml(p.name)}</button>`).join('')}</div>`;

// ----- ĐĂNG NHẬP / ĐĂNG KÝ -----
function renderLogin() {
    const reg = authMode == 'register';
    return `<div class="wrap pgx"><div class="auth">
      <div class="c"><div class="big">🦐</div>
      <h1 class="ph" style="margin-top:0">Sổ Ao</h1>
      <p class="mute" style="margin:0">Sổ tay điện tử cho hộ nuôi thủy sản</p></div>
 <section class="card">
      <div class="tabs" role="tablist"><button type="button" role="tab" aria-selected="${!reg}" class="${reg ? '' : 'on'}" data-act="authLogin">Đăng nhập</button><button type="button" role="tab" aria-selected="${reg}" class="${reg ? 'on' : ''}" data-act="authRegister">Đăng ký</button></div>
      <form id="authForm" novalidate>
      ${reg ? '<label>Họ tên<input id="un" autocomplete="name" placeholder="Ví dụ: Nguyễn Văn A"></label>' : ''}
      <label>Email<input id="up" type="email" inputmode="email" autocomplete="${reg ? 'email' : 'username'}" autocapitalize="none" placeholder="ví dụ: ten@gmail.com" value="${escapeHtml(authEmail)}"></label>
      <label>Mật khẩu<input id="uw" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}"${reg ? ' placeholder="Ít nhất 6 ký tự"' : ''}></label>
      ${reg ? '<label>Nhập lại mật khẩu<input id="uw2" type="password" autocomplete="new-password"></label>' : ''}
      <p class="err" id="ue" role="alert"></p>
      <button class="btn full" type="submit" style="margin-top:4px">${reg ? 'Tạo tài khoản' : 'Đăng nhập'}</button></form>
      ${reg ? '' : '<p class="c" style="margin:14px 0 0"><button type="button" class="lnkb" data-act="forgot">Quên mật khẩu?</button></p>'}
      <p class="mute c" style="margin:14px 0 0">${reg ? 'Đã có tài khoản? <button type="button" class="lnkb" data-act="authLogin">Đăng nhập</button>' : 'Chưa có tài khoản? <button type="button" class="lnkb" data-act="authRegister">Đăng ký ngay</button>'}</p></section>
 <div class="note">${firebaseReady() ? 'Dữ liệu lưu theo tài khoản: đăng nhập trên máy nào cũng thấy ao, nhật ký và chi phí của bạn.' : `⚠️ ${firebaseError({ code: 'no-config' })}`}</div>
      </div></div>`;
}

// ----- CHỜ TẢI DỮ LIỆU (đăng nhập lần đầu trên máy này) -----
function renderLoading() {
    return `<div class="wrap pgx"><div class="auth c">
      <div class="big">${syncError ? '⚠️' : '☁️'}</div>
      <h1 class="ph" style="margin-top:0">${syncError ? 'Chưa tải được dữ liệu' : 'Đang tải dữ liệu của bạn...'}</h1>
      <p class="mute" role="status">${escapeHtml(syncError || 'Lần đầu đăng nhập trên máy này nên cần chờ một chút.')}</p>
      ${syncError ? '<button class="btn" data-act="retrySync">Thử lại</button>' : ''}
      <p class="mute">${escapeHtml(account.email)} <button type="button" class="lnkb" data-act="logout">Đăng xuất</button></p>
      </div></div>`;
}

// ----- BẮT BUỘC THÊM AO ĐẦU TIÊN (tài khoản chưa có ao nào) -----
function renderOnboarding() {
    const name = escapeHtml(currentUser().name);
    return `<div class="wrap pgx"><div class="auth">
      <div class="steps"><span class="on">1. Tạo tài khoản ✓</span><span class="cur">2. Thêm ao nuôi</span><span>3. Dùng Sổ Ao</span></div>
      <h1 class="ph">Chào ${name} 👋</h1>
      <p class="mute" style="margin:0">Để bắt đầu, hãy thêm ít nhất một ao nuôi. Nhật ký, chi phí và cẩm nang đều gắn với ao của bạn. Sau khi lưu ao, mọi chức năng khác sẽ mở.</p>
 ${oldDataCard()}
 ${pondForm(null)}
      <p class="mute c">Không phải ${name}? <button type="button" class="lnkb" data-act="logout">Đăng xuất</button></p>
      </div></div>`;
}

// ----- TRANG CHỦ -----
function renderHome() {
    const data = getData();
    const user = currentUser();
    const today = todayString();
    const now = new Date();
    const hour = now.getHours();
    const greet = hour < 11 ? 'Chào buổi sáng' : hour < 13 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
    const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'long' }).format(now);
    const todayLogs = activeRecords(data, data.logs).filter(l => l.date == today);
    const activePonds = data.ponds.filter(p => p.crop);
    const pondsNotLogged = activePonds.filter(p => !todayLogs.some(l => l.pond == p.id));
    const month = today.slice(0, 7);
    const monthSpent = data.costs.filter(c => c.cat != INCOME && c.date.slice(0, 7) == month).reduce((a, c) => a + c.amt, 0);
    const totals = calcTotals(activeRecords(data, data.costs));
    const net = totals.income - totals.spent;
    const latestAlert = getAlerts(data)[0];
    return `<section class="hero sm">
      <div class="wrap"><span class="pill">📅 ${weekday.charAt(0).toUpperCase() + weekday.slice(1)}, ${formatDate(today)}</span>
      <h1>${greet}, ${escapeHtml(user.name)}</h1>
      <p>${!activePonds.length ? 'Các ao đang nghỉ. Khi chuẩn bị nuôi lại, hãy bấm "Bắt đầu vụ mới" ở trang Ao nuôi.' : pondsNotLogged.length ? `Hôm nay còn ${pondsNotLogged.length}/${activePonds.length} ao chưa ghi nhật ký.` : `Bạn đã ghi nhật ký cho cả ${activePonds.length} ao hôm nay. 👍`}</p>
 <div class="row2"><button class="btn sun" data-go="log">📒 Ghi nhật ký</button><button class="btn ghost" data-go="guide">📖 Cẩm nang</button></div></div>
 <svg class="wave" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 30C240 70 480 0 720 25s480 45 720 5V60H0z" fill="var(--bg)"/></svg></section>
 <div class="wrap">
      <div class="grid st">${statBox('Số ao', data.ponds.length)}${statBox('Ghi hôm nay', todayLogs.length + ' lần')}${statBox('Chi tháng này', formatNumber(monthSpent) + ' đ')}${statBox(net >= 0 ? 'Lãi vụ này (tạm tính)' : 'Lỗ vụ này (tạm tính)', formatNumber(Math.abs(net)) + ' đ', totals.income || totals.spent ? (net >= 0 ? 'ok' : 'bad') : '')}</div>
 ${latestAlert && latestAlert.lv != 'Thông tin' ? `<div class="card alertc"><div class="card-h"><h2>🚨 Cảnh báo mới</h2>${levelTag(latestAlert.lv)}</div><b>${escapeHtml(latestAlert.kind)}</b> · ${escapeHtml(latestAlert.where)}<br><span class="mute">${formatDate(latestAlert.date)} ${escapeHtml(latestAlert.note)}</span><br><button class="btn alt sm" data-go="alert">Xem cảnh báo</button></div>` : ''}
 ${oldDataCard()}
 <div class="card">
      <div class="card-h"><h2>🐟 Ao của bạn hôm nay</h2><button class="btn alt sm" data-go="pond" style="margin:0">Quản lý ao</button></div>
      ${data.ponds.map(p => {
        if (!p.crop)
            return `<div class="li"><span><b>${escapeHtml(p.name)}</b><br>${ageTag(p)}</span><button class="btn alt sm" data-go="pond">Bắt đầu vụ mới</button></div>`;
        const n = todayLogs.filter(l => l.pond == p.id).length;
        const last = activeLogs(data, p.id).sort(sortLog).pop();
        return `<div class="li"><span><b>${escapeHtml(p.name)}</b> <span class="mute">· ${escapeHtml(p.sp)}</span><br>${ageTag(p)} ${n ? `<span class="tag">✓ Đã ghi ${n} lần</span>` : `<span class="tag warn">Chưa ghi hôm nay</span>`}${!n && last ? ` <span class="mute small">Lần cuối: ${dayLabel(last.date)}</span>` : ''}</span><button class="btn ${n ? 'alt ' : ''}sm" data-act="logPond" data-id="${p.id}">${n ? 'Ghi thêm' : 'Ghi ngay'}</button></div>`;
    }).join('')}</div>
 <h2 class="sec">Chức năng</h2>
      <div class="grid tiles">${[
        ['log', '📒', 'Nhật ký nuôi', 'Cho ăn, đo nước, biểu đồ'],
        ['pond', '🐟', 'Quản lý ao nuôi', 'Thêm ao, vụ nuôi, báo cáo vụ'],
        ['cost', '💰', 'Quản lý chi phí', 'Chi, thu, lãi lỗ, giá thành'],
        ['price', '📈', 'Giá thị trường', 'Giá tôm cá, thức ăn'],
        ['guide', '📖', 'Cẩm nang kỹ thuật', 'Theo loài, theo mùa, xử lý nhanh'],
        ['alert', '🚨', 'Cảnh báo dịch bệnh', 'Tin báo, nhận biết, báo dịch']
    ].map(x => `<button class="card tile" data-go="${x[0]}"><span aria-hidden="true">${x[1]}</span><b>${x[2]}</b><span class="mute">${x[3]}</span></button>`).join('')}</div>
 ${latestAlert && latestAlert.lv == 'Thông tin' ? `<div class="card">${levelTag(latestAlert.lv)} <b>${escapeHtml(latestAlert.kind)}</b> · ${escapeHtml(latestAlert.where)}<br><span class="mute">${formatDate(latestAlert.date)} ${escapeHtml(latestAlert.note)}</span></div>` : ''}</div>`;
}

// ----- QUẢN LÝ AO NUÔI -----

// Khung nhập ao. pond = null là thêm ao mới, có pond là sửa ao đó.
const pondForm = pond => {
    const p = pond || {};
    const first = !getData().ponds.length;
    return `<div class="card" id="pondForm">
      <h2>${pond ? '✏️ Sửa ao: ' + escapeHtml(p.name) : first ? '🐟 Thêm ao nuôi đầu tiên' : '➕ Thêm ao mới'}</h2>
      <label>Tên ao<input id="pn" placeholder="Ví dụ: Ao 1, Ao sau nhà" value="${escapeHtml(p.name || '')}"></label>
      <label>Đối tượng nuôi<select id="ps">${SPECIES_LIST.map(s => `<option ${s == p.sp ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
 <div class="form2"><label>Diện tích (m²)<input id="pa" type="text" inputmode="decimal" autocomplete="off" value="${inputValue(p.area || '')}"></label>
      ${pond && !pond.crop ? '' : `<label>Ngày thả giống<input id="pd" type="date" value="${escapeHtml(p.stock || '')}"></label>`}</div>
      <label>Ghi chú<input id="pt" placeholder="Nguồn giống, mật độ thả..." value="${escapeHtml(p.note || '')}"></label>
 <div class="row2"><button class="btn" data-act="savePond">${pond ? 'Lưu thay đổi' : first ? 'Lưu ao và bắt đầu' : 'Lưu ao'}</button>${pond ? '<button class="btn alt" data-act="cancelEdit">Hủy</button>' : ''}</div></div>`;
};

// Khung bắt đầu vụ mới cho một ao đang nghỉ.
const cropForm = p => `<div class="card" id="cropForm">
      <h2>🌱 Bắt đầu vụ mới · ${escapeHtml(p.name)}</h2>
      <p class="mute small" style="margin:0">Nhật ký và chi phí từ bây giờ sẽ tính vào vụ này. Số liệu các vụ trước vẫn giữ nguyên.</p>
      <div class="form2"><label>Tên vụ<input id="kn" value="Vụ ${p.crops.length + 1}"></label>
      <label>Đối tượng nuôi<select id="ks">${SPECIES_LIST.map(s => `<option ${s == p.sp ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
      <label>Ngày bắt đầu<input id="kb" type="date" value="${todayString()}" max="${todayString()}"></label>
      <label>Ngày thả giống<input id="kd" type="date"></label></div>
      <p class="mute small" style="margin:8px 0 0">Nên bắt đầu vụ từ lúc cải tạo ao để tính đủ chi phí. Chưa thả giống thì để trống ngày thả, bổ sung sau ở nút Sửa.</p>
 <div class="row2"><button class="btn" data-act="startCrop">Bắt đầu vụ</button><button class="btn alt" data-act="cancelCrop">Hủy</button></div></div>`;

// Báo cáo một vụ nuôi (vụ đang nuôi thì số liệu là tạm tính). Có ending thì hiện thêm khung xác nhận kết thúc.
function renderReport(data, pond, crop) {
    const r = cropReport(data, pond, crop);
    const active = !crop.end;
    const isLast = pond.crops[pond.crops.length - 1] == crop;
    const missing = [
        !r.harvest && 'Chưa ghi <b>Thu hoạch</b> (kg) nên chưa tính được giá thành và FCR.',
        !r.feed && 'Chưa ghi <b>Cho ăn</b> (kg) nên chưa tính được FCR.',
        !r.income && `Chưa ghi khoản <b>${INCOME}</b> nên lãi lỗ chưa có tiền bán.`,
        !r.spent && 'Chưa ghi khoản chi nào nên chưa có giá thành.'
    ].filter(Boolean);
    return `<div class="wrap pgx">${pageHead('📋', `Báo cáo ${escapeHtml(crop.name)} · ${escapeHtml(pond.name)}`, `${escapeHtml(crop.sp)} · từ ${formatDate(crop.start)} đến ${active ? 'nay (đang nuôi, số liệu tạm tính)' : formatDate(crop.end)}`)}
 <button class="btn alt sm" data-act="closeReport">← Về danh sách ao</button>
 <div class="grid st">${statBox(r.net >= 0 ? 'Lãi' : 'Lỗ', formatNumber(Math.abs(r.net)) + ' đ', r.spent || r.income ? (r.net >= 0 ? 'ok' : 'bad') : '')}${statBox('Tổng chi', formatNumber(r.spent) + ' đ')}${statBox('Tổng thu', formatNumber(r.income) + ' đ')}${statBox('Sản lượng', formatValue(r.harvest) + ' kg')}${statBox('Giá thành', r.unitCost === null ? '—' : formatNumber(r.unitCost) + ' đ/kg')}${statBox('Hệ số thức ăn (FCR)', r.fcr === null ? '—' : formatValue(r.fcr))}${statBox('Tổng thức ăn', formatValue(r.feed) + ' kg')}${statBox(crop.stock ? 'Số ngày từ khi thả' : 'Số ngày của vụ', r.days)}</div>
 ${missing.length ? `<div class="card"><h2>⚠️ Còn thiếu số liệu</h2><ul class="list">${missing.map(x => `<li>${x}</li>`).join('')}</ul>${active ? `<div class="row2">${r.harvest ? '' : `<button class="btn sm" data-act="logHarvest" data-id="${pond.id}">🧺 Ghi thu hoạch</button>`}<button class="btn alt sm" data-act="costOf" data-id="${pond.id}">💰 Ghi tiền bán, chi phí</button></div>` : ''}</div>` : ''}
 ${active && reportView.ending ? `<div class="card editing" id="endCard">
      <h2>🏁 Kết thúc ${escapeHtml(crop.name)}</h2>
      <p style="margin:0">Hãy xem lại số liệu ở trên. Sau khi kết thúc, ao chuyển sang trạng thái nghỉ và báo cáo được lưu lại. Nếu bấm nhầm, bạn có thể mở lại vụ.</p>
      <label>Ngày kết thúc<input id="ke" type="date" value="${todayString()}" min="${escapeHtml(crop.start)}" max="${todayString()}"></label>
      <div class="row2"><button class="btn" data-act="endCrop">Xác nhận kết thúc vụ</button><button class="btn alt" data-act="closeReport">Chưa kết thúc</button></div></div>` : ''}
 <div class="card">
      <h2>📊 Chi theo hạng mục</h2>${Object.keys(r.byCat).length ? barChart(Object.entries(r.byCat).sort((x, y) => y[1] - x[1])) : emptyBox('Chưa có khoản chi.')}</div>
 <div class="note">Giá thành = tổng chi ÷ sản lượng. FCR = tổng thức ăn ÷ sản lượng: số kg thức ăn để được 1 kg tôm cá, càng thấp càng tốt.${active ? ' Khi mới thu tỉa một phần, giá thành và FCR sẽ cao hơn thực tế; xem lại sau khi thu hết.' : ''}</div>
 ${historyCard(data, pond, crop.id)}
 ${!active && isLast && !pond.crop ? `<p class="c"><button class="btn alt sm" data-act="reopenCrop">↩️ Mở lại vụ này</button></p>` : ''}</div>`;
}

function renderPond() {
    const data = getData();
    const rp = reportView && data.ponds.find(p => p.id == reportView.pond);
    if (rp && cropOf(rp, reportView.crop))
        return renderReport(data, rp, cropOf(rp, reportView.crop));
    const starting = data.ponds.find(p => p.id == startCropPond && !p.crop);
    const editing = data.ponds.find(p => p.id == editPondId);
    const totalArea = data.ponds.reduce((a, p) => a + (+p.area || 0), 0);
    return `<div class="wrap pgx">${pageHead('🐟', 'Quản lý ao nuôi', `${data.ponds.length} ao${totalArea ? ' · tổng ' + formatNumber(totalArea) + ' m²' : ''}. Bấm "Ghi nhật ký" ở từng ao để ghi nhanh.`)}
 <div class="grid">${data.ponds.map(p => {
        const crop = cropOf(p);
        const logs = activeLogs(data, p.id);
        const last = [...logs].sort(sortLog).pop();
        const spent = crop ? cropReport(data, p, crop).spent : 0;
        const past = p.crops.filter(c => c.end).reverse();
        return `<article class="card pond ${p.id == editPondId ? 'editing' : ''}">
      <div class="card-h"><h2>${escapeHtml(p.name)}</h2>${ageTag(p)}</div>
      <p class="mute" style="margin:0">${escapeHtml(p.sp)}${p.area ? ' · ' + formatNumber(p.area) + ' m²' : ''}${p.stock ? ' · thả ngày ' + formatDate(p.stock) : ''}</p>
      ${p.note ? `<p class="small" style="margin:6px 0 0">${escapeHtml(p.note)}</p>` : ''}
      ${crop ? `<div class="mini"><span>🌱 <b>${escapeHtml(crop.name)}</b></span><span>📒 ${logs.length} lần ghi</span><span>🕑 ${last ? 'Ghi gần nhất: ' + dayLabel(last.date) : 'Chưa ghi nhật ký'}</span><span>💰 Đã chi ${formatNumber(spent)} đ</span></div>` : '<p class="small" style="margin:8px 0 0">Vụ trước đã kết thúc. Bắt đầu vụ mới để ghi nhật ký và chi phí.</p>'}
      <div class="row2">${crop ? `<button class="btn sm" data-act="logPond" data-id="${p.id}">📒 Ghi nhật ký</button><button class="btn alt sm" data-act="showReport" data-id="${p.id}" data-v="${crop.id}">📋 Báo cáo vụ</button><button class="btn alt sm" data-act="askEndCrop" data-id="${p.id}" data-v="${crop.id}">🏁 Kết thúc vụ</button>` : `<button class="btn sm" data-act="askStartCrop" data-id="${p.id}">🌱 Bắt đầu vụ mới</button>`}<button class="btn alt sm" data-act="editPond" data-id="${p.id}">✏️ Sửa</button><button class="btn alt sm" data-del="ponds:${p.id}" data-warn="Chạm lại: xóa ao và mọi vụ">Xóa</button></div>
      ${past.length ? `<details class="past"><summary>📚 Các vụ trước (${past.length})</summary>${past.map(c => {
            const r = cropReport(data, p, c);
            return `<div class="li"><span><b>${escapeHtml(c.name)}</b> <span class="mute small">${formatDate(c.start)} – ${formatDate(c.end)}</span><br><b style="color:var(--${r.net >= 0 ? 'ok' : 'bad'})">${r.net >= 0 ? 'Lãi' : 'Lỗ'} ${formatNumber(Math.abs(r.net))} đ</b>${r.fcr === null ? '' : ` · FCR ${formatValue(r.fcr)}`}</span><button class="btn alt sm" data-act="showReport" data-id="${p.id}" data-v="${c.id}">Báo cáo</button></div>`;
        }).join('')}</details>` : ''}</article>`;
    }).join('')}</div>
 ${starting ? cropForm(starting) : pondForm(editing || null)}</div>`;
}

// ----- NHẬT KÝ NUÔI -----
// Thứ tự: chọn ao -> lần ghi gần nhất -> khung ghi mới -> lịch sử theo ngày -> biểu đồ (bấm mới tải).
function renderLog() {
    const data = getData();
    const pond = currentPond(data);
    const type = singleType(data);
    const head = pageHead('📒', 'Nhật ký nuôi', 'Ghi cho ăn, đo nước và diễn biến của ao mỗi ngày. Lần ghi trước luôn hiện sẵn để so sánh.') + pondPicker(data, pond.id, 'pickPond');
    if (!pond.crop)
        return `<div class="wrap pgx">${head}<div class="card c"><div class="big">🌱</div><h2>${escapeHtml(pond.name)} đang nghỉ</h2><p class="mute">Vụ trước đã kết thúc. Bắt đầu vụ mới ở trang Ao nuôi để ghi tiếp; nhật ký vụ cũ nằm trong báo cáo của vụ đó.</p><button class="btn" data-go="pond">Đến trang Ao nuôi</button></div></div>`;
    const single = data.logMode == 'single';
    const tabs = `<div class="tabs" role="tablist"><button role="tab" aria-selected="${!single}" class="${single ? '' : 'on'}" data-act="logMode" data-v="quick">⚡ Ghi nhanh đo nước</button><button role="tab" aria-selected="${single}" class="${single ? 'on' : ''}" data-act="logMode" data-v="single">✍️ Cho ăn, mục khác</button></div>`;
    return `<div class="wrap pgx">${head}
 ${latestCard(data, pond)}
 ${!single ? quickForm(data, pond, tabs) : `<div class="card" id="logForm">
      <h2>✍️ Ghi nhật ký · ${escapeHtml(pond.name)}</h2>
      ${tabs}
      <div class="chips" role="group" aria-label="Loại nhật ký">${Object.entries(LOG_TYPES).filter(([k]) => !QUICK_METRICS.includes(k)).map(([k, t]) => `<button class="chip ${k == type ? 'on' : ''}" aria-pressed="${k == type}" data-act="pickType" data-v="${k}">${t.icon} ${t.name}</button>`).join('')}</div>
      <div class="form2"><label>Ngày<input id="ld" type="date" value="${todayString()}" max="${todayString()}"></label>
      <label>Giờ<input id="lh" type="time" value="${nowTime()}"></label></div>
      <label id="lvw">Giá trị <span id="lu" class="mute"></span><input id="lv" type="text" inputmode="decimal" autocomplete="off"></label>
      <p class="hint" id="lprev"></p>
      <label>Ghi chú<input id="ln"></label>
 <button class="btn" data-act="addLog">💾 Lưu nhật ký</button></div>`}
 ${historyCard(data, pond)}
 ${chartCard(data, pond)}</div>`;
}

// Khung ghi nhanh: pH, độ mặn, nhiệt độ, oxy nhập cùng lúc, lưu một lần. Ô nào không đo thì để trống.
const quickForm = (data, pond, tabs) => `<div class="card" id="quickForm">
      <h2>⚡ Ghi nhanh một lần đo · ${escapeHtml(pond.name)}</h2>
      ${tabs}
      <div class="form2"><label>Ngày<input id="ld" type="date" value="${todayString()}" max="${todayString()}"></label>
      <label>Giờ<input id="lh" type="time" value="${nowTime()}"></label></div>
      <div class="form2 nums">${QUICK_METRICS.map(k => {
    const t = LOG_TYPES[k];
    const prev = latestLog(data, pond.id, k);
    const r = rangeOf(pond, k);
    return `<label>${t.icon} ${t.name}${t.unit ? ` <span class="mute">(${t.unit})</span>` : ''}<input id="q-${k}" class="qi" type="text" inputmode="decimal" autocomplete="off"><span class="qh">${prev ? `Lần trước: ${formatValue(prev.val)} (${dayLabel(prev.date).toLowerCase()})` : 'Chưa có lần đo trước'}${r ? `<br>Tham khảo: ${rangeText(r)}` : ''}</span></label>`;
}).join('')}</div>
      <p class="mute small" style="margin:10px 0 0">Không đo chỉ số nào thì để trống ô đó.</p>
      <label>Ghi chú <span class="mute">(không bắt buộc)</span><input id="qn" class="qi" placeholder="Trời mưa, quạt đang tắt, đo ngoài kênh..."></label>
 <button class="btn" data-act="addQuick">💾 Lưu lần đo</button></div>`;

// Khung "Lần ghi gần nhất": số đo mới nhất của từng chỉ số, kèm so với khoảng tham khảo.
function latestCard(data, pond) {
    const logs = activeLogs(data, pond.id);
    if (!logs.length)
        return `<div class="card"><h2>🕑 Lần ghi gần nhất</h2>${emptyBox(`${escapeHtml(pond.name)} chưa có nhật ký nào trong ${escapeHtml(cropOf(pond).name)}. Hãy ghi lần đầu ở khung bên dưới.`)}</div>`;
    const last = [...logs].sort(sortLog).pop();
    const today = todayString();
    const tiles = LATEST_METRICS.map(k => {
        const t = LOG_TYPES[k];
        const l = latestLog(data, pond.id, k);
        if (!l)
            return '';
        let value = logValue(l);
        let when = dayLabel(l.date) + (l.time ? ' ' + l.time : '');
        if (k == 'feed') {
            const todayFeed = logs.filter(x => x.type == 'feed' && x.date == today && x.val !== '');
            if (todayFeed.length) {
                value = formatValue(todayFeed.reduce((a, x) => a + +x.val, 0)) + ' kg';
                when = `Hôm nay · ${todayFeed.length} cữ`;
            }
            else
                when = 'Cữ gần nhất: ' + when;
        }
        return `<div class="metric"><span class="k">${t.icon} ${t.name}</span><span class="v">${value}</span><span class="w">${when}</span>${k == 'feed' ? '' : rangeTag(+l.val, rangeOf(pond, k))}</div>`;
    }).join('');
    const notes = logs.filter(l => (l.type == 'sick' || l.type == 'med') && daysBetween(l.date, today) <= 7).sort(sortLog).reverse().slice(0, 3);
    return `<div class="card">
      <div class="card-h"><h2>🕑 Lần ghi gần nhất</h2><span class="mute small">Cập nhật ${dayLabel(last.date).toLowerCase()}${last.time ? ' lúc ' + last.time : ''}</span></div>
      ${tiles ? `<div class="metrics">${tiles}</div>` : ''}
      ${notes.map(l => `<p class="hint">${LOG_TYPES[l.type].icon} <b>${LOG_TYPES[l.type].name}</b> (${dayLabel(l.date)}): ${escapeHtml(l.note || logValue(l))}</p>`).join('')}
      ${rangeOf(pond, 'ph') || rangeOf(pond, 'sal') ? '<p class="mute small" style="margin:10px 0 0">TK: khoảng tham khảo trong Cẩm nang cho ' + escapeHtml(pond.sp) + '.</p>' : ''}</div>`;
}

// Cập nhật khung ghi nhật ký theo loại đang chọn (đơn vị, gợi ý, lần ghi trước) mà không vẽ lại cả trang.
function updateLogForm() {
    const data = getData();
    const pond = currentPond(data);
    const type = singleType(data);
    const t = LOG_TYPES[type];
    document.querySelectorAll('[data-act=pickType]').forEach(b => {
        b.classList.toggle('on', b.dataset.v == type);
        b.setAttribute('aria-pressed', b.dataset.v == type);
    });
    $('#lvw').hidden = !t.num;
    $('#lu').textContent = t.unit ? `(${t.unit})` : '';
    $('#ln').placeholder = t.hint || 'Ghi thêm nếu cần';
    const prev = latestLog(data, pond.id, type);
    const r = rangeOf(pond, type);
    let hint = prev ? `↩️ Lần trước: <b>${logValue(prev) || escapeHtml(prev.note)}</b>${logValue(prev) && prev.note ? ' · ' + escapeHtml(prev.note) : ''} <span class="mute">(${dayLabel(prev.date)}${prev.time ? ' ' + prev.time : ''})</span>` : `Chưa có lần ghi "${t.name}" nào cho ao này.`;
    if (type == 'feed') {
        const fed = activeLogs(data, pond.id).filter(l => l.type == 'feed' && l.date == todayString() && l.val !== '');
        if (fed.length)
            hint += `<br>🍤 Hôm nay đã cho ăn <b>${formatValue(fed.reduce((a, l) => a + +l.val, 0))} kg</b> trong ${fed.length} cữ.`;
    }
    if (r)
        hint += `<br>📖 Khoảng tham khảo cho ${escapeHtml(pond.sp)}: <b>${rangeText(r)}${t.unit ? ' ' + t.unit : ''}</b>`;
    $('#lprev').innerHTML = hint;
}

// Hai nút Sửa, Xóa của một nhật ký hoặc khoản chi.
const recordButtons = key => `<span class="acts"><button class="btn alt sm" data-act="editRecord" data-v="${key}">Sửa</button><button class="btn alt sm" data-del="${key}">Xóa</button></span>`;

// Khung sửa một nhật ký, hiện ngay tại dòng đó trong danh sách.
const logEditForm = l => {
    const t = LOG_TYPES[l.type] || LOG_TYPES.sick;
    return `<div class="editbox"><b>✏️ Sửa: ${t.icon} ${t.name}</b>
      <div class="form2"><label>Ngày<input id="ed" class="ei" type="date" value="${escapeHtml(l.date)}" max="${todayString()}"></label>
      <label>Giờ<input id="eh" class="ei" type="time" value="${escapeHtml(l.time)}"></label></div>
      ${t.num ? `<label>Giá trị ${t.unit ? `<span class="mute">(${t.unit})</span>` : ''}<input id="ev" class="ei" type="text" inputmode="decimal" autocomplete="off" value="${escapeHtml(inputValue(l.val))}"></label>` : ''}
      <label>Ghi chú<input id="en" class="ei" value="${escapeHtml(l.note)}"></label>
      <div class="row2"><button class="btn" data-act="saveRecord">Lưu thay đổi</button><button class="btn alt" data-act="cancelRecord">Hủy</button></div></div>`;
};

// Khung sửa một khoản chi hoặc thu.
const costEditForm = c => {
    const option = x => `<option ${x == c.cat ? 'selected' : ''}>${x}</option>`;
    return `<div class="editbox"><b>✏️ Sửa khoản</b>
      <div class="form2"><label>Ngày<input id="ed" class="ei" type="date" value="${escapeHtml(c.date)}"></label>
      <label>Loại<select id="ec"><optgroup label="Khoản chi">${COST_CATEGORIES.map(option).join('')}</optgroup><optgroup label="Khoản thu">${option(INCOME)}</optgroup></select></label></div>
      <label>Số tiền (đồng) <span id="eav" class="mute"></span><input id="ea" class="ei" type="text" inputmode="numeric" autocomplete="off" value="${formatNumber(c.amt)}"></label>
      <label>Ghi chú<input id="en" class="ei" value="${escapeHtml(c.note)}"></label>
      <div class="row2"><button class="btn" data-act="saveRecord">Lưu thay đổi</button><button class="btn alt" data-act="cancelRecord">Hủy</button></div></div>`;
};

// Khung lịch sử nhật ký của một vụ (mặc định vụ đang nuôi), nhóm theo ngày.
function historyCard(data, pond, cropId = pond.crop) {
    const logs = data.logs.filter(l => l.pond == pond.id && l.crop == cropId).sort(sortLog).reverse();
    const dates = [...new Set(logs.map(l => l.date))];
    const shown = dates.slice(0, historyDays);
    return `<div class="card">
      <div class="card-h"><h2>📜 Lịch sử nhật ký · ${escapeHtml(cropOf(pond, cropId).name)}</h2><span class="mute small">${logs.length} lần ghi</span></div>
      ${logs.length ? shown.map(d => {
        const items = logs.filter(l => l.date == d);
        const label = dayLabel(d);
        return `<div class="day"><div class="day-h"><b>${label}</b><span class="mute">${label == formatDate(d) ? '' : formatDate(d) + ' · '}${items.length} lần ghi</span></div>${items.map(l => {
            if (editKey == 'logs:' + l.id)
                return logEditForm(l);
            const t = LOG_TYPES[l.type] || LOG_TYPES.sick;
            return `<div class="li ${justSaved.includes(l.id) ? 'new' : ''}"><span>${t.icon} <b>${t.name}</b> ${logValue(l)}${justSaved.includes(l.id) ? ' <span class="tag">Vừa ghi</span>' : ''}<br><span class="mute small">${l.time ? l.time : ''}${l.time && l.note ? ' · ' : ''}${escapeHtml(l.note)}</span></span>${recordButtons('logs:' + l.id)}</div>`;
        }).join('')}</div>`;
    }).join('') : emptyBox('Chưa có nhật ký.')}
      ${dates.length > historyDays ? `<button class="btn alt sm" data-act="moreLogs">Xem thêm ngày cũ hơn (còn ${dates.length - historyDays} ngày)</button>` : ''}</div>`;
}

// Số liệu biểu đồ: mỗi ngày một điểm (cộng dồn với cho ăn, thay nước, thu hoạch; trung bình với số đo).
function chartSeries(data, pid, metric, days) {
    const from = days ? dateString(new Date(Date.now() - (days - 1) * 864e5)) : '';
    const byDate = {};
    activeLogs(data, pid).filter(l => l.type == metric && l.val !== '' && !isNaN(+l.val) && l.date >= from).forEach(l => {
        (byDate[l.date] = byDate[l.date] || []).push(+l.val);
    });
    return Object.entries(byDate).sort((x, y) => x[0] < y[0] ? -1 : 1).map(([d, v]) => [d, LOG_TYPES[metric].sum ? v.reduce((a, b) => a + b, 0) : v.reduce((a, b) => a + b, 0) / v.length]);
}

// Khung biểu đồ: mặc định chỉ có nút "Tải biểu đồ", bấm vào mới vẽ.
function chartCard(data, pond) {
    if (!chartOpen)
        return `<div class="card chart-closed"><div><h2>📊 Biểu đồ diễn biến</h2><p class="mute" style="margin:0">Xem lượng ăn, độ mặn, pH, nhiệt độ... của ${escapeHtml(pond.name)} theo từng ngày.</p></div><button class="btn" data-act="openChart">📊 Tải biểu đồ</button></div>`;
    const t = LOG_TYPES[chartMetric];
    const a = chartSeries(data, pond.id, chartMetric, chartDays);
    const vals = a.map(x => x[1]);
    const summary = !vals.length ? '' : t.sum
        ? `Tổng: <b>${formatValue(vals.reduce((x, y) => x + y, 0))} ${t.unit}</b> · Trung bình mỗi ngày có ghi: <b>${formatValue(vals.reduce((x, y) => x + y, 0) / vals.length)} ${t.unit}</b>`
        : `Thấp nhất: <b>${formatValue(Math.min(...vals))}</b> · Cao nhất: <b>${formatValue(Math.max(...vals))}</b> · Trung bình: <b>${formatValue(vals.reduce((x, y) => x + y, 0) / vals.length)}</b> ${t.unit}`;
    return `<div class="card" id="chartCard">
      <div class="card-h"><h2>📊 Biểu đồ diễn biến · ${escapeHtml(pond.name)}</h2><button class="btn alt sm" data-act="closeChart" style="margin:0">Ẩn biểu đồ</button></div>
      <div class="seg" role="group" aria-label="Chỉ số">${Object.entries(LOG_TYPES).filter(([, x]) => x.num).map(([k, x]) => `<button class="chip ${k == chartMetric ? 'on' : ''}" aria-pressed="${k == chartMetric}" data-act="chartMetric" data-v="${k}">${x.icon} ${x.name}</button>`).join('')}</div>
      <div class="seg" role="group" aria-label="Khoảng thời gian">${[[7, '7 ngày'], [14, '14 ngày'], [30, '30 ngày'], [0, 'Tất cả']].map(([d, n]) => `<button class="chip sm ${d == chartDays ? 'on' : ''}" aria-pressed="${d == chartDays}" data-act="chartDays" data-v="${d}">${n}</button>`).join('')}</div>
      <div id="chart" class="chart-box">${lineChart(a, { title: `${t.name} · ${pond.name}`, unit: t.unit, range: rangeOf(pond, chartMetric) })}</div>
      ${summary ? `<p class="small" style="margin:10px 0 0">${summary}</p>` : ''}
      <p class="mute small" style="margin:6px 0 0">${t.sum ? 'Mỗi điểm là tổng trong ngày.' : 'Mỗi điểm là trung bình các lần đo trong ngày.'}</p>
      <button class="btn" data-act="downloadChart" ${a.length < 2 ? 'disabled' : ''}>⬇️ Lưu ảnh biểu đồ</button></div>`;
}

// ----- QUẢN LÝ CHI PHÍ -----
function renderCost() {
    const data = getData();
    const pondOk = costPond == 'all' || data.ponds.some(p => p.id == costPond);
    if (!pondOk)
        costPond = 'all';
    // Mặc định chỉ tính vụ đang nuôi; chọn "Mọi vụ" để cộng cả các vụ trước.
    const inScope = list => (costScope == 'all' ? list : activeRecords(data, list)).filter(r => costPond == 'all' || r.pond == costPond);
    const costs = inScope(data.costs);
    const hasPast = data.ponds.some(p => p.crops.some(c => c.end));
    const growing = data.ponds.filter(p => p.crop);
    const totals = calcTotals(costs);
    const net = totals.income - totals.spent;
    const harvestKg = inScope(data.logs).filter(l => l.type == 'harvest').reduce((a, l) => a + (+l.val || 0), 0);
    const byCat = {};
    costs.filter(c => c.cat != INCOME).forEach(c => byCat[c.cat] = (byCat[c.cat] || 0) + c.amt);
    const list = [...costs].sort(sortByDate).reverse();
    const formPond = costPond == 'all' ? currentPond(data).id : costPond;
    const canAdd = costPond == 'all' ? growing.length : growing.some(p => p.id == costPond);
    return `<div class="wrap pgx">${pageHead('💰', 'Quản lý chi phí', 'Ghi các khoản chi, khoản thu để biết lãi lỗ và giá thành mỗi ký.')}
 ${data.ponds.length > 1 ? `<div class="seg" role="group" aria-label="Lọc theo ao"><button class="chip ${costPond == 'all' ? 'on' : ''}" data-act="costPond" data-id="all">Tất cả ao</button>${data.ponds.map(p => `<button class="chip ${p.id == costPond ? 'on' : ''}" data-act="costPond" data-id="${p.id}">🐟 ${escapeHtml(p.name)}</button>`).join('')}</div>` : ''}
 ${hasPast ? `<div class="seg" role="group" aria-label="Phạm vi vụ nuôi">${[['current', 'Vụ đang nuôi'], ['all', 'Mọi vụ']].map(([k, n]) => `<button class="chip sm ${k == costScope ? 'on' : ''}" aria-pressed="${k == costScope}" data-act="costScope" data-v="${k}">${n}</button>`).join('')}</div>` : ''}
 <div class="grid st">${statBox('Tổng chi', formatNumber(totals.spent) + ' đ')}${statBox('Tổng thu', formatNumber(totals.income) + ' đ')}${statBox(net >= 0 ? 'Lãi tạm tính' : 'Lỗ tạm tính', formatNumber(Math.abs(net)) + ' đ', net >= 0 ? 'ok' : 'bad')}${statBox('Giá thành', harvestKg && totals.spent ? formatNumber(totals.spent / harvestKg) + ' đ/kg' : '—')}</div>
 <div class="card">
      <h2>➕ Thêm khoản</h2>
      ${!canAdd ? `<p class="mute" style="margin:0">Ao đang nghỉ nên chưa ghi được khoản mới. Hãy bắt đầu vụ mới, hoặc mở lại vụ vừa kết thúc trong báo cáo vụ.</p><button class="btn sm" data-go="pond">Đến trang Ao nuôi</button></div>` : `<div class="form2"><label>Ao<select id="cp">${pondOptions({ ponds: growing }, formPond)}</select></label>
      <label>Ngày<input id="cd" type="date" value="${todayString()}"></label></div>
      <label>Loại<select id="cc"><optgroup label="Khoản chi">${COST_CATEGORIES.map(c => `<option>${c}</option>`).join('')}</optgroup><optgroup label="Khoản thu"><option>${INCOME}</option></optgroup></select></label>
      <label>Số tiền (đồng) <span id="cav" class="mute"></span><input id="ca" type="text" inputmode="numeric" autocomplete="off" placeholder="Ví dụ: 1.500.000"></label>
      <label>Ghi chú<input id="cn" placeholder="Mua ở đâu, bao nhiêu bao..."></label>
 <button class="btn" data-act="addCost">💾 Lưu khoản</button></div>`}
 <div class="card">
      <div class="card-h"><h2>📜 Danh sách khoản</h2><span class="mute small">${list.length} khoản</span></div>
      ${list.length ? list.slice(0, costLimit).map(c => {
        if (editKey == 'costs:' + c.id)
            return costEditForm(c);
        const p = data.ponds.find(x => x.id == c.pond);
        const inc = c.cat == INCOME;
        return `<div class="li"><span><b>${escapeHtml(c.cat)}</b> · ${escapeHtml(p ? p.name : '')}${p && costScope == 'all' ? ' · ' + escapeHtml(cropOf(p, c.crop).name) : ''}<br><span class="mute small">${formatDate(c.date)} ${escapeHtml(c.note)}</span></span><span class="r"><b style="color:var(--${inc ? 'ok' : 'bad'})">${inc ? '+' : '−'}${formatNumber(c.amt)} đ</b>${recordButtons('costs:' + c.id)}</span></div>`;
    }).join('') : emptyBox('Chưa có khoản nào.')}
      ${list.length > costLimit ? '<button class="btn alt sm" data-act="moreCosts">Xem thêm</button>' : ''}</div>
 <div class="card">
      <h2>📊 Chi theo hạng mục</h2>${Object.keys(byCat).length ? barChart(Object.entries(byCat).sort((x, y) => y[1] - x[1])) : emptyBox('Chưa có khoản chi.')}
      <p class="mute small">Giá thành = tổng chi chia cho sản lượng đã ghi ở mục Thu hoạch trong Nhật ký.</p></div></div>`;
}

// ----- GIÁ THỊ TRƯỜNG -----
function renderPrice() {
    const row = ([n, u]) => {
        const a = getPrices(n);
        if (!a.length)
            return `<div class="li"><span><b>${n}</b><br><span class="mute small">Chưa có giá</span></span></div>`;
        const l = a[a.length - 1];
        const p = a[a.length - 2];
        const df = p ? l.v - p.v : 0;
        const cls = df == 0 ? 'warn' : ((df > 0) !== n.startsWith('Thức ăn') ? '' : 'bad');
        return `<div class="li"><span><b>${n}</b><br><span class="mute small">${escapeHtml(l.where)}<br>Ngày ${formatDate(l.date)}</span></span><span class="r prc"><b>${formatNumber(l.v)}</b> <span class="mute small">${u}</span>${p ? `<br><span class="tag ${cls}">${df < 0 ? '▼' : df > 0 ? '▲' : '='} ${formatNumber(Math.abs(df))}</span><br>${miniChart(a.slice(-8).map(x => x.v))}` : ''}</span></div>`;
    };
    const isFeed = x => x[0].startsWith('Thức ăn');
    const status = { idle: 'Đang tải giá...', cache: 'Chưa tải được giá mới, đang hiện giá của lần xem trước.', none: 'Chưa có bảng giá hoặc chưa tải được. Hãy thử mở lại trang.' }[priceFeed.st];
    return `<div class="wrap pgx">${pageHead('📈', 'Giá thị trường', 'Giá tôm, cá tại ao và giá thức ăn, kèm ngày và nguồn.')}
 ${status ? `<p class="note">${status}</p>` : ''}
 <div class="pair"><div class="card">
      <h2>🦐 Tôm, cá</h2>${PRICE_ITEMS.filter(x => !isFeed(x)).map(row).join('')}</div>
 <div class="card">
      <h2>🌾 Thức ăn</h2>${PRICE_ITEMS.filter(isFeed).map(row).join('')}</div></div></div>`;
}


// ----- CẨM NANG KỸ THUẬT -----
function renderGuide() {
    const data = getData();
    if (!SPECIES_GUIDE[selectedSpecies])
        selectedSpecies = data.ponds.map(p => p.sp).find(s => SPECIES_GUIDE[s]) || 'Tôm thẻ chân trắng';
    const tabs = [['species', '🐟 Theo loài'], ['daily', '🗓️ Việc hằng ngày'], ['season', '🌦️ Theo mùa'], ['quick', '🚑 Xử lý nhanh']];
    const body = { species: guideSpecies, daily: guideDaily, season: guideSeason, quick: guideQuick }[guideTab] || guideSpecies;
    return `<div class="wrap pgx">${pageHead('📖', 'Cẩm nang kỹ thuật', 'Kỹ thuật theo loài, việc cần làm mỗi ngày, lịch theo mùa ở ĐBSCL và cách xử lý nhanh khi ao có vấn đề.')}
 <div class="seg tabs2" role="tablist">${tabs.map(([k, n]) => `<button class="chip ${k == guideTab ? 'on' : ''}" role="tab" aria-selected="${k == guideTab}" data-act="guideTab" data-v="${k}">${n}</button>`).join('')}</div>
 ${body(data)}
 <div class="note">Thông tin tham khảo từ tài liệu khuyến nông, nghiên cứu và quy chuẩn (cập nhật ${GUIDE_UPDATED}). Điều kiện mỗi vùng khác nhau; không thay tư vấn của kỹ thuật viên. App không đưa liều thuốc hay hóa chất.</div></div>`;
}

// Cẩm nang theo loài.
function guideSpecies(data) {
    const info = SPECIES_GUIDE[selectedSpecies];
    const mySpecies = data.ponds.map(p => p.sp);
    const myPonds = data.ponds.filter(p => p.sp == selectedSpecies);
    const keys = Object.keys(info.ranges);
    const tips = (data.tips || []).filter(t => t.sp == selectedSpecies);
    return `<div class="seg" role="group" aria-label="Chọn loài">${Object.keys(SPECIES_GUIDE).map(k => `<button class="chip ${k == selectedSpecies ? 'on' : ''}" aria-pressed="${k == selectedSpecies}" data-gs="${escapeHtml(k)}">${escapeHtml(k)}${mySpecies.includes(k) ? ' ⭐' : ''}</button>`).join('')}</div>
 <div class="card">
      <h2>${escapeHtml(selectedSpecies)}</h2>
      <p style="margin:0 0 6px">${info.intro}</p>
      <h3>📏 Thông số tham khảo</h3>
      <table class="kv">${info.params.map(x => `<tr><th>${x[0]}</th><td>${x[1]}</td></tr>`).join('')}</table>
 ${myPonds.length && keys.length ? `<h3>🐟 Ao của bạn so với khoảng tham khảo</h3>
      <table class="kv">${myPonds.map(p => keys.map(k => {
        const l = latestLog(data, p.id, k);
        return `<tr><th>${escapeHtml(p.name)} · ${LOG_TYPES[k].name}</th><td>${l ? `<b>${logValue(l)}</b> <span class="mute small">(${dayLabel(l.date)})</span> ${rangeTag(+l.val, info.ranges[k])}` : '<span class="tag warn">Chưa có số đo</span>'}</td></tr>`;
    }).join('')).join('')}</table>` : ''}</div>
 <div class="card">
      <h2>🔄 Các giai đoạn trong vụ nuôi</h2>${info.stages.map((x, i) => `<details ${i == 0 ? 'open' : ''}><summary>${i + 1}. ${x[0]}</summary><p style="margin:0 0 8px">${x[1]}</p></details>`).join('')}</div>
 <div class="grid">
      <div class="card"><h2>🍤 Cho ăn và chăm sóc</h2><ul class="list">${info.care.map(x => `<li>${x}</li>`).join('')}</ul></div>
      <div class="card"><h2>⚠️ Rủi ro thường gặp</h2><div class="chips">${info.risks.map(x => `<span class="tag bad">${x}</span>`).join('')}</div>
      <h3>Lưu ý riêng</h3><ul class="list">${info.extra.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul></div></div>
 <div class="card">
      <h2>📚 Nguồn tham khảo</h2>${info.src.map(x => `<p style="margin:4px 0"><a class="lnk" href="${escapeHtml(x[1])}" target="_blank" rel="noopener noreferrer">${escapeHtml(x[0])} ↗</a></p>`).join('')}
      <p class="mute small">Ô nào ghi "hỏi kỹ thuật viên" là chưa có số liệu đã kiểm chứng.</p></div>
 <div class="card">
      <h2>📝 Ghi chú kỹ thuật của tôi</h2>
      ${tips.length ? tips.map(t => `<div class="li"><span>${escapeHtml(t.t)}<br><span class="mute small">${formatDate(t.date)}</span></span><button class="btn alt sm" data-del="tips:${t.id}">Xóa</button></div>`).join('') : '<p class="mute small" style="margin:0">Chưa có ghi chú cho loài này.</p>'}
      <label>Điều học được từ kỹ thuật viên hoặc vụ trước<textarea id="gt" rows="2"></textarea></label><button class="btn sm" data-act="addTip">💾 Lưu ghi chú</button></div>`;
}

// Cẩm nang: việc hằng ngày và hằng tuần.
const guideDaily = () => `<div class="card">
      <h2>🗓️ Một ngày ở ao nuôi</h2>${DAILY_TASKS.map(x => `<div class="tl"><b class="time">${x[0]}</b><div><b>${x[1]}</b><p style="margin:2px 0 0">${x[2]}</p></div></div>`).join('')}
      <button class="btn sm" data-go="log">📒 Ghi số đo vào Nhật ký</button></div>
 <div class="card"><h2>📅 Việc mỗi tuần</h2><ul class="list">${WEEKLY_TASKS.map(x => `<li>${x}</li>`).join('')}</ul></div>`;

// Cẩm nang: lịch theo mùa ở ĐBSCL.
const guideSeason = () => {
    const m = new Date().getMonth() + 1;
    const nowIdx = m >= 12 || m <= 3 ? 0 : m <= 5 ? 1 : m <= 7 ? 2 : 3;
    return `<div class="grid">${SEASONS.map((x, i) => `<div class="card ${i == nowIdx ? 'now' : ''}"><div class="card-h"><h2>${x[0]}</h2>${i == nowIdx ? '<span class="tag">Đang vào mùa</span>' : ''}</div><p class="mute small" style="margin:0">${x[1]}</p><ul class="list">${x[2].map(t => `<li>${t}</li>`).join('')}</ul></div>`).join('')}</div>
 <p class="mute small">Thời gian các mùa thay đổi theo từng năm và từng tỉnh. Theo dõi thêm bản tin thời tiết, xâm nhập mặn của địa phương.</p>`;
};

// Cẩm nang: xử lý nhanh tình huống.
const guideQuick = () => `<div class="card">
      <h2>🚑 Khi ao có chuyện</h2><p class="mute small" style="margin:0 0 6px">Các bước an toàn nên làm ngay. Không thay cho chẩn đoán của kỹ thuật viên.</p>
      ${QUICK_FIXES.map(x => `<details><summary>${x[0]}</summary><p style="margin:0 0 6px" class="mute">${x[1]}</p><ol class="list">${x[2].map(s => `<li>${s}</li>`).join('')}</ol></details>`).join('')}</div>
 <div class="card"><h2>🦠 Nhận biết bệnh thường gặp</h2><p style="margin:0">Dấu hiệu và cách báo tin về các bệnh như đốm trắng, EHP, hoại tử gan tụy nằm ở trang Cảnh báo dịch bệnh.</p><button class="btn alt sm" data-go="alert">Xem trang Cảnh báo</button></div>`;

// ----- CẢNH BÁO DỊCH BỆNH -----
function renderAlert() {
    const alerts = getAlerts();
    const source = a => a.url ? `<a class="lnk small" href="${escapeHtml(a.url)}" target="_blank" rel="noopener noreferrer">Xem bản tin gốc (${escapeHtml(a.url.split('/')[2].replace(/^www\./, ''))}) ↗</a>` : `<span class="mute small">Nguồn: ${escapeHtml(alertFeed.src || 'chưa ghi')}</span>`;
    const empty = alertFeed.st == 'idle' ? 'Đang tải cảnh báo...' : alertFeed.st == 'none' ? 'Chưa tải được cảnh báo. Hãy thử mở lại trang.' : 'Hiện không có cảnh báo nào.';
    return `<div class="wrap pgx">${pageHead('🚨', 'Cảnh báo dịch bệnh', 'Tin cảnh báo mới, cách nhận biết bệnh thường gặp và cách báo dịch.')}
 <div class="card">
      <h2>📣 Cảnh báo gần đây</h2>
      ${alertFeed.st == 'cache' ? '<p class="note">Chưa tải được tin mới, đang hiện cảnh báo của lần xem trước.</p>' : ''}
      ${alerts.length ? alerts.slice(0, 10).map(a => `<div class="li"><div class="news"><div class="news-h"><b>${escapeHtml(a.kind)}</b>${levelTag(a.lv)}</div>
      <p class="mute small">${formatDate(a.date)} · ${escapeHtml(a.where)}</p>
      <p>${escapeHtml(a.note)}</p>${source(a)}</div></div>`).join('') : emptyBox(empty)}
      <p class="morenews"><a class="lnk" href="https://nongnghiepmoitruong.vn/dich-benh-thuy-san-tag108216/" target="_blank" rel="noopener noreferrer">📰 Tin tức dịch bệnh thủy sản (báo chuyên ngành) ↗</a></p></div>
 <div class="card alertc">
      <h2>📞 Ao nghi bị bệnh? Báo ngay</h2>
      <ol class="list">
      <li>Gọi cán bộ thú y hoặc khuyến nông xã (số điện thoại có ở Ủy ban xã hoặc trạm khuyến nông).</li>
      <li>Không xả nước ao bệnh ra kênh chung; không dùng chung dụng cụ với ao khác.</li>
      <li>Ghi "Bất thường" vào Nhật ký: dấu hiệu, giờ phát hiện, số con chết. Cán bộ sẽ cần thông tin này.</li></ol>
      <div class="row2"><button class="btn" data-act="logSick">⚠️ Ghi bất thường vào Nhật ký</button></div></div>
 <div class="card">
      <h2>🦠 Nhận biết vấn đề thường gặp</h2>${DISEASES.map(x => `<details><summary>${x[0]}</summary>
      <p style="margin:0 0 4px"><b>Dấu hiệu:</b> ${x[1]}</p>
      <p style="margin:0 0 8px"><b>Nên làm:</b> ${x[2]}</p></details>`).join('')}
      <p class="mute small">Thông tin tham khảo, không đưa liều thuốc hay hóa chất.</p></div></div>`;
}


// ===== 8. XỬ LÝ BẤM NÚT, CHUYỂN TRANG, KHỞI ĐỘNG =====

// Hiện lỗi trong khung đăng nhập, đăng ký.
const authError = m => {
    if ($('#ue'))
        $('#ue').textContent = m;
};

// Chạy một việc đăng nhập với Firebase: khóa nút trong lúc chờ, có lỗi thì hiện trong khung.
// Trả về true nếu xong.
async function runAuth(work) {
    const b = $('#authForm button[type=submit]');
    const label = b.textContent;
    authBusy = true;
    authError('');
    b.disabled = true;
    b.textContent = 'Đang kết nối...';
    try {
        await work(await withTimeout(connectFirebase()));
        return true;
    }
    catch (e) {
        console.warn('Đăng nhập:', e);
        authError(firebaseError(e));
        return false;
    }
    finally {
        authBusy = false;
        b.disabled = false;
        b.textContent = label;
    }
}

// Lần bấm Đăng xuất bị chặn gần nhất (vì còn dữ liệu chưa gửi lên).
let logoutAsked = 0;

// Các thao tác khi bấm nút. Tên khớp với data-act trong HTML, ví dụ
// data-act="savePond" gọi actions.savePond(nút). Nút có thể mang data-id, data-v.
const actions = {
    menu() {
        $('#dr').classList.toggle('open');
    },
    theme() {
        const t = isDarkTheme() ? 'light' : 'dark';
        applyTheme(t);
        try {
            localStorage.setItem('soao3theme', t);
        }
        catch (e) { }
        if (chartOpen)
            renderPage();
    },

    // --- Tài khoản ---
    authLogin() {
        authEmail = $('#up') ? $('#up').value : authEmail;
        authMode = 'login';
        renderPage();
    },
    authRegister() {
        authEmail = $('#up') ? $('#up').value : authEmail;
        authMode = 'register';
        renderPage();
    },
    async login() {
        const email = $('#up').value.trim();
        const pass = $('#uw').value;
        if (!email || !pass) {
            authError('Nhập email và mật khẩu');
            return;
        }
        const ok = await runAuth(async fb => {
            const { user } = await fb.authLib.signInWithEmailAndPassword(fb.auth, email, pass);
            openAccount(user);
        });
        if (ok) {
            showToast('Chào ' + account.name);
            goTo('home');
            sync(true);
        }
    },
    async register() {
        const name = $('#un').value.trim().slice(0, 60);
        const email = $('#up').value.trim();
        const pass = $('#uw').value;
        const err = !name ? 'Nhập họ tên'
            : !email ? 'Nhập email'
            : pass.length < 6 ? 'Mật khẩu cần ít nhất 6 ký tự'
            : pass !== $('#uw2').value ? 'Hai lần nhập mật khẩu chưa khớp' : '';
        if (err) {
            authError(err);
            return;
        }
        const ok = await runAuth(async fb => {
            const { user } = await fb.authLib.createUserWithEmailAndPassword(fb.auth, email, pass);
            // Tài khoản đã tạo xong; lưu tên bị lỗi mạng thì vẫn cho vào.
            await fb.authLib.updateProfile(user, { displayName: name }).catch(() => { });
            openAccount(user);
            // Tài khoản mới chưa có gì trên mạng nên không cần chờ tải về.
            Object.assign(account, { name, synced: Date.now() });
            saveAccount();
        });
        if (ok) {
            showToast('Đã tạo tài khoản');
            goTo('home');
        }
    },
    async forgot() {
        const email = $('#up').value.trim();
        if (!email) {
            authError('Nhập email vào ô phía trên rồi bấm lại "Quên mật khẩu?"');
            $('#up').focus();
            return;
        }
        if (await runAuth(fb => fb.authLib.sendPasswordResetEmail(fb.auth, email)))
            authError('Nếu email này đã đăng ký, thư đặt lại mật khẩu sẽ tới trong vài phút. Nhớ xem cả mục Thư rác.');
    },
    async logout() {
        if (account.dirty.length) {
            showToast('Đang gửi dữ liệu lên mạng...');
            await sync();
            if (account && account.dirty.length)
                await sync();
            if (!account)
                return;
            if (account.dirty.length && Date.now() - logoutAsked > 15000) {
                logoutAsked = Date.now();
                showToast('Còn dữ liệu chưa gửi lên mạng. Bấm Đăng xuất lần nữa nếu vẫn muốn thoát, dữ liệu sẽ giữ trên máy này.');
                return;
            }
        }
        authMode = 'login';
        authEmail = '';
        closeAccount();
        // Không cần chờ: nếu trang chuyển đi trước khi xong thì watchUser ở trang sau làm tiếp.
        connectFirebase().then(fb => fb.authLib.signOut(fb.auth)).catch(() => { });
        goTo('login');
    },
    async syncNow() {
        showToast('Đang đồng bộ...');
        await sync(true);
        if (account)
            showToast(syncError || (account.dirty.length ? 'Đang gửi tiếp dữ liệu vừa ghi' : 'Đã đồng bộ'));
    },
    retrySync() {
        syncError = '';
        renderPage();
        sync(true);
    },
    async takeOld() {
        const x = oldData();
        if (x.pass && await hashPassword(x.key, $('#ow').value) !== x.pass) {
            showToast('Mật khẩu cũ chưa đúng');
            $('#ow').focus();
            return;
        }
        const data = getData();
        const old = normalizeData(x.d);
        [...ACCOUNT_LISTS, ...MONTH_LISTS].forEach(k => {
            const have = new Set(data[k].map(i => i.id));
            data[k].push(...old[k].filter(i => !have.has(i.id)));
        });
        data.watch = Object.assign({}, old.watch, data.watch);
        if (!saveStore())
            return;
        markOld(x.key);
        showToast('Đã đưa dữ liệu cũ vào tài khoản');
        renderPage();
        scrollTo(0, 0);
    },
    skipOld() {
        markOld(oldData().key + '@' + uid);
        renderPage();
    },

    // --- Ao nuôi ---
    savePond() {
        const n = $('#pn').value.trim();
        if (!n) {
            showToast('Nhập tên ao');
            $('#pn').focus();
            return;
        }
        const data = getData();
        const editing = data.ponds.find(p => p.id == editPondId);
        // Diện tích không sửa thì giữ nguyên số cũ.
        const input = $('#pa');
        const area = editing && input.value == input.defaultValue ? { v: editing.area } : parseNumber(input.value);
        if (area.error) {
            showToast('Diện tích ' + area.error);
            input.focus();
            return;
        }
        const fields = { name: n.slice(0, 60), sp: $('#ps').value, area: area.v || 0, stock: $('#pd') ? $('#pd').value : '', note: $('#pt').value.trim() };
        const first = !data.ponds.length;
        if (editing) {
            Object.assign(editing, fields);
            // Loài nuôi và ngày thả cũng là của vụ đang nuôi.
            if (editing.crop)
                Object.assign(cropOf(editing), { sp: fields.sp, stock: fields.stock });
            editPondId = null;
            showToast('Đã lưu thay đổi');
        }
        else {
            const id = Date.now();
            data.ponds.push(Object.assign({ id, crop: id, crops: [{ id, name: 'Vụ 1', start: [fields.stock || todayString(), todayString()].sort()[0], end: '', sp: fields.sp, stock: fields.stock }] }, fields));
            data.lastPond = id;
            showToast(first ? 'Đã lưu ao, bạn đã dùng được mọi chức năng' : 'Đã thêm ao');
        }
        saveStore();
        renderPage();
        if (first)
            scrollTo(0, 0);
    },
    editPond(b) {
        editPondId = +b.dataset.id;
        startCropPond = null;
        renderPage();
        $('#pondForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
        $('#pn').focus({ preventScroll: true });
    },
    cancelEdit() {
        editPondId = null;
        renderPage();
    },
    logPond(b) {
        getData().lastPond = +b.dataset.id;
        saveStore();
        goTo('log');
    },

    // --- Vụ nuôi ---
    askStartCrop(b) {
        startCropPond = +b.dataset.id;
        editPondId = null;
        renderPage();
        $('#cropForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    cancelCrop() {
        startCropPond = null;
        renderPage();
    },
    startCrop() {
        const data = getData();
        const pond = data.ponds.find(p => p.id == startCropPond);
        const start = $('#kb').value || todayString();
        const stock = $('#kd').value;
        const lastEnd = pond.crops.map(c => c.end).sort().pop();
        const err = !$('#kn').value.trim() ? 'Nhập tên vụ'
            : start > todayString() ? 'Ngày bắt đầu không thể sau hôm nay'
            : start < lastEnd ? `Ngày bắt đầu phải từ ${formatDate(lastEnd)} (ngày kết thúc vụ trước)`
            : stock && stock < start ? 'Ngày thả giống không thể trước ngày bắt đầu vụ' : '';
        if (err) {
            showToast(err);
            return;
        }
        const crop = { id: Date.now(), name: $('#kn').value.trim().slice(0, 40), start, end: '', sp: $('#ks').value, stock };
        pond.crops.push(crop);
        Object.assign(pond, { crop: crop.id, sp: crop.sp, stock });
        data.lastPond = pond.id;
        startCropPond = null;
        saveStore();
        showToast(`Đã bắt đầu ${crop.name}`);
        renderPage();
        scrollTo(0, 0);
    },
    showReport(b) {
        reportView = { pond: +b.dataset.id, crop: +b.dataset.v, ending: false };
        historyDays = 7;
        renderPage();
        scrollTo(0, 0);
    },
    askEndCrop(b) {
        reportView = { pond: +b.dataset.id, crop: +b.dataset.v, ending: true };
        historyDays = 7;
        renderPage();
        scrollTo(0, 0);
    },
    closeReport() {
        reportView = null;
        renderPage();
        scrollTo(0, 0);
    },
    endCrop() {
        const pond = getData().ponds.find(p => p.id == reportView.pond);
        const crop = cropOf(pond);
        const end = $('#ke').value;
        if (!end || end < crop.start || end > todayString()) {
            showToast(`Ngày kết thúc phải từ ${formatDate(crop.start)} đến hôm nay`);
            return;
        }
        crop.end = end;
        Object.assign(pond, { crop: 0, stock: '' });
        reportView.ending = false;
        editPondId = null;
        saveStore();
        showToast(`Đã kết thúc ${crop.name}`);
        renderPage();
        scrollTo(0, 0);
    },
    reopenCrop() {
        const pond = getData().ponds.find(p => p.id == reportView.pond);
        const crop = cropOf(pond, reportView.crop);
        crop.end = '';
        Object.assign(pond, { crop: crop.id, sp: crop.sp, stock: crop.stock });
        startCropPond = null;
        saveStore();
        showToast(`Đã mở lại ${crop.name}`);
        renderPage();
        scrollTo(0, 0);
    },
    logHarvest(b) {
        Object.assign(getData(), { lastPond: +b.dataset.id, lastType: 'harvest', logMode: 'single' });
        saveStore();
        goTo('log');
    },
    costOf(b) {
        getData().lastPond = +b.dataset.id;
        saveStore();
        goTo('cost');
    },

    // --- Nhật ký ---
    logMode(b) {
        getData().logMode = b.dataset.v;
        saveStore();
        renderPage();
    },
    addQuick() {
        const data = getData();
        const pond = currentPond(data);
        const found = [];
        for (const k of QUICK_METRICS) {
            const m = parseMeasure(k, $('#q-' + k).value);
            if (m.error) {
                showToast(m.error);
                $('#q-' + k).focus();
                return;
            }
            if (m.v !== undefined)
                found.push([k, m.v]);
        }
        if (!found.length) {
            showToast('Nhập ít nhất một số đo');
            $('#q-' + QUICK_METRICS[0]).focus();
            return;
        }
        const id = Date.now();
        const date = $('#ld').value || todayString();
        const time = $('#lh').value || '';
        const note = $('#qn').value.trim().slice(0, 300);
        found.forEach(([type, v], i) => data.logs.push({ id: id + i, pond: pond.id, crop: pond.crop, date, time, type, val: String(v), note }));
        justSaved = found.map((x, i) => id + i);
        saveStore();
        const out = found.filter(([k, v]) => outOfRange(v, rangeOf(pond, k))).map(([k]) => LOG_TYPES[k].name);
        showToast(`Đã lưu ${found.length} số đo.${out.length ? ' Ngoài khoảng tham khảo: ' + out.join(', ') : ''}`);
        renderPage();
    },
    pickPond(b) {
        getData().lastPond = +b.dataset.id;
        saveStore();
        historyDays = 7;
        renderPage();
    },
    pickType(b) {
        getData().lastType = b.dataset.v;
        saveStore();
        updateLogForm();
        if (LOG_TYPES[b.dataset.v].num)
            $('#lv').focus();
        else
            $('#ln').focus();
    },
    addLog() {
        const data = getData();
        const pond = currentPond(data);
        const type = singleType(data);
        const t = LOG_TYPES[type];
        const m = t.num ? parseMeasure(type, $('#lv').value) : {};
        const v = m.v === undefined ? '' : m.v;
        const n = $('#ln').value.trim();
        if (m.error) {
            showToast(m.error);
            $('#lv').focus();
            return;
        }
        if (t.num && v === '') {
            showToast('Nhập ' + (t.name == 'pH' ? 'pH' : t.name.toLowerCase()));
            $('#lv').focus();
            return;
        }
        if (!t.num && !n) {
            showToast('Ghi rõ nội dung vào ô Ghi chú');
            $('#ln').focus();
            return;
        }
        const id = Date.now();
        data.logs.push({ id, pond: pond.id, crop: pond.crop, date: $('#ld').value || todayString(), time: $('#lh').value || '', type, val: v === '' ? '' : String(+v), note: n.slice(0, 300) });
        justSaved = [id];
        saveStore();
        const r = rangeOf(pond, type);
        const out = v !== '' && outOfRange(v, r);
        showToast(out ? `Đã lưu. Lưu ý: ${t.name} ${formatValue(v)} ngoài khoảng tham khảo ${rangeText(r)}` : `Đã lưu: ${t.name}${v !== '' ? ' ' + formatValue(v) + (t.unit ? ' ' + t.unit : '') : ''}`);
        renderPage();
    },
    // --- Sửa một nhật ký hoặc khoản chi đã ghi ---
    editRecord(b) {
        editKey = b.dataset.v;
        renderPage();
        ($('#ev') || $('#ea') || $('#en')).focus();
    },
    cancelRecord() {
        editKey = '';
        renderPage();
    },
    saveRecord() {
        const [list, id] = editKey.split(':');
        const item = getData()[list].find(x => x.id == id);
        // Mục này có thể vừa bị xóa ở máy khác.
        if (!item) {
            editKey = '';
            showToast('Mục này đã bị xóa');
            renderPage();
            return;
        }
        const changes = { date: $('#ed').value || item.date, note: $('#en').value.trim().slice(0, 300) };
        let error = '';
        if (list == 'costs') {
            changes.cat = $('#ec').value;
            changes.amt = parseMoney($('#ea').value);
            if (!(changes.amt > 0))
                error = moneyError($('#ea').value);
        }
        else {
            changes.time = $('#eh').value;
            const input = $('#ev');
            if (!input)
                error = changes.note ? '' : 'Ghi rõ nội dung vào ô Ghi chú';
            else if (input.value != input.defaultValue) {
                const m = parseMeasure(item.type, input.value);
                error = m.error || (m.v === undefined ? 'Nhập giá trị' : '');
                changes.val = String(m.v);
            }
        }
        if (error) {
            showToast(error);
            ($('#ev') || $('#ea') || $('#en')).focus();
            return;
        }
        Object.assign(item, changes);
        editKey = '';
        if (saveStore())
            showToast('Đã lưu thay đổi');
        renderPage();
    },
    moreLogs() {
        historyDays += 7;
        renderPage();
    },
    openChart() {
        chartOpen = true;
        const data = getData();
        const pond = currentPond(data);
        // Mở biểu đồ ở chỉ số đang ghi nếu có số liệu, không thì chỉ số đầu tiên có số liệu.
        const has = k => chartSeries(data, pond.id, k, 0).length;
        const lt = data.lastType;
        if (lt && LOG_TYPES[lt].num && has(lt))
            chartMetric = lt;
        else if (!has(chartMetric))
            chartMetric = Object.keys(LOG_TYPES).find(k => LOG_TYPES[k].num && has(k)) || 'feed';
        renderPage();
        $('#chartCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    closeChart() {
        chartOpen = false;
        renderPage();
    },
    chartMetric(b) {
        chartMetric = b.dataset.v;
        renderPage();
    },
    chartDays(b) {
        chartDays = +b.dataset.v;
        renderPage();
    },
    downloadChart() {
        const pond = currentPond(getData());
        downloadChart(`bieu-do-${slug(LOG_TYPES[chartMetric].name)}-${slug(pond.name)}-${todayString()}`);
    },

    // --- Chi phí ---
    costPond(b) {
        costPond = b.dataset.id == 'all' ? 'all' : +b.dataset.id;
        costLimit = 20;
        renderPage();
    },
    addCost() {
        const a = parseMoney($('#ca').value);
        if (!(a > 0)) {
            showToast(moneyError($('#ca').value));
            $('#ca').focus();
            return;
        }
        const data = getData();
        const pond = data.ponds.find(p => p.id == $('#cp').value);
        data.costs.push({ id: Date.now(), pond: pond.id, crop: pond.crop, date: $('#cd').value || todayString(), cat: $('#cc').value, amt: a, note: $('#cn').value.trim() });
        saveStore();
        showToast('Đã lưu khoản ' + formatNumber(a) + ' đ');
        renderPage();
    },
    costScope(b) {
        costScope = b.dataset.v;
        costLimit = 20;
        renderPage();
    },
    moreCosts() {
        costLimit += 20;
        renderPage();
    },

    // --- Cẩm nang ---
    guideTab(b) {
        guideTab = b.dataset.v;
        renderPage();
    },
    addTip() {
        const t = $('#gt').value.trim();
        if (!t) {
            showToast('Nhập nội dung ghi chú');
            return;
        }
        const data = getData();
        data.tips = data.tips || [];
        data.tips.push({ id: Date.now(), sp: selectedSpecies, t, date: todayString() });
        saveStore();
        showToast('Đã lưu ghi chú');
        renderPage();
    },

    // --- Cảnh báo ---
    // Mở Nhật ký với loại "Bất thường" đã chọn sẵn.
    logSick() {
        Object.assign(getData(), { lastType: 'sick', logMode: 'single' });
        saveStore();
        goTo('log');
    }
};

// Bấm nút: data-go chuyển trang, data-gs chọn loài trong Cẩm nang, data-del xóa (chạm
// hai lần), data-act gọi actions.
document.addEventListener('click', e => {
    const t = e.target.closest('[data-go],[data-act],[data-del],[data-gs]');
    if (e.target.id == 'dr') {
        actions.menu();
        return;
    }
    if (!t || t.disabled)
        return;
    if (t.dataset.go) {
        goTo(t.dataset.go);
        return;
    }
    if (t.dataset.gs) {
        selectedSpecies = t.dataset.gs;
        renderPage();
        return;
    }
    if (t.dataset.del) {
        if (!t.dataset.arm) {
            t.dataset.arm = 1;
            t.textContent = t.dataset.warn || 'Chạm lại để xóa';
            t.classList.add('danger');
            setTimeout(() => {
                if (t.isConnected) {
                    delete t.dataset.arm;
                    t.textContent = 'Xóa';
                    t.classList.remove('danger');
                }
            }, 4000);
            return;
        }
        const [k, id] = t.dataset.del.split(':');
        const data = getData();
        data[k] = data[k].filter(x => x.id != id);
        if (k == 'ponds') {
            data.logs = data.logs.filter(l => l.pond != id);
            data.costs = data.costs.filter(c => c.pond != id);
            if (editPondId == id)
                editPondId = null;
        }
        saveStore();
        showToast('Đã xóa');
        renderPage();
        return;
    }
    actions[t.dataset.act] && actions[t.dataset.act](t);
});

// Gửi khung đăng nhập, đăng ký (bấm nút hoặc nhấn Enter).
document.addEventListener('submit', e => {
    if (e.target.id != 'authForm')
        return;
    e.preventDefault();
    authMode == 'register' ? actions.register() : actions.login();
});

// Gõ số tiền thì hiện luôn dạng dễ đọc: 1500000 -> = 1.500.000 đ.
document.addEventListener('input', e => {
    const out = { ca: '#cav', ea: '#eav' }[e.target.id];
    if (out)
        $(out).textContent = parseMoney(e.target.value) > 0 ? '= ' + formatNumber(parseMoney(e.target.value)) + ' đ' : '';
});

// Nhấn Enter trong ô giá trị nhật ký thì lưu luôn.
document.addEventListener('keydown', e => {
    if (e.key == 'Enter' && (e.target.id == 'lv' || e.target.id == 'ln')) {
        e.preventDefault();
        actions.addLog();
    }
    if (e.key == 'Enter' && e.target.classList.contains('qi')) {
        e.preventDefault();
        actions.addQuick();
    }
    if (e.key == 'Enter' && e.target.classList.contains('ei')) {
        e.preventDefault();
        actions.saveRecord();
    }
});

// Đang chuyển sang file khác thì không vẽ lại trang cũ nữa.
let leaving = false;

// Chuyển trang: khác file thì mở file mới, cùng file thì vẽ lại ngay.
function goTo(p) {
    const fileOf = q => FILES[q] ? q : 'index';
    const inHtml = THIS_PAGE in FILES;
    if (fileOf(p) != fileOf(THIS_PAGE)) {
        leaving = true;
        location.href = FILES[p] ? (inHtml ? '' : 'html/') + FILES[p] + '.html' : (inHtml ? '../index.html' : 'index.html') + (p == 'home' ? '' : '#' + p);
        return;
    }
    currentPage = p;
    reportView = null;
    startCropPond = null;
    editKey = '';
    if (p == 'price')
        loadPriceFeed();
    if (p == 'alert')
        loadAlertFeed();
    $('#dr').classList.remove('open');
    if (!inHtml) {
        try {
            history.replaceState(null, '', p == 'home' ? location.pathname : '#' + p);
        }
        catch (e) { }
    }
    renderPage();
    scrollTo(0, 0);
}

// Vẽ lại trang hiện tại và các menu.
// Chưa đăng nhập thì chuyển về trang Đăng nhập; đăng nhập lần đầu trên máy này thì chờ tải dữ liệu;
// đã đăng nhập mà chưa có ao thì chỉ hiện màn hình thêm ao đầu tiên, khóa các chức năng khác.
function renderPage() {
    if (leaving)
        return;
    const user = currentUser();
    if (!user && currentPage != 'login') {
        goTo('login');
        return;
    }
    if (user && currentPage == 'login') {
        goTo('home');
        return;
    }
    const loading = user && !user.synced;
    const locked = !user || loading || !user.d.ponds.length;
    document.body.classList.toggle('locked', locked);
    if (locked) {
        $('#app').innerHTML = `<div class="pg">${loading ? renderLoading() : user ? renderOnboarding() : renderLogin()}</div>`;
        $('#hl').innerHTML = $('#dl').innerHTML = $('#bb').innerHTML = '';
        $('#dr').classList.remove('open');
        document.title = (loading ? 'Đang tải dữ liệu' : user ? 'Thêm ao đầu tiên' : 'Đăng nhập') + ' – Sổ Ao';
        return;
    }
    const pageFunction = {
        home: renderHome,
        guide: renderGuide,
        pond: renderPond,
        log: renderLog,
        cost: renderCost,
        price: renderPrice,
        alert: renderAlert
    }[currentPage] || renderHome;
    const page = PAGES.find(x => x[0] == currentPage) || PAGES[0];
    const menuButton = (x, kind) => `<button data-go="${x[0]}" class="${currentPage == x[0] ? 'on' : ''}" ${currentPage == x[0] ? 'aria-current="page"' : ''}>${kind == 'bottom' ? `<span aria-hidden="true">${x[1]}</span>${x[3]}` : kind == 'top' ? `${x[1]} ${x[3]}` : `<span aria-hidden="true">${x[1]}</span> ${x[2]}`}</button>`;
    // Giữ vị trí cuộn khi vẽ lại cùng một trang (ví dụ sau khi lưu nhật ký).
    const y = scrollY;
    $('#app').innerHTML = `<div class="pg ${$('#app').dataset.page == currentPage ? 'same' : ''}">${pageFunction()}</div>`;
    $('#app').dataset.page = currentPage;
    scrollTo(0, y);
    $('#hl').innerHTML = PAGES.map(x => menuButton(x, 'top')).join('') + `<button data-act="logout" title="Đăng xuất" aria-label="Đăng xuất (${escapeHtml(user.name)})">🚪</button>`;
    $('#dl').innerHTML = `<div class="who">👤 <b>${escapeHtml(user.name)}</b><br><span class="mute">${escapeHtml(user.email)}</span></div>` + PAGES.map(x => menuButton(x)).join('') + '<button data-act="logout"><span aria-hidden="true">🚪</span> Đăng xuất</button>';
    $('#bb').innerHTML = PAGES.filter(x => BOTTOM_MENU.includes(x[0])).map(x => menuButton(x, 'bottom')).join('') + '<button data-act="menu" aria-label="Mở menu đầy đủ"><span aria-hidden="true">☰</span>Thêm</button>';
    document.title = (currentPage == 'home' ? 'Sổ Ao – Đồng hành cùng hộ nuôi thủy sản ĐBSCL' : page[2] + ' – Sổ Ao');
    if ($('#logForm'))
        updateLogForm();
}

// Khởi động: đọc trang từ địa chỉ (#guide, #alert...), vẽ trang, tải giá và cảnh báo.
try {
    const h = THIS_PAGE in FILES ? '' : location.hash.slice(1);
    if (!FILES[h] && (PAGES.some(p => p[0] === h) || h == 'login'))
        currentPage = h;
}

catch (e) { }

renderPage();

loadPriceFeed();

loadAlertFeed();

// Kết nối Firebase: kiểm tra phiên đăng nhập, gửi phần chưa gửi và tải dữ liệu mới về.
if (firebaseReady()) {
    connectFirebase().catch(() => { });
    sync();
}
