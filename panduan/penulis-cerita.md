# Menulis cerita satu episode

Baca ini sebelum menulis naskah: cara membuat peristiwa, menyusun rencana detik, menulis dialog, dan mengakhiri episode.

Jangan langsung menulis JSON. Isi dulu tabel rencana di bagian "Rencana", baru tulis naskahnya.

## Ukuran yang harus dicapai

| Hal | Sasaran |
|---|---|
| Lama | 62-75 detik. Perkiraan 50 detik atau kurang **ditolak**, dan rekaman asli biasanya sedikit lebih pendek dari perkiraan |
| Baris dialog | 13-15 (boleh 11-16) |
| Panjang satu baris | 25-50 huruf, paling banyak 90 |
| Shot tanpa dialog | 3-4, masing-masing 1.5-2 detik |
| Masalah | **satu** |
| Adegan | 2-5, di 1-3 tempat. Cerita yang tenang boleh 1 |

Lama satu baris = jumlah huruf dibagi 14, ditambah 0.65 detik. Jadi 15 baris berisi 42 huruf dan 4 shot tanpa dialog kira-kira 63 detik.

## Peristiwa: harus ada yang TERJADI

Setiap episode, juga edukasi, berisi satu kejadian yang bisa dilihat walau suaranya dimatikan:

1. Seseorang **ingin** sesuatu.
2. Ia **melakukan** sesuatu untuk itu: mengambil, pergi, mengejar, menyembunyikan, membuka.
3. Usahanya gagal, atau ia **membayar akibatnya**.
4. Sesudah itu ada yang **berbeda**: tempatnya, orangnya, atau yang ia ketahui.

| Salah: ceramah | Benar: kejadian |
|---|---|
| Bimo dan Nenek berdiri di ruang tamu selama satu menit | Bimo mengambil kue saat Nenek pergi, lalu bersembunyi |
| "Nek, kuman itu apa?" "Kuman itu makhluk kecil, Nak." | "Tangan kotor sedikit doang, kok." Malamnya ia memegangi perut |
| Faktanya diucapkan dalam lima baris penjelasan | Faktanya **satu** kalimat, sesudah akibatnya: "Itu kuman dari bola yang tadi, Nak." |
| Tidak ada yang rugi | Bimo sakit perut, dan besok ada lomba makan kue |

Periksa dirimu: bila semua baris hanya bertanya dan menjawab, itu ceramah. Ulangi dari nomor 1.

**Benda dan langkah kaki bukan peristiwa.** Keduanya hanya berarti bila mengubah sesuatu:

- **Salah:** Bimo memegang dompet sambil bertanya tentang kuman. Tanpa dompet itu, ceritanya sama.
- **Benar:** Nenek menemukan dompet Bimo di balik sofa. Sekarang Nenek tahu siapa yang bersembunyi di sana.

**Cerita tenang di satu tempat juga boleh**, asal di akhir ada yang tidak bisa kembali seperti semula. Contoh: Nenek menunggu telepon Bapak. Bimo akhirnya mengaku bahwa Bapak sudah tidak bekerja. Tidak ada yang berpindah tempat, tetapi Nenek sekarang tahu.

## Rencana: isi tabel ini sebelum menulis JSON

Episode 2 dan seterusnya: panggil `ingat_cerita` dengan isi `{}` lebih dulu. Lalu tulis satu kalimat, "[Tokoh] ingin [sesuatu], tetapi [penghalang]", dan tulis baris **terakhir** lebih dulu.

Contoh rencana edukasi tentang mencuci tangan:

| Baris | Detik | Yang terjadi di layar | Siapa, emosi | `kamera` |
|---|---|---|---|---|
| 1 | 0-3 | Malam. Bimo gemetar di sofa, sakit perut | Bimo, `scared` | `sangat-dekat` |
| 2-4 | 3-15 | Siangnya: Bimo pulang main bola dan minta kue. Nenek melarang, lalu pergi ke balik pintu | Nenek, `confident`; Bimo, `excited` | `lebar`, `dekat`, `berdua` |
| 5-7 | 15-27 | Bimo berlari ke balik sofa dan makan diam-diam. Raka datang dan memergoki | Bimo, `mischievous`; Raka, `sarcastic` | `rendah`, `berdua` |
| tanpa dialog | 27-29 | Bimo mengintip, pipinya masih penuh | tidak ada | `dekat` |
| 8-11 | 29-44 | Malam lagi: perutnya makin sakit, ia berbohong kepada Nenek | Bimo, `nervous`; Nenek, `sarcastic` | `dekat`, `berdua` |
| tanpa dialog | 44-46 | Bimo menunduk, tidak berani menatap | tidak ada | `rendah` |
| 12-14 | 46-57 | Ia mengaku. Nenek menunjuk tanah di kukunya: **satu** kalimat fakta | Bimo, `embarrassed`; Nenek, `confident` | `lebar`, `dekat` |
| 15 | 57-61 | Raka masuk, perutnya sakit juga | Raka, `scared` | `berdua` |
| tanpa dialog | 61-63 | Nenek kaget: siapa lagi yang ikut makan? | tidak ada | `lebar` |

Benda yang tidak ada di `daftar_pustaka`, seperti kue di contoh ini, cukup disebut dalam dialog. Yang terlihat adalah perbuatannya.

Periksa tabelnya: minimal 4 emosi, 4 jenis kamera, 1 perbuatan beserta akibatnya, dan jumlah detik 62 atau lebih. Sudah benar? Tulis dialognya, lalu naskahnya.

## Pancingan: 3 detik pertama

Mulai **di tengah masalah**. Pancingan boleh panik, boleh juga tenang tetapi aneh.

| Jenis pancingan | Contoh kalimat pertama |
|---|---|
| Ancaman | "Aku tahu... kamu yang memakannya!" |
| Larangan aneh | "Kalau hujan turun, jangan buka pintu." |
| Kehilangan | "Sepeda gue tadi di sini, Rak!" |
| Angka yang menyakitkan | "Tiga tahun di kota. Sisa uangnya cukup untuk satu gorengan." |
| Pertanyaan yang mengganggu | "Kenapa cuma perut gue yang sakit?" |

**Salah:** "Halo, Raka! Apa kabar?" / "Hari ini cuacanya cerah." / "Perkenalkan, nama saya Bimo."

## Tabel detik menurut genre

| Detik | Lucu | Horor | Kisah hidup | Edukasi |
|---|---|---|---|---|
| 0-4 | Masalah sudah terjadi | Satu hal yang tidak cocok | Benda atau angka yang menunjukkan kehilangan | Akibat yang aneh atau menyakitkan |
| 4-15 | Reaksi teman, satu petunjuk yang terdengar biasa | Tokoh mencari alasan yang masuk akal | Yang diinginkan dan yang ditakuti | Tokoh melanggar atau menebak salah |
| 15-30 | Rencana yang membuat keadaan lebih parah | Bukti bahwa alasan itu salah, dengan gambar | Kenangan yang menjelaskan mengapa ini penting | Tebakan itu dijalankan, gagal di layar |
| 30-45 | Makin parah tiga tingkat | Hening 2 detik, lalu tokoh menguji | Bertemu kenyataan, jeda, kabar buruk | Ia menanggung akibatnya |
| 45-58 | Berbalik: petunjuk tadi jawabannya | Yang dipercaya ternyata salah | Satu perbuatan kecil yang penuh kasih | Faktanya, satu kalimat, dengan benda sehari-hari |
| 58-65 | Lelucon awal kembali, lalu pertanyaan | Berhenti tepat sebelum terungkap | Pertanyaan yang belum terjawab | Akibat baru yang membuka pertanyaan |

Yang sering salah:

- Lucu: leluconnya diterangkan, atau tidak ada jeda sebelumnya. Harus ada satu tokoh yang datar.
- Horor: hantunya muncul di awal, atau tokoh berteriak terus. Bisikan lebih menakutkan. Tokoh yang jahat tidak membantu membuka kedoknya sendiri.
- Kisah hidup: terlalu banyak musibah. Cukup satu. Nama, tempat, dan kantor orang sungguhan harus sudah disamarkan.
- Edukasi: lebih dari satu pelajaran, atau fakta yang tidak yakin benar. Tanyakan sumbernya ke pemilik. Fakta keselamatan harus selesai di episode ini.

## Perlihatkan, jangan terangkan

| Salah | Benar |
|---|---|
| "Bimo adalah orang yang ceroboh." | Bimo mencari dompet yang sedang ia pegang |
| "Aku takut sekali." | "Lu... dengar itu juga, kan?" |
| "Mereka sudah lama bersahabat." | "Mangga Pak RT! Lu nangis tiga hari!" |

Narator paling banyak 3 baris, hanya untuk hal yang tidak bisa diperlihatkan, misalnya "Tiga tahun kemudian".

## Membuat penonton terharu

1. Pilih satu **pengorbanan kecil yang nyata**: Nenek menjual kalungnya, Bapak berjalan kaki supaya uangnya cukup.
2. Tokoh **tidak mengatakannya**. Penonton yang menyadarinya sendiri.
3. Ganti kalimat perasaan dengan perbuatan: menunduk, menyodorkan piring, memeluk.
4. Sesudahnya, diam 2 detik tanpa dialog.

**Salah:** "Nenek sangat menyayangimu, Nak. Nenek sedih sekali."

**Benar:** "Makan dulu, Nak. Uang sekolahmu jangan sampai telat, ya." Penonton tahu Nenek sendiri belum makan.

## Dialog yang terdengar seperti orang

1. Satu baris satu pikiran. Orang mengelak, menyindir, atau balik bertanya; jarang menjawab lurus.
2. Hindari kata tulisan: "adalah", "merupakan", "tersebut", "namun", "mengapa". Pakai "kok", "sih", "dong", "kan", "lho", "nggak".
3. Bila `daftar_pustaka` memberi `gaya_bicara` dan `contoh_dialog` untuk tokoh itu, tirulah caranya bicara.

Siapa bicara bagaimana kepada siapa:

| Yang bicara | Kepada | Menyebut diri | Memanggil | Contoh |
|---|---|---|---|---|
| Anak, remaja | teman sebaya | gue | lu, nama | "Gue nggak ngapa-ngapain, sumpah!" |
| Anak, cucu | orang yang lebih tua | aku, saya, atau nama sendiri | Nek, Pak, Bu | "Aku cuma pinjam, Nek." |
| Orang tua | anak, cucu | Nenek, Bapak, Ibu | kamu, Nak | "Minum dulu tehnya, Nak." |
| Orang dewasa | orang dewasa | saya | Pak, Bu, Mas | "Saya tidak lihat siapa-siapa, Pak." |
| Orang Betawi | siapa saja | aye atau gue | lu, ente | "Aye kagak liat, sumpah dah." |

- **Salah:** "Nek, boleh gue makan sekarang?" **Benar:** "Nek, boleh aku makan sekarang?"
- Satu pasangan tokoh memakai satu cara dari awal sampai akhir. "rumahku" dan "suara lu" tidak keluar dari mulut yang sama.
- Logat Jawa ("lho", "toh"), Sunda ("atuh", "mah"), Betawi, atau Bali: cukup satu atau dua kata per baris, jangan menjadi ejekan.
- Pemilik mengganti nama tokoh? Pakai nama baru di **semua** dialog, `tekanan`, judul, dan `akhir.teks`, juga panggilan pendeknya. Bimo menjadi Arga: "Ga", bukan "Bim".

## Akhir yang menggantung

Pemilik berkata "menggantung"? Pilih salah satu dari empat ini, dan pakai jenis yang **berbeda** dari episode sebelumnya.

| Jenis | Kapan dipakai | Contoh baris terakhir |
|---|---|---|
| `terpotong` | Tepat sebelum terungkap | "Yang duduk di sebelahmu... bukan Raka." |
| `rahasia` | Fakta baru mengubah arti cerita | "Itu bukan tulisan Nenek. Itu tulisan Bapakmu." |
| `pilihan` | Dua hal yang sama-sama berat | "Obatnya cukup untuk satu orang. Siapa duluan?" |
| `pertanyaan` | Satu hal yang harus dicari jawabannya | "Terus... sekarang Nenek tinggal di mana?" |
| `tuntas` | **Hanya** episode terakhir | Semua pertanyaan sudah dijawab |

Setelah baris terakhir, beri shot reaksi tanpa dialog 1.5-2 detik.

**Salah:** "Akhirnya ketemu. Ayo pulang." Selesai, jadi tidak ada alasan menonton lagi.

**Salah:** "Apa yang akan terjadi selanjutnya?" Pertanyaan kosong. Sebut nama, benda, atau tempatnya.

**Salah:** "Ternyata cuma mimpi." Semua kejadian menjadi tidak berarti.

Episode 2 dan seterusnya menjawab pertanyaan episode sebelumnya dalam **30 detik pertama**, lalu membuka pertanyaan baru.

## Daftar periksa

- [ ] Ada satu kejadian yang terlihat: ingin, berbuat, menanggung akibat.
- [ ] Ada yang berbeda di akhir dibanding di awal, dan aku bisa menyebutnya dalam satu kalimat.
- [ ] Tabel rencana berjumlah 62 detik atau lebih, dengan 4 emosi dan 4 jenis kamera.
- [ ] Kalimat pertama berisi masalah, tanpa sapaan.
- [ ] Tidak ada gue atau lu kepada orang yang lebih tua.
- [ ] Nama yang dipakai adalah nama di cerita ini.
- [ ] Tokoh, tempat, dan benda ada di `daftar_pustaka`.
- [ ] Baris terakhir meninggalkan pertanyaan yang tertentu.

Berikutnya: baca satu contoh yang genrenya sama (panduan `contoh-lucu`, `contoh-horor`, atau `contoh-kisah`; edukasi: `contoh-lucu`, dengan tabel rencana di atas), lalu panduan `sutradara`.
