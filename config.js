/* =========================================================
 *  VIMS – ไฟล์ตั้งค่า (แก้ไขเฉพาะไฟล์นี้)
 * =========================================================
 *  API_URL : ลิงก์ Web App ของ Google Apps Script (ลงท้ายด้วย /exec)
 *            ถ้าเว้นว่างไว้ แอปจะทำงานใน "โหมดทดลอง" (เก็บข้อมูลในเครื่องเท่านั้น)
 * ========================================================= */
window.VIMS_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbweR_MPJh4Xm1wxzQpo1v9-qzBqZp3qBrfzEXGWAyLj-plDWJe7-GY5urebNQvfxnka/exec",

  STATION_NAME: "สถานีตำรวจภูธรโนนแดง",
  UNIT_NAME: "งานป้องกันปราบปราม / งานจราจร",
  DEFAULT_PROVINCE: "นครราชสีมา",

  // จำนวนวันที่ถือว่ารถค้างนานผิดปกติ (แสดงเตือนบนแดชบอร์ด)
  OVERDUE_DAYS: 30,

  // โลโก้ของหน่วย: วางไฟล์ไว้ที่ assets/logo.png (แนะนำ 512x512 พื้นใส)
  LOGO: "assets/logo.png"
};
