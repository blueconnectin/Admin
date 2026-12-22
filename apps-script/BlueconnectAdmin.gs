// BLUECONNECT_ADMIN_MANAGED_V1
// Existing internal registers; additive public workflows are defined in AdminPublic.gs.
function admOwner_() {
  const active=Session.getActiveUser().getEmail();
  const owner=Session.getEffectiveUser().getEmail();
  if(!active || active!==owner) throw new Error('OWNER_REQUIRED');
}
function admBook_() {
  const id=PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if(!id) throw new Error('Atur Script Property SPREADSHEET_ID terlebih dahulu.');
  return SpreadsheetApp.openById(id);
}
function testAdminConnection() {
  admOwner_();
  admBook_().getSheets();
  console.log('Koneksi Spreadsheet Administrasi berhasil. Tidak ada data yang diubah.');
}
function setupAdmin() {
  admOwner_();
  const lock=LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss=admBook_();
    const schema={
  "ADM_SuratMasuk": [
    "ID",
    "NOMOR_SURAT",
    "TANGGAL_SURAT",
    "TANGGAL_TERIMA",
    "PENGIRIM",
    "PERIHAL",
    "KATEGORI_ID",
    "STATUS",
    "DRIVE_FILE_ID",
    "REVISI",
    "DIBUAT_PADA",
    "DIUBAH_PADA"
  ],
  "ADM_SuratKeluar": [
    "ID",
    "NOMOR_SURAT",
    "TANGGAL_SURAT",
    "PENERIMA",
    "PERIHAL",
    "KATEGORI_ID",
    "STATUS",
    "DRIVE_FILE_ID",
    "REVISI",
    "DIBUAT_PADA",
    "DIUBAH_PADA"
  ],
  "ADM_Arsip": [
    "ID",
    "NAMA",
    "KATEGORI_ID",
    "REFERENSI_JENIS",
    "REFERENSI_ID",
    "DRIVE_FILE_ID",
    "REVISI",
    "DIBUAT_PADA",
    "DIUBAH_PADA"
  ],
  "ADM_Kategori": [
    "ID",
    "NAMA",
    "AKTIF",
    "REVISI"
  ],
  "ADM_Audit": [
    "WAKTU",
    "AKTOR",
    "AKSI",
    "TARGET"
  ]
};
    // Validate all existing managed headers before creating anything.
    Object.keys(schema).forEach(name=>{
      const sh=ss.getSheetByName(name);
      if(sh && sh.getLastRow()>0){
        const headers=sh.getRange(1,1,1,Math.max(sh.getLastColumn(),schema[name].length)).getValues()[0];
        if(JSON.stringify(headers)!==JSON.stringify(schema[name])) throw new Error('HEADER_TIDAK_SESUAI: '+name);
      }
    });
    Object.keys(schema).forEach(name=>{
      const sh=ss.getSheetByName(name)||ss.insertSheet(name);
      if(sh.getLastRow()===0) sh.getRange(1,1,1,schema[name].length).setValues([schema[name]]);
      sh.setFrozenRows(1);
    });
    console.log('Struktur Administrasi siap. Tidak ada data surat contoh yang ditambahkan.');
  } finally {lock.releaseLock();}
}
