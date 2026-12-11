export const SAMPLE_DRAFTS = {
  esai: {
    title: "Menjaga Sunyi di Tengah Riuh Linimasa",
    body: `Menulis esai panjang hari ini sering terasa seperti berjalan melawan arus . Di layar ponsel, segala sesuatu menuntut reaksi cepat -- seolah jeda lima detik saja sudah cukup membuat sebuah gagasan tertinggal.

Padahal, tulisan yang jernih justru lahir didalam ruang sunyi yang tidak tergesa. Seorang editor senior pernah berpesan, "Jangan terburu mengganti kalimat penulis sebelum kamu benar-benar mendengar nadanya". Kalimat itu sederhana , namun menjadi pengingat bahwa tugas menyunting bukanlah menyeragamkan suara.

Saat kita menata ulang draf dengan tenang, aktifitas membaca ulang berubah menjadi percakapan jujur dengan pikiran sendiri. Spasi  ganda, tanda baca yang meleset, atau ejaan yang belum selaras dapat dirapikan satu per satu  tanpa merampas watak asli naskah.`,
  },
  riset: {
    title: "Tata Kelola Arsip Digital di Perpustakaan Daerah",
    body: `Transformasi arsip cetak menuju koleksi digital membawa tantangan tersendiri bagi pengelola informasi lokal . Banyak dokumen sejarah yang masih tersimpan didalam lemari penyimpanan tanpa katalog terstandar.

Penelitian ini mengamati tiga tahap utama -- inventarisasi berkas, penyelarasan metadata, serta verifikasi salinan naskah. Menurut laporan lapangan tahun lalu, "konsistensi penulisan istilah menjadi faktor penentu keterlacakan arsip" .

Dengan sistem penyuntingan yang tertib , aktifitas kurasi naskah dapat dijalankan lebih cepat  sambil tetap menjaga keaslian sumber primer secara utuh.`,
  },
  opini: {
    title: "Mengapa Tempo Membaca Menentukan Kualitas Pikiran",
    body: `Kita sering memuji kecepatan membaca , namun jarang bertanya seberapa dalam makna yang sungguh-sungguh mengendap. Ketika paragraf hanya dipindai sekilas -- tanpa berhenti pada argumen utamanya -- gagasan kompleks menyusut menjadi potongan slogan.

Membaca naskah diatas permukaan kertas yang tenang memberi ruang bagi pikiran untuk menimbang. Seperti ujar seorang penulis klasik, "Kejernihan bahasa adalah cermin kejernihan nalar".

Merapikan draf sebelum diterbitkan bukan soal kosmetik semata , melainkan bentuk penghormatan kepada pembaca  yang bersedia meluangkan waktunya.`,
  },
} as const;

export type SampleDraftId = keyof typeof SAMPLE_DRAFTS;
