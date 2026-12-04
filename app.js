/* =========================================================================
 *  VIMS – Vehicle Impoundment Management System
 *  ระบบควบคุมการตรวจยึดรถ  ·  Front-end (PWA)
 *  - ทำงานกับ Google Apps Script (API_URL ใน config.js)
 *  - ถ้าไม่ได้ตั้ง API_URL จะทำงานใน "โหมดทดลอง" เก็บข้อมูลในเครื่อง
 * ========================================================================= */
(function () {
"use strict";

const CFG = Object.assign({
  API_URL: "", STATION_NAME: "สถานีตำรวจ", UNIT_NAME: "", DEFAULT_PROVINCE: "กรุงเทพมหานคร",
  OVERDUE_DAYS: 30, LOGO: "assets/logo.png",
  STATION_SHORT: "โนนแดง",                    // เติมในช่อง "สน./สภ. ......"
  DEFAULT_AMPHOE: "โนนแดง",
  TAMBONS: ["โนนแดง", "โนนตาเถร", "สำพะเนียง", "วังหิน", "ดอนยาวใหญ่"],
  STORAGE_PLACE: "สถานีตำรวจภูธรโนนแดง"
}, window.VIMS_CONFIG || {});
// ข้อความยินยอมที่ต้องปรากฏในบันทึกการตรวจยึดทุกฉบับ (แก้ไขไม่ได้จากหน้าแอป)
const CONSENT_TEXT = "อนึ่งในการตรวจยึดเก็บรักษาไว้ในครั้งนี้ ผู้ขับขี่ ผู้ครอบครองรถ เข้าใจข้อกฎหมาย และยินยอมให้ทำการตรวจยึดไว้เพื่อจะกระทำการเปลี่ยนแปลงให้ถูกต้องตามกฎหมาย โดยเจ้าพนักงานตำรวจมิได้บังคับ ขู่เข็ญ หรือทำร้ายผู้ใด หากมีท่อไอเสียที่ทำให้เกิดเสียงดังอื้ออึง จนเป็นเหตุให้เกิดความเดือดร้อนรำคาญแก่ประชาชนทั่วไป ผู้ขับขี่และครอบครองรถ สมัครใจยินยอมให้เจ้าพนักงานทำการตรวจยึดท่อไอเสียรถไว้ เพื่อมิให้เกิดการนำไปใช้กระทำการผิดกฎหมายอีก";
const CONSENT_END = "อ่านให้ฟังรับว่าถูกต้อง และเข้าใจดีแล้ว จึงร่วมกันลงลายมือชื่อไว้เป็นหลักฐาน";
// ช่องข้อมูลที่เพิ่มตามแบบฟอร์มบันทึกการตรวจยึดรถ
const EXTRA_FIELDS = ["coOfficers", "locTambon", "locAmphoe", "locProvince", "storagePlace", "suspectIdCard", "suspectPhone", "addrNo", "addrMoo", "addrTambon", "addrAmphoe", "addrProvince"];
const DEMO = !CFG.API_URL;
const APP_VERSION = "1.3.0";

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */
const DEFAULT_SETTINGS = {
  vehicleTypes: ["รถจักรยานยนต์", "รถยนต์นั่งส่วนบุคคล", "รถกระบะ", "รถตู้", "รถบรรทุก", "รถจักรยานยนต์สามล้อ / ซาเล้ง", "รถไถ / รถอีแต๋น / รถเพื่อการเกษตร", "อื่นๆ"],
  brands: ["Honda", "Yamaha", "Suzuki", "Kawasaki", "GPX", "Vespa", "Toyota", "Isuzu", "Nissan", "Mitsubishi", "Mazda", "Ford", "Chevrolet", "MG", "BYD", "Hino", "Kubota", "ไม่ทราบยี่ห้อ / ประกอบเอง", "อื่นๆ"],
  charges: [
    "ไม่มีใบอนุญาตขับขี่",
    "ขับขี่ขณะเมาสุรา",
    "ไม่จดทะเบียน / ไม่ติดแผ่นป้ายทะเบียน",
    "แผ่นป้ายทะเบียนปลอม / ปิดบังแผ่นป้าย",
    "แข่งรถในทางโดยไม่ได้รับอนุญาต",
    "ดัดแปลงสภาพรถ / ท่อไอเสียเสียงดัง",
    "ไม่ชำระภาษีรถประจำปี",
    "ขับรถประมาทเป็นเหตุให้ผู้อื่นได้รับอันตราย",
    "เสพยาเสพติดขณะขับขี่",
    "ใช้รถในการกระทำความผิดเกี่ยวกับยาเสพติด",
    "รถไม่มีเอกสาร / ตรวจสอบที่มา",
    "อื่นๆ"
  ],
  colors: ["ดำ", "ขาว", "แดง", "น้ำเงิน", "เทา", "บรอนซ์เงิน", "เขียว", "เหลือง", "ส้ม", "ชมพู", "ม่วง", "น้ำตาล", "ดำ-แดง", "ดำ-เทา", "ขาว-แดง", "ขาว-น้ำเงิน"],
  overdueDays: CFG.OVERDUE_DAYS
};
const CASE_ACTIONS = ["ว่ากล่าวตักเตือน", "เปรียบเทียบปรับ", "ส่งดำเนินคดี / ส่งพนักงานอัยการ", "อื่นๆ"];
const RANKS = ["ส.ต.ต.", "ส.ต.ท.", "ส.ต.อ.", "จ.ส.ต.", "ด.ต.", "ร.ต.ต.", "ร.ต.ท.", "ร.ต.อ.", "พ.ต.ต.", "พ.ต.ท.", "พ.ต.อ.",
  "ส.ต.ต.หญิง", "ส.ต.ท.หญิง", "ส.ต.อ.หญิง", "จ.ส.ต.หญิง", "ด.ต.หญิง", "ร.ต.ต.หญิง", "ร.ต.ท.หญิง", "ร.ต.อ.หญิง", "พ.ต.ต.หญิง", "พ.ต.ท.หญิง"];
const PROVINCES = ["กรุงเทพมหานคร","กระบี่","กาญจนบุรี","กาฬสินธุ์","กำแพงเพชร","ขอนแก่น","จันทบุรี","ฉะเชิงเทรา","ชลบุรี","ชัยนาท","ชัยภูมิ","ชุมพร","เชียงราย","เชียงใหม่","ตรัง","ตราด","ตาก","นครนายก","นครปฐม","นครพนม","นครราชสีมา","นครศรีธรรมราช","นครสวรรค์","นนทบุรี","นราธิวาส","น่าน","บึงกาฬ","บุรีรัมย์","ปทุมธานี","ประจวบคีรีขันธ์","ปราจีนบุรี","ปัตตานี","พระนครศรีอยุธยา","พะเยา","พังงา","พัทลุง","พิจิตร","พิษณุโลก","เพชรบุรี","เพชรบูรณ์","แพร่","ภูเก็ต","มหาสารคาม","มุกดาหาร","แม่ฮ่องสอน","ยโสธร","ยะลา","ร้อยเอ็ด","ระนอง","ระยอง","ราชบุรี","ลพบุรี","ลำปาง","ลำพูน","เลย","ศรีสะเกษ","สกลนคร","สงขลา","สตูล","สมุทรปราการ","สมุทรสงคราม","สมุทรสาคร","สระแก้ว","สระบุรี","สิงห์บุรี","สุโขทัย","สุพรรณบุรี","สุราษฎร์ธานี","สุรินทร์","หนองคาย","หนองบัวลำภู","อ่างทอง","อำนาจเจริญ","อุดรธานี","อุตรดิตถ์","อุทัยธานี","อุบลราชธานี"];
const ROLE_LABEL = { officer: "ผู้ตรวจยึด", investigator: "พงส. / ปจว.", admin: "ผู้ดูแลระบบ" };
const STATUS = {
  pending:   { label: "รอ พงส./ลง ปจว.", cls: "st-pending" },
  held:      { label: "รถคงอยู่ (ลง ปจว.แล้ว)", cls: "st-held" },
  returned:  { label: "คืนรถแล้ว", cls: "st-returned" },
  cancelled: { label: "ยกเลิกรายการ", cls: "st-cancelled" }
};
const USER_STATUS = { pending: "รออนุมัติ", active: "ใช้งาน", suspended: "ระงับ", rejected: "ไม่อนุมัติ" };
const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const TH_MONTHS_FULL = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
// Categorical chart palette (validated for colour-vision deficiency)
const PALETTE = ["#c0392b", "#257de0", "#f2a600", "#00b894", "#f47230", "#6a4ce2", "#ee7fac", "#008a17"];
const OTHER_COLOR = "#9a9092";

/* ------------------------------------------------------------------ */
/*  Small utilities                                                    */
/* ------------------------------------------------------------------ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tipEsc = (v) => esc(esc(v));
const pad = (n) => String(n).padStart(2, "0");
const num = (n) => Number(n || 0).toLocaleString("th-TH");
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); }));
function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
function parseDate(v) { if (!v) return null; if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, d] = v.split("-").map(Number); return new Date(y, m - 1, d); } const d = new Date(v); return isNaN(d) ? null : d; }
function fmtD(v) { const d = parseDate(v); return d ? `${d.getDate()} ${TH_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}` : "-"; }
function fmtDT(v) { const d = parseDate(v); return d ? `${fmtD(v)} ${pad(d.getHours())}:${pad(d.getMinutes())} น.` : "-"; }
function todayISO() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function monthKey(v) { const d = parseDate(v); return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}` : ""; }
function daysSince(v) { const d = parseDate(v); return d ? Math.floor((Date.now() - d.getTime()) / 86400000) : 0; }
function fullName(u) { return u ? `${u.rank || ""} ${u.firstName || ""} ${u.lastName || ""}`.replace(/\s+/g, " ").trim() : ""; }
function statusOf(r) { if (r.cancelReason) return "cancelled"; if (r.returned === true || r.returned === "TRUE" || r.returned === "true") return "returned"; if (r.pjwNo) return "held"; return "pending"; }
function isReturned(r) { return statusOf(r) === "returned"; }
function statusPill(r) { const s = STATUS[statusOf(r)]; return `<span class="pill ${s.cls}">${s.label}</span>`; }
function ageGroup(a) { a = Number(a); if (!a) return "ไม่ระบุ"; if (a < 18) return "ต่ำกว่า 18"; if (a <= 25) return "18–25"; if (a <= 35) return "26–35"; if (a <= 45) return "36–45"; if (a <= 60) return "46–60"; return "มากกว่า 60"; }
async function sha256(s) {
  try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join(""); }
  catch (e) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return "weak" + h; }
}
function toast(msg, type = "") {
  const t = document.createElement("div"); t.className = "toast " + type; t.textContent = msg;
  $("#toast").appendChild(t); setTimeout(() => t.remove(), 3200);
}
function fmtIdCard(v) { const d = String(v || "").replace(/\D/g, ""); return d.length === 13 ? `${d[0]}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d[12]}` : v || ""; }
function addrText(r) { return [r.addrNo && "บ้านเลขที่ " + r.addrNo, r.addrMoo && "หมู่ " + r.addrMoo, r.addrTambon && "ต." + r.addrTambon, r.addrAmphoe && "อ." + r.addrAmphoe, r.addrProvince && "จ." + r.addrProvince].filter(Boolean).join(" "); }
function plateText(r) { return r.plate ? [r.plate, r.plateProvince].filter(Boolean).join(" ") : ""; } // ไม่มีเลขทะเบียน = ไม่แสดงจังหวัด

/* ------------------------------------------------------------------ */
/*  Icons                                                              */
/* ------------------------------------------------------------------ */
const I = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const ICON = {
  dash: I('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
  search: I('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  plus: I('<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>'),
  users: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.6c2.6.2 4.4 2 5 5.4"/>'),
  user: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.2 4.2-6.5 8-6.5s7 2.3 8 6.5"/>'),
  gear: I('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  audit: I('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v2h6V3M9 10h6M9 14h6M9 18h3"/>'),
  inbox: I('<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z"/>'),
  list: I('<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>'),
  car: I('<path d="M5 17h14M3 17v-4.5L5.2 7.4A2 2 0 0 1 7 6h10a2 2 0 0 1 1.8 1.4L21 12.5V17"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M3.5 12h17"/>'),
  moto: I('<circle cx="5.5" cy="16.5" r="3"/><circle cx="18.5" cy="16.5" r="3"/><path d="M8.5 16.5h5l3-6h-4M14 6h2.5l2 10.5M5.5 16.5 9 10h4"/>'),
  truck: I('<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
  pin: I('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  cam: I('<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/>'),
  print: I('<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7"/>'),
  dl: I('<path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 19h16"/>'),
  refresh: I('<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>'),
  news: I('<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12"/>'),
  logout: I('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>')
};
function vehicleIcon(t) { t = t || ""; if (/จักรยานยนต์|ซาเล้ง/.test(t)) return ICON.moto; if (/บรรทุก|ไถ|อีแต๋น/.test(t)) return ICON.truck; return ICON.car; }

/* ------------------------------------------------------------------ */
/*  Demo backend (localStorage) — same contract as Code.gs             */
/* ------------------------------------------------------------------ */
const Demo = (() => {
  const KEY = "vims_demo_db_v1";
  let db = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* quota or private mode: keep in memory */ } };
  const err = (code, msg) => { const e = new Error(msg); e.code = code; throw e; };
  const nowISO = () => new Date().toISOString();

  async function seed() {
    const pinHash = await sha256("demo-salt:123456");
    const mk = (id, rank, fn, ln, cs, phone, role, status = "active") => ({ id, createdAt: nowISO(), rank, firstName: fn, lastName: ln, callsign: cs, phone, position: "", roleRequest: role, role, status, salt: "demo-salt", pinHash, failCount: 0, lockUntil: "", approvedBy: "ระบบ", approvedAt: nowISO(), lastLogin: "" });
    const users = [
      mk("U001", "พ.ต.ท.", "สมชาย", "ใจดี", "โนนแดง 2", "0800000000", "admin"),
      mk("U002", "ด.ต.", "ประเสริฐ", "กล้าหาญ", "สายตรวจ 11", "0811111111", "officer"),
      mk("U003", "ร.ต.อ.", "ธนพล", "รักษ์ไทย", "พงส.1", "0822222222", "investigator"),
      mk("U004", "ส.ต.อ.", "วีระ", "มั่นคง", "สายตรวจ 12", "0833333333", "officer"),
      mk("U005", "จ.ส.ต.", "อนุชา", "ศรีสุข", "จราจร 1", "0844444444", "officer"),
      mk("U006", "ด.ต.", "สมศักดิ์", "ทองดี", "สายตรวจ 13", "0855555555", "officer"),
      mk("U007", "ส.ต.ต.", "ภานุวัฒน์", "ใหม่มา", "สายตรวจ 14", "0866666666", "officer", "pending")
    ];
    users[6].approvedBy = ""; users[6].approvedAt = "";
    const S = DEFAULT_SETTINGS;
    const fns = ["สมพงษ์", "อำนาจ", "วิชัย", "ณัฐพล", "กิตติ", "ธีรพงษ์", "สุริยา", "ชัยวัฒน์", "พงศกร", "ปิยะ", "อรุณ", "เกียรติศักดิ์", "จิราพร", "สุภาพร", "มาลี", "ศิริพร", "บุญมี", "ทองใบ", "ประยุทธ", "เอกชัย"];
    const lns = ["บุญเรือง", "แก้วมณี", "สีดา", "พรมมา", "จันทร์หอม", "ศรีนวล", "ทองคำ", "บุญมา", "มีสุข", "แสงทอง", "สุขเจริญ", "วงศ์ใหญ่", "ปัญญาดี", "อินทร์แก้ว"];
    const locs = ["ถนนสาย 2068 หน้าตลาดโนนแดง ต.โนนแดง", "จุดตรวจบ้านโนนแดง หมู่ 1 ต.โนนแดง", "สามแยกบ้านสำพะเนียง ต.สำพะเนียง", "หน้าโรงเรียนบ้านวังหิน ต.วังหิน", "ถนนเลียบคลอง บ้านดอนยาวใหญ่ ต.ดอนยาวใหญ่", "จุดตรวจบ้านโนนตาเถร ต.โนนตาเถร", "หน้า 7-Eleven โนนแดง ต.โนนแดง", "ถนนโนนแดง–ประทาย กม.12"];
    const officers = users.filter((u) => u.role === "officer" && u.status === "active");
    const rnd = (a) => a[Math.floor(Math.random() * a.length)];
    const wPick = (arr, w) => { let t = w.reduce((a, b) => a + b, 0), r = Math.random() * t; for (let i = 0; i < arr.length; i++) { r -= w[i]; if (r <= 0) return arr[i]; } return arr[0]; };
    const recs = []; const seq = {};
    const now = new Date();
    for (let i = 0; i < 160; i++) {
      const daysAgo = Math.floor(Math.pow(Math.random(), 1.25) * 360);
      const d = new Date(now.getTime() - daysAgo * 86400000);
      const hr = wPick([20, 21, 22, 23, 0, 1, 2, 9, 10, 14, 16, 17, 18, 19], [9, 10, 11, 10, 8, 6, 3, 2, 2, 2, 3, 4, 6, 8]);
      d.setHours(hr, Math.floor(Math.random() * 60), 0, 0);
      const vt = wPick(S.vehicleTypes, [64, 8, 14, 2, 2, 5, 4, 1]);
      const moto = /จักรยานยนต์|ซาเล้ง/.test(vt);
      const brand = moto ? wPick(["Honda", "Yamaha", "Suzuki", "Kawasaki", "GPX", "ไม่ทราบยี่ห้อ / ประกอบเอง"], [52, 26, 8, 4, 4, 6]) : (/ไถ/.test(vt) ? "Kubota" : wPick(["Toyota", "Isuzu", "Nissan", "Mitsubishi", "Ford", "Mazda", "Honda"], [30, 30, 10, 10, 8, 6, 6]));
      const charge = wPick(S.charges.slice(0, 11), [26, 18, 16, 3, 8, 12, 6, 3, 3, 2, 3]);
      const o = rnd(officers);
      const be = d.getFullYear() + 543; seq[be] = (seq[be] || 0) + 1;
      const r = {
        id: "", clientId: uuid(), createdAt: d.toISOString(), seizedAt: d.toISOString(),
        officerId: o.id, officerName: fullName(o), officerCallsign: o.callsign, officerPhone: o.phone,
        location: rnd(locs), lat: "", lng: "",
        suspectName: `นาย${rnd(fns)} ${rnd(lns)}`, suspectGender: Math.random() < 0.9 ? "ชาย" : "หญิง",
        suspectAge: String(Math.max(15, Math.round(15 + Math.pow(Math.random(), 1.6) * 45))),
        vehicleType: vt, brand, model: "", color: rnd(S.colors),
        plate: Math.random() < 0.15 ? "" : `${rnd(["1กข", "2กค", "กพ", "ขย", "1ขต", "งจ", "3กษ"])} ${100 + Math.floor(Math.random() * 8899)}`,
        plateProvince: Math.random() < 0.85 ? "นครราชสีมา" : rnd(["บุรีรัมย์", "ขอนแก่น", "ชัยภูมิ", "กรุงเทพมหานคร"]),
        engineNo: (moto ? "JFK1E-" : "2GD-") + Math.floor(1e6 + Math.random() * 8e6),
        chassisNo: (moto ? "MLHJF" : "MR0") + Math.floor(1e9 + Math.random() * 8e9),
        charge, chargeOther: "", note: "", photos: [],
        pjwNo: "", pjwDate: "", caseAction: "", fineAmount: "", caseNote: "", caseBy: "", caseAt: "",
        returned: false, returnPjwNo: "", returnPjwDate: "", returnTo: "", returnBy: "", returnAt: "",
        cancelReason: "", cancelBy: "", cancelAt: "",
        sigSuspect: "", sigSuspectName: "", sigOfficer: "", sigRefused: false, sigRefuseReason: "", sigAt: "", sigBy: ""
      };
      r.suspectName = (r.suspectGender === "หญิง" ? "นางสาว" : "นาย") + r.suspectName.replace(/^นาย/, "");
      if (daysAgo > 0 || Math.random() < 0.5) {
        const pd = new Date(d.getTime() + 3600000 * 2);
        r.pjwNo = String(1 + Math.floor(Math.random() * 40)); r.pjwDate = `${pd.getFullYear()}-${pad(pd.getMonth() + 1)}-${pad(pd.getDate())}`;
        r.caseAction = wPick(CASE_ACTIONS, [22, 64, 12, 2]);
        if (r.caseAction === "เปรียบเทียบปรับ") r.fineAmount = String(rnd([200, 300, 400, 500, 500, 1000, 1000, 2000, 5000]));
        r.caseBy = "ร.ต.อ. ธนพล รักษ์ไทย"; r.caseAt = pd.toISOString();
        const retProb = daysAgo > 60 ? 0.93 : daysAgo > 14 ? 0.72 : daysAgo > 2 ? 0.45 : 0.1;
        if (Math.random() < retProb && r.caseAction !== "ส่งดำเนินคดี / ส่งพนักงานอัยการ") {
          const rd = new Date(d.getTime() + 86400000 * (1 + Math.floor(Math.random() * Math.min(20, daysAgo + 1))));
          if (rd < now) {
            r.returned = true; r.returnPjwNo = String(1 + Math.floor(Math.random() * 40)); r.returnPjwDate = `${rd.getFullYear()}-${pad(rd.getMonth() + 1)}-${pad(rd.getDate())}`;
            r.returnTo = r.suspectName; r.returnBy = r.caseBy; r.returnAt = rd.toISOString();
          }
        }
      }
      recs.push(r);
    }
    recs.sort((a, b) => a.seizedAt.localeCompare(b.seizedAt));
    const cnt = {};
    recs.forEach((r) => { const be = new Date(r.seizedAt).getFullYear() + 543; cnt[be] = (cnt[be] || 0) + 1; r.id = `VIMS-${be}-${String(cnt[be]).padStart(4, "0")}`; });
    recs[3].cancelReason = "บันทึกซ้ำกับรายการก่อนหน้า"; recs[3].cancelBy = "พ.ต.ท. สมชาย ใจดี"; recs[3].cancelAt = recs[3].createdAt;
    db = { users, sessions: {}, seizures: recs.reverse(), audit: [], photos: {}, settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)), seq: cnt };
    db.audit.push({ at: nowISO(), userId: "SYSTEM", userName: "ระบบ", action: "seed", refId: "", detail: "สร้างข้อมูลตัวอย่างสำหรับโหมดทดลอง" });
    save();
  }
  async function load() {
    if (db) return; try { db = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { db = null; } if (!db) await seed();
    if (!db.news) {
      const t0 = Date.now();
      db.news = [
        { id: "N1", createdAt: new Date(t0 - 3600000).toISOString(), updatedAt: "", authorId: "U001", authorName: "พ.ต.ท. สมชาย ใจดี", title: "ตั้งจุดตรวจร่วม คืนวันศุกร์นี้ 20.00 น.", body: "ขอให้สายตรวจทุกนายเข้าร่วมจุดตรวจร่วม หน้าตลาดโนนแดง เวลา 20.00–24.00 น.\nเน้นตรวจรถจักรยานยนต์ดัดแปลงท่อไอเสีย และผู้ขับขี่ไม่มีใบอนุญาต\nบันทึกการตรวจยึดผ่าน VIMS ทุกคัน", priority: "urgent", pinned: true, audience: "all", expiresAt: "", image: "", deleted: false },
        { id: "N2", createdAt: new Date(t0 - 86400000 * 2).toISOString(), updatedAt: "", authorId: "U001", authorName: "พ.ต.ท. สมชาย ใจดี", title: "แนวทางการลงลายมือชื่อในระบบ", body: "ทุกครั้งที่ตรวจยึด ให้ผู้ขับขี่อ่านข้อความยินยอมก่อนลงลายมือชื่อ หากไม่ยอมลงนาม ให้ติ๊กช่องและระบุเหตุผลทุกครั้ง", priority: "normal", pinned: false, audience: "officer", expiresAt: "", image: "", deleted: false }
      ];
      db.newsReads = [{ newsId: "N2", userId: "U004", userName: "ส.ต.อ. วีระ มั่นคง", at: new Date(t0 - 86400000).toISOString() }];
      save();
    }
  }

  function log(u, action, refId, detail) { db.audit.unshift({ at: nowISO(), userId: u ? u.id : "", userName: u ? fullName(u) : "", action, refId: refId || "", detail: detail || "" }); if (db.audit.length > 3000) db.audit.length = 3000; }
  function pub(u) { if (!u) return null; const { pinHash, salt, failCount, lockUntil, ...rest } = u; return rest; }
  function authUser(token, allowPending) {
    const s = token && db.sessions[token]; if (!s) err("AUTH", "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่");
    const u = db.users.find((x) => x.id === s.userId); if (!u) err("AUTH", "ไม่พบผู้ใช้");
    if (u.status === "pending" && !allowPending) err("PENDING", "บัญชียังรอการอนุมัติจากผู้ดูแลระบบ");
    if (u.status === "rejected") err("AUTH", "คำขอใช้งานไม่ได้รับการอนุมัติ");
    if (u.status === "suspended") err("AUTH", "บัญชีถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ");
    return u;
  }
  const need = (u, ...roles) => { if (!roles.includes(u.role)) err("FORBIDDEN", "ไม่มีสิทธิ์ทำรายการนี้"); };
  const newToken = (u) => { const t = uuid() + uuid(); db.sessions[t] = { userId: u.id, createdAt: nowISO() }; return t; };
  // ลายมือชื่อ: บันทึกได้ครั้งเดียว แก้ทับไม่ได้ (เพื่อความโปร่งใส)
  function applySigs(u, r, d) {
    const done = [];
    const img = (data) => { const id = "S" + uuid().slice(0, 8); db.photos[id] = data; return id; };
    if (d.sigSuspect && !r.sigSuspect && !r.sigRefused) { r.sigSuspect = img(d.sigSuspect); r.sigSuspectName = d.sigSuspectName || r.suspectName; done.push(`เจ้าของรถ/ผู้ถูกตรวจยึดลงนาม (${r.sigSuspectName})`); }
    else if (d.sigRefused && !r.sigSuspect && !r.sigRefused) { r.sigRefused = true; r.sigRefuseReason = d.sigRefuseReason || ""; done.push("ผู้ถูกตรวจยึดไม่ยอมลงลายมือชื่อ" + (r.sigRefuseReason ? ": " + r.sigRefuseReason : "")); }
    if (d.sigOfficer && !r.sigOfficer && u.id === r.officerId) { r.sigOfficer = img(d.sigOfficer); r.sigBy = fullName(u); done.push(`ผู้ตรวจยึดลงนาม (${fullName(u)})`); }
    if (done.length) r.sigAt = r.sigAt || nowISO();
    return done.join(" · ");
  }
  const cleanPhone = (p) => String(p || "").replace(/\D/g, "");

  const H = {
    async getSettings() { return db.settings; },
    async register(_, d) {
      const phone = cleanPhone(d.phone);
      if (!d.rank || !d.firstName || !d.lastName || !d.callsign || phone.length < 9) err("VALIDATION", "กรอกข้อมูลไม่ครบ");
      if (!/^\d{6}$/.test(d.pin || "")) err("VALIDATION", "PIN ต้องเป็นตัวเลข 6 หลัก");
      if (db.users.some((u) => u.phone === phone && u.status !== "rejected")) err("VALIDATION", "หมายเลขโทรศัพท์นี้ลงทะเบียนแล้ว");
      const first = db.users.length === 0;
      const salt = uuid();
      const u = { id: "U" + String(db.users.length + 1).padStart(3, "0"), createdAt: nowISO(), rank: d.rank, firstName: d.firstName.trim(), lastName: d.lastName.trim(), callsign: d.callsign.trim(), phone, position: d.position || "", roleRequest: d.roleRequest || "officer", role: first ? "admin" : (d.roleRequest || "officer"), status: first ? "active" : "pending", salt, pinHash: await sha256(salt + ":" + d.pin), failCount: 0, lockUntil: "", approvedBy: first ? "ระบบ (ผู้ใช้คนแรก)" : "", approvedAt: first ? nowISO() : "", lastLogin: "" };
      db.users.push(u); log(u, "register", u.id, `ขอใช้งานในบทบาท ${ROLE_LABEL[u.roleRequest]}`); save();
      return { token: newToken(u), user: pub(u) };
    },
    async login(_, d) {
      const phone = cleanPhone(d.phone);
      const u = db.users.find((x) => x.phone === phone && x.status !== "rejected"); if (!u) err("LOGIN", "หมายเลขโทรศัพท์หรือ PIN ไม่ถูกต้อง");
      if (u.lockUntil && new Date(u.lockUntil) > new Date()) err("LOCKED", "ใส่ PIN ผิดหลายครั้ง ระบบล็อกไว้ 15 นาที");
      if (await sha256(u.salt + ":" + d.pin) !== u.pinHash) { u.failCount = (u.failCount || 0) + 1; if (u.failCount >= 5) { u.lockUntil = new Date(Date.now() + 15 * 60000).toISOString(); u.failCount = 0; } save(); err("LOGIN", "หมายเลขโทรศัพท์หรือ PIN ไม่ถูกต้อง"); }
      u.failCount = 0; u.lockUntil = ""; u.lastLogin = nowISO(); log(u, "login", u.id, ""); save();
      return { token: newToken(u), user: pub(u) };
    },
    async me(t) { return pub(authUser(t, true)); },
    async logout(t) { delete db.sessions[t]; save(); return true; },
    async listSeizures(t) { const u = authUser(t); const list = u.role === "officer" ? db.seizures.filter((r) => r.officerId === u.id) : db.seizures; return list.map((r) => Object.assign({}, r)); },
    async getSeizure(t, d) {
      const u = authUser(t); const r = db.seizures.find((x) => x.id === d.id); if (!r) err("NOTFOUND", "ไม่พบรายการ");
      if (u.role === "officer" && r.officerId !== u.id) err("FORBIDDEN", "ไม่มีสิทธิ์ดูรายการนี้");
      return { record: Object.assign({}, r), audit: db.audit.filter((a) => a.refId === r.id).reverse() };
    },
    async getPhoto(t, d) { authUser(t); return db.photos[d.id] || ""; },
    async checkVehicle(t, d) {
      authUser(t); const p = String(d.plate || "").replace(/\s/g, ""), c = String(d.chassisNo || "").trim().toUpperCase();
      const hits = db.seizures.filter((r) => !r.cancelReason && ((p && String(r.plate).replace(/\s/g, "") === p) || (c && String(r.chassisNo).toUpperCase() === c)));
      return { count: hits.length, held: hits.filter((r) => !isReturned(r)).length, last: hits[0] ? { id: hits[0].id, seizedAt: hits[0].seizedAt, charge: hits[0].charge } : null };
    },
    async createSeizure(t, d) {
      const u = authUser(t);
      const dup = db.seizures.find((r) => r.clientId && r.clientId === d.clientId); if (dup) return dup;
      ["location", "suspectName", "vehicleType", "brand", "color", "charge"].forEach((k) => { if (!String(d[k] || "").trim()) err("VALIDATION", "กรอกข้อมูลที่จำเป็นไม่ครบ"); });
      const seized = new Date(d.seizedAt || Date.now()); const be = seized.getFullYear() + 543;
      db.seq[be] = (db.seq[be] || 0) + 1;
      const photos = (d.photos || []).slice(0, 3).map((data) => { const id = "P" + uuid().slice(0, 8); db.photos[id] = data; return id; });
      const r = {
        id: `VIMS-${be}-${String(db.seq[be]).padStart(4, "0")}`, clientId: d.clientId || uuid(), createdAt: nowISO(), seizedAt: seized.toISOString(),
        officerId: u.id, officerName: fullName(u), officerCallsign: u.callsign, officerPhone: u.phone,
        location: d.location, lat: d.lat || "", lng: d.lng || "", suspectName: d.suspectName, suspectGender: d.suspectGender || "", suspectAge: d.suspectAge || "",
        vehicleType: d.vehicleType, brand: d.brand, model: d.model || "", color: d.color, plate: d.plate || "", plateProvince: d.plateProvince || "", engineNo: d.engineNo || "", chassisNo: d.chassisNo || "",
        charge: d.charge, chargeOther: d.chargeOther || "", note: d.note || "", photos,
        pjwNo: "", pjwDate: "", caseAction: "", fineAmount: "", caseNote: "", caseBy: "", caseAt: "",
        returned: false, returnPjwNo: "", returnPjwDate: "", returnTo: "", returnBy: "", returnAt: "", cancelReason: "", cancelBy: "", cancelAt: "",
        sigSuspect: "", sigSuspectName: "", sigOfficer: "", sigRefused: false, sigRefuseReason: "", sigAt: "", sigBy: ""
      };
      EXTRA_FIELDS.forEach((k) => (r[k] = String(d[k] || "")));
      applySigs(u, r, d);
      db.seizures.unshift(r); log(u, "create", r.id, `ตรวจยึด ${r.vehicleType} ${r.brand} ${plateText(r)} · ${r.charge}`); save();
      return r;
    },
    async saveSignatures(t, d) {
      const u = authUser(t); const r = db.seizures.find((x) => x.id === d.id); if (!r) err("NOTFOUND", "ไม่พบรายการ");
      if (u.role === "officer" && r.officerId !== u.id) err("FORBIDDEN", "ไม่มีสิทธิ์ลงนามในรายการนี้");
      if (r.cancelReason) err("VALIDATION", "รายการนี้ถูกยกเลิกแล้ว");
      const changed = applySigs(u, r, d); if (!changed) err("VALIDATION", "ไม่มีลายมือชื่อใหม่ (ลายมือชื่อที่บันทึกแล้วแก้ไขไม่ได้)");
      log(u, "sign", r.id, changed); save(); return Object.assign({}, r);
    },
    async updateCase(t, d) {
      const u = authUser(t); need(u, "investigator", "admin");
      const r = db.seizures.find((x) => x.id === d.id); if (!r) err("NOTFOUND", "ไม่พบรายการ");
      if (r.cancelReason) err("VALIDATION", "รายการนี้ถูกยกเลิกแล้ว");
      const before = statusOf(r);
      Object.assign(r, { pjwNo: d.pjwNo, pjwDate: d.pjwDate, caseAction: d.caseAction, fineAmount: d.caseAction === "เปรียบเทียบปรับ" ? d.fineAmount : "", caseNote: d.caseNote || "", caseBy: fullName(u), caseAt: nowISO() });
      if (d.returned) Object.assign(r, { returned: true, returnPjwNo: d.returnPjwNo, returnPjwDate: d.returnPjwDate, returnTo: d.returnTo, returnBy: r.returnBy || fullName(u), returnAt: r.returnAt || nowISO() });
      else Object.assign(r, { returned: false, returnPjwNo: "", returnPjwDate: "", returnTo: "", returnBy: "", returnAt: "" });
      const after = statusOf(r);
      log(u, "case", r.id, `ปจว.ข้อ ${r.pjwNo} (${fmtD(r.pjwDate)}) · ${r.caseAction}${r.fineAmount ? " " + num(r.fineAmount) + " บาท" : ""}${r.returned ? ` · คืนรถ ปจว.ข้อ ${r.returnPjwNo} ให้ ${r.returnTo}` : ""}${before !== after ? ` · สถานะ: ${STATUS[before].label} → ${STATUS[after].label}` : ""}`);
      save(); return r;
    },
    async cancelSeizure(t, d) {
      const u = authUser(t); need(u, "admin"); const r = db.seizures.find((x) => x.id === d.id); if (!r) err("NOTFOUND", "ไม่พบรายการ");
      if (!String(d.reason || "").trim()) err("VALIDATION", "ต้องระบุเหตุผล");
      Object.assign(r, { cancelReason: d.reason, cancelBy: fullName(u), cancelAt: nowISO() }); log(u, "cancel", r.id, "ยกเลิกรายการ: " + d.reason); save(); return r;
    },
    async listUsers(t) { const u = authUser(t); need(u, "admin"); return db.users.map(pub); },
    async updateUser(t, d) {
      const u = authUser(t); need(u, "admin"); const x = db.users.find((y) => y.id === d.id); if (!x) err("NOTFOUND", "ไม่พบผู้ใช้");
      if (x.id === u.id && (d.status && d.status !== "active" || d.role && d.role !== "admin")) err("VALIDATION", "ไม่สามารถลดสิทธิ์หรือระงับบัญชีของตนเองได้");
      const ch = [];
      if (d.role && d.role !== x.role) { ch.push(`บทบาท ${ROLE_LABEL[x.role]} → ${ROLE_LABEL[d.role]}`); x.role = d.role; }
      if (d.status && d.status !== x.status) { ch.push(`สถานะ ${USER_STATUS[x.status]} → ${USER_STATUS[d.status]}`); if (x.status === "pending" && d.status === "active") { x.approvedBy = fullName(u); x.approvedAt = nowISO(); } x.status = d.status; }
      if (d.newPin) { if (!/^\d{6}$/.test(d.newPin)) err("VALIDATION", "PIN ต้องเป็นตัวเลข 6 หลัก"); x.salt = uuid(); x.pinHash = await sha256(x.salt + ":" + d.newPin); x.failCount = 0; x.lockUntil = ""; ch.push("รีเซ็ต PIN"); Object.keys(db.sessions).forEach((k) => { if (db.sessions[k].userId === x.id) delete db.sessions[k]; }); }
      if (x.status !== "active" && x.status !== "pending") Object.keys(db.sessions).forEach((k) => { if (db.sessions[k].userId === x.id) delete db.sessions[k]; });
      log(u, "user", x.id, `${fullName(x)}: ${ch.join(", ") || "ไม่มีการเปลี่ยนแปลง"}`); save(); return pub(x);
    },
    async saveSettings(t, d) { const u = authUser(t); need(u, "admin"); db.settings = Object.assign({}, db.settings, d); log(u, "settings", "", "แก้ไขรายการตัวเลือก/การตั้งค่า"); save(); return db.settings; },
    async listNews(t) {
      const u = authUser(t); const admin = u.role === "admin";
      return db.news.filter((n) => !n.deleted && (admin || n.audience === "all" || n.audience === u.role) && (admin || !n.expiresAt || n.expiresAt >= todayISO()))
        .map((n) => { const mine = db.newsReads.find((r) => r.newsId === n.id && r.userId === u.id); return Object.assign({}, n, { acked: !!mine, ackedAt: mine ? mine.at : "", ackCount: db.newsReads.filter((r) => r.newsId === n.id).length }); })
        .sort((a, b) => (b.pinned - a.pinned) || String(b.createdAt).localeCompare(String(a.createdAt)));
    },
    async saveNews(t, d) {
      const u = authUser(t); need(u, "admin");
      if (!String(d.title || "").trim() || !String(d.body || "").trim()) err("VALIDATION", "กรุณากรอกหัวข้อและรายละเอียด");
      let n = d.id ? db.news.find((x) => x.id === d.id && !x.deleted) : null; if (d.id && !n) err("NOTFOUND", "ไม่พบประกาศ");
      const isNew = !n; if (!n) { n = { id: "N" + Date.now().toString(36), createdAt: nowISO(), authorId: u.id, authorName: fullName(u), image: "", deleted: false }; db.news.unshift(n); }
      Object.assign(n, { title: d.title.trim(), body: d.body.trim(), priority: d.priority === "urgent" ? "urgent" : "normal", pinned: !!d.pinned, audience: NEWS_AUD[d.audience] ? d.audience : "all", expiresAt: d.expiresAt || "", updatedAt: isNew ? "" : nowISO() });
      if (d.removeImage) n.image = "";
      if (d.image) { const id = "P" + uuid().slice(0, 8); db.photos[id] = d.image; n.image = id; }
      if (isNew) db.newsReads.push({ newsId: n.id, userId: u.id, userName: fullName(u), at: nowISO() }); // ผู้ประกาศถือว่ารับทราบแล้ว
      log(u, "news", n.id, `${isNew ? "ประกาศ" : "แก้ไขประกาศ"}: ${n.title}${n.priority === "urgent" ? " (ด่วน)" : ""}`); save(); return n;
    },
    async deleteNews(t, d) { const u = authUser(t); need(u, "admin"); const n = db.news.find((x) => x.id === d.id); if (!n) err("NOTFOUND", "ไม่พบประกาศ"); Object.assign(n, { deleted: true, deletedBy: fullName(u), deletedAt: nowISO() }); log(u, "news", n.id, "ลบประกาศ: " + n.title); save(); return true; },
    async ackNews(t, d) { const u = authUser(t); if (!db.news.find((x) => x.id === d.id && !x.deleted)) err("NOTFOUND", "ไม่พบประกาศ"); if (!db.newsReads.find((r) => r.newsId === d.id && r.userId === u.id)) { db.newsReads.push({ newsId: d.id, userId: u.id, userName: fullName(u), at: nowISO() }); save(); } return true; },
    async newsReads(t, d) {
      const u = authUser(t); need(u, "admin"); const n = db.news.find((x) => x.id === d.id); if (!n) err("NOTFOUND", "ไม่พบประกาศ");
      const reads = db.newsReads.filter((r) => r.newsId === n.id).sort((a, b) => a.at.localeCompare(b.at));
      const pending = db.users.filter((x) => x.status === "active" && (n.audience === "all" || x.role === n.audience || x.role === "admin") && !reads.some((r) => r.userId === x.id)).map(pub);
      return { reads, pending };
    },
    async listAudit(t) { const u = authUser(t); need(u, "admin"); return db.audit.slice(0, 500); }
  };
  return {
    async call(action, token, data) { await load(); if (!H[action]) err("BAD", "ไม่รู้จักคำสั่ง " + action); await new Promise((r) => setTimeout(r, 120)); return JSON.parse(JSON.stringify(await H[action](token, data || {}))); },
    reset() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } db = null; }
  };
})();

/* ------------------------------------------------------------------ */
/*  API layer + offline outbox                                         */
/* ------------------------------------------------------------------ */
const S = { token: store("vims_token"), user: store("vims_user"), settings: store("vims_settings") || DEFAULT_SETTINGS, seizures: null, view: null, users: null, listF: {}, dashF: {}, online: navigator.onLine };
const API = {
  async call(action, data) {
    try {
      if (DEMO) return await Demo.call(action, S.token, data);
      let res;
      try {
        res = await fetch(CFG.API_URL, { method: "POST", redirect: "follow", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, token: S.token, data: data || {} }) });
      } catch (e) { const x = new Error("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ (ตรวจสอบสัญญาณอินเทอร์เน็ต)"); x.code = "NETWORK"; throw x; }
      const j = await res.json();
      if (!j.ok) { const x = new Error(j.error || "เกิดข้อผิดพลาด"); x.code = j.code; throw x; }
      return j.data;
    } catch (e) {
      if (e.code === "AUTH" && action !== "login") { logoutLocal(); toast(e.message, "bad"); }
      throw e;
    }
  }
};
const Outbox = {
  list() { return store("vims_outbox") || []; },
  add(item) { const l = this.list(); l.push(item); store("vims_outbox", l); },
  async sync() {
    const l = this.list(); if (!l.length || !S.token) return 0;
    let done = 0; const rest = [];
    for (const it of l) { try { await API.call("createSeizure", it); done++; } catch (e) { rest.push(it); if (e.code === "NETWORK") { rest.push(...l.slice(l.indexOf(it) + 1)); break; } } }
    store("vims_outbox", rest);
    if (done) { toast(`ส่งข้อมูลที่ค้างไว้สำเร็จ ${done} รายการ`, "ok"); S.seizures = null; if (S.view) render(); }
    return done;
  }
};
function logoutLocal() { store("vims_token", null); store("vims_user", null); S.token = null; S.user = null; S.seizures = null; S.users = null; S.view = null; renderAuth(); }
async function loadSeizures(force) {
  if (S.seizures && !force) return S.seizures;
  S.seizures = await API.call("listSeizures");
  S.seizures.sort((a, b) => String(b.seizedAt).localeCompare(String(a.seizedAt)));
  return S.seizures;
}
async function loadSettings() { try { S.settings = Object.assign({}, DEFAULT_SETTINGS, await API.call("getSettings")); store("vims_settings", S.settings); } catch (e) { /* keep cached */ } }

/* ------------------------------------------------------------------ */
/*  Modal                                                              */
/* ------------------------------------------------------------------ */
function openSheet(title, bodyHTML, onMount) {
  const ov = document.createElement("div"); ov.className = "overlay";
  ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="sheet-head"><b>${title}</b><button aria-label="ปิด" data-close>×</button></div><div class="sheet-body">${bodyHTML}</div></div>`;
  document.body.appendChild(ov); document.body.style.overflow = "hidden";
  const close = () => { ov.remove(); if (!$(".overlay")) document.body.style.overflow = ""; };
  ov.addEventListener("click", (e) => { if (e.target === ov || e.target.closest("[data-close]")) close(); });
  if (onMount) onMount($(".sheet-body", ov), close);
  return close;
}
function confirmBox(title, msg, okText = "ยืนยัน", danger = false, withInput = null) {
  return new Promise((resolve) => {
    let done = false;
    const close = openSheet(title, `<p style="margin-top:0">${msg}</p>${withInput ? `<input class="inp" id="cbInput" ${withInput}>` : ""}<div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn btn-ghost" data-close>ยกเลิก</button><button class="btn ${danger ? "btn-danger" : "btn-primary"}" id="cbOk">${okText}</button></div>`, (b, c) => {
      $("#cbOk", b).onclick = () => { done = true; const v = withInput ? $("#cbInput", b).value : true; c(); resolve(v); };
      if (withInput) setTimeout(() => $("#cbInput", b).focus(), 50);
    });
    const obs = new MutationObserver(() => { if (!document.body.contains($("#cbOk")) && !done) { obs.disconnect(); resolve(null); } else if (done) obs.disconnect(); });
    obs.observe(document.body, { childList: true });
    void close;
  });
}

/* ------------------------------------------------------------------ */
/*  Charts (pure SVG, no external library)                             */
/* ------------------------------------------------------------------ */
const Tip = (() => {
  let el = null;
  document.addEventListener("pointermove", (e) => {
    const t = e.target.closest && e.target.closest("[data-tip]");
    if (!t) { if (el) el.style.display = "none"; return; }
    if (!el) { el = document.createElement("div"); el.className = "tip"; document.body.appendChild(el); }
    el.innerHTML = t.getAttribute("data-tip"); el.style.display = "block";
    const w = el.offsetWidth, h = el.offsetHeight;
    let x = e.clientX + 14, y = e.clientY - h - 10;
    if (x + w > innerWidth - 8) x = e.clientX - w - 14; if (y < 8) y = e.clientY + 16;
    el.style.left = x + "px"; el.style.top = y + "px";
  });
  return {};
})();
void Tip;
function niceMax(v) { const raw = Math.max(1, v / 4); const p = Math.pow(10, Math.floor(Math.log10(raw))); const n = raw / p; const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; return Math.max(4, Math.ceil(step) * 4); }
function topN(counts, n) {
  const arr = Object.entries(counts).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  if (arr.length <= n) return arr;
  const head = arr.slice(0, n - 1); const other = arr.slice(n - 1).reduce((s, x) => s + x.value, 0);
  return head.concat([{ label: "อื่นๆ (รวม)", value: other, other: true }]);
}
function countBy(list, fn) { const c = {}; list.forEach((r) => { const k = fn(r); if (k == null || k === "") return; c[k] = (c[k] || 0) + 1; }); return c; }

function donutChart(items, opts = {}) {
  const total = items.reduce((s, x) => s + x.value, 0);
  if (!total) return `<div class="empty">ไม่มีข้อมูล</div>`;
  const R = 70, r = 46, cx = 80, cy = 80; let a0 = -Math.PI / 2; let paths = "";
  const colorOf = (x, i) => x.color || (x.other ? OTHER_COLOR : PALETTE[i % PALETTE.length]);
  items.forEach((x, i) => {
    if (!x.value) return;
    const frac = x.value / total; const a1 = a0 + frac * Math.PI * 2;
    const tip = `${tipEsc(x.label)}: <b>${num(x.value)}</b> (${(frac * 100).toFixed(1)}%)`;
    if (frac >= 0.9999) paths += `<circle class="slice" cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${colorOf(x, i)}" stroke-width="${R - r}" data-tip="${tip}"/>`;
    else {
      const p = (a, rad) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
      const [x0, y0] = p(a0, R), [x1, y1] = p(a1, R), [x2, y2] = p(a1, r), [x3, y3] = p(a0, r); const lg = frac > 0.5 ? 1 : 0;
      paths += `<path class="slice" d="M${x0},${y0} A${R},${R} 0 ${lg} 1 ${x1},${y1} L${x2},${y2} A${r},${r} 0 ${lg} 0 ${x3},${y3} Z" fill="${colorOf(x, i)}" stroke="#fff" stroke-width="2" data-tip="${tip}"/>`;
    }
    a0 = a1;
  });
  const center = `<text x="${cx}" y="${cy - 2}" text-anchor="middle" style="font-size:22px;font-weight:700;fill:#3d0a12">${num(total)}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" style="font-size:11px">${esc(opts.unit || "รายการ")}</text>`;
  const legend = items.map((x, i) => `<div><i style="background:${colorOf(x, i)}"></i>${esc(x.label)}<b>${num(x.value)}</b> <span class="muted">(${(x.value / total * 100).toFixed(0)}%)</span></div>`).join("");
  return `<div class="donut-wrap"><div class="chart"><svg viewBox="0 0 160 160" role="img" aria-label="${esc(opts.title || "")}">${paths}${center}</svg></div><div class="legend">${legend}</div></div>`;
}
function hbarChart(items, opts = {}) {
  if (!items.length) return `<div class="empty">ไม่มีข้อมูล</div>`;
  const max = Math.max(...items.map((x) => x.value)) || 1; const color = opts.color || PALETTE[0];
  return `<div style="display:grid;gap:8px">${items.map((x) => `<div data-tip="${tipEsc(x.label)}: <b>${num(x.value)}</b>${opts.suffix ? " " + opts.suffix : ""}" style="display:grid;grid-template-columns:minmax(90px,38%) 1fr auto;gap:10px;align-items:center;font-size:13.5px">
      <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(x.label)}">${esc(x.label)}</div>
      <div style="background:#f4eeef;border-radius:4px;height:14px;overflow:hidden"><div style="width:${Math.max(2, x.value / max * 100)}%;height:100%;background:${x.other ? OTHER_COLOR : color};border-radius:0 4px 4px 0"></div></div>
      <b style="font-variant-numeric:tabular-nums;min-width:28px;text-align:right">${num(x.value)}</b></div>`).join("")}</div>`;
}
function vbarChart(labels, values, opts = {}) {
  const W = 640, H = 220, L = 34, B = 26, T = 12, Rr = 6; const n = labels.length;
  const max = niceMax(Math.max(1, ...values)); const cw = (W - L - Rr) / n; const bw = Math.min(34, cw * 0.66);
  const y = (v) => T + (H - T - B) * (1 - v / max);
  let g = ""; for (let i = 0; i <= 4; i++) { const v = max * i / 4; g += `<line x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}" stroke="#ece6e7"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${num(Math.round(v))}</text>`; }
  let bars = "";
  values.forEach((v, i) => {
    const x = L + cw * i + (cw - bw) / 2; const top = y(v), h = (H - B) - top; const r = Math.min(4, h);
    if (v > 0) bars += `<path class="bar" fill="${opts.color || PALETTE[0]}" d="M${x},${H - B} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${H - B} Z"/>`;
    bars += `<rect x="${L + cw * i}" y="${T}" width="${cw}" height="${H - T - B}" fill="transparent" data-tip="${tipEsc(opts.tipLabel ? opts.tipLabel(i) : labels[i])}: <b>${num(v)}</b> ${opts.unit || ""}"/>`;
    const every = n > 14 ? 3 : 1;
    if (i % every === 0) bars += `<text x="${L + cw * i + cw / 2}" y="${H - 8}" text-anchor="middle">${esc(labels[i])}</text>`;
  });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.title || "")}">${g}<line x1="${L}" x2="${W - Rr}" y1="${H - B}" y2="${H - B}" stroke="#cfc6c7"/>${bars}</svg></div>`;
}
function lineChart(labels, series, opts = {}) {
  const W = 640, H = 240, L = 34, B = 26, T = 14, Rr = 10; const n = labels.length;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const x = (i) => L + (n === 1 ? (W - L - Rr) / 2 : (W - L - Rr) * i / (n - 1)); const y = (v) => T + (H - T - B) * (1 - v / max);
  let g = ""; for (let i = 0; i <= 4; i++) { const v = max * i / 4; g += `<line x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}" stroke="#ece6e7"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${num(Math.round(v))}</text>`; }
  let lines = ""; series.forEach((s) => {
    lines += `<polyline fill="none" stroke="${s.color}" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round" points="${s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/>`;
    lines += s.values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${s.color}" stroke="#fff" stroke-width="2"/>`).join("");
  });
  let hits = "", xl = ""; const cw = (W - L - Rr) / Math.max(1, n - 1);
  labels.forEach((lb, i) => {
    const tip = `<b>${tipEsc(opts.tipLabel ? opts.tipLabel(i) : lb)}</b><br>` + series.map((s) => `<span style='color:${s.color}'>●</span> ${tipEsc(s.name)}: <b>${num(s.values[i])}</b>`).join("<br>");
    hits += `<rect x="${x(i) - cw / 2}" y="${T}" width="${cw}" height="${H - T - B}" fill="transparent" data-tip="${tip}"/>`;
    xl += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(lb)}</text>`;
  });
  const legend = `<div class="legend">${series.map((s) => `<div><i style="background:${s.color}"></i>${esc(s.name)}<b>${num(s.values.reduce((a, b) => a + b, 0))}</b></div>`).join("")}</div>`;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.title || "")}">${g}<line x1="${L}" x2="${W - Rr}" y1="${H - B}" y2="${H - B}" stroke="#cfc6c7"/>${lines}${hits}${xl}</svg></div>${legend}`;
}

/* ------------------------------------------------------------------ */
/*  AUTH screens                                                       */
/* ------------------------------------------------------------------ */
function logoImg(cls = "logo") { return `<img class="${cls}" src="${esc(CFG.LOGO)}" alt="โลโก้" onerror="this.onerror=null;this.src='assets/logo.svg'">`; }
function renderAuth(tab = "login") {
  const app = $("#app");
  if (S.token && S.user && S.user.status === "pending") return renderPending();
  app.innerHTML = `<div class="login-wrap"><div class="login-card">
    <div class="login-head">${logoImg("")}<h2>VIMS</h2><p>ระบบควบคุมการตรวจยึดรถ<br>${esc(CFG.STATION_NAME)}</p></div>
    <div class="tabs"><button class="tab ${tab === "login" ? "on" : ""}" data-tab="login">เข้าสู่ระบบ</button><button class="tab ${tab === "reg" ? "on" : ""}" data-tab="reg">ขอใช้งานระบบ</button></div>
    <div class="login-body" id="authBody"></div></div></div>`;
  $$(".tab", app).forEach((b) => (b.onclick = () => renderAuth(b.dataset.tab)));
  const body = $("#authBody");
  if (tab === "login") {
    body.innerHTML = `${DEMO ? `<div class="alert alert-warn"><b>โหมดทดลอง</b> – ข้อมูลเก็บในเครื่องนี้เท่านั้น<br>PIN ทุกบัญชี: <b class="mono">123456</b><div class="chips" style="margin-top:8px"><button class="chip" data-demo="0800000000">ผู้ดูแลระบบ</button><button class="chip" data-demo="0811111111">ผู้ตรวจยึด</button><button class="chip" data-demo="0822222222">พงส./ปจว.</button></div></div>` : ""}
      <form class="grid" id="fLogin" autocomplete="on">
        <div><label class="f">หมายเลขโทรศัพท์</label><input class="inp" name="phone" inputmode="tel" autocomplete="tel" placeholder="08xxxxxxxx" required></div>
        <div><label class="f">PIN 6 หลัก</label><input class="inp pin-inp" name="pin" type="password" inputmode="numeric" maxlength="6" pattern="\\d{6}" autocomplete="current-password" required></div>
        <button class="btn btn-primary btn-block" type="submit">เข้าสู่ระบบ</button>
        <p class="hint" style="text-align:center;margin:0">เข้าสู่ระบบครั้งเดียว ระบบจะจำเครื่องนี้ไว้จนกว่าจะออกจากระบบ<br>ลืม PIN? ติดต่อผู้ดูแลระบบเพื่อรีเซ็ต</p>
      </form>`;
    $$("[data-demo]", body).forEach((b) => (b.onclick = () => { $("[name=phone]", body).value = b.dataset.demo; $("[name=pin]", body).value = "123456"; $("#fLogin").requestSubmit(); }));
    $("#fLogin").onsubmit = async (e) => {
      e.preventDefault(); const f = e.target, btn = $("button[type=submit]", f);
      btn.disabled = true; btn.innerHTML = `<span class="spinner"></span>`;
      try { const r = await API.call("login", { phone: f.phone.value, pin: f.pin.value }); afterAuth(r); }
      catch (er) { toast(er.message, "bad"); btn.disabled = false; btn.textContent = "เข้าสู่ระบบ"; }
    };
  } else {
    body.innerHTML = `<form class="grid" id="fReg">
      <div class="alert alert-info" style="margin:0">กรอกข้อมูลเพื่อส่งคำขอใช้งาน เมื่อผู้ดูแลระบบอนุมัติแล้ว เครื่องนี้จะเข้าใช้งานได้ทันทีโดยไม่ต้องล็อกอินซ้ำ</div>
      <div class="grid g2m"><div><label class="f">ยศ<span class="req">*</span></label><input class="inp" name="rank" list="dlRank" required placeholder="เช่น ด.ต."><datalist id="dlRank">${RANKS.map((r) => `<option value="${r}">`).join("")}</datalist></div>
      <div><label class="f">นามเรียกขาน<span class="req">*</span></label><input class="inp" name="callsign" required placeholder="เช่น สายตรวจ 11"></div></div>
      <div class="grid g2m"><div><label class="f">ชื่อ<span class="req">*</span></label><input class="inp" name="firstName" required></div>
      <div><label class="f">นามสกุล<span class="req">*</span></label><input class="inp" name="lastName" required></div></div>
      <div><label class="f">หมายเลขโทรศัพท์<span class="req">*</span></label><input class="inp" name="phone" inputmode="tel" required placeholder="08xxxxxxxx"></div>
      <div><label class="f">ตำแหน่ง</label><input class="inp" name="position" placeholder="เช่น ผบ.หมู่ (ป.)"></div>
      <div><label class="f">ขอใช้งานในบทบาท<span class="req">*</span></label><div class="chips" id="roleChips"><button type="button" class="chip on" data-v="officer">ผู้ตรวจยึด</button><button type="button" class="chip" data-v="investigator">พงส. / ปจว.</button></div></div>
      <div class="grid g2m"><div><label class="f">ตั้ง PIN 6 หลัก<span class="req">*</span></label><input class="inp pin-inp" name="pin" type="password" inputmode="numeric" maxlength="6" required autocomplete="new-password"></div>
      <div><label class="f">ยืนยัน PIN<span class="req">*</span></label><input class="inp pin-inp" name="pin2" type="password" inputmode="numeric" maxlength="6" required autocomplete="new-password"></div></div>
      <button class="btn btn-primary btn-block" type="submit">ส่งคำขอใช้งาน</button></form>`;
    let role = "officer";
    $$("#roleChips .chip").forEach((c) => (c.onclick = () => { role = c.dataset.v; $$("#roleChips .chip").forEach((x) => x.classList.toggle("on", x === c)); }));
    $("#fReg").onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      if (!/^\d{6}$/.test(f.pin.value)) return toast("PIN ต้องเป็นตัวเลข 6 หลัก", "bad");
      if (f.pin.value !== f.pin2.value) return toast("PIN ทั้งสองช่องไม่ตรงกัน", "bad");
      const btn = $("button[type=submit]", f); btn.disabled = true;
      try {
        const r = await API.call("register", { rank: f.rank.value.trim(), firstName: f.firstName.value, lastName: f.lastName.value, callsign: f.callsign.value, phone: f.phone.value, position: f.position.value, roleRequest: role, pin: f.pin.value });
        afterAuth(r);
      } catch (er) { toast(er.message, "bad"); btn.disabled = false; }
    };
  }
}
function afterAuth(r) {
  S.token = r.token; S.user = r.user; store("vims_token", r.token); store("vims_user", r.user);
  if (r.user.status === "pending") return renderPending();
  toast(`ยินดีต้อนรับ ${fullName(r.user)}`, "ok"); boot();
}
let pendingTimer = null;
function renderPending() {
  const u = S.user;
  $("#app").innerHTML = `<div class="login-wrap"><div class="login-card"><div class="login-head">${logoImg("")}<h2>รอการอนุมัติ</h2><p>${esc(CFG.STATION_NAME)}</p></div>
    <div class="login-body"><div class="alert alert-warn">ส่งคำขอใช้งานเรียบร้อยแล้ว กรุณาแจ้งผู้ดูแลระบบให้อนุมัติ<br>หน้านี้จะตรวจสอบสถานะให้อัตโนมัติทุก 20 วินาที</div>
    <dl class="dl"><dt>ผู้ขอ</dt><dd>${esc(fullName(u))}</dd><dt>นามเรียกขาน</dt><dd>${esc(u.callsign)}</dd><dt>โทรศัพท์</dt><dd>${esc(u.phone)}</dd><dt>บทบาทที่ขอ</dt><dd>${ROLE_LABEL[u.roleRequest] || "-"}</dd></dl>
    <div class="row" style="margin-top:18px"><button class="btn btn-ghost" id="bOut">ยกเลิก / ออก</button><span class="spacer"></span><button class="btn btn-primary" id="bChk">ตรวจสอบสถานะ</button></div></div></div></div>`;
  const check = async (manual) => {
    try { const me = await API.call("me"); S.user = me; store("vims_user", me); if (me.status === "active") { clearInterval(pendingTimer); toast("ได้รับการอนุมัติแล้ว", "ok"); boot(); } else if (manual) toast("ยังรอการอนุมัติ"); }
    catch (e) { if (manual) toast(e.message, "bad"); }
  };
  $("#bChk").onclick = () => check(true);
  $("#bOut").onclick = () => { clearInterval(pendingTimer); API.call("logout").catch(() => {}); logoutLocal(); };
  clearInterval(pendingTimer); pendingTimer = setInterval(() => check(false), 20000);
}

/* ------------------------------------------------------------------ */
/*  Main shell + navigation                                            */
/* ------------------------------------------------------------------ */
function navItems() {
  const r = S.user.role;
  const all = {
    dash: { label: "แดชบอร์ด", icon: ICON.dash },
    news: { label: "ข่าวสาร", icon: ICON.news },
    queue: { label: "รอ ปจว.", icon: ICON.inbox },
    list: { label: r === "officer" ? "รายการของฉัน" : "ค้นหา/รายงาน", icon: r === "officer" ? ICON.list : ICON.search },
    new: { label: "บันทึกตรวจยึด", icon: ICON.plus },
    users: { label: "ผู้ใช้งาน", icon: ICON.users },
    settings: { label: "ตั้งค่า", icon: ICON.gear },
    audit: { label: "ประวัติระบบ", icon: ICON.audit },
    profile: { label: r === "admin" ? "เพิ่มเติม" : "บัญชี", icon: ICON.user }
  };
  const order = r === "admin" ? { side: ["dash", "news", "queue", "list", "new", "users", "settings", "audit", "profile"], bottom: ["dash", "news", "list", "new", "profile"] }
    : r === "investigator" ? { side: ["queue", "news", "list", "new", "dash", "profile"], bottom: ["queue", "news", "list", "new", "profile"] }
    : { side: ["new", "news", "list", "profile"], bottom: ["new", "news", "list", "profile"] };
  return { all, order };
}
function defaultView() { return S.user.role === "admin" ? "dash" : S.user.role === "investigator" ? "queue" : "new"; }
function renderShell() {
  const { all, order } = navItems(); const u = S.user;
  const pendingCases = (S.seizures || []).filter((x) => statusOf(x) === "pending").length;
  const pendingUsers = (S.users || []).filter((x) => x.status === "pending").length;
  const badge = (k) => { const n = k === "queue" ? pendingCases : k === "users" ? pendingUsers : k === "news" ? (S.newsUnread || 0) : 0; return n ? `<span class="badge">${n > 99 ? "99+" : n}</span>` : ""; };
  const btn = (k) => `<button class="navbtn ${S.view === k || (k === "profile" && ["settings", "audit", "users", "dash"].includes(S.view) && !order.bottom.includes(S.view)) ? "active" : ""}" data-nav="${k}">${all[k].icon}<span>${all[k].label}</span>${badge(k)}</button>`;
  const ob = Outbox.list().length;
  $("#app").innerHTML = `
    <header class="topbar"><div class="topbar-in">${logoImg()}<div class="brand"><b>VIMS<span class="long"> · ระบบควบคุมการตรวจยึดรถ</span></b><small>${esc(CFG.STATION_NAME)}${CFG.UNIT_NAME ? " · " + esc(CFG.UNIT_NAME) : ""}</small></div>
      <div class="userchip" data-nav="profile"><div class="av">${esc((u.firstName || "?").slice(0, 1))}</div><span>${esc(u.rank)} ${esc(u.firstName)} · ${ROLE_LABEL[u.role]}</span></div></div></header>
    ${DEMO ? `<div class="demo-banner">โหมดทดลอง — ข้อมูลตัวอย่าง เก็บในเครื่องนี้เท่านั้น (ตั้งค่า API_URL ใน config.js เพื่อใช้งานจริง)</div>` : ""}
    ${!S.online ? `<div class="offline-banner">ออฟไลน์ — บันทึกตรวจยึดได้ ระบบจะส่งข้อมูลเมื่อกลับมาออนไลน์${ob ? ` (ค้างส่ง ${ob} รายการ)` : ""}</div>` : ob ? `<div class="offline-banner">มีข้อมูลค้างส่ง ${ob} รายการ <button class="btn btn-sm btn-gold" id="bSync" style="margin-left:8px;padding:2px 10px">ส่งตอนนี้</button></div>` : ""}
    <div class="shell"><nav class="sidenav">${order.side.map(btn).join("")}</nav><main id="main"></main></div>
    <nav class="bottomnav">${order.bottom.map(btn).join("")}</nav>`;
  $$("[data-nav]").forEach((b) => (b.onclick = () => go(b.dataset.nav)));
  const bs = $("#bSync"); if (bs) bs.onclick = () => Outbox.sync();
}
function go(view, opts) { S.view = view; if (opts) Object.assign(S, opts); render(); scrollTo(0, 0); }
async function render() {
  if (!S.user) return renderAuth();
  renderShell();
  const m = $("#main");
  const V = { news: viewNews, dash: viewDash, queue: viewQueue, list: viewList, new: viewNew, users: viewUsers, settings: viewSettings, audit: viewAudit, profile: viewProfile };
  try { await (V[S.view] || V[defaultView()])(m); }
  catch (e) { if (e.code !== "AUTH") m.innerHTML = `<div class="alert alert-bad">${esc(e.message)}</div><button class="btn btn-ghost" onclick="location.reload()">ลองใหม่</button>`; }
}
function loadingHTML() { return `<div class="loading"><div class="spinner dark"></div></div>`; }

/* ------------------------------------------------------------------ */
/*  VIEW: New seizure (ผู้ตรวจยึด)                                     */
/* ------------------------------------------------------------------ */
let clockTimer = null;
function opts(list, sel, ph) { return (ph ? `<option value="">${ph}</option>` : "") + list.map((x) => `<option ${x === sel ? "selected" : ""}>${esc(x)}</option>`).join(""); }
async function viewNew(m) {
  const u = S.user, st = S.settings;
  const draft = store("vims_draft") || {};
  m.innerHTML = `<h1 class="page">บันทึกการตรวจยึดรถ</h1><p class="sub">ช่องที่มี <span style="color:var(--bad)">*</span> จำเป็นต้องกรอก · วันเวลาและข้อมูลผู้ตรวจยึดระบบใส่ให้อัตโนมัติ</p>
  <form id="fNew" novalidate>
    <div class="card"><h3>1. วันเวลา และผู้ตรวจยึด</h3>
      <div class="grid g2">
        <div><label class="f">วันเวลาที่ตรวจยึด (ตามเวลาเครื่อง)</label><input class="inp" id="clock" readonly></div>
        <div><label class="f">ผู้ตรวจยึด</label><input class="inp" readonly value="${esc(fullName(u))}"></div>
        <div><label class="f">นามเรียกขาน</label><input class="inp" readonly value="${esc(u.callsign)}"></div>
        <div><label class="f">เบอร์โทร</label><input class="inp" readonly value="${esc(u.phone)}"></div>
        <div style="grid-column:1/-1"><label class="f">เจ้าพนักงานร่วมตรวจยึด (ถ้ามี)</label><input class="inp" name="coOfficers" value="${esc(draft.coOfficers || "")}" placeholder="เช่น ส.ต.อ.วีระ มั่นคง, จ.ส.ต.อนุชา ศรีสุข"></div>
      </div></div>
    <div class="card"><h3>2. สถานที่ตรวจยึด</h3>
      <label class="f">สถานที่<span class="req">*</span></label><textarea class="inp" name="location" rows="2" placeholder="เช่น ถนนสาย 2068 หน้าตลาดโนนแดง ต.โนนแดง">${esc(draft.location || "")}</textarea>
      <div class="row" style="margin-top:8px"><button type="button" class="btn btn-ghost btn-sm" id="bGps">${ICON.pin.replace("<svg", '<svg width="18" height="18"')} ใช้พิกัด GPS ปัจจุบัน</button><span class="hint" id="gpsTxt"></span></div>
      <input type="hidden" name="lat"><input type="hidden" name="lng">
      <div class="grid g3" style="margin-top:12px">
        <div><label class="f">ตำบล</label><input class="inp" name="locTambon" list="dlTambon" placeholder="ตำบล"></div>
        <div><label class="f">อำเภอ</label><input class="inp" name="locAmphoe" value="${esc(CFG.DEFAULT_AMPHOE)}"></div>
        <div><label class="f">จังหวัด</label><select class="inp" name="locProvince">${opts(PROVINCES, CFG.DEFAULT_PROVINCE)}</select></div>
        <div style="grid-column:1/-1"><label class="f">สถานที่ตรวจเก็บรักษารถ</label><input class="inp" name="storagePlace" value="${esc(CFG.STORAGE_PLACE)}"></div>
      </div><datalist id="dlTambon">${CFG.TAMBONS.map((t) => `<option value="${esc(t)}">`).join("")}</datalist></div>
    <div class="card"><h3>3. ผู้ถูกตรวจยึด</h3>
      <div class="grid g3">
        <div style="grid-column:1/-1"><label class="f">ชื่อ–สกุล ผู้ถูกตรวจยึด<span class="req">*</span></label><input class="inp" name="suspectName" value="${esc(draft.suspectName || "")}" placeholder="เช่น นายสมชาย ใจกล้า"></div>
        <div><label class="f">เพศ</label><div class="chips" id="gChips"><button type="button" class="chip" data-v="ชาย">ชาย</button><button type="button" class="chip" data-v="หญิง">หญิง</button></div><input type="hidden" name="suspectGender"></div>
        <div><label class="f">อายุ (ปี)</label><input class="inp" name="suspectAge" type="number" inputmode="numeric" min="7" max="99" placeholder="ใช้ทำสถิติ"></div>
        <div><label class="f">เลขประจำตัวประชาชน</label><input class="inp mono" name="suspectIdCard" inputmode="numeric" maxlength="17" placeholder="13 หลัก"></div>
        <div><label class="f">หมายเลขโทรศัพท์</label><input class="inp" name="suspectPhone" inputmode="tel" placeholder="08xxxxxxxx"></div>
        <div style="grid-column:1/-1" class="section-title">ที่อยู่ผู้ขับขี่ / ผู้ครอบครองรถ</div>
        <div><label class="f">บ้านเลขที่</label><input class="inp" name="addrNo"></div>
        <div><label class="f">หมู่ที่</label><input class="inp" name="addrMoo" inputmode="numeric"></div>
        <div><label class="f">ตำบล</label><input class="inp" name="addrTambon" list="dlTambon"></div>
        <div><label class="f">อำเภอ</label><input class="inp" name="addrAmphoe" value="${esc(CFG.DEFAULT_AMPHOE)}"></div>
        <div><label class="f">จังหวัด</label><select class="inp" name="addrProvince">${opts(PROVINCES, CFG.DEFAULT_PROVINCE, "— ไม่ระบุ —")}</select></div>
      </div></div>
    <div class="card"><h3>4. ข้อมูลรถที่ตรวจยึด</h3>
      <div class="grid g2">
        <div><label class="f">ชนิดรถ<span class="req">*</span></label><select class="inp" name="vehicleType">${opts(st.vehicleTypes, "", "— เลือกชนิดรถ —")}</select></div>
        <div><label class="f">ยี่ห้อ<span class="req">*</span></label><select class="inp" name="brand">${opts(st.brands, "", "— เลือกยี่ห้อ —")}</select></div>
        <div><label class="f">รุ่น</label><input class="inp" name="model" placeholder="เช่น Wave 110i"></div>
        <div><label class="f">สี<span class="req">*</span></label><input class="inp" name="color" list="dlColor" placeholder="เช่น ดำ-แดง"><datalist id="dlColor">${(st.colors || []).map((c) => `<option value="${esc(c)}">`).join("")}</datalist></div>
        <div><label class="f">หมายเลขทะเบียน</label><input class="inp" name="plate" placeholder="เช่น 1กข 1234 (ไม่มีให้เว้นว่าง)"></div>
        <div><label class="f">จังหวัดทะเบียน</label><select class="inp" name="plateProvince">${opts(PROVINCES, CFG.DEFAULT_PROVINCE, "— ไม่ระบุ —")}</select></div>
        <div><label class="f">หมายเลขเครื่องยนต์</label><input class="inp mono" name="engineNo" autocapitalize="characters"></div>
        <div><label class="f">หมายเลขตัวถัง</label><input class="inp mono" name="chassisNo" autocapitalize="characters"></div>
      </div>
      <div id="vehWarn" style="margin-top:12px"></div></div>
    <div class="card"><h3>5. ข้อกล่าวหา / ฐานความผิด</h3>
      <label class="f">ฐานความผิด<span class="req">*</span></label><select class="inp" name="charge">${opts(st.charges, "", "— เลือกฐานความผิด —")}</select>
      <div id="chargeOtherBox" class="hidden" style="margin-top:10px"><label class="f">ระบุฐานความผิด<span class="req">*</span></label><input class="inp" name="chargeOther"></div>
      <div style="margin-top:12px"><label class="f">หมายเหตุ / พฤติการณ์โดยย่อ</label><textarea class="inp" name="note" rows="2"></textarea></div></div>
    <div class="card"><h3>6. ภาพถ่าย (ไม่บังคับ สูงสุด 3 ภาพ)</h3><div class="photos" id="phList"></div>
      <input type="file" id="phInput" accept="image/*" capture="environment" class="hidden"><p class="hint">ภาพจะถูกย่อขนาดอัตโนมัติก่อนส่ง</p></div>
    <div class="card"><h3>7. ลงลายมือชื่อ</h3><p class="hint" style="margin-top:0">ให้เจ้าของรถ/ผู้ถูกตรวจยึด และผู้ตรวจยึด เซ็นชื่อด้วยนิ้วในกรอบ (ถ้ายังไม่สะดวก เซ็นภายหลังได้ในหน้ารายละเอียด)</p><div class="consent">${esc(CONSENT_TEXT)}<br><b>${esc(CONSENT_END)}</b></div><div id="sigArea">${sigFormHTML(null, { canOfficer: true })}</div></div>
    <button class="btn btn-primary btn-block" type="submit" style="padding:15px;font-size:17px">บันทึกการตรวจยึด</button>
  </form>`;
  const f = $("#fNew");
  const sig = sigFormMount($("#sigArea"));
  $("#sgName").placeholder = "เว้นว่าง = ใช้ชื่อผู้ถูกตรวจยึด"; $("#sgName").value = "";
  clearInterval(clockTimer);
  const tick = () => { const c = $("#clock"); if (!c) return clearInterval(clockTimer); c.value = fmtDT(new Date().toISOString()).replace(" น.", ":" + pad(new Date().getSeconds()) + " น."); };
  tick(); clockTimer = setInterval(tick, 1000);
  // gender chips
  $$("#gChips .chip").forEach((c) => (c.onclick = () => { const on = !c.classList.contains("on"); $$("#gChips .chip").forEach((x) => x.classList.remove("on")); if (on) c.classList.add("on"); f.suspectGender.value = on ? c.dataset.v : ""; }));
  f.charge.onchange = () => $("#chargeOtherBox").classList.toggle("hidden", f.charge.value !== "อื่นๆ");
  // draft autosave (location & suspect only — protects against accidental reload)
  f.addEventListener("input", () => store("vims_draft", { location: f.location.value, suspectName: f.suspectName.value, coOfficers: f.coOfficers.value }));
  // GPS
  $("#bGps").onclick = () => {
    if (!navigator.geolocation) return toast("อุปกรณ์ไม่รองรับ GPS", "bad");
    $("#gpsTxt").textContent = "กำลังหาพิกัด…";
    navigator.geolocation.getCurrentPosition((p) => {
      f.lat.value = p.coords.latitude.toFixed(6); f.lng.value = p.coords.longitude.toFixed(6);
      $("#gpsTxt").innerHTML = `พิกัด <span class="mono">${f.lat.value}, ${f.lng.value}</span> (±${Math.round(p.coords.accuracy)} ม.)`;
    }, (e) => { $("#gpsTxt").textContent = "หาพิกัดไม่ได้: " + (e.code === 1 ? "ไม่ได้รับอนุญาต" : "ลองใหม่อีกครั้ง"); }, { enableHighAccuracy: true, timeout: 15000 });
  };
  // vehicle history check
  let vt = null;
  const checkVeh = () => { clearTimeout(vt); vt = setTimeout(async () => {
    const plate = f.plate.value.trim(), chassisNo = f.chassisNo.value.trim(); const box = $("#vehWarn");
    if (plate.length < 4 && chassisNo.length < 6) { box.innerHTML = ""; return; }
    try { const r = await API.call("checkVehicle", { plate, chassisNo }); box.innerHTML = r.count ? `<div class="alert alert-warn" style="margin:0">⚠️ รถคันนี้เคยถูกตรวจยึดแล้ว <b>${r.count}</b> ครั้ง${r.held ? ` (ยังไม่คืน ${r.held} ครั้ง)` : ""} · ล่าสุด ${esc(r.last.id)} เมื่อ ${fmtD(r.last.seizedAt)} – ${esc(r.last.charge)}</div>` : ""; } catch (e) { box.innerHTML = ""; }
  }, 600); };
  f.plate.addEventListener("input", checkVeh); f.chassisNo.addEventListener("input", checkVeh);
  // photos
  const photos = [];
  const drawPh = () => {
    $("#phList").innerHTML = photos.map((p, i) => `<div class="ph-wrap"><img src="${p}" alt=""><button type="button" data-rm="${i}">×</button></div>`).join("") + (photos.length < 3 ? `<div class="ph-add" id="phAdd">${ICON.cam.replace("<svg", '<svg width="26" height="26"')}<br>เพิ่มภาพ</div>` : "");
    const a = $("#phAdd"); if (a) a.onclick = () => $("#phInput").click();
    $$("[data-rm]").forEach((b) => (b.onclick = () => { photos.splice(+b.dataset.rm, 1); drawPh(); }));
  };
  drawPh();
  $("#phInput").onchange = async (e) => { const file = e.target.files[0]; e.target.value = ""; if (!file) return; try { photos.push(await shrinkImage(file, 1024, 0.62)); drawPh(); } catch (er) { toast("อ่านภาพไม่ได้", "bad"); } };
  // submit
  f.onsubmit = async (e) => {
    e.preventDefault();
    const req = ["location", "suspectName", "vehicleType", "brand", "color", "charge"]; if (f.charge.value === "อื่นๆ") req.push("chargeOther");
    let first = null; $$(".inp", f).forEach((x) => x.classList.remove("err"));
    req.forEach((k) => { if (!String(f[k].value).trim()) { f[k].classList.add("err"); first = first || f[k]; } });
    const idc = f.suspectIdCard.value.replace(/\D/g, "");
    if (idc && idc.length !== 13) { f.suspectIdCard.classList.add("err"); first = first || f.suspectIdCard; toast("เลขประจำตัวประชาชนต้องมี 13 หลัก", "bad"); }
    if (first) { first.scrollIntoView({ behavior: "smooth", block: "center" }); if (!idc || idc.length === 13) toast("กรุณากรอกข้อมูลที่จำเป็นให้ครบ", "bad"); return; }
    const sigs = sig.collect(f.suspectName.value.trim());
    if (!sigs.sigOfficer || !(sigs.sigSuspect || sigs.sigRefused)) {
      const ok = await confirmBox("ยังลงลายมือชื่อไม่ครบ", `ยังไม่มีลายมือชื่อของ${!sigs.sigSuspect && !sigs.sigRefused ? "<b>เจ้าของรถ/ผู้ถูกตรวจยึด</b>" : ""}${!sigs.sigOfficer ? `${!sigs.sigSuspect && !sigs.sigRefused ? " และ" : ""}<b>ผู้ตรวจยึด</b>` : ""}<br>บันทึกต่อแล้วค่อยเซ็นภายหลังได้ ต้องการบันทึกเลยหรือไม่?`, "บันทึกเลย");
      if (!ok) { $("#sigArea").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
    }
    const data = Object.assign({ clientId: uuid(), seizedAt: new Date().toISOString(), photos: photos.slice() }, sigs);
    EXTRA_FIELDS.forEach((k) => (data[k] = String(f[k].value).trim()));
    data.suspectIdCard = data.suspectIdCard.replace(/\D/g, "");
    ["location", "lat", "lng", "suspectName", "suspectGender", "suspectAge", "vehicleType", "brand", "model", "color", "plate", "plateProvince", "engineNo", "chassisNo", "charge", "chargeOther", "note"].forEach((k) => (data[k] = String(f[k].value).trim()));
    data.engineNo = data.engineNo.toUpperCase(); data.chassisNo = data.chassisNo.toUpperCase();
    const btn = $("button[type=submit]", f); btn.disabled = true; btn.innerHTML = `<span class="spinner"></span> กำลังบันทึก…`;
    try {
      const r = await API.call("createSeizure", data);
      store("vims_draft", null); S.seizures = null;
      successSheet(r, { sigSuspect: data.sigSuspect, sigOfficer: data.sigOfficer, photos: data.photos });
      viewNew(m);
    } catch (er) {
      if (er.code === "NETWORK") { Outbox.add(data); store("vims_draft", null); toast("ไม่มีสัญญาณ – เก็บข้อมูลไว้ในเครื่องแล้ว จะส่งอัตโนมัติเมื่อออนไลน์", ""); render(); }
      else { toast(er.message, "bad"); btn.disabled = false; btn.textContent = "บันทึกการตรวจยึด"; }
    }
  };
}
function successSheet(r, local) {
  openSheet("บันทึกสำเร็จ", `<div style="text-align:center;padding:10px 0 4px"><div style="width:68px;height:68px;margin:0 auto 10px;border-radius:50%;background:var(--ok-bg);color:var(--ok);display:grid;place-items:center;font-size:36px">✓</div>
    <div class="muted">เลขที่รายการ</div><div style="font-size:24px;font-weight:700;color:var(--maroon-800)" class="mono">${esc(r.id)}</div>
    <p>${esc(r.vehicleType)} ${esc(r.brand)} ${r.plate ? `<span class="plate">${esc(plateText(r))}</span>` : ""}<br><span class="muted">${fmtDT(r.seizedAt)}</span></p>
    <p class="hint">รายการถูกส่งให้ พงส./ปจว. ดำเนินการต่อแล้ว</p></div>
    <div class="grid g2m"><button class="btn btn-gold" id="sPdf">📄 ไฟล์ PDF</button><button class="btn btn-primary" data-close>บันทึกคันต่อไป</button></div>`,
  (b) => { $("#sPdf", b).onclick = () => pdfRecord(r, local); });
}
function shrinkImage(file, max, q) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const sc = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement("canvas"); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", q)); };
    img.onerror = rej; img.src = url;
  });
}

/* ------------------------------------------------------------------ */
/*  VIEW: list / search / queue                                        */
/* ------------------------------------------------------------------ */
function recCard(r) {
  const days = !isReturned(r) && !r.cancelReason ? daysSince(r.seizedAt) : null;
  return `<div class="rec" data-id="${esc(r.id)}"><div class="ic">${vehicleIcon(r.vehicleType)}</div><div class="bd">
    <div class="t"><span class="mono">${esc(r.id)}</span>${statusPill(r)}${days != null && days >= (S.settings.overdueDays || 30) ? `<span class="pill st-pending" style="background:var(--bad-bg);color:var(--bad)">ค้าง ${days} วัน</span>` : ""}</div>
    <div class="m">${esc(r.vehicleType)} · ${esc(r.brand)} · สี${esc(r.color)} ${r.plate ? `· <span class="plate">${esc(plateText(r))}</span>` : "· ไม่มีทะเบียน"}</div>
    <div class="m">${esc(r.suspectName)} · ${esc(r.charge === "อื่นๆ" && r.chargeOther ? r.chargeOther : r.charge)}</div>
    <div class="m muted">${fmtDT(r.seizedAt)} · ${esc(r.officerName)} (${esc(r.officerCallsign)})</div></div></div>`;
}
function bindRecClicks(el) { $$(".rec", el).forEach((x) => (x.onclick = () => openRecord(x.dataset.id))); }
function applyFilter(list, F) {
  const q = (F.q || "").toLowerCase().replace(/\s+/g, "");
  return list.filter((r) => {
    if (F.status && statusOf(r) !== F.status) return false;
    if (!F.status && !F.showCancelled && r.cancelReason) return false;
    if (F.month && monthKey(r.seizedAt) !== F.month) return false;
    if (F.from && String(r.seizedAt).slice(0, 10) < F.from) return false;
    if (F.to && new Date(r.seizedAt) > new Date(F.to + "T23:59:59")) return false;
    if (F.vehicleType && r.vehicleType !== F.vehicleType) return false;
    if (F.charge && r.charge !== F.charge) return false;
    if (F.officer && r.officerId !== F.officer) return false;
    if (q) { const hay = [r.id, r.plate, r.plateProvince, r.suspectName, r.engineNo, r.chassisNo, r.brand, r.model, r.color, r.location, r.officerName, r.pjwNo, r.suspectIdCard, r.suspectPhone].join("|").toLowerCase().replace(/\s+/g, ""); if (!hay.includes(q)) return false; }
    return true;
  });
}
async function viewQueue(m) {
  m.innerHTML = loadingHTML(); const list = await loadSeizures(); renderShell(); m = $("#main");
  const tab = S.queueTab || "pending";
  const groups = { pending: list.filter((r) => statusOf(r) === "pending"), held: list.filter((r) => statusOf(r) === "held"), returned: list.filter((r) => statusOf(r) === "returned").slice(0, 50) };
  m.innerHTML = `<h1 class="page">งานของ พงส. / ปจว.</h1><p class="sub">แตะรายการเพื่อลง ปจว. บันทึกผลการดำเนินการ และการคืนรถ</p>
    <div class="chips" style="margin-bottom:14px">${[["pending", "รอลง ปจว."], ["held", "รถคงอยู่"], ["returned", "คืนแล้ว (ล่าสุด)"]].map(([k, l]) => `<button class="chip ${tab === k ? "on" : ""}" data-q="${k}">${l} <b>${groups[k].length}</b></button>`).join("")}
    <span class="spacer"></span><button class="btn btn-ghost btn-sm" id="bRef">${ICON.refresh.replace("<svg", '<svg width="16" height="16"')} รีเฟรช</button></div>
    <div id="qList">${groups[tab].length ? groups[tab].map(recCard).join("") : `<div class="empty">ไม่มีรายการ 🎉</div>`}</div>`;
  $$("[data-q]", m).forEach((b) => (b.onclick = () => { S.queueTab = b.dataset.q; viewQueue(m); }));
  $("#bRef").onclick = async () => { S.seizures = null; viewQueue(m); };
  bindRecClicks(m);
}
async function viewList(m) {
  m.innerHTML = loadingHTML(); const list = await loadSeizures(); renderShell(); m = $("#main");
  const F = S.listF; const st = S.settings; const isOfficer = S.user.role === "officer";
  const months = Array.from(new Set(list.map((r) => monthKey(r.seizedAt)))).sort().reverse();
  const officers = Array.from(new Map(list.map((r) => [r.officerId, r.officerName])).entries());
  m.innerHTML = `<h1 class="page">${isOfficer ? "รายการตรวจยึดของฉัน" : "ค้นหา / รายงานการตรวจยึด"}</h1><p class="sub">ค้นหาด้วยเลขทะเบียน ชื่อผู้ถูกตรวจยึด เลขเครื่อง เลขตัวถัง หรือเลขรายการ</p>
    <div class="card"><div class="filterbar">
      <div class="wide"><input class="inp" id="fq" placeholder="🔍 ค้นหา…" value="${esc(F.q || "")}"></div>
      <div><select class="inp" id="fmonth"><option value="">ทุกเดือน</option>${months.map((k) => `<option value="${k}" ${F.month === k ? "selected" : ""}>${TH_MONTHS[+k.slice(5) - 1]} ${+k.slice(0, 4) + 543}</option>`).join("")}</select></div>
      <div><select class="inp" id="fstatus"><option value="">ทุกสถานะ</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${F.status === k ? "selected" : ""}>${v.label}</option>`).join("")}</select></div>
      <div><select class="inp" id="ftype"><option value="">ทุกชนิดรถ</option>${opts(st.vehicleTypes, F.vehicleType)}</select></div>
      <div><select class="inp" id="fcharge"><option value="">ทุกฐานความผิด</option>${opts(st.charges, F.charge)}</select></div>
      ${isOfficer ? "" : `<div><select class="inp" id="foff"><option value="">ผู้ตรวจยึดทุกคน</option>${officers.map(([id, n]) => `<option value="${esc(id)}" ${F.officer === id ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></div>`}
      <div><input class="inp" type="date" id="ffrom" value="${esc(F.from || "")}" title="ตั้งแต่วันที่"></div>
      <div><input class="inp" type="date" id="fto" value="${esc(F.to || "")}" title="ถึงวันที่"></div>
    </div>
    <div class="row" style="margin-top:12px"><span id="fcount" class="muted"></span><span class="spacer"></span>
      <button class="btn btn-ghost btn-sm" id="bClr">ล้างตัวกรอง</button>
      <button class="btn btn-ghost btn-sm" id="bCsv">${ICON.dl.replace("<svg", '<svg width="16" height="16"')} ส่งออก Excel (CSV)</button></div></div>
    <div id="lsum"></div><div id="lres"></div>`;
  let shown = 50;
  const draw = () => {
    const res = applyFilter(list, F);
    const held = res.filter((r) => statusOf(r) === "held").length, ret = res.filter(isReturned).length, pend = res.filter((r) => statusOf(r) === "pending").length;
    const fines = res.reduce((s, r) => s + (r.caseAction === "เปรียบเทียบปรับ" ? Number(r.fineAmount || 0) : 0), 0);
    $("#fcount").textContent = `พบ ${num(res.length)} รายการ`;
    $("#lsum").innerHTML = res.length ? `<div class="grid g4 g2m" style="margin-bottom:12px">
      <div class="kpi"><div class="k">รอลง ปจว.</div><div class="v">${num(pend)}</div></div>
      <div class="kpi"><div class="k">รถคงอยู่</div><div class="v">${num(held)}</div></div>
      <div class="kpi"><div class="k">คืนแล้ว</div><div class="v">${num(ret)}</div></div>
      <div class="kpi"><div class="k">ค่าปรับรวม (บาท)</div><div class="v">${num(fines)}</div></div></div>` : "";
    $("#lres").innerHTML = res.length ? res.slice(0, shown).map(recCard).join("") + (res.length > shown ? `<button class="btn btn-ghost btn-block" id="bMore">แสดงเพิ่ม (${num(res.length - shown)})</button>` : "") : `<div class="empty">ไม่พบรายการตามเงื่อนไข</div>`;
    bindRecClicks($("#lres")); const bm = $("#bMore"); if (bm) bm.onclick = () => { shown += 100; draw(); };
    return res;
  };
  const bind = (id, key, ev = "change") => { const el = $("#" + id); if (el) el.addEventListener(ev, () => { F[key] = el.value; shown = 50; draw(); }); };
  bind("fq", "q", "input"); bind("fmonth", "month"); bind("fstatus", "status"); bind("ftype", "vehicleType"); bind("fcharge", "charge"); bind("foff", "officer"); bind("ffrom", "from"); bind("fto", "to");
  $("#bClr").onclick = () => { S.listF = {}; viewList(m); };
  $("#bCsv").onclick = () => exportCSV(applyFilter(list, F));
  draw();
}
function exportCSV(rows) {
  const cols = [["id", "เลขรายการ"], ["seizedAt", "วันเวลาตรวจยึด"], ["officerName", "ผู้ตรวจยึด"], ["officerCallsign", "นามเรียกขาน"], ["officerPhone", "โทรผู้ตรวจยึด"], ["location", "สถานที่"], ["lat", "ละติจูด"], ["lng", "ลองจิจูด"],
    ["suspectName", "ผู้ถูกตรวจยึด"], ["suspectGender", "เพศ"], ["suspectAge", "อายุ"], ["suspectIdCard", "เลขบัตรประชาชน"], ["suspectPhone", "โทรผู้ถูกตรวจยึด"], ["_addr", "ที่อยู่"],
    ["locTambon", "ตำบลที่ยึด"], ["locAmphoe", "อำเภอที่ยึด"], ["locProvince", "จังหวัดที่ยึด"], ["storagePlace", "ที่เก็บรักษา"], ["coOfficers", "ร่วมตรวจยึด"], ["vehicleType", "ชนิดรถ"], ["brand", "ยี่ห้อ"], ["model", "รุ่น"], ["color", "สี"], ["plate", "ทะเบียน"], ["plateProvince", "จังหวัด"], ["engineNo", "เลขเครื่อง"], ["chassisNo", "เลขตัวถัง"],
    ["charge", "ฐานความผิด"], ["chargeOther", "ฐานความผิด(ระบุ)"], ["note", "หมายเหตุ"], ["_status", "สถานะ"], ["pjwNo", "ปจว.ข้อ"], ["pjwDate", "วันที่ ปจว."], ["caseAction", "การดำเนินการ"], ["fineAmount", "ค่าปรับ"], ["caseBy", "พงส./ผู้บันทึก"],
    ["returnPjwNo", "คืนรถ ปจว.ข้อ"], ["returnPjwDate", "วันที่คืนรถ"], ["returnTo", "ผู้รับรถคืน"], ["cancelReason", "เหตุยกเลิก"]];
  const cell = (v) => { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; };
  const lines = [cols.map((c) => c[1]).join(",")].concat(rows.map((r) => cols.map(([k]) => cell(k === "_addr" ? addrText(r) : k === "suspectIdCard" && r[k] ? "'" + r[k] : k === "_status" ? STATUS[statusOf(r)].label : k === "seizedAt" ? fmtDT(r[k]) : k.endsWith("Date") ? (r[k] ? fmtD(r[k]) : "") : r[k])).join(",")));
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `VIMS_${todayISO()}.csv`; document.body.appendChild(a); a.click(); a.remove();
  toast(`ส่งออก ${rows.length} รายการ`, "ok");
}

/* ------------------------------------------------------------------ */
/*  Record detail + case form (พงส./ปจว.)                              */
/* ------------------------------------------------------------------ */
async function openRecord(id) {
  const close = openSheet(`รายการ ${esc(id)}`, loadingHTML(), async (body, closeFn) => {
    let data; try { data = await API.call("getSeizure", { id }); } catch (e) { body.innerHTML = `<div class="alert alert-bad">${esc(e.message)}</div>`; return; }
    const r = data.record, role = S.user.role, canCase = (role === "investigator" || role === "admin") && !r.cancelReason;
    const mapLink = r.lat && r.lng ? ` <a href="https://maps.google.com/?q=${encodeURIComponent(r.lat + "," + r.lng)}" target="_blank" rel="noopener">📍 แผนที่</a>` : "";
    body.innerHTML = `
      <div class="row" style="margin-bottom:12px">${statusPill(r)}<span class="spacer"></span><button class="btn btn-gold btn-sm" id="bPdf">📄 PDF / พิมพ์</button></div>
      ${r.cancelReason ? `<div class="alert alert-bad">ยกเลิกรายการ: ${esc(r.cancelReason)}<br><small>โดย ${esc(r.cancelBy)} · ${fmtDT(r.cancelAt)}</small></div>` : ""}
      <div class="card"><h3>การตรวจยึด</h3><dl class="dl">
        <dt>วันเวลา</dt><dd>${fmtDT(r.seizedAt)}</dd><dt>สถานที่</dt><dd>${esc(r.location)}${r.locTambon || r.locAmphoe ? `<br><span class="muted">${esc([r.locTambon && "ต." + r.locTambon, r.locAmphoe && "อ." + r.locAmphoe, r.locProvince && "จ." + r.locProvince].filter(Boolean).join(" "))}</span>` : ""}${mapLink}</dd>
        ${r.storagePlace ? `<dt>ที่เก็บรักษารถ</dt><dd>${esc(r.storagePlace)}</dd>` : ""}${r.coOfficers ? `<dt>ร่วมตรวจยึด</dt><dd>${esc(r.coOfficers)}</dd>` : ""}
        <dt>ผู้ตรวจยึด</dt><dd>${esc(r.officerName)}<br><span class="muted">${esc(r.officerCallsign)} · ${esc(r.officerPhone)}</span></dd>
        <dt>ผู้ถูกตรวจยึด</dt><dd>${esc(r.suspectName)}${r.suspectGender || r.suspectAge ? `<br><span class="muted">${esc(r.suspectGender || "")} ${r.suspectAge ? "อายุ " + esc(r.suspectAge) + " ปี" : ""}</span>` : ""}</dd>
        ${r.suspectIdCard ? `<dt>เลขบัตรประชาชน</dt><dd class="mono">${esc(fmtIdCard(r.suspectIdCard))}</dd>` : ""}${r.suspectPhone ? `<dt>โทรศัพท์</dt><dd>${esc(r.suspectPhone)}</dd>` : ""}
        ${addrText(r) ? `<dt>ที่อยู่</dt><dd>${esc(addrText(r))}</dd>` : ""}
        <dt>ฐานความผิด</dt><dd><b>${esc(r.charge)}</b>${r.chargeOther ? ` – ${esc(r.chargeOther)}` : ""}</dd>${r.note ? `<dt>หมายเหตุ</dt><dd>${esc(r.note)}</dd>` : ""}</dl></div>
      <div class="card"><h3>รถที่ตรวจยึด</h3><dl class="dl">
        <dt>ชนิด / ยี่ห้อ</dt><dd>${esc(r.vehicleType)} · ${esc(r.brand)} ${esc(r.model || "")}</dd><dt>สี</dt><dd>${esc(r.color)}</dd>
        <dt>ทะเบียน</dt><dd>${r.plate ? `<span class="plate">${esc(plateText(r))}</span>` : "ไม่มีทะเบียน"}</dd>
        <dt>เลขเครื่องยนต์</dt><dd class="mono">${esc(r.engineNo || "-")}</dd><dt>เลขตัวถัง</dt><dd class="mono">${esc(r.chassisNo || "-")}</dd></dl>
        ${(r.photos || []).length ? `<div class="photos" id="dPh" style="margin-top:12px">${r.photos.map(() => `<img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">`).join("")}</div>` : ""}</div>
      <div class="card"><h3>ลายมือชื่อ</h3><div class="grid g2m">
        <div class="sigview"><img id="dSgS" class="hidden" alt="ลายมือชื่อเจ้าของรถ">${r.sigSuspect ? "" : `<div class="sigempty">${r.sigRefused ? "ไม่ยอมลงลายมือชื่อ" + (r.sigRefuseReason ? `<br><small>${esc(r.sigRefuseReason)}</small>` : "") : "ยังไม่ลงนาม"}</div>`}<div class="signame">(${esc(r.sigSuspectName || r.suspectName)})</div><div class="muted">เจ้าของรถ / ผู้ถูกตรวจยึด</div></div>
        <div class="sigview"><img id="dSgO" class="hidden" alt="ลายมือชื่อผู้ตรวจยึด">${r.sigOfficer ? "" : `<div class="sigempty">ยังไม่ลงนาม</div>`}<div class="signame">(${esc(r.officerName)})</div><div class="muted">ผู้ตรวจยึด</div></div></div>
        ${r.sigAt ? `<p class="hint" style="text-align:center">ลงนามเมื่อ ${fmtDT(r.sigAt)}</p>` : ""}
        ${!r.cancelReason && ((!r.sigSuspect && !r.sigRefused) || (!r.sigOfficer && r.officerId === S.user.id)) && (S.user.role !== "officer" || r.officerId === S.user.id) ? `<button class="btn btn-primary btn-block" id="bSign" style="margin-top:10px">✍️ ลงลายมือชื่อ</button>` : ""}</div>
      <div class="card" id="caseCard"></div>
      ${role === "admin" && !r.cancelReason ? `<button class="btn btn-danger btn-block" id="bCancel" style="margin-bottom:14px">ยกเลิกรายการนี้ (ต้องระบุเหตุผล)</button>` : ""}
      <div class="card"><h3>ประวัติการดำเนินการ (ตรวจสอบได้)</h3><div class="timeline">${data.audit.map((a) => `<div class="ti"><b>${esc(a.userName)}</b> <span class="muted">· ${fmtDT(a.at)}</span><br>${esc(a.detail)}</div>`).join("") || `<span class="muted">-</span>`}</div></div>`;
    $("#bPdf", body).onclick = () => pdfRecord(r);
    // ลายมือชื่อ
    [["sigSuspect", "#dSgS"], ["sigOfficer", "#dSgO"]].forEach(async ([k, sel]) => { if (!r[k]) return; try { const src = await API.call("getPhoto", { id: r[k] }); const im = $(sel, body); if (im && src) { im.src = src; im.classList.remove("hidden"); } } catch (e) { /* ignore */ } });
    const bs = $("#bSign", body); if (bs) bs.onclick = () => signLaterSheet(r);
    // photos async
    (r.photos || []).forEach(async (pid, i) => { try { const src = await API.call("getPhoto", { id: pid }); const img = $$("#dPh img", body)[i]; if (img && src) { img.src = src; img.onclick = () => openSheet("ภาพถ่าย", `<img src="${src}" style="width:100%;border-radius:10px">`); } } catch (e) { /* ignore */ } });
    const bc = $("#bCancel", body);
    if (bc) bc.onclick = async () => { const reason = await confirmBox("ยกเลิกรายการ", `ยกเลิกรายการ <b>${esc(r.id)}</b>? รายการจะยังคงอยู่ในระบบพร้อมเหตุผล (ไม่ลบทิ้ง)`, "ยืนยันยกเลิก", true, 'placeholder="เหตุผลการยกเลิก"'); if (!reason) return; try { await API.call("cancelSeizure", { id: r.id, reason }); toast("ยกเลิกรายการแล้ว", "ok"); S.seizures = null; closeFn(); render(); } catch (e) { toast(e.message, "bad"); } };
    renderCase($("#caseCard", body), r, canCase, closeFn);
  });
  void close;
}
function renderCase(el, r, canEdit, closeFn) {
  const hasCase = !!r.pjwNo; const ret = isReturned(r);
  const show = () => {
    el.innerHTML = `<h3>ผลการดำเนินการของ พงส. / ปจว.</h3>${hasCase ? `<dl class="dl">
      <dt>ลง ปจว.</dt><dd>ข้อ <b>${esc(r.pjwNo)}</b> ประจำวันที่ ${fmtD(r.pjwDate)}</dd>
      <dt>การดำเนินการ</dt><dd>${esc(r.caseAction)}${r.caseAction === "เปรียบเทียบปรับ" ? ` <b>${num(r.fineAmount)} บาท</b>` : ""}</dd>
      ${r.caseNote ? `<dt>หมายเหตุ</dt><dd>${esc(r.caseNote)}</dd>` : ""}<dt>ผู้บันทึก</dt><dd>${esc(r.caseBy)} <span class="muted">· ${fmtDT(r.caseAt)}</span></dd>
      <dt>การคืนรถ</dt><dd>${ret ? `<b style="color:var(--ok)">คืนแล้ว</b> ตาม ปจว.ข้อ <b>${esc(r.returnPjwNo)}</b> วันที่ ${fmtD(r.returnPjwDate)}<br>ผู้รับรถ: ${esc(r.returnTo)}` : `<b style="color:var(--info)">ยังไม่คืน</b> (รถคงอยู่ ${daysSince(r.seizedAt)} วัน)`}</dd></dl>` : `<div class="alert alert-warn" style="margin:0">ยังไม่ได้ลง ปจว.</div>`}
      ${canEdit ? `<button class="btn ${hasCase ? "btn-ghost" : "btn-primary"} btn-block" id="bEdit" style="margin-top:12px">${hasCase ? (ret ? "แก้ไขข้อมูล" : "บันทึกการคืนรถ / แก้ไข") : "ลง ปจว. และบันทึกผล"}</button>` : ""}`;
    const b = $("#bEdit", el); if (b) b.onclick = edit;
  };
  const edit = () => {
    el.innerHTML = `<h3>บันทึกของ พงส. / ปจว.</h3><form id="fCase" class="grid" novalidate>
      <div class="section-title" style="margin-top:0">1. การลง ปจว.</div>
      <div class="grid g2m"><div><label class="f">ปจว. ข้อ<span class="req">*</span></label><input class="inp" name="pjwNo" inputmode="numeric" value="${esc(r.pjwNo)}"></div>
      <div><label class="f">ประจำวันที่<span class="req">*</span></label><input class="inp" type="date" name="pjwDate" value="${esc(r.pjwDate || todayISO())}"></div></div>
      <div class="section-title">2. ดำเนินการอย่างไร</div>
      <div class="chips" id="caChips">${CASE_ACTIONS.map((a) => `<button type="button" class="chip ${r.caseAction === a ? "on" : ""}" data-v="${esc(a)}">${esc(a)}</button>`).join("")}</div>
      <div id="fineBox" class="${r.caseAction === "เปรียบเทียบปรับ" ? "" : "hidden"}"><label class="f">ปรับเป็นเงิน (บาท)<span class="req">*</span></label><input class="inp" name="fineAmount" type="number" inputmode="numeric" min="0" value="${esc(r.fineAmount)}"></div>
      <div><label class="f">หมายเหตุ</label><input class="inp" name="caseNote" value="${esc(r.caseNote || "")}" placeholder="เช่น เลขใบเสร็จ, รายละเอียดเพิ่มเติม"></div>
      <div class="section-title">3. การคืนรถ</div>
      <div class="chips" id="rtChips"><button type="button" class="chip ${!ret ? "on" : ""}" data-v="0">ยังไม่คืน (รถคงอยู่)</button><button type="button" class="chip ${ret ? "on" : ""}" data-v="1">คืนรถแล้ว</button></div>
      <div id="retBox" class="grid ${ret ? "" : "hidden"}"><div class="grid g2m"><div><label class="f">คืนตาม ปจว. ข้อ<span class="req">*</span></label><input class="inp" name="returnPjwNo" inputmode="numeric" value="${esc(r.returnPjwNo)}"></div>
        <div><label class="f">ประจำวันที่<span class="req">*</span></label><input class="inp" type="date" name="returnPjwDate" value="${esc(r.returnPjwDate || todayISO())}"></div></div>
        <div><label class="f">ผู้รับรถคืน<span class="req">*</span></label><input class="inp" name="returnTo" value="${esc(r.returnTo || r.suspectName)}"></div></div>
      <div class="row" style="margin-top:6px"><button type="button" class="btn btn-ghost" id="bCx">ยกเลิก</button><span class="spacer"></span><button class="btn btn-primary" type="submit">บันทึก</button></div></form>`;
    const f = $("#fCase", el); let action = r.caseAction || ""; let returned = ret;
    $$("#caChips .chip", el).forEach((c) => (c.onclick = () => { action = c.dataset.v; $$("#caChips .chip", el).forEach((x) => x.classList.toggle("on", x === c)); $("#fineBox", el).classList.toggle("hidden", action !== "เปรียบเทียบปรับ"); }));
    $$("#rtChips .chip", el).forEach((c) => (c.onclick = () => { returned = c.dataset.v === "1"; $$("#rtChips .chip", el).forEach((x) => x.classList.toggle("on", x === c)); $("#retBox", el).classList.toggle("hidden", !returned); }));
    $("#bCx", el).onclick = show;
    f.onsubmit = async (e) => {
      e.preventDefault(); $$(".inp", f).forEach((x) => x.classList.remove("err"));
      const req = ["pjwNo", "pjwDate"]; if (action === "เปรียบเทียบปรับ") req.push("fineAmount"); if (returned) req.push("returnPjwNo", "returnPjwDate", "returnTo");
      let bad = false; req.forEach((k) => { if (!String(f[k].value).trim()) { f[k].classList.add("err"); bad = true; } });
      if (!action) { toast("กรุณาเลือกการดำเนินการ", "bad"); return; }
      if (bad) { toast("กรุณากรอกข้อมูลที่จำเป็นให้ครบ", "bad"); return; }
      const d = { id: r.id, pjwNo: f.pjwNo.value.trim(), pjwDate: f.pjwDate.value, caseAction: action, fineAmount: f.fineAmount.value, caseNote: f.caseNote.value.trim(), returned, returnPjwNo: f.returnPjwNo.value.trim(), returnPjwDate: f.returnPjwDate.value, returnTo: f.returnTo.value.trim() };
      const btn = $("button[type=submit]", f); btn.disabled = true;
      try { await API.call("updateCase", d); toast("บันทึกผลการดำเนินการแล้ว", "ok"); S.seizures = null; closeFn(); render(); openRecord(r.id); }
      catch (er) { toast(er.message, "bad"); btn.disabled = false; }
    };
  };
  show();
}
/* ------------------------------------------------------------------ */
/*  Signature pad (เซ็นชื่อด้วยนิ้ว / ปากกา / เมาส์)                    */
/* ------------------------------------------------------------------ */
function sigPad(host) {
  host.innerHTML = `<div class="sigbox"><canvas aria-label="ช่องลงลายมือชื่อ"></canvas><div class="sigline"></div><span class="sighint">เซ็นชื่อในกรอบนี้</span><button type="button" class="btn btn-ghost btn-sm sigclr">ล้าง</button></div>`;
  const cv = $("canvas", host), hint = $(".sighint", host); const ctx = cv.getContext("2d");
  let drawing = false, dirty = false, last = null, ready = false;
  const setup = () => {
    const r = cv.getBoundingClientRect(); if (!r.width) return;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = 2.6; ctx.strokeStyle = ctx.fillStyle = "#0b1f5c";
    ready = true;
  };
  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  cv.addEventListener("pointerdown", (e) => {
    if (!ready) setup(); e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ }
    drawing = true; last = pos(e); ctx.beginPath(); ctx.arc(last.x, last.y, 1.3, 0, Math.PI * 2); ctx.fill();
    if (!dirty) { dirty = true; hint.style.display = "none"; }
  });
  cv.addEventListener("pointermove", (e) => {
    if (!drawing) return; e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    ctx.beginPath(); ctx.moveTo(last.x, last.y); evs.forEach((ev) => { const p = pos(ev); ctx.lineTo(p.x, p.y); last = p; }); ctx.stroke();
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((t) => cv.addEventListener(t, () => (drawing = false)));
  $(".sigclr", host).onclick = () => { if (!ready) setup(); ctx.clearRect(0, 0, cv.width, cv.height); dirty = false; hint.style.display = ""; };
  requestAnimationFrame(setup);
  return {
    isEmpty: () => !dirty,
    // ส่งออกเป็น PNG ขนาดกว้างไม่เกิน 600px ตัดขอบว่างออก
    toDataURL() {
      if (!dirty) return "";
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data; let x0 = cv.width, y0 = cv.height, x1 = 0, y1 = 0;
      for (let y = 0; y < cv.height; y += 2) for (let x = 0; x < cv.width; x += 2) if (d[(y * cv.width + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 <= x0 || y1 <= y0) return "";
      const p = 12; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(cv.width, x1 + p); y1 = Math.min(cv.height, y1 + p);
      const w = x1 - x0, h = y1 - y0, sc = Math.min(1, 600 / w); const o = document.createElement("canvas"); o.width = Math.round(w * sc); o.height = Math.round(h * sc);
      o.getContext("2d").drawImage(cv, x0, y0, w, h, 0, 0, o.width, o.height); return o.toDataURL("image/png");
    },
    clear() { $(".sigclr", host).click(); }
  };
}
function sigFormHTML(r, opts) {
  const needS = !r || (!r.sigSuspect && !r.sigRefused), needO = !r || (!r.sigOfficer && opts.canOfficer);
  return `${needS ? `<div class="sigrole">เจ้าของรถ / ผู้ถูกตรวจยึด</div>
    <label class="f">ชื่อผู้ลงนาม</label><input class="inp" id="sgName" placeholder="เว้นว่าง = ใช้ชื่อผู้ถูกตรวจยึด" value="${esc(r ? r.suspectName : "")}">
    <div id="padS" style="margin-top:8px"></div>
    <label class="row" style="margin-top:10px;font-size:14.5px;gap:8px;cursor:pointer"><input type="checkbox" id="sgRef" style="width:20px;height:20px"> ผู้ถูกตรวจยึดไม่ยอมลงลายมือชื่อ</label>
    <input class="inp hidden" id="sgRefWhy" placeholder="ระบุเหตุผล / พฤติการณ์" style="margin-top:8px">` : ""}
    ${needO ? `<div class="sigrole" style="${needS ? "margin-top:18px" : ""}">ผู้ตรวจยึด: ${esc(fullName(S.user))}</div><div id="padO"></div>` : ""}`;
}
function sigFormMount(root) {
  const out = { s: null, o: null };
  const ps = $("#padS", root), po = $("#padO", root);
  if (ps) { out.s = sigPad(ps); $("#sgRef", root).onchange = (e) => { ps.classList.toggle("hidden", e.target.checked); $("#sgRefWhy", root).classList.toggle("hidden", !e.target.checked); }; }
  if (po) out.o = sigPad(po);
  out.collect = (fallbackName) => {
    const d = {};
    if (out.s) {
      const ref = $("#sgRef", root).checked;
      if (ref) { d.sigRefused = true; d.sigRefuseReason = $("#sgRefWhy", root).value.trim(); }
      else if (!out.s.isEmpty()) { d.sigSuspect = out.s.toDataURL(); d.sigSuspectName = $("#sgName", root).value.trim() || fallbackName || ""; }
    }
    if (out.o && !out.o.isEmpty()) d.sigOfficer = out.o.toDataURL();
    return d;
  };
  return out;
}
function signLaterSheet(r) {
  const canOfficer = r.officerId === S.user.id;
  openSheet(`ลงลายมือชื่อ ${esc(r.id)}`, `<p class="hint" style="margin-top:0">ลายมือชื่อที่บันทึกแล้วจะแก้ไขไม่ได้ และระบบจะบันทึกเวลาไว้ในประวัติ</p>
    <div class="consent">${esc(CONSENT_TEXT)}<br><b>${esc(CONSENT_END)}</b></div>${sigFormHTML(r, { canOfficer })}${!canOfficer && !r.sigOfficer ? `<div class="alert alert-info" style="margin-top:14px">ลายมือชื่อผู้ตรวจยึด ต้องให้ ${esc(r.officerName)} เข้าระบบด้วยบัญชีของตนเองแล้วลงนาม</div>` : ""}
    <button class="btn btn-primary btn-block" id="sgSave" style="margin-top:16px">บันทึกลายมือชื่อ</button>`, (b, close) => {
    const f = sigFormMount(b);
    $("#sgSave", b).onclick = async () => {
      const d = f.collect(r.suspectName); if (!Object.keys(d).length) return toast("ยังไม่ได้เซ็นชื่อ", "bad");
      const btn = $("#sgSave", b); btn.disabled = true;
      try { await API.call("saveSignatures", Object.assign({ id: r.id }, d)); toast("บันทึกลายมือชื่อแล้ว", "ok"); S.seizures = null; close(); $$(".overlay").forEach((o) => o.remove()); document.body.style.overflow = ""; render(); openRecord(r.id); }
      catch (e) { toast(e.message, "bad"); btn.disabled = false; }
    };
  });
}

/* ------------------------------------------------------------------ */
/*  PDF – วาดเอกสาร A4 ด้วย canvas แล้วประกอบเป็น PDF ในเครื่อง         */
/*  (ไม่ใช้ไลบรารีภายนอก ใช้งานได้แม้ออฟไลน์ ภาษาไทยแสดงถูกต้อง)        */
/* ------------------------------------------------------------------ */
const PDFDoc = (() => {
  const W = 1240, H = 1754; // A4 @150dpi
  const FONT = '"Sarabun","Noto Sans Thai","Leelawadee UI","Thonburi","Tahoma","Loma",sans-serif';
  const seg = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("th", { granularity: "word" }) : null;
  const tokens = (s) => (seg ? Array.from(seg.segment(s), (x) => x.segment) : (s.match(/[^ัิ-ฺ็-๎][ัิ-ฺ็-๎]*/g) || []));
  function wrap(ctx, text, maxW) {
    const lines = [];
    String(text == null || text === "" ? "-" : text).split("\n").forEach((par) => {
      let line = "";
      tokens(par).forEach((t) => {
        if (ctx.measureText(line + t).width <= maxW) { line += t; return; }
        if (line.trim()) lines.push(line.trimEnd());
        line = t.trimStart();
        while (ctx.measureText(line).width > maxW && line.length > 1) { let k = line.length; while (k > 1 && ctx.measureText(line.slice(0, k)).width > maxW) k--; lines.push(line.slice(0, k)); line = line.slice(k); }
      });
      lines.push(line);
    });
    return lines;
  }
  const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  const fitDraw = (ctx, img, x, y, w, h) => { const sc = Math.min(w / img.width, h / img.height); const dw = img.width * sc, dh = img.height * sc; ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); };

  async function render(r, a) {
    // รอฟอนต์ Sarabun (ฟอนต์มาตรฐานราชการ) – ถ้าออฟไลน์จะใช้ฟอนต์ไทยของเครื่องแทน
    try { await Promise.race([Promise.all(["400 30px Sarabun", "700 30px Sarabun"].map((f) => document.fonts.load(f))), new Promise((res) => setTimeout(res, 2500))]); } catch (e) { /* ignore */ }
    const [logo, sgS, sgO] = await Promise.all([loadImg(CFG.LOGO), loadImg(a.sigSuspect), loadImg(a.sigOfficer)]);
    const photos = (await Promise.all((a.photos || []).map(loadImg))).filter(Boolean);
    const pages = []; let ctx, y;
    const BLUE = "#0b2a8a";
    const font = (sz, b) => (ctx.font = `${b ? "700 " : ""}${sz}px ${FONT}`);
    const newPage = () => { const cv = document.createElement("canvas"); cv.width = W; cv.height = H; ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); ctx.textBaseline = "top"; ctx.fillStyle = "#000"; pages.push(cv); y = 96; };
    const text = (t, x, yy, align = "left") => { ctx.textAlign = align; ctx.fillText(t, x, yy); ctx.textAlign = "left"; };

    /* ---------- หน้า 1: บันทึกการตรวจยึดรถ (ตามแบบฟอร์ม) ----------
       วาดด้วยสเกล s แล้วลดขนาดลงทีละขั้นจนเนื้อหาพอดี 1 หน้า (รองรับฟอร์นต์ต่างกันในแต่ละเครื่อง) */
    const formPage = (s) => {
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; ctx = cv.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(s, 0, 0, s, 0, 0); ctx.textBaseline = "top"; ctx.fillStyle = "#000";
    const Wg = W / s, Hg = H / s, L = 150 / s, R = (W - 100) / s, FS = 29, LH = 43;   // ขอบซ้าย 2.5 ซม. ขวา 1.7 ซม.
    const F = (v, min, o) => Object.assign({ f: true, v: v == null ? "" : String(v), min: min || 120 }, o || {});
    // จัดข้อความแบบเติมคำในช่องว่าง: ข้อความปกติสีดำ ค่าที่กรอกสีน้ำเงินบนเส้นประ ตัดบรรทัดอัตโนมัติ
    const flow = (items, o = {}) => {
      const x0 = o.x0 || L, x1 = o.x1 || R; let x = x0 + (o.indent || 0);
      const nl = () => { y += LH; x = x0; };
      const dots = (xa, xb) => { ctx.save(); ctx.strokeStyle = "#555"; ctx.lineWidth = 1.3; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(xa, y + FS + 5); ctx.lineTo(xb, y + FS + 5); ctx.stroke(); ctx.restore(); };
      items.forEach((it) => {
        if (!it.f) {
          font(FS, o.bold);
          tokens(String(it)).forEach((t) => { const w = ctx.measureText(t).width; if (x + w > x1 + 1 && x > x0 + 2) { nl(); if (!t.trim()) return; } ctx.fillStyle = "#000"; ctx.fillText(t, x, y); x += w; });
          return;
        }
        font(FS, false);
        let rest = it.v.trim(); const pad = 14;
        const fieldW = (s) => Math.max(it.min, ctx.measureText(s).width + pad * 2);
        if (x + fieldW(rest) > x1 + 1 && (fieldW(rest) <= (x1 - x0) * 0.6 || x1 - x < 160)) nl(); // ค่าสั้นไม่ตัดกลางคำ ย้ายทั้งก้อนลงบรรทัดใหม่
        for (;;) {
          const fw = fieldW(rest);
          if (x + fw <= x1 + 1 || !rest) { const w = Math.min(fw, x1 - x); dots(x, x + w); ctx.fillStyle = BLUE; ctx.textAlign = it.center ? "center" : "left"; ctx.fillText(rest, it.center ? x + w / 2 : x + pad, y); ctx.textAlign = "left"; x += w; break; }
          // ค่ายาวเกินบรรทัด: เติมให้เต็มบรรทัดแล้วต่อบรรทัดใหม่
          let part = ""; for (const t of tokens(rest)) { if (ctx.measureText(part + t).width + pad * 2 > x1 - x) break; part += t; }
          if (!part) { nl(); continue; }
          dots(x, x1); ctx.fillStyle = BLUE; ctx.fillText(part, x + pad, y); rest = rest.slice(part.length).trimStart(); nl();
        }
      });
      ctx.fillStyle = "#000"; y += LH;
    };
    const flowRight = (items) => { // บรรทัดชิดขวา (สถานที่บันทึก / วันที่)
      font(FS); const wOf = (it) => (it.f ? Math.max(it.min, ctx.measureText(it.v).width + 28) : ctx.measureText(it).width);
      const tw = items.reduce((s, it) => s + wOf(it), 0); flow(items, { x0: Math.max(L, R - tw), x1: R });
    };
    const d = parseDate(r.seizedAt) || new Date();
    const DAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
    const timeTxt = `${pad(d.getHours())}.${pad(d.getMinutes())}`;
    const dateFull = `${d.getDate()} ${TH_MONTHS_FULL[d.getMonth()]} ${d.getFullYear() + 543}`;
    font(19); ctx.fillStyle = "#777"; text(`เลขที่ ${r.id}`, L, 52 / s); ctx.fillStyle = "#000";
    if (logo) fitDraw(ctx, logo, Wg / 2 - 50, 34 / s, 100, 100);
    y = 34 / s + (logo ? 110 : 30);
    font(36, true); text("บันทึกการตรวจยึดรถ", Wg / 2, y, "center"); y += 62;
    flowRight(["สถานที่บันทึก ", F(CFG.STATION_NAME, 330, { center: true })]);
    flowRight(["วันที่ ", F(d.getDate(), 80, { center: true }), " เดือน ", F(TH_MONTHS_FULL[d.getMonth()], 190, { center: true }), " พ.ศ. ", F(d.getFullYear() + 543, 110, { center: true })]);
    y += 10;
    const officers = [r.officerName, r.coOfficers].filter(Boolean).join(", ");
    flow(["บันทึกว่า วันนี้ (", F("วัน" + DAYS[d.getDay()], 170, { center: true }), ") เวลาประมาณ ", F(timeTxt, 110, { center: true }), " น. เจ้าพนักงานตำรวจ สน./สภ. ", F(CFG.STATION_SHORT, 170, { center: true }),
      " ดังมีรายชื่อต่อไปนี้ ", F(officers, 380)], { indent: 70 });
    flow(["ได้ทำการนำรถมาเพื่อเก็บรักษาไว้ เพื่อให้กระทำการแก้ไขให้ถูกต้องตามกฎหมาย อาศัยอำนาจตามคำสั่ง คสช.ที่ ๔๒/๒๕๕๘ เรื่อง มาตรการแก้ไขปัญหาอันเกิดจากการขับขี่ยานพาหนะ และ ป.วิ อาญา มาตรา ๒(๑๐) และ มาตรา ๑๗ (การสืบสวน แสวงหาข้อเท็จจริงฯ) ดังนี้ ",
      "รถยี่ห้อ ", F([r.brand, r.model].filter(Boolean).join(" "), 200), " สี ", F(r.color, 120), " หมายเลขทะเบียน ", F(plateText(r) || "ไม่มี", 220), " หมายเลขเครื่อง ", F(r.engineNo || "-", 240),
      " หมายเลขตัวรถ ", F(r.chassisNo || "-", 280), " ผู้ขับขี่/ครอบครองรถ ชื่อ ", F(r.suspectName, 330), " อายุ ", F(r.suspectAge || "-", 70, { center: true }), " ปี",
      " อยู่บ้านเลขที่ ", F(r.addrNo || "-", 110), " หมู่ ", F(r.addrMoo || "-", 60, { center: true }), " ตำบล ", F(r.addrTambon || "-", 150), " อำเภอ ", F(r.addrAmphoe || "-", 150), " จังหวัด ", F(r.addrProvince || "-", 170),
      " หมายเลขประจำตัวประชาชน ", F(fmtIdCard(r.suspectIdCard) || "-", 270), " หมายเลขโทรศัพท์ ", F(r.suspectPhone || "-", 200)], { indent: 70 });
    flow(["โดยมีเหตุสมควรที่ตรวจเก็บรักษาไว้ชั่วคราวฯ ตามคำสั่ง คสช.ที่ ๒๒/๒๕๕๘, ๔๖/๒๕๕๘ และความผิดตามกฎหมายจราจรทางบก พ.ศ.๒๕๒๒, พ.ร.บ.รถยนต์ พ.ศ.๒๕๒๒ คือ"], { indent: 70 });
    // ข้อหา: แสดงเฉพาะที่ผู้บันทึกเลือกในระบบ (กรณี "อื่นๆ" แสดงเฉพาะอื่นๆ พร้อมข้อความที่ระบุ)
    const isOther = /^อื่น/.test(String(r.charge || "").trim());
    const chargeItems = isOther ? ["อื่นๆ คือ ", F(r.chargeOther || "-", 300)] : [String(r.charge || "-")];
    { const bx = L + 70, by = y + 6, bs = 26;
      ctx.strokeStyle = "#000"; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bs, bs);
      ctx.strokeStyle = BLUE; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx + 4, by + 13); ctx.lineTo(bx + 11, by + 22); ctx.lineTo(bx + 30, by - 6); ctx.stroke();
      flow(chargeItems, { x0: L + 120, bold: true }); }
    flow(["สถานที่ตรวจยึด ", F(r.location, 260), " ตำบล ", F(r.locTambon || "-", 150), " อำเภอ ", F(r.locAmphoe || "-", 150), " จังหวัด ", F(r.locProvince || "-", 170)], { indent: 70 });
    flow(["เมื่อวันที่ ", F(dateFull, 300, { center: true }), " เวลาประมาณ ", F(timeTxt, 130, { center: true }), " น."]);
    flow(["สถานที่ตรวจเก็บรักษา ", F(r.storagePlace || CFG.STORAGE_PLACE, 600)], { indent: 70 });
    y += 16;
    flow([CONSENT_TEXT], { indent: 70 });
    flow([CONSENT_END], { indent: 70 });
    // ลายมือชื่อ
    y += 30;
    const sigLine = (img, name, role, note) => {
      const lx = L + 230, lw = 470, top = y;
      if (img) fitDraw(ctx, img, lx + 20, top - 70, lw - 40, 100);
      font(FS); ctx.fillStyle = "#000"; text("(ลงชื่อ)", lx - 12, y, "right");
      ctx.save(); ctx.setLineDash([2, 4]); ctx.strokeStyle = "#555"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(lx, y + FS + 5); ctx.lineTo(lx + lw, y + FS + 5); ctx.stroke(); ctx.restore();
      if (note) { ctx.fillStyle = "#9a2433"; font(24); text(note, lx + lw / 2, y - 4, "center"); ctx.fillStyle = "#000"; font(FS); }
      text(role, lx + lw + 10, y);
      ctx.fillStyle = BLUE; text(`( ${name} )`, lx + lw / 2, y + LH, "center"); ctx.fillStyle = "#000";
      y += LH * 2 + 70;
    };
    y += 50;
    sigLine(sgS, r.sigSuspectName || r.suspectName, "ผู้ขับขี่/ครอบครองรถ", r.sigRefused ? "ไม่ยอมลงลายมือชื่อ" + (r.sigRefuseReason ? ` (${r.sigRefuseReason})` : "") : "");
    sigLine(sgO, r.officerName, "ผู้ตรวจยึดรถ/นำส่ง/บันทึก", "");
    if (r.sigAt) { font(19); ctx.fillStyle = "#777"; text(`ลงลายมือชื่ออิเล็กทรอนิกส์ผ่านระบบ VIMS เมื่อ ${fmtDT(r.sigAt)}`, Wg / 2, y - 50, "center"); ctx.fillStyle = "#000"; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    return { cv, fits: y - 40 <= Hg - 80 / s };
    };
    let fp = null;
    for (const s of [1, 0.97, 0.94, 0.91, 0.88, 0.85, 0.82, 0.79, 0.76, 0.73, 0.7, 0.66]) { fp = formPage(s); if (fp.fits) break; }
    pages.push(fp.cv);

    /* ---------- หน้าแนบ: ผลการดำเนินการ + ภาพถ่าย ---------- */
    const L = 150, R = W - 100;
    if (r.pjwNo || r.cancelReason || photos.length) {
      newPage(); const M2 = L, TW = R - L, LW2 = 300, P = 10, LH2 = 40;
      font(32, true); text("เอกสารแนบท้ายบันทึกการตรวจยึดรถ", W / 2, y, "center"); y += 50;
      font(24); text(`เลขที่ ${r.id}  ·  ${r.vehicleType} ${r.brand}  ${plateText(r)}  ·  ${r.suspectName}`, W / 2, y, "center"); y += 52;
      const row = (label, value) => {
        font(26); const lines = wrap(ctx, value, TW - LW2 - 2 * P); const h = lines.length * LH2 + 2 * P;
        ctx.fillStyle = "#f4f0f0"; ctx.fillRect(M2, y, LW2, h); ctx.strokeStyle = "#555"; ctx.lineWidth = 1.2; ctx.strokeRect(M2, y, TW, h); ctx.beginPath(); ctx.moveTo(M2 + LW2, y); ctx.lineTo(M2 + LW2, y + h); ctx.stroke();
        ctx.fillStyle = "#000"; font(25, true); text(label, M2 + P, y + P); font(26); lines.forEach((l, i) => text(l, M2 + LW2 + P, y + P + i * LH2)); y += h;
      };
      if (r.pjwNo || r.cancelReason) {
        ctx.fillStyle = "#6b1420"; ctx.fillRect(M2, y, TW, 42); ctx.fillStyle = "#fff"; font(25, true); text("ผลการดำเนินการของพนักงานสอบสวน / ปจว.", M2 + P, y + 6); y += 42;
        if (r.pjwNo) {
          row("ลงรายงานประจำวัน", `ปจว. ข้อ ${r.pjwNo}  ประจำวันที่ ${fmtD(r.pjwDate)}`);
          row("การดำเนินการ", (r.caseAction || "-") + (r.caseAction === "เปรียบเทียบปรับ" && r.fineAmount ? `  เป็นเงิน ${num(r.fineAmount)} บาท` : "") + (r.caseNote ? `\n${r.caseNote}` : ""));
          row("การคืนรถ", isReturned(r) ? `คืนแล้ว ตาม ปจว. ข้อ ${r.returnPjwNo} ประจำวันที่ ${fmtD(r.returnPjwDate)}\nผู้รับรถคืน: ${r.returnTo}` : "ยังไม่คืน (รถอยู่ในความดูแลของเจ้าหน้าที่)");
          row("ผู้บันทึก", `${r.caseBy}  ·  ${fmtDT(r.caseAt)}`);
        }
        if (r.cancelReason) row("หมายเหตุ", `รายการนี้ถูกยกเลิก: ${r.cancelReason}`);
        y += 30;
      }
      if (photos.length) {
        font(28, true); text("ภาพถ่ายประกอบ", M2, y); y += 46;
        const cols = photos.length === 1 ? 1 : 2, gap = 24, cw = (TW - gap * (cols - 1)) / cols;
        const rows = Math.ceil(photos.length / cols); const ch2 = Math.min(cw * 0.75, (H - 110 - y - (rows - 1) * gap - rows * 36) / rows);
        photos.forEach((p, i) => { const cx = M2 + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * (ch2 + gap + 36); ctx.strokeStyle = "#999"; ctx.lineWidth = 1; ctx.strokeRect(cx, cy, cw, ch2); fitDraw(ctx, p, cx + 4, cy + 4, cw - 8, ch2 - 8); font(22); ctx.fillStyle = "#000"; text(`ภาพที่ ${i + 1}`, cx, cy + ch2 + 4); });
      }
    }
    // ท้ายกระดาษ
    pages.forEach((cv, i) => { const c = cv.getContext("2d"); c.textBaseline = "top"; c.fillStyle = "#888"; c.font = `18px ${FONT}`; c.textAlign = "left"; c.fillText(`ระบบ VIMS · ${CFG.STATION_NAME} · ${r.id}`, L, H - 60); c.textAlign = "right"; c.fillText(`หน้า ${i + 1}/${pages.length}`, R, H - 60); });
    return pages;
  }

  function build(pages) {
    const enc = new TextEncoder(); const chunks = []; let len = 0; const offs = [];
    const push = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; chunks.push(b); len += b.length; };
    const obj = (id, fn) => { offs[id] = len; push(`${id} 0 obj\n`); fn(); push("\nendobj\n"); };
    const imgs = pages.map((cv) => { const u = cv.toDataURL("image/jpeg", 0.86); const bin = atob(u.split(",")[1]); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return { bytes: a, w: cv.width, h: cv.height }; });
    const n = imgs.length, total = 3 + 3 * n;
    push("%PDF-1.4\n"); push(new Uint8Array([37, 226, 227, 207, 211, 10]));
    obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
    obj(2, () => push(`<< /Type /Pages /Kids [${imgs.map((_, i) => `${3 + 3 * i} 0 R`).join(" ")}] /Count ${n} >>`));
    imgs.forEach((p, i) => {
      const pid = 3 + 3 * i, cid = 4 + 3 * i, iid = 5 + 3 * i, cs = `q 595.28 0 0 841.89 0 0 cm /Im${i} Do Q`;
      obj(pid, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im${i} ${iid} 0 R >> >> /Contents ${cid} 0 R >>`));
      obj(cid, () => { push(`<< /Length ${cs.length} >>\nstream\n`); push(cs); push("\nendstream"); });
      obj(iid, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`); push(p.bytes); push("\nendstream"); });
    });
    const xref = len;
    push(`xref\n0 ${total}\n0000000000 65535 f \n`); for (let i = 1; i < total; i++) push(String(offs[i]).padStart(10, "0") + " 00000 n \n");
    push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(chunks, { type: "application/pdf" });
  }
  return { async make(r, assets) { return build(await render(r, assets || {})); } };
})();

// สร้าง PDF ของรายการ แล้วเปิดหน้าต่างให้เลือก แชร์ / ดาวน์โหลด / เปิดพิมพ์
async function pdfRecord(r, local) {
  const close = openSheet("กำลังสร้าง PDF…", `<div class="loading"><div class="spinner dark"></div></div><p class="hint" style="text-align:center">กำลังจัดหน้าเอกสาร</p>`);
  try {
    const fetchImg = async (id) => { if (!id) return ""; try { return await API.call("getPhoto", { id }); } catch (e) { return ""; } };
    const assets = {
      sigSuspect: (local && local.sigSuspect) || await fetchImg(r.sigSuspect),
      sigOfficer: (local && local.sigOfficer) || await fetchImg(r.sigOfficer),
      photos: (local && local.photos) || await Promise.all((r.photos || []).map(fetchImg))
    };
    const blob = await PDFDoc.make(r, assets);
    close();
    const name = `${r.id}.pdf`; const file = new File([blob], name, { type: "application/pdf" }); const url = URL.createObjectURL(blob);
    const canShare = navigator.canShare && navigator.canShare({ files: [file] });
    openSheet("ไฟล์ PDF พร้อมแล้ว", `<div style="text-align:center;padding:6px 0 14px"><div style="font-size:44px">📄</div><b class="mono">${esc(name)}</b><div class="muted">${(blob.size / 1024).toFixed(0)} KB · กระดาษ A4</div></div>
      <div class="grid">${canShare ? `<button class="btn btn-primary btn-block" id="pShare">แชร์ไฟล์ (LINE / อีเมล / อื่นๆ)</button>` : ""}
      <a class="btn btn-gold btn-block" id="pDl" href="${url}" download="${esc(name)}" style="text-decoration:none">ดาวน์โหลด PDF</a>
      <a class="btn btn-ghost btn-block" href="${url}" target="_blank" rel="noopener" style="text-decoration:none">เปิดดู / สั่งพิมพ์</a></div>
      <p class="hint">สั่งพิมพ์จากหน้าเปิดดู แล้วนำส่ง พงส. เก็บเข้าแฟ้ม</p>`, (b) => {
      const sh = $("#pShare", b); if (sh) sh.onclick = async () => { try { await navigator.share({ files: [file], title: name, text: `บันทึกการตรวจยึด ${r.id}` }); } catch (e) { /* ผู้ใช้ยกเลิก */ } };
    });
  } catch (e) { close(); toast("สร้าง PDF ไม่สำเร็จ: " + e.message, "bad"); }
}

/* ------------------------------------------------------------------ */
/*  ข่าวสาร / ประกาศ                                                   */
/* ------------------------------------------------------------------ */
const NEWS_AUD = { all: "ทุกคน", officer: "ผู้ตรวจยึด", investigator: "พงส. / ปจว." };
function linkify(t) { return esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>'); }
function newsExpired(n) { return n.expiresAt && n.expiresAt < todayISO(); }
async function loadNews() {
  try { S.news = await API.call("listNews"); } catch (e) { S.news = S.news || []; }
  S.newsUnread = (S.news || []).filter((n) => !n.acked && !newsExpired(n)).length;
  updateBadges();
  return S.news;
}
function updateBadges() {
  $$('[data-nav="news"]').forEach((b) => {
    let el = $(".badge", b); const n = S.newsUnread || 0;
    if (!n) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("span"); el.className = "badge"; b.appendChild(el); }
    el.textContent = n > 99 ? "99+" : n;
  });
}
function newsCard(n, admin) {
  const urgent = n.priority === "urgent", exp = newsExpired(n);
  return `<div class="news ${urgent ? "urgent" : ""} ${n.acked ? "read" : ""}" data-nid="${esc(n.id)}">
    <div class="news-tags">${n.pinned ? `<span class="ntag pin">📌 ปักหมุด</span>` : ""}${urgent ? `<span class="ntag urg">ด่วน</span>` : ""}${!n.acked && !exp ? `<span class="ntag new">ใหม่</span>` : ""}${admin ? `<span class="ntag aud">ถึง: ${NEWS_AUD[n.audience] || "ทุกคน"}</span>` : ""}${exp ? `<span class="ntag exp">หมดอายุแล้ว</span>` : ""}</div>
    <h3 class="news-t">${esc(n.title)}</h3>
    <div class="news-m">${esc(n.authorName)} · ${fmtDT(n.createdAt)}${n.updatedAt && n.updatedAt !== n.createdAt ? " · แก้ไขแล้ว" : ""}${n.expiresAt ? ` · ถึง ${fmtD(n.expiresAt)}` : ""}</div>
    <div class="news-b">${linkify(n.body)}</div>
    ${n.image ? `<img class="news-img" data-img="${esc(n.image)}" alt="ภาพประกอบประกาศ" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">` : ""}
    <div class="news-f">${n.acked ? `<span class="ackd">✓ รับทราบแล้ว ${fmtDT(n.ackedAt)}</span>` : `<button class="btn btn-primary btn-sm" data-ack="${esc(n.id)}">รับทราบ</button>`}
      <span class="spacer"></span>${admin ? `<button class="btn btn-ghost btn-sm" data-reads="${esc(n.id)}">ผู้รับทราบ ${num(n.ackCount)} คน</button><button class="btn btn-ghost btn-sm" data-edit="${esc(n.id)}">แก้ไข</button><button class="btn btn-danger btn-sm" data-del="${esc(n.id)}">ลบ</button>` : ""}</div></div>`;
}
function bindNewsCards(root, after) {
  $$("img[data-img]", root).forEach(async (im) => { try { const src = await API.call("getPhoto", { id: im.dataset.img }); if (src) { im.src = src; im.onclick = () => openSheet("ภาพประกอบ", `<img src="${src}" style="width:100%;border-radius:10px">`); } } catch (e) { im.remove(); } });
  $$("[data-ack]", root).forEach((b) => (b.onclick = async () => { b.disabled = true; try { await API.call("ackNews", { id: b.dataset.ack }); toast("รับทราบแล้ว", "ok"); await loadNews(); after && after(); } catch (e) { toast(e.message, "bad"); b.disabled = false; } }));
  $$("[data-reads]", root).forEach((b) => (b.onclick = () => newsReadsSheet(b.dataset.reads)));
  $$("[data-edit]", root).forEach((b) => (b.onclick = () => newsForm((S.news || []).find((x) => x.id === b.dataset.edit), after)));
  $$("[data-del]", root).forEach((b) => (b.onclick = async () => { if (!(await confirmBox("ลบประกาศ", "ประกาศจะหายจากหน้าข่าวสารของทุกคน (ระบบยังเก็บประวัติไว้)", "ลบ", true))) return; try { await API.call("deleteNews", { id: b.dataset.del }); toast("ลบประกาศแล้ว", "ok"); await loadNews(); after && after(); } catch (e) { toast(e.message, "bad"); } }));
}
async function viewNews(m) {
  m.innerHTML = loadingHTML(); await loadNews(); renderShell(); updateBadges(); m = $("#main");
  const admin = S.user.role === "admin"; const f = S.newsF || "all";
  const list = (S.news || []).filter((n) => f === "all" || (!n.acked && !newsExpired(n)));
  m.innerHTML = `<div class="row" style="align-items:flex-end;margin-bottom:12px"><div><h1 class="page">ข่าวสาร / ประกาศ</h1><p class="sub" style="margin:0">ประกาศจากผู้บังคับบัญชาถึงสายตรวจ อ่านแล้วกด “รับทราบ”</p></div><span class="spacer"></span>
    ${admin ? `<button class="btn btn-primary" id="bNewNews">＋ สร้างประกาศ</button>` : ""}</div>
    <div class="chips" style="margin-bottom:14px"><button class="chip ${f === "all" ? "on" : ""}" data-nf="all">ทั้งหมด <b>${(S.news || []).length}</b></button><button class="chip ${f === "unread" ? "on" : ""}" data-nf="unread">ยังไม่รับทราบ <b>${S.newsUnread || 0}</b></button></div>
    <div id="newsList">${list.length ? list.map((n) => newsCard(n, admin)).join("") : `<div class="empty">${f === "unread" ? "รับทราบครบทุกประกาศแล้ว 👍" : "ยังไม่มีประกาศ"}</div>`}</div>`;
  const again = () => viewNews($("#main"));
  $$("[data-nf]", m).forEach((b) => (b.onclick = () => { S.newsF = b.dataset.nf; again(); }));
  const bn = $("#bNewNews"); if (bn) bn.onclick = () => newsForm(null, again);
  bindNewsCards(m, again);
}
function newsForm(n, after) {
  const e = n || { title: "", body: "", priority: "normal", pinned: false, audience: "all", expiresAt: "" };
  let img = null, removeImg = false;
  openSheet(n ? "แก้ไขประกาศ" : "สร้างประกาศใหม่", `<form id="fNews" class="grid" novalidate>
    <div><label class="f">หัวข้อ<span class="req">*</span></label><input class="inp" name="title" maxlength="120" value="${esc(e.title)}" placeholder="เช่น แจ้งตั้งจุดตรวจคืนวันศุกร์"></div>
    <div><label class="f">รายละเอียด<span class="req">*</span></label><textarea class="inp" name="body" rows="7" placeholder="พิมพ์ข้อความประกาศ ใส่ลิงก์ได้">${esc(e.body)}</textarea></div>
    <div><label class="f">ความสำคัญ</label><div class="chips" id="nPri"><button type="button" class="chip ${e.priority !== "urgent" ? "on" : ""}" data-v="normal">ปกติ</button><button type="button" class="chip ${e.priority === "urgent" ? "on" : ""}" data-v="urgent">🔴 ด่วน (เด้งแจ้งเตือนเมื่อเปิดแอป)</button></div></div>
    <div class="grid g2"><div><label class="f">ส่งถึง</label><select class="inp" name="audience">${Object.entries(NEWS_AUD).map(([k, v]) => `<option value="${k}" ${e.audience === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
    <div><label class="f">แสดงถึงวันที่ (ไม่บังคับ)</label><input class="inp" type="date" name="expiresAt" value="${esc(e.expiresAt || "")}"></div></div>
    <label class="row" style="gap:8px;cursor:pointer"><input type="checkbox" name="pinned" ${e.pinned ? "checked" : ""} style="width:20px;height:20px"> 📌 ปักหมุดไว้บนสุด</label>
    <div><label class="f">ภาพประกอบ (ไม่บังคับ 1 ภาพ)</label><div class="photos" id="nPh"></div><input type="file" id="nImg" accept="image/*" class="hidden"></div>
    <button class="btn btn-primary btn-block" type="submit">${n ? "บันทึกการแก้ไข" : "ประกาศ"}</button></form>`, (b, close) => {
    const f = $("#fNews", b); let pri = e.priority === "urgent" ? "urgent" : "normal";
    $$("#nPri .chip", b).forEach((c) => (c.onclick = () => { pri = c.dataset.v; $$("#nPri .chip", b).forEach((x) => x.classList.toggle("on", x === c)); }));
    const drawPh = () => {
      const has = img || (e.image && !removeImg);
      $("#nPh", b).innerHTML = has ? `<div class="ph-wrap"><img id="nPrev" src="${img || "data:image/gif;base64,R0lGODlhAQABAAAAACw="}" alt=""><button type="button" id="nRm">×</button></div>` : `<div class="ph-add" id="nAdd">${ICON.cam.replace("<svg", '<svg width="26" height="26"')}<br>เพิ่มภาพ</div>`;
      if (has && !img && e.image) API.call("getPhoto", { id: e.image }).then((s) => { const p = $("#nPrev", b); if (p && s) p.src = s; }).catch(() => {});
      const a = $("#nAdd", b); if (a) a.onclick = () => $("#nImg", b).click();
      const r = $("#nRm", b); if (r) r.onclick = () => { img = null; removeImg = true; drawPh(); };
    };
    drawPh();
    $("#nImg", b).onchange = async (ev) => { const file = ev.target.files[0]; ev.target.value = ""; if (!file) return; try { img = await shrinkImage(file, 1280, 0.7); drawPh(); } catch (x) { toast("อ่านภาพไม่ได้", "bad"); } };
    f.onsubmit = async (ev) => {
      ev.preventDefault(); $$(".inp", f).forEach((x) => x.classList.remove("err"));
      let bad = false; ["title", "body"].forEach((k) => { if (!f[k].value.trim()) { f[k].classList.add("err"); bad = true; } });
      if (bad) return toast("กรุณากรอกหัวข้อและรายละเอียด", "bad");
      const d = { id: n ? n.id : "", title: f.title.value.trim(), body: f.body.value.trim(), priority: pri, pinned: f.pinned.checked, audience: f.audience.value, expiresAt: f.expiresAt.value, image: img || "", removeImage: removeImg };
      const btn = $("button[type=submit]", f); btn.disabled = true;
      try { await API.call("saveNews", d); toast(n ? "แก้ไขประกาศแล้ว" : "ประกาศแล้ว", "ok"); close(); await loadNews(); after && after(); }
      catch (x) { toast(x.message, "bad"); btn.disabled = false; }
    };
  });
}
async function newsReadsSheet(id) {
  openSheet("ผู้รับทราบประกาศ", loadingHTML(), async (b) => {
    try {
      const r = await API.call("newsReads", { id });
      const total = r.reads.length + r.pending.length;
      b.innerHTML = `<div class="grid g2m" style="margin-bottom:12px"><div class="kpi"><div class="k">รับทราบแล้ว</div><div class="v">${num(r.reads.length)}</div><div class="s">จาก ${num(total)} คน</div></div><div class="kpi ${r.pending.length ? "alertk" : ""}"><div class="k">ยังไม่รับทราบ</div><div class="v">${num(r.pending.length)}</div><div class="s">คน</div></div></div>
        ${r.pending.length ? `<div class="section-title">ยังไม่รับทราบ</div><div class="card" style="padding:6px 14px">${r.pending.map((u) => `<div class="rl"><b>${esc(fullName(u))}</b><span class="muted">${esc(u.callsign)} · ${esc(u.phone)}</span></div>`).join("")}</div>` : ""}
        <div class="section-title">รับทราบแล้ว</div><div class="card" style="padding:6px 14px">${r.reads.length ? r.reads.map((x) => `<div class="rl"><b>${esc(x.userName)}</b><span class="muted">${fmtDT(x.at)}</span></div>`).join("") : `<div class="empty" style="padding:14px">ยังไม่มีผู้รับทราบ</div>`}</div>`;
    } catch (e) { b.innerHTML = `<div class="alert alert-bad">${esc(e.message)}</div>`; }
  });
}
// ประกาศด่วนที่ยังไม่รับทราบ: แสดงทันทีเมื่อเปิดแอป (ครั้งละ 1 ประกาศ)
function showUrgentNews() {
  const n = (S.news || []).find((x) => x.priority === "urgent" && !x.acked && !newsExpired(x) && !(S.urgentShown || []).includes(x.id));
  if (!n || $(".overlay")) return;
  (S.urgentShown = S.urgentShown || []).push(n.id);
  openSheet("📢 ประกาศด่วน", newsCard(n, false), (b, close) => {
    bindNewsCards(b, () => { close(); if (S.view === "news") viewNews($("#main")); setTimeout(showUrgentNews, 300); });
  });
}

/* ------------------------------------------------------------------ */
/*  VIEW: Dashboard                                                    */
/* ------------------------------------------------------------------ */
async function viewDash(m) {
  m.innerHTML = loadingHTML(); const all0 = await loadSeizures();
  if (S.user.role === "admin" && !S.users) { try { S.users = await API.call("listUsers"); } catch (e) { /* ignore */ } }
  renderShell(); m = $("#main");
  const all = all0.filter((r) => !r.cancelReason);
  const now = new Date(); const F = S.dashF;
  const years = Array.from(new Set(all.map((r) => new Date(r.seizedAt).getFullYear()).concat([now.getFullYear()]))).sort((a, b) => b - a);
  const Y = F.year || now.getFullYear(); const M = F.month || "";
  const inPeriod = all.filter((r) => { const d = new Date(r.seizedAt); return d.getFullYear() === Y && (!M || d.getMonth() + 1 === Number(M)); });
  const pend = all.filter((r) => statusOf(r) === "pending"), held = all.filter((r) => statusOf(r) === "held");
  const od = S.settings.overdueDays || 30;
  const overdue = all.filter((r) => !isReturned(r) && daysSince(r.seizedAt) >= od).sort((a, b) => a.seizedAt.localeCompare(b.seizedAt));
  const fines = inPeriod.reduce((s, r) => s + (r.caseAction === "เปรียบเทียบปรับ" ? Number(r.fineAmount || 0) : 0), 0);
  const retIn = inPeriod.filter(isReturned).length;
  const periodTxt = M ? `${TH_MONTHS_FULL[M - 1]} ${Y + 543}` : `ปี ${Y + 543}`;
  // monthly trend for the selected year
  const seizedM = Array(12).fill(0), returnedM = Array(12).fill(0);
  all.forEach((r) => { const d = new Date(r.seizedAt); if (d.getFullYear() === Y) seizedM[d.getMonth()]++; if (isReturned(r) && r.returnPjwDate) { const rd = parseDate(r.returnPjwDate); if (rd && rd.getFullYear() === Y) returnedM[rd.getMonth()]++; } });
  const lastM = Y === now.getFullYear() ? now.getMonth() + 1 : 12;
  const hours = Array(24).fill(0); inPeriod.forEach((r) => hours[new Date(r.seizedAt).getHours()]++);
  const ageOrder = ["ต่ำกว่า 18", "18–25", "26–35", "36–45", "46–60", "มากกว่า 60", "ไม่ระบุ"]; const ageC = countBy(inPeriod, (r) => ageGroup(r.suspectAge));
  const offC = {}; inPeriod.forEach((r) => { const k = `${r.officerName} (${r.officerCallsign})`; offC[k] = (offC[k] || 0) + 1; });
  const pu = (S.users || []).filter((u) => u.status === "pending").length;

  m.innerHTML = `<div class="row" style="align-items:flex-end;margin-bottom:12px"><div><h1 class="page">แดชบอร์ดการตรวจยึดรถ</h1><p class="sub" style="margin:0">ข้อมูล ${periodTxt} · อัปเดต ${fmtDT(new Date().toISOString())}</p></div><span class="spacer"></span>
      <div class="row"><select class="inp" id="dY" style="width:auto">${years.map((y) => `<option value="${y}" ${y === Y ? "selected" : ""}>ปี ${y + 543}</option>`).join("")}</select>
      <select class="inp" id="dM" style="width:auto"><option value="">ทั้งปี</option>${TH_MONTHS_FULL.map((n, i) => `<option value="${i + 1}" ${String(M) === String(i + 1) ? "selected" : ""}>${n}</option>`).join("")}</select>
      <button class="btn btn-ghost btn-sm" id="dRef" title="รีเฟรช">${ICON.refresh.replace("<svg", '<svg width="18" height="18"')}</button></div></div>
    ${pu ? `<div class="alert alert-warn row">มีคำขอใช้งานรออนุมัติ <b>${pu}</b> รายการ<span class="spacer"></span><button class="btn btn-sm btn-primary" id="goUsers">ไปอนุมัติ</button></div>` : ""}
    <div class="section-title">ภาพรวม ${periodTxt}</div>
    <div class="grid g4 g2m" style="margin-bottom:6px">
      <div class="kpi"><div class="k">ตรวจยึดทั้งหมด</div><div class="v">${num(inPeriod.length)}</div><div class="s">คัน</div></div>
      <div class="kpi"><div class="k">คืนรถแล้ว</div><div class="v">${num(retIn)}</div><div class="s">${inPeriod.length ? Math.round(retIn / inPeriod.length * 100) : 0}% ของที่ยึดในช่วงนี้</div></div>
      <div class="kpi"><div class="k">ค่าปรับรวม</div><div class="v">${num(fines)}</div><div class="s">บาท</div></div>
      <div class="kpi"><div class="k">ผู้ตรวจยึดที่มีผลงาน</div><div class="v">${num(Object.keys(offC).length)}</div><div class="s">นาย</div></div></div>
    <div class="section-title">สถานะปัจจุบัน (ทุกช่วงเวลา)</div>
    <div class="grid g4 g2m" style="margin-bottom:14px">
      <div class="kpi ${pend.length ? "alertk" : ""}" data-jump="pending" style="cursor:pointer"><div class="k">รอ พงส. ลง ปจว.</div><div class="v">${num(pend.length)}</div><div class="s">แตะเพื่อดูรายการ</div></div>
      <div class="kpi" data-jump="held" style="cursor:pointer"><div class="k">รถคงอยู่ในความดูแล</div><div class="v">${num(pend.length + held.length)}</div><div class="s">รวมที่ยังไม่คืน</div></div>
      <div class="kpi ${overdue.length ? "alertk" : ""}"><div class="k">ค้างเกิน ${od} วัน</div><div class="v">${num(overdue.length)}</div><div class="s">ควรเร่งรัด</div></div>
      <div class="kpi"><div class="k">คืนแล้วสะสม</div><div class="v">${num(all.filter(isReturned).length)}</div><div class="s">จากทั้งหมด ${num(all.length)} คัน</div></div></div>
    <div class="card"><h3>แนวโน้มรายเดือน ปี ${Y + 543}: ตรวจยึด เทียบ คืนรถ</h3>${lineChart(TH_MONTHS.slice(0, lastM), [{ name: "ตรวจยึด", color: PALETTE[0], values: seizedM.slice(0, lastM) }, { name: "คืนรถ", color: PALETTE[1], values: returnedM.slice(0, lastM) }], { tipLabel: (i) => `${TH_MONTHS_FULL[i]} ${Y + 543}` })}</div>
    <div class="grid g2">
      <div class="card"><h3>ประเภทรถที่ตรวจยึด</h3>${donutChart(topN(countBy(inPeriod, (r) => r.vehicleType), 6), { unit: "คัน" })}</div>
      <div class="card"><h3>สถานะรถ (ที่ยึดในช่วงนี้)</h3>${donutChart(["pending", "held", "returned"].map((k) => ({ label: STATUS[k].label, value: inPeriod.filter((r) => statusOf(r) === k).length, color: { pending: PALETTE[2], held: PALETTE[1], returned: PALETTE[7] }[k] })), { unit: "คัน" })}</div></div>
    <div class="card"><h3>สถิติฐานความผิด</h3>${hbarChart(topN(countBy(inPeriod, (r) => r.charge), 10), { suffix: "ครั้ง" })}</div>
    <div class="grid g2">
      <div class="card"><h3>การดำเนินการของ พงส.</h3>${donutChart(topN(countBy(inPeriod, (r) => r.caseAction || "ยังไม่ลง ปจว."), 5), { unit: "ราย" })}</div>
      <div class="card"><h3>เพศผู้ถูกตรวจยึด</h3>${donutChart(topN(countBy(inPeriod, (r) => r.suspectGender || "ไม่ระบุ"), 3), { unit: "คน" })}</div></div>
    <div class="grid g2">
      <div class="card"><h3>ช่วงอายุผู้ถูกตรวจยึด</h3>${vbarChart(ageOrder, ageOrder.map((k) => ageC[k] || 0), { unit: "คน", color: PALETTE[5] })}</div>
      <div class="card"><h3>ช่วงเวลาที่ตรวจยึด (นาฬิกา)</h3>${vbarChart(hours.map((_, i) => pad(i)), hours, { unit: "ครั้ง", color: PALETTE[0], tipLabel: (i) => `${pad(i)}:00–${pad(i)}:59 น.` })}<p class="hint">ใช้วางแผนกำลังสายตรวจตามช่วงเวลาที่เกิดเหตุบ่อย</p></div></div>
    <div class="grid g2">
      <div class="card"><h3>ผลการปฏิบัติรายบุคคล (10 อันดับ)</h3>${hbarChart(topN(offC, 10), { color: PALETTE[1], suffix: "คัน" })}</div>
      <div class="card"><h3>ยี่ห้อรถ</h3>${hbarChart(topN(countBy(inPeriod, (r) => r.brand), 8), { color: PALETTE[3], suffix: "คัน" })}</div></div>
    <div class="card"><h3>รถค้างเกิน ${od} วัน (${num(overdue.length)} คัน)</h3>${overdue.length ? `<div class="tscroll"><table class="t"><thead><tr><th>เลขรายการ</th><th>วันที่ยึด</th><th>ค้าง (วัน)</th><th>รถ</th><th>ผู้ถูกตรวจยึด</th><th>สถานะ</th></tr></thead><tbody>
      ${overdue.slice(0, 100).map((r) => `<tr class="rowlink" data-id="${esc(r.id)}" style="cursor:pointer"><td class="mono">${esc(r.id)}</td><td>${fmtD(r.seizedAt)}</td><td><b style="color:var(--bad)">${daysSince(r.seizedAt)}</b></td><td>${esc(r.vehicleType)} ${esc(r.brand)} ${esc(plateText(r))}</td><td>${esc(r.suspectName)}</td><td>${statusPill(r)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">ไม่มีรถค้างเกินกำหนด 👍</div>`}</div>`;
  $("#dY").onchange = (e) => { F.year = Number(e.target.value); viewDash(m); };
  $("#dM").onchange = (e) => { F.month = e.target.value; viewDash(m); };
  $("#dRef").onclick = () => { S.seizures = null; S.users = null; viewDash(m); };
  const gu = $("#goUsers"); if (gu) gu.onclick = () => go("users");
  $$("[data-jump]", m).forEach((k) => (k.onclick = () => { S.queueTab = k.dataset.jump; go("queue"); }));
  $$(".rowlink", m).forEach((t) => (t.onclick = () => openRecord(t.dataset.id)));
}

/* ------------------------------------------------------------------ */
/*  VIEW: Users (admin)                                                */
/* ------------------------------------------------------------------ */
async function viewUsers(m) {
  m.innerHTML = loadingHTML(); S.users = await API.call("listUsers"); renderShell(); m = $("#main");
  const pend = S.users.filter((u) => u.status === "pending");
  const rest = S.users.filter((u) => u.status !== "pending");
  const roleSel = (u, id) => `<select class="inp" id="${id}" style="padding:7px 10px">${Object.entries(ROLE_LABEL).map(([k, v]) => `<option value="${k}" ${(u.role || u.roleRequest) === k ? "selected" : ""}>${v}</option>`).join("")}</select>`;
  m.innerHTML = `<h1 class="page">ผู้ใช้งานระบบ</h1><p class="sub">อนุมัติคำขอใช้งาน กำหนดบทบาท ระงับ หรือรีเซ็ต PIN · ทุกการเปลี่ยนแปลงถูกบันทึกในประวัติระบบ</p>
    <div class="card"><h3>คำขอใช้งานรออนุมัติ (${pend.length})</h3>${pend.length ? pend.map((u) => `<div class="rec" style="cursor:default;flex-wrap:wrap"><div class="ic">${ICON.user}</div>
      <div class="bd"><div class="t">${esc(fullName(u))}</div><div class="m">${esc(u.callsign)} · ${esc(u.phone)}${u.position ? " · " + esc(u.position) : ""}</div><div class="m muted">ขอเมื่อ ${fmtDT(u.createdAt)} · ขอบทบาท ${ROLE_LABEL[u.roleRequest]}</div></div>
      <div class="row" style="width:100%">${roleSel(u, "r_" + u.id)}<button class="btn btn-sm btn-danger" data-rej="${u.id}">ไม่อนุมัติ</button><button class="btn btn-sm btn-primary" data-ok="${u.id}">อนุมัติ</button></div></div>`).join("") : `<div class="empty" style="padding:14px">ไม่มีคำขอค้าง</div>`}</div>
    <div class="card"><h3>ผู้ใช้ทั้งหมด (${rest.length})</h3><div class="tscroll"><table class="t"><thead><tr><th>ชื่อ</th><th>นามเรียกขาน / โทร</th><th>บทบาท</th><th>สถานะ</th><th>ใช้งานล่าสุด</th><th></th></tr></thead><tbody>
      ${rest.map((u) => `<tr><td><b>${esc(fullName(u))}</b>${u.id === S.user.id ? ' <span class="muted">(คุณ)</span>' : ""}</td><td>${esc(u.callsign)}<br><span class="muted">${esc(u.phone)}</span></td><td>${u.id === S.user.id ? ROLE_LABEL[u.role] : roleSel(u, "ru_" + u.id)}</td>
        <td><span class="pill ${u.status === "active" ? "st-returned" : u.status === "suspended" ? "st-cancelled" : "st-pending"}">${USER_STATUS[u.status]}</span></td><td class="muted">${u.lastLogin ? fmtDT(u.lastLogin) : "-"}</td>
        <td style="white-space:nowrap">${u.id === S.user.id ? "" : `<button class="btn btn-sm btn-ghost" data-pin="${u.id}">รีเซ็ต PIN</button> ${u.status === "active" ? `<button class="btn btn-sm btn-danger" data-sus="${u.id}">ระงับ</button>` : `<button class="btn btn-sm btn-ghost" data-act="${u.id}">เปิดใช้</button>`}`}</td></tr>`).join("")}</tbody></table></div></div>`;
  const upd = async (d, msg) => { try { await API.call("updateUser", d); toast(msg, "ok"); viewUsers(m); } catch (e) { toast(e.message, "bad"); } };
  $$("[data-ok]", m).forEach((b) => (b.onclick = () => upd({ id: b.dataset.ok, status: "active", role: $("#r_" + b.dataset.ok).value }, "อนุมัติแล้ว")));
  $$("[data-rej]", m).forEach((b) => (b.onclick = async () => { if (await confirmBox("ไม่อนุมัติคำขอ", "ยืนยันไม่อนุมัติคำขอใช้งานนี้?", "ไม่อนุมัติ", true)) upd({ id: b.dataset.rej, status: "rejected" }, "บันทึกแล้ว"); }));
  $$("[data-sus]", m).forEach((b) => (b.onclick = async () => { if (await confirmBox("ระงับผู้ใช้", "ผู้ใช้จะถูกออกจากระบบทุกเครื่องทันที ยืนยัน?", "ระงับ", true)) upd({ id: b.dataset.sus, status: "suspended" }, "ระงับแล้ว"); }));
  $$("[data-act]", m).forEach((b) => (b.onclick = () => upd({ id: b.dataset.act, status: "active" }, "เปิดใช้งานแล้ว")));
  $$("[data-pin]", m).forEach((b) => (b.onclick = async () => { const p = await confirmBox("รีเซ็ต PIN", "กำหนด PIN ใหม่ 6 หลัก แล้วแจ้งเจ้าของบัญชี (ผู้ใช้จะต้องเข้าสู่ระบบใหม่)", "รีเซ็ต", false, 'inputmode="numeric" maxlength="6" placeholder="PIN ใหม่ 6 หลัก"'); if (p) upd({ id: b.dataset.pin, newPin: p }, "รีเซ็ต PIN แล้ว"); }));
  $$("select[id^=ru_]", m).forEach((s) => (s.onchange = () => upd({ id: s.id.slice(3), role: s.value }, "เปลี่ยนบทบาทแล้ว")));
}

/* ------------------------------------------------------------------ */
/*  VIEW: Settings + Audit (admin)                                     */
/* ------------------------------------------------------------------ */
async function viewSettings(m) {
  await loadSettings(); const st = S.settings;
  const ta = (k, label, hint) => `<div class="card"><h3>${label}</h3><textarea class="inp" id="s_${k}" rows="8">${esc((st[k] || []).join("\n"))}</textarea><p class="hint">${hint || "หนึ่งบรรทัดต่อหนึ่งรายการ · รายการที่ใช้ไปแล้วในข้อมูลเดิมจะไม่ถูกเปลี่ยน"}</p></div>`;
  m.innerHTML = `<h1 class="page">ตั้งค่าระบบ</h1><p class="sub">แก้ไขรายการตัวเลือกที่ผู้ตรวจยึดเลือกในแบบฟอร์ม</p>
    <div class="grid g2">${ta("vehicleTypes", "ชนิดรถ")}${ta("brands", "ยี่ห้อรถ")}</div>${ta("charges", "ข้อกล่าวหา / ฐานความผิด", "หนึ่งบรรทัดต่อหนึ่งฐานความผิด · ควรมี “อื่นๆ” ไว้บรรทัดสุดท้าย")}${ta("colors", "สีรถ (ตัวช่วยพิมพ์)")}
    <div class="card"><h3>เกณฑ์รถค้าง</h3><label class="f">แจ้งเตือนเมื่อรถค้างเกิน (วัน)</label><input class="inp" id="s_od" type="number" min="1" value="${esc(st.overdueDays || 30)}" style="max-width:160px"></div>
    <button class="btn btn-primary btn-block" id="bSave">บันทึกการตั้งค่า</button>`;
  $("#bSave").onclick = async () => {
    const d = {}; ["vehicleTypes", "brands", "charges", "colors"].forEach((k) => (d[k] = $("#s_" + k).value.split("\n").map((x) => x.trim()).filter(Boolean)));
    d.overdueDays = Number($("#s_od").value) || 30;
    if (!d.vehicleTypes.length || !d.brands.length || !d.charges.length) return toast("รายการต้องไม่ว่าง", "bad");
    try { S.settings = Object.assign({}, DEFAULT_SETTINGS, await API.call("saveSettings", d)); store("vims_settings", S.settings); toast("บันทึกแล้ว", "ok"); } catch (e) { toast(e.message, "bad"); }
  };
}
async function viewAudit(m) {
  m.innerHTML = loadingHTML(); const list = await API.call("listAudit");
  const A = { create: "บันทึกตรวจยึด", case: "บันทึก ปจว./คืนรถ", cancel: "ยกเลิกรายการ", user: "จัดการผู้ใช้", register: "ขอใช้งาน", login: "เข้าสู่ระบบ", settings: "ตั้งค่า", seed: "ระบบ", sign: "ลงลายมือชื่อ", news: "ข่าวสาร" };
  let q = "";
  m.innerHTML = `<h1 class="page">ประวัติการใช้งานระบบ</h1><p class="sub">บันทึกทุกการกระทำในระบบ แก้ไขหรือลบไม่ได้ เพื่อความโปร่งใสและตรวจสอบได้</p>
    <div class="card"><input class="inp" id="aq" placeholder="🔍 ค้นหาชื่อ เลขรายการ หรือรายละเอียด" style="margin-bottom:12px"><div class="tscroll" style="max-height:65vh"><table class="t"><thead><tr><th>เวลา</th><th>ผู้ใช้</th><th>การกระทำ</th><th>อ้างอิง</th><th>รายละเอียด</th></tr></thead><tbody id="ab"></tbody></table></div></div>`;
  const draw = () => { $("#ab").innerHTML = list.filter((a) => !q || [a.userName, a.refId, a.detail, A[a.action]].join(" ").toLowerCase().includes(q)).slice(0, 300).map((a) => `<tr><td style="white-space:nowrap">${fmtDT(a.at)}</td><td>${esc(a.userName)}</td><td>${esc(A[a.action] || a.action)}</td><td class="mono">${a.refId && a.refId.startsWith("VIMS") ? `<a href="#" data-id="${esc(a.refId)}">${esc(a.refId)}</a>` : esc(a.refId)}</td><td>${esc(a.detail)}</td></tr>`).join(""); $$("#ab a[data-id]").forEach((x) => (x.onclick = (e) => { e.preventDefault(); openRecord(x.dataset.id); })); };
  $("#aq").oninput = (e) => { q = e.target.value.toLowerCase(); draw(); }; draw();
}

/* ------------------------------------------------------------------ */
/*  VIEW: Profile / more                                               */
/* ------------------------------------------------------------------ */
let installEvt = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; });
async function viewProfile(m) {
  const u = S.user; const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent); const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  m.innerHTML = `<h1 class="page">บัญชีผู้ใช้</h1><p class="sub">VIMS เวอร์ชัน ${APP_VERSION}${DEMO ? " · โหมดทดลอง" : ""}</p>
    <div class="card"><h3>ข้อมูลของฉัน</h3><dl class="dl"><dt>ชื่อ</dt><dd>${esc(fullName(u))}</dd><dt>นามเรียกขาน</dt><dd>${esc(u.callsign)}</dd><dt>โทรศัพท์</dt><dd>${esc(u.phone)}</dd>${u.position ? `<dt>ตำแหน่ง</dt><dd>${esc(u.position)}</dd>` : ""}<dt>บทบาท</dt><dd>${ROLE_LABEL[u.role]}</dd><dt>อนุมัติโดย</dt><dd>${esc(u.approvedBy || "-")}</dd></dl></div>
    ${u.role === "admin" ? `<div class="card"><h3>เมนูผู้ดูแลระบบ</h3><div class="grid g2m"><button class="btn btn-ghost" data-go="users">${ICON.users.replace("<svg", '<svg width="18" height="18"')} ผู้ใช้งาน${(S.users || []).filter((x) => x.status === "pending").length ? ` (รออนุมัติ ${(S.users || []).filter((x) => x.status === "pending").length})` : ""}</button><button class="btn btn-ghost" data-go="queue">${ICON.inbox.replace("<svg", '<svg width="18" height="18"')} รอ ปจว.</button><button class="btn btn-ghost" data-go="settings">${ICON.gear.replace("<svg", '<svg width="18" height="18"')} ตั้งค่า</button><button class="btn btn-ghost" data-go="audit">${ICON.audit.replace("<svg", '<svg width="18" height="18"')} ประวัติระบบ</button><button class="btn btn-ghost" data-go="list">${ICON.search.replace("<svg", '<svg width="18" height="18"')} รายงาน</button></div></div>` : ""}
    ${u.role === "investigator" ? `<div class="card"><h3>เมนูเพิ่มเติม</h3><div class="grid g2m"><button class="btn btn-ghost" data-go="dash">${ICON.dash.replace("<svg", '<svg width="18" height="18"')} แดชบอร์ด</button></div></div>` : ""}
    ${standalone ? "" : `<div class="card"><h3>ติดตั้งแอปบนมือถือ</h3>${installEvt ? `<button class="btn btn-gold btn-block" id="bInst">ติดตั้ง VIMS บนเครื่องนี้</button>` : isIOS ? `<p style="margin:0">iPhone / iPad: เปิดใน <b>Safari</b> → แตะปุ่ม <b>แชร์</b> (สี่เหลี่ยมมีลูกศรขึ้น) → <b>เพิ่มไปยังหน้าจอโฮม</b></p>` : `<p style="margin:0">Android: เปิดใน <b>Chrome</b> → เมนู ⋮ → <b>ติดตั้งแอป</b> หรือ <b>เพิ่มลงในหน้าจอหลัก</b><br>คอมพิวเตอร์: กดไอคอนติดตั้งที่แถบที่อยู่ของ Chrome / Edge</p>`}</div>`}
    ${Outbox.list().length ? `<div class="card"><h3>ข้อมูลค้างส่ง</h3><p>มี ${Outbox.list().length} รายการที่บันทึกขณะออฟไลน์</p><button class="btn btn-gold" id="bSync2">ส่งตอนนี้</button></div>` : ""}
    ${DEMO ? `<div class="card"><h3>โหมดทดลอง</h3><p class="hint" style="margin-top:0">ล้างข้อมูลตัวอย่างและเริ่มใหม่</p><button class="btn btn-ghost" id="bReset">รีเซ็ตข้อมูลทดลอง</button></div>` : ""}
    <button class="btn btn-danger btn-block" id="bLogout">${ICON.logout.replace("<svg", '<svg width="18" height="18"')} ออกจากระบบ</button>`;
  $$("[data-go]", m).forEach((b) => (b.onclick = () => go(b.dataset.go)));
  const bi = $("#bInst"); if (bi) bi.onclick = async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; viewProfile(m); };
  const bs = $("#bSync2"); if (bs) bs.onclick = () => Outbox.sync();
  const br = $("#bReset"); if (br) br.onclick = async () => { if (await confirmBox("รีเซ็ตข้อมูลทดลอง", "ข้อมูลทดลองทั้งหมดในเครื่องนี้จะถูกล้างและสร้างใหม่", "รีเซ็ต", true)) { Demo.reset(); logoutLocal(); } };
  $("#bLogout").onclick = async () => { if (await confirmBox("ออกจากระบบ", "ต้องการออกจากระบบบนเครื่องนี้หรือไม่? (ต้องใช้ PIN เพื่อเข้าใหม่)", "ออกจากระบบ", true)) { API.call("logout").catch(() => {}); logoutLocal(); } };
}

/* ------------------------------------------------------------------ */
/*  Boot                                                               */
/* ------------------------------------------------------------------ */
async function boot() {
  if (!S.token) return renderAuth();
  try { const me = await API.call("me"); S.user = me; store("vims_user", me); }
  catch (e) { if (e.code === "AUTH") return; if (e.code !== "NETWORK" || !S.user) { if (!S.user) return renderAuth(); } }
  if (S.user.status === "pending") return renderPending();
  await loadSettings();
  S.view = S.view || defaultView();
  render();
  Outbox.sync();
  loadNews().then(showUrgentNews);
}
window.addEventListener("online", () => { S.online = true; if (S.user) { Outbox.sync(); render(); } });
window.addEventListener("offline", () => { S.online = false; if (S.user) renderShell(); });
setInterval(() => { if (S.online && S.user) Outbox.sync(); }, 60000);
setInterval(() => { if (S.online && S.user && S.user.status === "active") loadNews().then(showUrgentNews); }, 180000);
if ("serviceWorker" in navigator && location.protocol.startsWith("http") && !window.VIMS_NO_SW) navigator.serviceWorker.register("sw.js").catch(() => {});
boot();
})();
