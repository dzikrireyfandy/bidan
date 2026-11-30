import React, { useState, useEffect } from 'react';
import { apiClient, session } from '../api/client';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { ReservationModal } from '../components/ReservationModal';
import { DashboardInternalPanel } from '../components/dashboard/DashboardInternalPanel';
import { LaporanOperasionalView } from '../components/dashboard/LaporanOperasionalView';
import { RekapPendapatanView } from '../components/dashboard/RekapPendapatanView';
import { SuperadminAuditView } from '../components/dashboard/SuperadminAuditView';
import { DataPasienView } from '../components/dashboard/admin/DataPasienView';
import { RiwayatHargaView } from '../components/dashboard/admin/RiwayatHargaView';
import { EmailNotifikasiView } from '../components/dashboard/admin/EmailNotifikasiView';
import { AntreanView } from '../components/dashboard/admin/AntreanView';
import { SesiView } from '../components/dashboard/admin/SesiView';
import { StokView } from '../components/dashboard/admin/StokView';
import { PendaftaranView } from '../components/dashboard/admin/PendaftaranView';
import { KasirView } from '../components/dashboard/admin/KasirView';
import { BillingManualModal } from '../components/dashboard/admin/BillingManualModal';
import { PatientTicketView } from '../components/dashboard/PatientTicketView';
import { PatientLocationView } from '../components/dashboard/PatientLocationView';
import { RmeRiwayatView } from '../components/dashboard/bidan/RmeRiwayatView';
import { RmeInputView } from '../components/dashboard/bidan/RmeInputView';
import type { RmeHandoff, RmeSavedRow } from '../components/dashboard/helpers';
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';

interface DashboardPageProps {
  onLogout: () => void;
  onGoToHome?: () => void;
  initialRole?: 'SUPERADMIN' | 'ADMIN_LOKAL' | 'DOKTER' | 'PASIEN';
}

type AdminTab =
  | 'beranda'
  | 'antrean'
  | 'pendaftaran'
  | 'pasien'
  | 'sesi'
  | 'kasir'
  | 'keuangan'
  | 'stok'
  | 'riwayat_harga'
  | 'email';

type BidanTab = 'beranda' | 'laporan' | 'rekap' | 'input' | 'riwayat';

interface MasterLayananRow {
  layanan_id: string;
  kode: string;
  nama: string;
  kategori: string;
  harga: number;
  jumlah_tindakan: number;
  total_realisasi: number;
}


export const DashboardPage: React.FC<DashboardPageProps> = ({ onLogout, onGoToHome, initialRole }) => {
  const authenticatedRole =
    initialRole ||
    (localStorage.getItem('bidan_user_role') as 'SUPERADMIN' | 'ADMIN_LOKAL' | 'DOKTER' | 'PASIEN') ||
    'ADMIN_LOKAL';
  const isSuperAdmin = authenticatedRole === 'SUPERADMIN';
  const [currentRole, setCurrentRole] = useState<'SUPERADMIN' | 'ADMIN_LOKAL' | 'DOKTER' | 'PASIEN'>(authenticatedRole);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(false);

  // Clean non-blocking toast notification (replaces all window.alert)
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const notify = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ type, text });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Navigation sub-tabs (Halaman utama setelah login = Dashboard Internal 'beranda' untuk Admin & Bidan)
  const [adminTab, setAdminTab] = useState<AdminTab>('beranda');
  const [rmeTab, setRmeTab] = useState<BidanTab>('beranda');
  const [pasienTab, setPasienTab] = useState<'tiket' | 'lokasi'>('tiket');

  // Master Data & Harga
  const [masterLayananList, setMasterLayananList] = useState<MasterLayananRow[]>([]);
  const [masterObatList, setMasterObatList] = useState<Array<{ obat_id: string; nama_generik: string; harga_jual: number; satuan?: string }>>([]);

  // Antrean, Pasien, & Sesi
  const [queueList, setQueueList] = useState<any[]>([]);
  const [registeredPatients, setRegisteredPatients] = useState<Array<{
    pasien_id: string;
    no_rm: string;
    nik: string;
    nama: string;
    jenis_kelamin: string;
    tgl_lahir: string;
    no_telepon: string;
    alamat: string;
    email?: string;
  }>>([]);


  // Walk-In Loket & Modal Tambah Pasien Baru State


  // Kasir & Keuangan State
  const [tagihanList, setTagihanList] = useState<any[]>([]);
  const [rekapMetode, setRekapMetode] = useState<any[]>([]);

  // Optional Manual Adjustment Modal in Kasir
  const [showCreateBillingModal, setShowCreateBillingModal] = useState<boolean>(false);
  const [billingPatientId, setBillingPatientId] = useState<string>('');
  const [billingPatientNama, setBillingPatientNama] = useState<string>('');


  // Notifikasi Email State

  // Handoff tunggal ke workspace RME (admin -> RME, riwayat -> koreksi)
  const [rmeHandoff, setRmeHandoff] = useState<RmeHandoff | null>(null);

  // Pasien Portal State
  const [showPatientReservationModal, setShowPatientReservationModal] = useState<boolean>(false);

  // Fetch helpers
  const mapReservasiRows = (rows: any[]) =>
    rows.map((r: any, idx: number) => {
      const jMulai = r.jam_mulai ? String(r.jam_mulai).slice(0, 5) : '08:00';
      const jSelesai = r.jam_selesai ? String(r.jam_selesai).slice(0, 5) : '12:00';
      return {
        reservasi_id: String(r.reservasi_id || '').trim(),
        pasien_id: String(r.pasien_id || '').trim(),
        layanan_id: String(r.layanan_id || '').trim(),
        no_rm: String(r.no_rm || '').trim(),
        nik: String(r.nik_pasien || r.nik || '').trim(),
        jenis_kelamin: String(r.jenis_kelamin || '').trim().toUpperCase().startsWith('L') ? 'L' : 'P',
        tgl_lahir: r.tgl_lahir ? String(r.tgl_lahir).split('T')[0] : '',
        no_telepon: String(r.no_telepon || '').trim(),
        alamat: String(r.alamat || '').trim(),
        tanggal: r.tanggal ? String(r.tanggal).split('T')[0] : '',
        no: r.nomor_antrean ? `A-${String(r.nomor_antrean).padStart(3, '0')}` : `A-${String(idx + 1).padStart(3, '0')}`,
        nama: String(r.nama_pasien || 'Pasien').trim(),
        layanan: String(r.nama_layanan || 'Pemeriksaan Kebidanan').replace(/Dokter\s+Umum/gi, 'Pemeriksaan Umum'),
        sesi: `${jMulai} - ${jSelesai} WIB`,
        jam: r.estimasi_jam ? `${String(r.estimasi_jam).slice(0, 5)} WIB` : `${jMulai} - ${jSelesai} WIB`,
        status: r.status === 'SELESAI' ? 'SELESAI' : r.status === 'DIPANGGIL' ? 'DIPANGGIL' : 'MENUNGGU'
      };
    });

  const refreshReservasi = () => {
    apiClient
      .post('/reservasi/list', {})
      .then((res) => {
        if (res.data?.data && Array.isArray(res.data.data)) {
          setQueueList(mapReservasiRows(res.data.data));
        }
      })
      .catch(() => {});
  };

  const refreshHargaDanLayanan = () => {
    apiClient
      .post('/harga/list', {})
      .then((res) => {
        const rawObat = res.data?.data?.obat;
        if (Array.isArray(rawObat)) {
          setMasterObatList(
            rawObat.map((o: any) => {
              const nd = String(o.nama_dagang || '').trim();
              const ng = String(o.nama_generik || o.nama || 'Obat').trim();
              return {
                obat_id: String(o.obat_id || ''),
                nama_generik: nd && nd.toLowerCase() !== ng.toLowerCase() ? `${nd} (${ng})` : ng,
                harga_jual: Number(o.harga_jual || o.harga || 0),
                satuan: String(o.satuan || 'pcs')
              };
            })
          );
        }

        const rawLayanan = res.data?.data?.layanan;
        if (Array.isArray(rawLayanan) && rawLayanan.length > 0) {
          const mappedLayanan: MasterLayananRow[] = rawLayanan.map((l: any) => ({
            layanan_id: String(l.layanan_id || ''),
            kode: String(l.kode || '-'),
            nama: String(l.nama || 'Layanan Medis').replace(/Dokter\s+Umum/gi, 'Pemeriksaan Umum'),
            kategori: String(l.kategori || 'Kebidanan'),
            harga: Number(l.harga || 0),
            jumlah_tindakan: Number(l.jumlah_tindakan || 0),
            total_realisasi: Number(l.total_realisasi || 0)
          }));
          setMasterLayananList(mappedLayanan);
        }
      })
      .catch(() => {});
  };

  const isKasirRole = authenticatedRole === 'ADMIN_LOKAL' || authenticatedRole === 'SUPERADMIN';
  const isStaffInternalRole = authenticatedRole !== 'PASIEN';

  const refreshKeuanganDanTagihan = () => {
    if (isKasirRole) {
      apiClient
        .post('/tagihan/list', { limit: 100 })
        .then((res) => {
          if (res.data?.data && Array.isArray(res.data.data)) {
            setTagihanList(res.data.data);
          }
        })
        .catch(() => {});
    }

    if (isStaffInternalRole) {
      apiClient
        .post('/keuangan/rekap/list', {})
        .then((res) => {
          if (res.data?.data && Array.isArray(res.data.data)) {
            setRekapMetode(res.data.data);
          }
        })
        .catch(() => {});

      refreshHargaDanLayanan();
    }
  };

  useEffect(() => {
    if (isStaffInternalRole) {
      refreshHargaDanLayanan();
    }

    apiClient
      .post('/public/layanan/list', {})
      .then((res) => {
        if (Array.isArray(res.data?.data) && res.data.data.length > 0) {
          setMasterLayananList((prev) => {
            if (prev.length > 0) return prev;
            const list: MasterLayananRow[] = res.data.data.map((l: any) => ({
              layanan_id: String(l.layanan_id || ''),
              kode: String(l.kode || '-'),
              nama: String(l.nama || 'Layanan Kebidanan').replace(/Dokter\s+Umum/gi, 'Pemeriksaan Umum'),
              kategori: String(l.kategori || 'Kebidanan'),
              harga: Number(l.harga || 0),
              jumlah_tindakan: 0,
              total_realisasi: 0
            }));
            return list;
          });
        }
      })
      .catch(() => {});

    if (isStaffInternalRole) {
      apiClient
        .post('/keuangan/rekap/list', {})
        .then((res) => {
          if (res.data?.data && Array.isArray(res.data.data)) {
            setRekapMetode(res.data.data);
          }
        })
        .catch(() => {});
    }

    if (isKasirRole) {
      apiClient
        .post('/tagihan/list', { limit: 100 })
        .then((res) => {
          if (res.data?.data && Array.isArray(res.data.data)) {
            setTagihanList(res.data.data);
          }
        })
        .catch(() => {});
    }


    if (isStaffInternalRole) {
      refreshReservasi();


      apiClient
        .post('/pasien/identitas/list', { limit: 200 })
        .then((res) => {
          if (res.data?.data && Array.isArray(res.data.data)) {
            setRegisteredPatients(
              res.data.data.map((p: any) => ({
                ...p,
                pasien_id: String(p.pasien_id || '').trim(),
                no_rm: String(p.no_rm || '').trim(),
                nik: String(p.nik || '').trim(),
                nama: String(p.nama || '').trim(),
                jenis_kelamin: String(p.jenis_kelamin || '').trim().toUpperCase().startsWith('L') ? 'L' : 'P'
              }))
            );
          }
        })
        .catch(() => {});
    }

  }, []);


  // Handoff tunggal admin -> workspace RME
  const openRme = (patient: any) => {
    setRmeHandoff({ patient });
    setCurrentRole('DOKTER');
    setRmeTab('input');
    setSidebarOpen(false);
    try {
      const params = new URLSearchParams();
      params.set('view', 'rme');
      if (patient?.pasien_id) params.set('pasien_id', patient.pasien_id);
      if (patient?.no_rm) params.set('no_rm', patient.no_rm);
      window.history.pushState({}, '', `/app/dashboard?${params.toString()}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // ignore history error
    }
    notify(`Membuka pemeriksaan RME: ${patient?.nama || 'Pasien'}.`, 'info');
  };

  // Handoff riwayat RME -> form koreksi
  const startKoreksi = (item: RmeSavedRow) => {
    setRmeHandoff({
      patient: { pasien_id: item.pasien_id || '', nama: item.pasien_nama, nik: item.nik, no_rm: item.no_rm },
      koreksiDariId: item.kunjungan_id || null,
      koreksiLabel: item.id,
      prefill: {
        diagnosa: item.diagnosa !== '-' ? item.diagnosa : '',
        tindakan_resep: item.tindakan !== '-' ? item.tindakan : ''
      }
    });
    setRmeTab('input');
  };

  // Deep-link ?view=rme&pasien_id=... / no_rm
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get('view') !== 'rme' || authenticatedRole === 'PASIEN') return;
      const qPid = urlParams.get('pasien_id');
      const qRm = urlParams.get('no_rm');
      const fromUrl = registeredPatients.find(
        (p) => (qPid && p.pasien_id === qPid) || (qRm && p.no_rm === qRm)
      );
      if (!fromUrl) return;
      setCurrentRole('DOKTER');
      setRmeTab('input');
      setRmeHandoff({ patient: fromUrl });
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registeredPatients]);

  // Human-readable audit description


  // Optional Manual Adjustment Modal Handlers
  const handleOpenCreateBilling = (patientId?: string, patientNama?: string) => {
    setBillingPatientId(patientId || '');
    setBillingPatientNama(patientNama || '');
    setShowCreateBillingModal(true);
  };

  // RME Prescription Medicine helpers

  // Computed Data

  const unpaidCount = tagihanList.filter((t) => t.status !== 'LUNAS').length;
  const totalInflowKasir = rekapMetode.reduce((acc, item) => acc + (Number(item.total) || 0), 0);
  const totalTransaksiKasir = rekapMetode.reduce((acc, item) => acc + (Number(item.jumlah_transaksi) || 0), 0);
  const totalNilaiTagihan = tagihanList.reduce(
    (acc, t) => acc + Number(t.total_tagihan !== undefined ? t.total_tagihan : t.total || 0),
    0
  );
  const totalPiutangBelumLunas = tagihanList
    .filter((t) => t.status !== 'LUNAS')
    .reduce((acc, t) => {
      const tot = Number(t.total_tagihan !== undefined ? t.total_tagihan : t.total || 0);
      const dibayar = Number(t.total_dibayar !== undefined ? t.total_dibayar : t.terbayar || 0);
      const sisa = Number(t.sisa !== undefined ? t.sisa : tot - dibayar);
      return acc + Math.max(0, sisa);
    }, 0);


  const activeUserName =
    localStorage.getItem('bidan_user_nama') ||
    localStorage.getItem('bidan_pasien_nama') ||
    localStorage.getItem('bidan_user_identifier') ||
    'Pengguna';

  const roleDisplayLabel =
    currentRole === 'SUPERADMIN'
      ? 'Superadmin'
      : currentRole === 'ADMIN_LOKAL'
      ? 'Staf Administrasi'
      : currentRole === 'DOKTER'
      ? 'Bidan Praktik'
      : 'Pasien';

  const activeSectionTitle = (() => {
    if (currentRole === 'SUPERADMIN') return 'Log Audit Sistem';
    if (currentRole === 'DOKTER') {
      const bidanMap: Record<BidanTab, string> = {
        beranda: 'Dashboard Internal',
        laporan: 'Laporan Operasional & Efek Harga',
        rekap: 'Rekap Pendapatan (Baca Saja)',
        input: 'Pemeriksaan RME (SOAP)',
        riwayat: 'Riwayat RME Pasien'
      };
      return bidanMap[rmeTab];
    }
    if (currentRole === 'PASIEN') return pasienTab === 'tiket' ? 'Antrean & Reservasi Saya' : 'Lokasi & Kontak Klinik';
    const map: Record<AdminTab, string> = {
      beranda: 'Dashboard Internal',
      antrean: 'Antrean Hari Ini',
      pendaftaran: 'Pendaftaran Loket (Walk-In)',
      pasien: 'Data Pasien Terdaftar',
      sesi: 'Jadwal Sesi & Kuota',
      kasir: 'Kasir & Status Tagihan',
      keuangan: 'Rekap Pendapatan & Keuangan',
      stok: 'Inventaris Obat & Alkes',
      riwayat_harga: 'Riwayat Harga Obat',
      email: 'Notifikasi Email Pasien'
    };
    return map[adminTab];
  })();

  const selectAdminMenu = (tab: AdminTab) => {
    setAdminTab(tab);
    if (tab === 'kasir' || tab === 'keuangan') {
      refreshKeuanganDanTagihan();
    } else if (tab === 'antrean') {
      refreshReservasi();
    }
    setSidebarOpen(false);
  };

  return (
    <div className="dash-shell">
      {/* Global Non-Blocking Toast */}
      {toast && (
        <div
          className="dash-toast"
          style={{
            background: toast.type === 'success' ? '#ecfdf5' : toast.type === 'error' ? '#fef2f2' : '#f8fafc',
            color: toast.type === 'success' ? '#065f46' : toast.type === 'error' ? '#991b1b' : '#1e293b',
            border: `1px solid ${toast.type === 'success' ? '#a7f3d0' : toast.type === 'error' ? '#fecaca' : '#cbd5e1'}`
          }}
        >
          <span style={{ lineHeight: 1.45 }}>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            style={{ color: 'inherit', opacity: 0.7, fontWeight: 700, fontSize: '1rem', lineHeight: 1, padding: '0 0.2rem' }}
            aria-label="Tutup notifikasi"
          >
            &times;
          </button>
        </div>
      )}

      <DashboardSidebar
        currentRole={currentRole}
        authenticatedRole={authenticatedRole}
        isSuperAdmin={isSuperAdmin}
        roleDisplayLabel={roleDisplayLabel}
        activeUserName={activeUserName}
        adminTab={adminTab}
        rmeTab={rmeTab}
        pasienTab={pasienTab}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onChangeRole={setCurrentRole}
        onBackToAdmin={() => {
          setCurrentRole('ADMIN_LOKAL');
          setAdminTab('pasien');
          setSidebarOpen(false);
          try {
            window.history.pushState({}, '', '/app/dashboard');
          } catch {
            // ignore
          }
        }}
        onSelectAdminTab={selectAdminMenu}
        onSelectBidanTab={(tab) => { setRmeTab(tab); setSidebarOpen(false); }}
        onSelectPasienTab={(tab) => { setPasienTab(tab); setSidebarOpen(false); }}
        onOpenPatientReservation={() => { setSidebarOpen(false); setShowPatientReservationModal(true); }}
        onGoToHome={onGoToHome}
        onLogout={() => { session.bersihkan(); onLogout(); }}
      />

      {/* Main Content Area */}
      <div className="dash-main">
        <DashboardTopbar
          title={activeSectionTitle}
          roleLabel={roleDisplayLabel}
          onOpenSidebar={() => setSidebarOpen(true)}
        />

        <main className="dash-content">
          {/* =========================================================================
              ROLE 1: SUPERADMIN — AUDIT LOG
              ========================================================================= */}
          {currentRole === 'SUPERADMIN' && <SuperadminAuditView notify={notify} />}

          {/* =========================================================================
              ROLE 2: ADMIN OPERASIONAL
              ========================================================================= */}
          {currentRole === 'ADMIN_LOKAL' && (
            <ErrorBoundary fallbackTitle="Kendala Memuat Panel Operasional">
              <div>

                {/* 0. DASHBOARD INTERNAL (HALAMAN UTAMA SETELAH LOGIN — ADMIN) */}
                {adminTab === 'beranda' && (
                  <DashboardInternalPanel
                    isAdmin={true}
                    onNavigateKasir={() => selectAdminMenu('kasir')}
                    onNavigateStok={() => selectAdminMenu('stok')}
                  />
                )}

                {/* 1. ANTREAN HARI INI — SLIM METRIC STRIP + CLEAN LEDGER TABLE */}
                {adminTab === 'antrean' && (
                  <AntreanView notify={notify} onNavigatePendaftaran={() => setAdminTab('pendaftaran')} />
                )}

                {/* 2. PENDAFTARAN LOKET (WALK-IN) — FULL CONTAINER WIDTH */}
                {adminTab === 'pendaftaran' && (
                  <PendaftaranView notify={notify} onNavigateAntrean={() => setAdminTab('antrean')} />
                )}

                {/* 3. DATA PASIEN TERDAFTAR */}
                {adminTab === 'pasien' && (
                  <DataPasienView notify={notify} onOpenRme={openRme} />
                )}

                {/* 4. JADWAL SESI & KUOTA */}
                {adminTab === 'sesi' && (
                  <SesiView notify={notify} />
                )}

                {/* 5. KASIR & TAGIHAN OTOMATIS — SLIM STRIP + LEDGER TABLE + SLIDE-OVER DRAWER */}
                {adminTab === 'kasir' && (
                  <KasirView notify={notify} onOpenCreateBilling={handleOpenCreateBilling} masterLayananList={masterLayananList} masterObatList={masterObatList} />
                )}

                {/* 6. REKAPITULASI KEUANGAN (MURNI DATA DB TANPA KOLOM TERSINKRONISASI DB & TANPA HARGA/MARGIN FIKTIF) */}
                {adminTab === 'keuangan' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <RekapPendapatanView
                      readOnly={false}
                      onNavigateKasir={() => selectAdminMenu('kasir')}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <div>
                        <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a' }}>
                          Rekapitulasi Penerimaan &amp; Layanan
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={refreshKeuanganDanTagihan}
                        className="btn btn-secondary"
                        style={{ fontSize: '0.78rem', padding: '0.45rem 0.85rem' }}
                      >
                        Muat Ulang Data
                      </button>
                    </div>

                    <div className="dash-grid-4">
                      <div className="dash-card">
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Total Penerimaan Kasir</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#16a34a', marginTop: '0.25rem' }}>
                          Rp {totalInflowKasir.toLocaleString('id-ID')}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>Pembayaran diterima</div>
                      </div>
                      <div className="dash-card">
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Total Belum Lunas (Piutang)</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#d97706', marginTop: '0.25rem' }}>
                          Rp {totalPiutangBelumLunas.toLocaleString('id-ID')}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>{unpaidCount} Tagihan menunggu</div>
                      </div>
                      <div className="dash-card">
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Total Nilai Tagihan</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', marginTop: '0.25rem' }}>
                          Rp {totalNilaiTagihan.toLocaleString('id-ID')}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>{tagihanList.length} Berkas tagihan</div>
                      </div>
                      <div className="dash-card">
                        <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>Frekuensi Pembayaran</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--color-primary-dark)', marginTop: '0.25rem' }}>
                          {totalTransaksiKasir} Transaksi
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>Seluruh metode bayar</div>
                      </div>
                    </div>

                    {/* Tabel 1: Penerimaan Kasir per Metode Pembayaran (4 Kolom Bersih) */}
                    <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
                      <div style={{ padding: '1.15rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
                        <h4 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
                          Rekapitulasi Penerimaan Kasir per Metode Pembayaran
                        </h4>
                      </div>
                      <div className="dash-table-wrap">
                        <table className="dash-table">
                          <thead>
                            <tr>
                              <th>Tanggal</th>
                              <th>Metode Pembayaran</th>
                              <th>Jumlah Transaksi</th>
                              <th style={{ textAlign: 'right' }}>Total Penerimaan</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rekapMetode.length === 0 ? (
                              <tr>
                                <td colSpan={4} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                                  Belum ada riwayat transaksi pembayaran kasir.
                                </td>
                              </tr>
                            ) : (
                              rekapMetode.map((item, idx) => (
                                <tr key={idx}>
                                  <td style={{ fontWeight: 600 }}>
                                    {item.tanggal ? new Date(item.tanggal).toLocaleDateString('id-ID') : '-'}
                                  </td>
                                  <td style={{ fontWeight: 600, color: 'var(--color-primary-dark)' }}>
                                    {item.metode === 'BPJS'
                                      ? 'Penjamin BPJS'
                                      : item.metode === 'QRIS'
                                      ? 'QRIS'
                                      : item.metode === 'TRANSFER'
                                      ? 'Transfer Bank'
                                      : 'Tunai (Cash)'}
                                  </td>
                                  <td>{item.jumlah_transaksi || 1} Transaksi</td>
                                  <td style={{ textAlign: 'right', fontWeight: 700, color: '#16a34a' }}>
                                    Rp {(Number(item.total) || 0).toLocaleString('id-ID')}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Tabel 2: Daftar Layanan Medis & Realisasi Tagihan Riil */}
                    <div className="dash-card" style={{ padding: 0, overflow: 'hidden' }}>
                      <div style={{ padding: '1.15rem 1.25rem', borderBottom: '1px solid #e2e8f0' }}>
                        <h4 style={{ fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
                          Daftar Layanan Medis &amp; Realisasi Tagihan
                        </h4>
                        {/* <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.15rem' }}>
                          Menampilkan tarif resmi setiap layanan medis beserta jumlah tindakan yang benar-benar tercatat pada tagihan pasien.
                        </p> */}
                      </div>
                      <div className="dash-table-wrap">
                        <table className="dash-table">
                          <thead>
                            <tr>
                              <th>Kode</th>
                              <th>Nama Layanan Medis</th>
                              <th>Kategori</th>
                              <th>Tarif Layanan</th>
                              <th>Jumlah Tindakan</th>
                              <th style={{ textAlign: 'right' }}>Total Tagihan Tercatat</th>
                            </tr>
                          </thead>
                          <tbody>
                            {masterLayananList.length === 0 ? (
                              <tr>
                                <td colSpan={6} style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                                  Belum ada data layanan medis.
                                </td>
                              </tr>
                            ) : (
                              masterLayananList.map((lay, idx) => (
                                <tr key={lay.layanan_id || idx}>
                                  <td style={{ fontFamily: 'monospace', color: '#64748b' }}>{lay.kode}</td>
                                  <td style={{ fontWeight: 600 }}>{lay.nama}</td>
                                  <td style={{ color: '#475569' }}>{lay.kategori}</td>
                                  <td style={{ fontWeight: 600 }}>
                                    {lay.harga > 0 ? `Rp ${lay.harga.toLocaleString('id-ID')}` : 'Rp 0'}
                                  </td>
                                  <td>{lay.jumlah_tindakan} Tindakan</td>
                                  <td style={{ textAlign: 'right', fontWeight: 700, color: lay.total_realisasi > 0 ? '#16a34a' : '#64748b' }}>
                                    Rp {lay.total_realisasi.toLocaleString('id-ID')}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* 7. INVENTARIS OBAT & ALKES */}
                {adminTab === 'stok' && (
                  <StokView notify={notify} />
                )}

                {/* 8. RIWAYAT HARGA OBAT */}
                {adminTab === 'riwayat_harga' && (
                  <RiwayatHargaView notify={notify} />
                )}

                {/* 9. NOTIFIKASI EMAIL PASIEN */}
                {adminTab === 'email' && (
                  <EmailNotifikasiView notify={notify} />
                )}
              </div>
            </ErrorBoundary>
          )}

          {/* =========================================================================
              ROLE 3: BIDAN — 2-PANEL CLINICAL RME WORKSPACE + AUTO-BILLING
              ========================================================================= */}
          {currentRole === 'DOKTER' && (
            <div>
              {authenticatedRole === 'ADMIN_LOKAL' && (
                <div style={{ marginBottom: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentRole('ADMIN_LOKAL');
                      setAdminTab('pasien');
                      try {
                        window.history.pushState({}, '', '/app/dashboard');
                      } catch {
                        // ignore
                      }
                    }}
                    className="btn btn-secondary"
                    style={{ padding: '0.42rem 0.85rem', fontSize: '0.78rem', borderRadius: '8px' }}
                  >
                    &larr; Kembali ke Data Pasien (Admin)
                  </button>
                  <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                    Mode Pemeriksaan RME Pasien Terpilih
                  </span>
                </div>
              )}

              {rmeTab === 'beranda' && (
                <DashboardInternalPanel isAdmin={false} />
              )}

              {rmeTab === 'laporan' && (
                <LaporanOperasionalView />
              )}

              {rmeTab === 'rekap' && (
                <RekapPendapatanView readOnly={true} />
              )}

              {rmeTab === 'input' && (
                <RmeInputView
                  notify={notify}
                  queue={queueList}
                  patients={registeredPatients}
                  masterLayananList={masterLayananList}
                  masterObatList={masterObatList}
                  handoff={rmeHandoff}
                  onHandoffConsumed={() => setRmeHandoff(null)}
                />
              )}

              {rmeTab === 'riwayat' && (
                <RmeRiwayatView
                  onStartKoreksi={startKoreksi}
                />
              )}
            </div>
          )}

          {/* =========================================================================
              ROLE 4: PASIEN — PORTAL ANTREAN & LOKASI PRAKTIK
              ========================================================================= */}
          {currentRole === 'PASIEN' && (
            <div style={{ maxWidth: '860px', margin: '0 auto' }}>
              {pasienTab === 'tiket' && (
                <PatientTicketView
                  queue={queueList}
                  onOpenReservation={() => setShowPatientReservationModal(true)}
                />
              )}

              {(pasienTab === 'lokasi' || pasienTab === 'tiket') && <PatientLocationView />}

              <ReservationModal
                isOpen={showPatientReservationModal}
                onClose={() => {
                  setShowPatientReservationModal(false);
                  refreshReservasi();
                  refreshKeuanganDanTagihan();
                }}
              />
            </div>
          )}
        </main>
      </div>

      {/* =========================================================================
          MODALS
          ========================================================================= */}

      {/* Modal: Penyesuaian Harga Obat */}

      {/* Modal: Tambah Pasien Baru (Master Data Pasien) */}

      {/* Modal: Tambah Item Inventaris (Obat / Alkes Baru) */}

      {/* Modal: Catat Mutasi Stok */}

      {/* Modal: Koreksi / Tagihan Manual (Opsional di Kasir) */}
      <BillingManualModal
        open={showCreateBillingModal}
        patientId={billingPatientId}
        patientNama={billingPatientNama}
        masterLayananList={masterLayananList}
        masterObatList={masterObatList}
        patients={registeredPatients}
        onClose={() => setShowCreateBillingModal(false)}
        onSaved={refreshKeuanganDanTagihan}
        notify={notify}
      />


    </div>
  );
};
