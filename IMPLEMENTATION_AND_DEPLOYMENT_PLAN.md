# IMPLEMENTATION AND DEPLOYMENT PLAN

## SISTEM DIGITALISASI PRAKTIK MANDIRI BIDAN

| Atribut | Keterangan |
| :--- | :--- |
| **Nama Sistem** | Sistem Digitalisasi Praktik Mandiri Bidan (`PMB Ria Indrasti J., S.Keb`) |
| **Mata Kuliah** | Rekayasa Sistem Informasi |
| **Kelompok** | Kelompok 1 (Tanpa Ampun) — Sains Data B |
| **Anggota (NIM)** | Muhammad Ghazy Hikmatiar (L0225006)<br>Muhammad Naufal Hafizh Fauzia Putra (L0225040)<br>Muhammad Dzikri Reyfandy (L0225056)<br>Rasya Pradipta Effendi (L0225058) |
| **Dosen Pengampu** | Bambang Widoyono, S.T., M.T.I. |
| **Domain Produksi** | `https://bidanriaindrasti.web.id` |
| **Versi Dokumen** | 1.1 (Revisi Produksi VPS Sumopod Ubuntu 24.04 LTS) |
| **Tanggal** | 07 Desember 2026 |

---

# 1. PENDAHULUAN

## 1.1 Tujuan Dokumen

Dokumen ini menjelaskan prosedur implementasi dan deployment **Sistem Digitalisasi Praktik Mandiri Bidan** pada dua lingkungan, yaitu lingkungan pengembangan lokal (*local development*) dan lingkungan produksi (*production server*).

Dokumen ini disusun sebagai panduan resmi bagi anggota tim pengembang, administrator sistem, dan pihak penguji dalam melakukan instalasi perangkat lunak, konfigurasi basis data, menjalankan *frontend* dan *backend*, serta memublikasikan aplikasi melalui domain `https://bidanriaindrasti.web.id` pada VPS Sumopod agar dapat diakses dengan aman oleh pengguna melalui jaringan internet.

Sistem Digitalisasi Praktik Mandiri Bidan merupakan aplikasi berbasis web yang dirancang untuk mendukung kegiatan operasional **Praktik Mandiri Bidan (PMB) Ria Indrasti J., S.Keb**. Sistem mencakup pengelolaan pendaftaran pasien, reservasi *online* anti-duplikasi, antrean, pemeriksaan klinis (SOAP), rekam medis elektronik (RME), peringatan keselamatan pasien (*red-flag*), pemisahan peresepan dan penyerahan obat FEFO, penagihan dan pembayaran kasir, inventaris obat, pengelolaan harga, laporan operasional, notifikasi email otomatis, serta audit log.

## 1.2 Ruang Lingkup

Sistem Digitalisasi Praktik Mandiri Bidan merupakan aplikasi berbasis web (*Single Page Application* dan REST API) yang dirancang untuk mendukung pengelolaan kegiatan operasional Praktik Mandiri Bidan Ria Indrasti J., S.Keb.

Sistem mencakup beberapa fungsi utama, yaitu autentikasi dan otorisasi pengguna berbasis RBAC (6 profil peran), pengelolaan halaman publik, reservasi kunjungan *online*, pendaftaran pasien secara langsung (*walk-in*), pengelolaan antrean dan kuota sesi, rekam medis elektronik, peringatan keselamatan pasien (*red-flag*), peresepan terpisah dan penyerahan obat FEFO, penagihan dan pembayaran kasir, pengelolaan inventaris obat dan mutasi stok, pengelolaan harga, laporan operasional, notifikasi email H-1 dan laporan mingguan HTML, serta *audit log* berbasis *trigger*.

Dokumen ini membahas proses pemasangan perangkat lunak, persiapan basis data SQL Server (`MiniWorldRS`), konfigurasi *frontend* dan *backend* pada lingkungan lokal, serta proses *deployment* sistem ke server produksi **VPS Sumopod (Region Jakarta)** menggunakan **Ubuntu Server 24.04 LTS (64-bit)**, **Nginx**, **Certbot (HTTPS TLS 1.3)**, **Docker (SQL Server)**, dan **PM2**.

## 1.3 Gambaran Arsitektur Sistem

Sistem Digitalisasi Praktik Mandiri Bidan terdiri atas empat komponen utama, yaitu *frontend*, *backend*, *database*, dan *web server / reverse proxy*:

1. **Frontend:** Dibangun menggunakan **React 18.3.1** dengan TypeScript dan **Vite** (`apps/fe-bidan`) sebagai *build tool*. Aplikasi berbentuk *Single Page Application* (SPA) dan hasil *build* berupa berkas statis (`dist/`) yang dilayani langsung oleh **Nginx**.
2. **Backend:** Dibangun menggunakan **Express.js 5.3.0** + TypeScript di atas **Node.js 22 LTS** (`apps/backend`). Backend menyediakan **139 endpoint bisnis** REST API dengan prefix `/api/v1/` (serta endpoint pemeriksaan kesehatan `/health`) yang berjalan pada port internal **`3000`** dan dikelola oleh **PM2**.
3. **Database:** Menggunakan **Microsoft SQL Server 2022/2025** (`MiniWorldRS` — 97 tabel, 18 *view*, 5 *function*, 9 *stored procedure*, 28 *trigger audit*, dan 13 *index*) yang dijalankan pada Ubuntu Server 24.04 LTS melalui **Docker Container** (`127.0.0.1:1433`) untuk menyimpan data pengguna, pasien, reservasi, kunjungan, RME, resep, inventaris FEFO, tagihan, pembayaran, notifikasi, dan audit log.
4. **Web Server & Keamanan:** Pada lingkungan produksi, **Nginx 1.24** berfungsi sebagai *web server* untuk berkas statis *frontend* sekaligus *reverse proxy* yang meneruskan permintaan `/api/` ke `http://127.0.0.1:3000`. Seluruh trafik eksternal menggunakan HTTPS TLS 1.3 pada domain `bidanriaindrasti.web.id` dengan sertifikat Let's Encrypt (**Certbot**). *Database* dan *backend* hanya terikat pada antarmuka lokal (`127.0.0.1`) dan tidak diekspos ke internet publik oleh **UFW Firewall**.

![Gambar 1. Arsitektur Sistem Digitalisasi Praktik Mandiri Bidan](docs/images/arsitektur-sistem.png)

*Gambar 1. Arsitektur Sistem Digitalisasi Praktik Mandiri Bidan (`bidanriaindrasti.web.id`)*

## 1.4 Ringkasan Estimasi Waktu

Estimasi waktu implementasi dan *deployment* dihitung berdasarkan tahapan persiapan perangkat pengembang, konfigurasi *database*, menjalankan aplikasi secara lokal, persiapan server VPS Sumopod, *deployment* *backend* dan *frontend*, serta verifikasi sistem.

Estimasi berikut merupakan perkiraan waktu kerja efektif. Waktu dapat berubah bergantung pada kondisi perangkat, koneksi internet, propagasi DNS domain `bidanriaindrasti.web.id`, dan ketersediaan akses server.

*Tabel 1. Ringkasan estimasi waktu per tahap*

| No | Tahap | Lingkungan | Estimasi (menit) | Setara |
| :---: | :--- | :--- | :---: | :--- |
| 1 | Persiapan tools | Lokal | 55 | 55 menit |
| 2 | Database lokal | Lokal | 25 | 25 menit |
| 3 | Backend lokal | Lokal | 15 | 15 menit |
| 4 | Frontend lokal | Lokal | 15 | 15 menit |
| 5 | Uji lokal | Lokal | 20 | 20 menit |
| 6 | Build workspace | Server / Lokal | 10 | 10 menit |
| 7 | Persiapan server VPS Sumopod | Server | 40 | 40 menit |
| 8 | Database server (Docker SQL Server) | Server | 25 | 25 menit |
| 9 | Deploy backend (PM2) | Server | 40 | 40 menit |
| 10 | Deploy frontend, Nginx & HTTPS (`bidanriaindrasti.web.id`) | Server | 35 | 35 menit |
| 11 | Uji di server | Server | 30 | 30 menit |
| | **Total lingkungan lokal (tahap 1 sampai 5)** | | **130** | **2 jam 10 menit** |
| | **Total lingkungan server (tahap 6 sampai 11)** | | **180** | **3 jam** |
| | **Total keseluruhan** | | **310** | **5 jam 10 menit** |

---

# 2. SOFTWARE, HARDWARE, DAN TOOLS

## 2.1 Software

*Tabel 2. Daftar software*

| No | Software | Versi | Fungsi | Lingkungan |
| :---: | :--- | :--- | :--- | :--- |
| 1 | Ubuntu Server | 24.04 LTS (64-bit) | Sistem operasi server VPS Sumopod (Region Jakarta) | Server |
| 2 | Windows | 11 (64-bit) | Sistem operasi komputer pengembang | Lokal |
| 3 | Node.js dan npm | Node.js 22 LTS (min. 20+), npm 10+ | Menjalankan runtime backend Express, Vite, dan skrip workspace | Keduanya |
| 4 | TypeScript & `tsx` | TypeScript 5.x | Kompilasi backend (`tsc`) ke `dist/` dan mode dev `tsx watch` | Lokal (build) |
| 5 | Express.js & `mssql` | Express 5.3.0, `mssql` 12.7.15 | Framework REST API (`/api/v1/*`) dan driver koneksi SQL Server | Keduanya |
| 6 | React & Vite | React 18.3.1, Vite 5.x/6.x | Framework UI SPA (`apps/fe-bidan`) dan *bundler* berkas statis | Lokal (build) |
| 7 | PM2 | 5.4.x / terbaru | *Process manager* backend Node.js agar berjalan persisten | Server |
| 8 | Microsoft SQL Server | 2022 / 2025 | Basis data relasional `MiniWorldRS` | Keduanya |
| 9 | Docker Engine | Terbaru (Ubuntu 24.04) | Menjalankan container SQL Server di Ubuntu 24.04 LTS secara stabil | Server |
| 10 | Nginx | 1.24 (paket Ubuntu 24.04) | Web server statis SPA *frontend* dan *reverse proxy* `/api/` | Server |
| 11 | Certbot (`python3-certbot-nginx`) | Paket Ubuntu 24.04 | Penerbitan dan pembaruan otomatis sertifikat HTTPS Let's Encrypt | Server |
| 12 | UFW | Bawaan Ubuntu 24.04 | Firewall pembatas port publik (hanya 22, 80, 443) | Server |
| 13 | OpenSSH | Bawaan sistem | Akses SSH jarak jauh dan transfer berkas (`scp`/`rsync`) | Keduanya |

## 2.2 Hardware

*Tabel 3. Daftar hardware*

| No | Perangkat | Spesifikasi | Peran |
| :---: | :--- | :--- | :--- |
| 1 | Komputer / Laptop Pengembang | Intel Core i5 / Ryzen 5 (4+ core), RAM 8 GB (rekomendasi 16 GB), SSD 256 GB, Windows 11 | Pengembangan, pengujian Jest (`1.255` tests), dan kompilasi *build* |
| 2 | Server Virtual (VPS Sumopod — `bidanriaindrasi`) | **2 vCPU, RAM 4 GB, SSD Storage 60 GB, Bandwidth 1.54 TB (30 Mbps)**, Ubuntu Server 24.04 LTS 64-bit, Region Jakarta | Menjalankan Nginx, backend Express (PM2), dan SQL Server (`MiniWorldRS`) |
| 3 | Perangkat Uji Pengguna | Laptop (≥1366×768) dan Smartphone (≥360px) dengan browser modern | Menguji akses portal publik dan portal internal melalui HTTPS |

## 2.3 Tools Pendukung

*Tabel 4. Daftar tools pendukung*

| No | Tools | Kegunaan |
| :---: | :--- | :--- |
| 1 | Visual Studio Code | Editor kode backend TypeScript, frontend React, dan skrip SQL |
| 2 | Git dan GitHub | Kontrol versi (*repository* `hixmatiar/project-bidan` branch `fe-bidan-ria`) |
| 3 | SQL Server Management Studio (SSMS) / `sqlcmd` | Menjalankan `00_reset_dan_buat_ulang.sql`, inspeksi tabel, dan backup `.bak` |
| 4 | Jest & Supertest / Postman | Pengujian otomatis API (`24` suites / `1.255` tests) dan uji endpoint manual |
| 5 | Windows Terminal (OpenSSH) | Akses SSH ke VPS Sumopod dan unggah berkas/konfigurasi |
| 6 | Cloudflare / DNS Registrar | Mengarahkan *A Record* domain `bidanriaindrasti.web.id` ke IP publik VPS Sumopod |

---

# 3. ALUR IMPLEMENTASI DAN DEPLOYMENT

## 3.1 Alur dan Tahapan

Implementasi Sistem Digitalisasi Praktik Mandiri Bidan dilakukan melalui sebelas tahapan terstruktur yang terbagi menjadi **lingkungan lokal** (Tahap 1–5) dan **lingkungan server produksi Sumopod** (Tahap 6–11).

Pada tahap lokal, pengembang menyiapkan Node.js 22 LTS, Git, dan SQL Server, mengambil *source code* dari GitHub, mengeksekusi skrip inisialisasi `00_reset_dan_buat_ulang.sql` untuk membentuk database `MiniWorldRS`, menjalankan *backend* pada port `3000` serta *frontend* Vite pada port `5173`, lalu memverifikasi seluruh fungsionalitas dan *automated tests* Jest.

Setelah lolos verifikasi lokal, dilakukan *build* produksi (`npm run build:all`) dan persiapan VPS Sumopod Ubuntu 24.04 LTS (2 vCPU, 4 GB RAM, 60 GB SSD). Pada server, SQL Server dijalankan menggunakan Docker (terikat ke `127.0.0.1:1433`), *backend* dijalankan dengan PM2 pada `127.0.0.1:3000`, dan **Nginx** menyajikan berkas statis *frontend* sekaligus meneruskan `/api/` ke *backend* dengan sertifikat HTTPS dari **Certbot** untuk domain **`bidanriaindrasti.web.id`**.

![Gambar 2. Alur implementasi dan deployment Sistem Digitalisasi PMB](docs/images/alur-deployment.png)

*Gambar 2. Alur implementasi dan deployment Sistem Digitalisasi PMB*

*Tabel 5. Tahapan implementasi dan deployment*

| No | Tahap | Aktivitas | Hasil | Estimasi |
| :---: | :--- | :--- | :--- | :---: |
| 1 | Persiapan tools | Memasang Git, Node.js 22 LTS, SQL Server, dan VS Code di lokal | Semua perintah cek versi berhasil | 55 menit |
| 2 | Database lokal | Menjalankan `00_reset_dan_buat_ulang.sql` di SSMS | Database `MiniWorldRS` (97 tabel, 18 view, 9 SP, 28 trigger) terbentuk | 25 menit |
| 3 | Backend lokal | Mengatur `.env` dan menjalankan `npm run dev:backend` di port 3000 | Endpoint `/health` dan `/api/v1/*` merespons OK | 15 menit |
| 4 | Frontend lokal | Mengisi `.env.development` dan menjalankan Vite (`apps/fe-bidan`) di port 5173 | Halaman publik & login tampil di browser | 15 menit |
| 5 | Uji lokal | Menjalankan `npm test` (Jest) dan uji alur reservasi hingga kasir | Seluruh 24 suites / 1.255 tests & alur E2E lulus | 20 menit |
| 6 | Build | Menjalankan `npm run build:all` | Terbentuk `apps/backend/dist` dan `apps/fe-bidan/dist` | 10 menit |
| 7 | Persiapan server | Membuat user `ubuntu`, mengaktifkan UFW (22, 80, 443), memasang Node 22, PM2, Docker, Nginx | Server siap dan port aman | 40 menit |
| 8 | Database server | Menjalankan container SQL Server & mengimpor `00_reset_dan_buat_ulang.sql` | Database `MiniWorldRS` aktif di `127.0.0.1:1433` | 25 menit |
| 9 | Deploy backend | Menempatkan `apps/backend`, mengatur `.env` produksi, menjalankan PM2 (`ecosystem.config.cjs`) | Proses `pmb-backend` berstatus `online` di PM2 | 40 menit |
| 10 | Deploy frontend & HTTPS | Menyalin `apps/fe-bidan/dist`, mengatur Nginx, DNS `bidanriaindrasti.web.id`, dan Certbot | Situs aktif melalui `https://bidanriaindrasti.web.id` | 35 menit |
| 11 | Uji di server | Menjalankan daftar periksa Bab 7 termasuk uji *reboot* | Seluruh 8 butir verifikasi lulus | 30 menit |

## 3.2 Rincian Estimasi Waktu per Tahap

*Tabel 6. Rincian estimasi waktu per tahap*

| Tahap | Kegiatan | Bagian Dokumen | Estimasi (menit) |
| :---: | :--- | :---: | :---: |
| 1 | Memasang software yang belum terpasang (Git, Node.js, SQL Server) | 5.1 | 45 |
| 1 | Memeriksa versi seluruh software | 5.1 | 5 |
| 1 | Mengambil source code dari repositori GitHub | 5.2 | 5 |
| | **Subtotal tahap 1: Persiapan tools** | | **55** |
| 2 | Menyiapkan instance SQL Server & akun akses | 5.3 | 10 |
| 2 | Mengeksekusi `00_reset_dan_buat_ulang.sql` (`MiniWorldRS`) | 5.3 | 15 |
| | **Subtotal tahap 2: Database lokal** | | **25** |
| 3 | Mengisi `apps/backend/.env` dan mengatur CORS | 5.4 | 10 |
| 3 | Menjalankan backend & memeriksa endpoint `/health` | 5.4 | 5 |
| | **Subtotal tahap 3: Backend lokal** | | **15** |
| 4 | Memasang dependensi workspace (`npm install`) | 5.5 | 10 |
| 4 | Mengisi `.env.development` dan menjalankan Vite | 5.5 | 5 |
| | **Subtotal tahap 4: Frontend lokal** | | **15** |
| 5 | Menjalankan `npm test` dan 8 skenario uji fungsional di lokal | 5.6 | 20 |
| | **Subtotal tahap 5: Uji lokal** | | **20** |
| 6 | Membuat build backend (`npm run build:backend`) | 6.5 | 5 |
| 6 | Membuat build frontend (`npm run build:fe-bidan`) | 6.6 | 5 |
| | **Subtotal tahap 6: Build** | | **10** |
| 7 | Membuat user `ubuntu`, swap 2 GB, dan memperbarui paket Ubuntu 24.04 | 6.1 | 15 |
| 7 | Memasang Node.js 22 LTS, PM2, Docker, dan Nginx | 6.2 | 20 |
| 7 | Mengatur firewall UFW (port 22, 80, 443) | 6.3 | 5 |
| | **Subtotal tahap 7: Persiapan server** | | **40** |
| 8 | Menjalankan container SQL Server 2022/2025 di server | 6.4 | 10 |
| 8 | Mengunggah & menjalankan `00_reset_dan_buat_ulang.sql` | 6.4 | 10 |
| 8 | Memverifikasi jumlah tabel/SP/view pada `MiniWorldRS` | 6.4 | 5 |
| | **Subtotal tahap 8: Database server** | | **25** |
| 9 | Menyiapkan folder `/var/www/bidanriaindrasti/api` & mengunggah build | 6.5 | 10 |
| 9 | Mengisi `.env` produksi (`ALLOWED_ORIGINS=https://bidanriaindrasti.web.id`) | 6.5 | 10 |
| 9 | Menjalankan PM2 & mengaktifkan `pm2 startup` | 6.5 | 15 |
| 9 | Memeriksa status PM2 dan `curl http://127.0.0.1:3000/health` | 6.5 | 5 |
| | **Subtotal tahap 9: Deploy backend** | | **40** |
| 10 | Mengunggah `apps/fe-bidan/dist` ke `/var/www/bidanriaindrasti/web` | 6.6 | 5 |
| 10 | Mengatur virtual host Nginx untuk `bidanriaindrasti.web.id` | 6.6 | 15 |
| 10 | Mengarahkan *A Record* DNS `bidanriaindrasti.web.id` ke IP VPS Sumopod | 6.7 | 5 |
| 10 | Memasang sertifikat HTTPS dengan Certbot | 6.7 | 10 |
| | **Subtotal tahap 10: Deploy frontend dan HTTPS** | | **35** |
| 11 | Menjalankan delapan butir daftar periksa, termasuk uji *reboot* server | 7.1 | 30 |
| | **Subtotal tahap 11: Uji di server** | | **30** |
| | **Total keseluruhan (menit)** | | **310** |

---

# 4. MINIMUM REQUIREMENTS

## 4.1 Sisi Client (Pengguna)

*Tabel 7. Kebutuhan minimum client*

| Komponen | Minimum | Rekomendasi |
| :--- | :--- | :--- |
| Perangkat | Komputer, laptop, atau smartphone | Komputer atau laptop |
| Sistem operasi | Windows, macOS, Linux, Android, atau iOS yang masih menerima pembaruan keamanan | Versi terbaru |
| Prosesor | Dual-core 1,5 GHz | Dual-core 2,0 GHz+ |
| RAM | 2 GB | 4 GB atau lebih |
| Browser | Chrome, Edge, Firefox, atau Safari (2 versi terakhir), JavaScript & cookie aktif | Chrome atau Edge versi terbaru |
| Resolusi layar | 1366 × 768 (desktop), 360 × 640 (ponsel) | 1920 × 1080 |
| Koneksi internet | 1 Mbps | 5 Mbps atau lebih |

## 4.2 Sisi Server (VPS Sumopod — `bidanriaindrasi`)

*Tabel 8. Kebutuhan minimum server*

| Komponen | Minimum | Spesifikasi VPS Terbeli (Rekomendasi) |
| :--- | :--- | :--- |
| Sistem operasi | Ubuntu Server 24.04 LTS, 64-bit | **Ubuntu Server 24.04 LTS, 64-bit** |
| CPU | 2 vCPU (disarankan untuk SQL Server + Node.js) | **2 vCPU** |
| RAM | 4 GB (SQL Server membutuhkan min. 2 GB sendiri) | **4 GB RAM** (+ Swap 2 GB) |
| Penyimpanan | 40 GB SSD | **60 GB SSD** |
| Traffic / Jaringan | IP Publik, port 22 (SSH), 80 (HTTP), 443 (HTTPS) terbuka; port 3000 & 1433 tertutup dari publik | **1.54 TB (30 Mbps)**, Region Jakarta, domain `bidanriaindrasti.web.id` |
| Software wajib | Node.js 22 LTS, PM2, Docker (SQL Server), Nginx 1.24 | Ditambah **Certbot** untuk HTTPS TLS 1.3 & **UFW** |

## 4.3 Komputer Pengembang

*Tabel 9. Kebutuhan komputer pengembang*

| Komponen | Minimum | Rekomendasi |
| :--- | :--- | :--- |
| Sistem operasi | Windows 11, macOS, atau Linux 64-bit | Windows 11 (64-bit) |
| CPU dan RAM | 4 core, 8 GB | 6 core+, 16 GB |
| Penyimpanan | 10 GB ruang kosong | 20 GB ruang kosong (SSD) |
| Software | Node.js 22 LTS, npm 10+, SQL Server 2022/2025, Git | Ditambah SSMS, VS Code, dan Postman |

---

# 5. IMPLEMENTASI DAN MENJALANKAN SISTEM DI LOKAL

Seluruh perintah pada bab ini dijalankan di terminal komputer pengembang (PowerShell / Windows Terminal). Struktur *source code* monorepo pada repositori adalah sebagai berikut:

```text
project-bidan/
├── apps/
│   ├── backend/          # REST API Express 5 + TypeScript + Jest tests
│   │   ├── database/     # Skrip all-in-one 00_reset_dan_buat_ulang.sql
│   │   └── src/          # routes, controllers, services, repositories, jobs
│   ├── fe-bidan/         # Frontend SPA PMB (React 18 + Vite)
│   └── fe-rs/            # Frontend SPA RS (pendamping monorepo)
├── ecosystem.config.cjs  # Konfigurasi PM2 produksi
└── package.json          # npm workspaces & skrip build/test
```

## 5.1 Pemeriksaan Prasyarat

**Estimasi waktu:** 55 menit (rincian pada Tabel 6).

Pastikan seluruh perangkat lunak prasyarat telah terpasang sesuai Tabel 2:

```bash
git --version
node --version
npm --version
```

**Hasil yang diharapkan:** `git` terpasang, Node.js versi `v20.x` / `v22.x`, dan npm versi `10.x`.

## 5.2 Mengambil Source Code

**Estimasi waktu:** 5 menit (rincian pada Tabel 6).

```bash
git clone -b fe-bidan-ria https://github.com/hixmatiar/project-bidan.git
cd project-bidan
npm install
```

**Hasil yang diharapkan:** Seluruh dependensi workspace (`apps/backend` dan `apps/fe-bidan`) terpasang tanpa galat.

## 5.3 Menyiapkan Database

**Estimasi waktu:** 25 menit (rincian pada Tabel 6).

Buka **SQL Server Management Studio (SSMS)** dan sambungkan ke instance SQL Server lokal (`localhost`). Buka berkas:

```text
database/00_reset_dan_buat_ulang.sql
```

Jalankan (**Execute / F5**) satu kali (tanpa SQLCMD mode). Skrip tersebut secara otomatis:
1. Menghapus database lama jika ada dan membuat ulang **`MiniWorldRS`**.
2. Membentuk **97 tabel**, **18 view**, **5 function**, **9 stored procedure**, **28 trigger audit**, **13 index**, serta data awal (*seed* akun, layanan, obat, dan jadwal praktik).

**Hasil yang diharapkan:** Pesan *Query executed successfully* dan database `MiniWorldRS` muncul di Object Explorer SSMS.

## 5.4 Konfigurasi dan Menjalankan Backend

**Estimasi waktu:** 15 menit (rincian pada Tabel 6).

Salin berkas contoh konfigurasi lingkungan pada `apps/backend/.env.example` menjadi `apps/backend/.env`, lalu sesuaikan nilainya (jangan pernah men-commit `.env` ke Git):

```env
PORT=3000
NODE_ENV=development
DB_SERVER=localhost
DB_PORT=1433
DB_NAME=MiniWorldRS
DB_USER=sa
DB_PASSWORD=isi_password_sql_lokal
DB_ENCRYPT=false
JWT_SECRET=ganti-dengan-secret-acak-minimal-32-karakter
JWT_EXPIRES_IN=30m
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=300
AUTH_RATE_LIMIT_MAX=20
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=isi_user_smtp_brevo
SMTP_PASS=isi_smtp_key_brevo
SENDER_EMAIL=nama@domain-terverifikasi.id
```

Jalankan *backend* dalam mode pengembangan:

```bash
npm run dev:backend
```

**Hasil yang diharapkan:** Terminal menampilkan server API aktif di `http://localhost:3000` dan cron jobs (`Asia/Jakarta`) aktif. Memeriksa `http://localhost:3000/health` menghasilkan respons `{"status":"ok"}` / status sehat.

## 5.5 Konfigurasi dan Menjalankan Frontend

**Estimasi waktu:** 15 menit (rincian pada Tabel 6).

Buka terminal baru, atur berkas `apps/fe-bidan/.env.development`:

```env
VITE_API_URL=http://localhost:3000/api/v1
```

Jalankan server pengembangan Vite:

```bash
npm --workspace apps/fe-bidan run dev
```

**Hasil yang diharapkan:** Terminal menampilkan `Local: http://localhost:5173/` dan halaman publik PMB Ria Indrasti J., S.Keb tampil saat dibuka di browser.

## 5.6 Verifikasi di Lokal

**Estimasi waktu:** 20 menit (rincian pada Tabel 6).

Jalankan pengujian otomatis unit & integrasi:

```bash
npm test
```

Pastikan seluruh **24 test suites (1.255 tests)** lulus, kemudian verifikasi skenario end-to-end berikut:

*Tabel 10. Skenario uji di lokal*

| No | Skenario | Langkah | Hasil yang Diharapkan |
| :---: | :--- | :--- | :--- |
| 1 | Backend aktif | Buka `http://localhost:3000/health` | Respons status `200 OK` |
| 2 | Frontend aktif | Buka `http://localhost:5173` | Halaman publik PMB tampil normal |
| 3 | Autentikasi | Login dengan akun Admin / Bidan / Superadmin | Masuk ke dashboard sesuai hak akses RBAC |
| 4 | Reservasi online | Lakukan reservasi dari halaman publik | Nomor antrean & estimasi jam terbit; duplikasi ditolak |
| 5 | Rekam medis & Red-Flag | Input pemeriksaan SOAP & resep oleh Bidan | Red-Flag alergi tampil; resep tersimpan meski stok PMB 0 |
| 6 | Penyerahan obat FEFO | Lakukan penyerahan item obat PMB vs apotek luar | Stok berkurang sesuai FEFO hanya untuk item PMB |
| 7 | Penagihan kasir | Proses pembayaran pada menu Kasir | Tagihan hanya menghitung jasa + obat PMB, status `LUNAS` |
| 8 | Audit log | Ubah data pasien/resep lalu cek menu Audit Log | Perubahan tercatat dengan identitas pengguna & waktu |

## 5.7 Masalah Umum di Lokal

*Tabel 11. Masalah umum dan penanganannya (lokal)*

| Gejala | Penyebab | Penanganan |
| :--- | :--- | :--- |
| `npm install` gagal | Koneksi terputus atau versi Node.js di bawah v20 | Pastikan internet stabil dan gunakan Node.js 20/22 LTS |
| Koneksi ke SQL Server gagal | Layanan `MSSQLSERVER` mati, TCP/IP port 1433 nonaktif, atau `DB_PASSWORD` salah | Aktifkan TCP/IP di SQL Server Configuration Manager dan cek `.env` |
| Port `3000` sudah digunakan | Aplikasi lain memakai port `3000` | Ubah `PORT` di `.env` atau hentikan proses yang memakai port `3000` |
| Frontend diblokir CORS (`403 ERR-AUTH-03`) | Origin frontend belum masuk `ALLOWED_ORIGINS` | Tambahkan `http://localhost:5173` ke `ALLOWED_ORIGINS` di `apps/backend/.env` |
| Email OTP/mingguan tidak terkirim | Kredensial SMTP Brevo belum diisi atau pengirim belum terverifikasi | Periksa `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, dan `SENDER_EMAIL` |

---

# 6. IMPLEMENTASI DAN MENJALANKAN SISTEM DI SERVER

*Deployment* produksi dilakukan pada **VPS Sumopod (Region Jakarta)** dengan sistem operasi **Ubuntu Server 24.04 LTS (64-bit)**, spesifikasi **2 vCPU, 4 GB RAM, 60 GB SSD**, dan domain **`bidanriaindrasti.web.id`**.

*Backend* Express dijalankan oleh **PM2** pada `127.0.0.1:3000`, *database* SQL Server berjalan melalui **Docker** pada `127.0.0.1:1433`, dan **Nginx** bertindak sebagai *web server* statis SPA sekaligus *reverse proxy* `/api/` dengan enkripsi **HTTPS TLS 1.3** dari **Certbot**.

## 6.1 Persiapan Akses dan Akun Server

**Estimasi waktu:** 15 menit (rincian pada Tabel 6).

Masuk ke VPS Sumopod melalui SSH (`ssh ubuntu@43.133.143.198`), perbarui paket sistem, buat user non-root `ubuntu`, dan tambahkan **Swap 2 GB** sebagai pengaman memori bagi SQL Server + Node.js:

```bash
apt update && apt upgrade -y
adduser deploy
usermod -aG sudo deploy

# Tambah swap 2 GB
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

**Hasil yang diharapkan:** User `ubuntu` dapat login via SSH dan `free -h` menampilkan RAM 4 GB + Swap 2 GB.

## 6.2 Instalasi Software di Server

**Estimasi waktu:** 20 menit (rincian pada Tabel 6).

Jalankan instalasi **Node.js 22 LTS**, **PM2**, **Docker Engine**, dan **Nginx**:

```bash
# Node.js 22 LTS & PM2
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs nginx git
sudo npm install -g pm2

# Docker Engine untuk SQL Server 2022/2025
sudo apt install -y docker.io docker-compose-v2
sudo systemctl enable --now docker
sudo usermod -aG docker deploy

# Verifikasi versi
node --version && npm --version && pm2 --version && nginx -v && docker --version
```

**Hasil yang diharapkan:** Seluruh layanan terpasang dan berstatus aktif.

## 6.3 Pengaturan Firewall

**Estimasi waktu:** 5 menit (rincian pada Tabel 6).

Aktifkan **UFW** agar hanya port SSH (`22`), HTTP (`80`), dan HTTPS (`443`) yang dapat diakses publik. Port `3000` (backend) dan `1433` (SQL Server) tetap tertutup dari internet:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

**Hasil yang diharapkan:** Status UFW aktif dengan daftar aturan hanya untuk `22/tcp`, `80/tcp`, dan `443/tcp`.

## 6.4 Database di Server

**Estimasi waktu:** 25 menit (rincian pada Tabel 6).

Jalankan SQL Server 2022 pada Docker yang hanya di-*bind* ke `127.0.0.1:1433` (tidak terbuka ke publik):

```bash
sudo mkdir -p /var/opt/mssql/data /var/opt/mssql/backup
docker run -d \
  --name pmb-sqlserver \
  --restart unless-stopped \
  -e "ACCEPT_EULA=Y" \
  -e "MSSQL_SA_PASSWORD=GantiPasswordKuatSQL2026!" \
  -e "MSSQL_PID=Express" \
  -p 127.0.0.1:1433:1433 \
  -v /var/opt/mssql/data:/var/opt/mssql/data \
  -v /var/opt/mssql/backup:/var/opt/mssql/backup \
  mcr.microsoft.com/mssql/server:2022-latest
```

Salin berkas `database/00_reset_dan_buat_ulang.sql` ke dalam container lalu eksekusi menggunakan `sqlcmd`:

```bash
docker cp /var/www/bidanriaindrasti/repo/database/00_reset_dan_buat_ulang.sql pmb-sqlserver:/tmp/init.sql
docker exec -it pmb-sqlserver /opt/mssql-tools18/bin/sqlcmd \
  -S localhost -U sa -P 'GantiPasswordKuatSQL2026!' -C -i /tmp/init.sql
```

**Hasil yang diharapkan:** Database `MiniWorldRS` terbentuk lengkap dengan 97 tabel, 18 view, 5 function, 9 stored procedure, dan 28 trigger audit.

## 6.5 Deployment Backend

**Estimasi waktu:** 40 menit (rincian pada Tabel 6).

**a. Clone repositori & kompilasi build:**

```bash
sudo mkdir -p /var/www/bidanriaindrasti/repo /var/www/bidanriaindrasti/web
sudo chown -R deploy:deploy /var/www/bidanriaindrasti

git clone -b fe-bidan-ria https://github.com/hixmatiar/project-bidan.git /var/www/bidanriaindrasti/repo
cd /var/www/bidanriaindrasti/repo
npm install
npm run build:backend
```

**b. Isi konfigurasi produksi (`apps/backend/.env`):**

```env
PORT=3000
NODE_ENV=production
DB_SERVER=127.0.0.1
DB_PORT=1433
DB_NAME=MiniWorldRS
DB_USER=sa
DB_PASSWORD=GantiPasswordKuatSQL2026!
DB_ENCRYPT=false
JWT_SECRET=isi-secret-produksi-minimal-64-karakter-acak
JWT_EXPIRES_IN=30m
ALLOWED_ORIGINS=https://bidanriaindrasti.web.id
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=300
AUTH_RATE_LIMIT_MAX=20
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=isi_user_smtp_brevo
SMTP_PASS=isi_smtp_key_brevo
SENDER_EMAIL=bidanriaindrasti@gmail.com
```

**c. Jalankan backend menggunakan PM2 & aktifkan autostart saat reboot:**

```bash
cd /var/www/bidanriaindrasti/repo
pm2 start ecosystem.config.cjs --env production
pm2 save
pm2 startup
curl http://127.0.0.1:3000/health
```

**Hasil yang diharapkan:** `pm2 status` menampilkan proses berstatus `online` dan `curl` mengembalikan status sehat (`200 OK`).

## 6.6 Deployment Frontend dan Web Server

**Estimasi waktu:** 25 menit (rincian pada Tabel 6).

**a. Build frontend SPA untuk domain produksi:**

```bash
cd /var/www/bidanriaindrasti/repo/apps/fe-bidan
cat << 'EOF' > .env.production
VITE_API_URL=https://bidanriaindrasti.web.id/api/v1
EOF

cd /var/www/bidanriaindrasti/repo
npm run build:fe-bidan
cp -r apps/fe-bidan/dist/* /var/www/bidanriaindrasti/web/
```

**b. Konfigurasi Nginx (`/etc/nginx/sites-available/bidanriaindrasti.web.id`):**

```nginx
server {
    listen 80;
    server_name bidanriaindrasti.web.id www.bidanriaindrasti.web.id;

    root /var/www/bidanriaindrasti/web;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /health {
        proxy_pass http://127.0.0.1:3000/health;
    }
}
```

Aktifkan konfigurasi dan muat ulang Nginx:

```bash
sudo ln -s /etc/nginx/sites-available/bidanriaindrasti.web.id /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

**Hasil yang diharapkan:** `nginx -t` menampilkan `syntax is ok` dan `test is successful`.

## 6.7 Pengaturan Domain dan HTTPS

**Estimasi waktu:** 10 menit (rincian pada Tabel 6).

Tambahkan **A Record** pada panel DNS domain `bidanriaindrasti.web.id` (untuk `@` dan `www`) yang mengarah ke alamat **IP Publik VPS Sumopod (`43.133.143.198`)**. Setelah propagasi DNS aktif, pasang sertifikat HTTPS Let's Encrypt:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d bidanriaindrasti.web.id -d www.bidanriaindrasti.web.id
sudo certbot renew --dry-run
```

**Hasil yang diharapkan:** Certbot otomatis menambahkan blok SSL port `443` (TLS 1.2/1.3) dan *redirect* HTTP→HTTPS. Mengakses `https://bidanriaindrasti.web.id` menampilkan ikon gembok aman di browser.

---

# 7. VERIFIKASI, PEMELIHARAAN, DAN PENANGANAN MASALAH

## 7.1 Verifikasi Setelah Deployment

**Estimasi waktu:** 30 menit (rincian pada Tabel 6).

*Tabel 12. Daftar periksa setelah deployment*

| No | Pemeriksaan | Cara Memeriksa | Hasil yang Diharapkan | Lulus |
| :---: | :--- | :--- | :--- | :---: |
| 1 | Service backend & DB | Jalankan `pm2 status` dan `docker ps` | Proses PM2 `online` & container `pmb-sqlserver` `Up` | [ ] |
| 2 | Backend di dalam server | `curl http://127.0.0.1:3000/health` | Respons `200 OK` | [ ] |
| 3 | API melalui Nginx HTTPS | Buka `https://bidanriaindrasti.web.id/health` | Respons `200 OK` via TLS | [ ] |
| 4 | Frontend & Sertifikat SSL | Buka `https://bidanriaindrasti.web.id` | Halaman publik tampil dengan ikon gembok HTTPS | [ ] |
| 5 | Routing React SPA | Buka `/app/dashboard` lalu tekan `F5` (reload) | Halaman tetap tampil normal, tidak 404 | [ ] |
| 6 | Fungsi bisnis utama | Login Admin/Bidan/Superadmin & uji reservasi → SOAP → kasir | Seluruh fitur berjalan sesuai hak akses RBAC | [ ] |
| 7 | Port internal tertutup | Akses `http://43.133.143.198:3000` & port `1433` dari luar | Koneksi ditolak / *timeout* oleh UFW | [ ] |
| 8 | Hidup otomatis pasca-reboot | Jalankan `sudo reboot`, tunggu 1 menit, akses situs | Nginx, PM2, Docker SQL Server aktif otomatis | [ ] |

## 7.2 Pembaruan Versi dan Rollback

Sebelum melakukan pembaruan versi aplikasi, lakukan *backup* basis data terlebih dahulu. Langkah pembaruan dari GitHub:

```bash
cd /var/www/bidanriaindrasti/repo
cp -r /var/www/bidanriaindrasti/web /var/www/bidanriaindrasti/web_backup
git pull origin fe-bidan-ria
npm install
npm run build:all
pm2 reload all
cp -r apps/fe-bidan/dist/* /var/www/bidanriaindrasti/web/
```

Jika versi baru bermasalah (*rollback*):

```bash
cd /var/www/bidanriaindrasti/repo
git checkout HEAD~1
npm run build:backend
pm2 reload all
rm -rf /var/www/bidanriaindrasti/web/*
cp -r /var/www/bidanriaindrasti/web_backup/* /var/www/bidanriaindrasti/web/
```

## 7.3 Backup Database

Buat salinan cadangan database `MiniWorldRS` dalam format `.bak` secara berkala (dapat dijadwalkan via `crontab` harian pukul `02.00 WIB`):

```bash
docker exec pmb-sqlserver /opt/mssql-tools18/bin/sqlcmd \
  -S localhost -U sa -P 'GantiPasswordKuatSQL2026!' -C \
  -Q "BACKUP DATABASE [MiniWorldRS] TO DISK = N'/var/opt/mssql/backup/MiniWorldRS_$(date +%Y%m%d).bak' WITH NOFORMAT, INIT, COMPRESSION"
```

Untuk memulihkan (*restore*) database dari berkas cadangan:

```bash
docker exec pmb-sqlserver /opt/mssql-tools18/bin/sqlcmd \
  -S localhost -U sa -P 'GantiPasswordKuatSQL2026!' -C \
  -Q "ALTER DATABASE [MiniWorldRS] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; RESTORE DATABASE [MiniWorldRS] FROM DISK = N'/var/opt/mssql/backup/MiniWorldRS_20261207.bak' WITH REPLACE; ALTER DATABASE [MiniWorldRS] SET MULTI_USER;"
```

Salin berkas `.bak` di `/var/opt/mssql/backup/` ke penyimpanan eksternal/komputer lokal secara berkala menggunakan `scp` untuk mitigasi kerusakan disk server.

## 7.4 Masalah Umum di Server

*Tabel 13. Masalah umum dan penanganannya (server)*

| Gejala | Penyebab | Penanganan |
| :--- | :--- | :--- |
| Backend tidak berjalan | Proses PM2 berhenti atau konfigurasi `.env` tidak valid | Periksa `pm2 status` dan `pm2 logs`, perbaiki `.env`, lalu `pm2 restart all` |
| Backend gagal terhubung ke SQL Server | Container `pmb-sqlserver` mati atau password salah | Cek `docker ps` dan `docker logs pmb-sqlserver`, pastikan port `127.0.0.1:1433` aktif |
| Nginx menampilkan HTTP 502 Bad Gateway | Backend PM2 tidak berjalan di port `3000` | Cek `pm2 status` dan pastikan `proxy_pass http://127.0.0.1:3000;` sesuai |
| Halaman frontend tidak tampil / kosong | Direktori `root` Nginx salah atau `dist/` belum disalin | Cek `/var/www/bidanriaindrasti/web/index.html` dan izin folder |
| Halaman internal 404 setelah *refresh* (`F5`) | Konfigurasi `try_files` Nginx belum diarahkan ke `/index.html` | Pastikan `try_files $uri $uri/ /index.html;` terpasang di blok `location /` |
| Browser menampilkan error HTTPS / SSL | Sertifikat Certbot belum terpasang atau DNS belum mengarah ke IP VPS | Pastikan *A Record* `bidanriaindrasti.web.id` benar, lalu jalankan ulang `certbot --nginx` |
| API merespons `403 ERR-AUTH-03` | `ALLOWED_ORIGINS` belum memuat `https://bidanriaindrasti.web.id` | Tambahkan `https://bidanriaindrasti.web.id` di `.env` lalu `pm2 restart all` |
| API merespons `401 Unauthorized` | Token JWT kedaluwarsa (>30 menit tidak aktif) atau tidak valid | Login ulang pada portal aplikasi |
| Email OTP / Laporan Mingguan gagal terkirim | Kredensial SMTP Brevo salah atau port keluar `587` terblokir | Periksa `SMTP_*` di `.env` dan log PM2 |
| Cron pengingat H-1 / Mingguan tidak jalan | `NODE_ENV` diset `test` atau proses backend berhenti | Pastikan `NODE_ENV=production` pada `.env` dan proses PM2 aktif |
| Disk server hampir penuh | Log PM2 atau berkas `.bak` menumpuk | Jalankan `pm2 flush` dan hapus backup lama di `/var/opt/mssql/backup/` |
| Build di VPS terasa lambat / kehabisan RAM | Lonjakan memori saat kompilasi bersamaan dengan SQL Server | Pastikan **Swap 2 GB** aktif (`swapon --show`) atau lakukan *build* di lokal lalu unggah `dist/` |
