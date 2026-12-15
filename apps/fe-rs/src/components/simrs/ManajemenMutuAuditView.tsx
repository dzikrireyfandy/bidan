import React, { useCallback, useEffect, useState } from 'react';
import { simrsApi } from '../../api/endpoints';
import { pesanErrorApi } from '../../api/errors';
import type { PaginationMeta, Ruangan, UnitPelayananItem } from '../../api/types';
import { AddressInput, EMPTY_ADDRESS, type StructuredAddressValue } from '../common/AddressInput';
import { ModalDialog } from '../common/ModalDialog';
import { PaginationBar } from '../common/PaginationBar';
import { StatePanel } from '../common/StatePanel';
import { getRolePermissions } from '../../utils/rbac';
import {
  formatRupiah,
  formatTanggalId,
  getMinBirthDateIsoWib,
  getTodayIsoWib,
  sanitizePhoneInput,
  validateBirthdate,
  validateEmail,
  validateNoRegionDuplicationClient,
  validatePhone
} from '../../utils/validators';

interface ManajemenMutuAuditViewProps {
  effectiveProfile: string;
}

export const ManajemenMutuAuditView: React.FC<ManajemenMutuAuditViewProps> = ({ effectiveProfile }) => {
  const perms = getRolePermissions(effectiveProfile);
  const isSuperadmin = perms.canCreateAkunStaf;
  const isAdmin = perms.canAuditDanLaporan;

  const [subtab, setSubtab] = useState<'sdm' | 'fasilitas' | 'mutu-aset' | 'audit-laporan'>(
    perms.manajemenSubtabs[0] ?? 'mutu-aset'
  );
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!perms.manajemenSubtabs.includes(subtab)) {
      setSubtab(perms.manajemenSubtabs[0] ?? 'mutu-aset');
    }
  }, [subtab, perms.manajemenSubtabs]);

  // References
  const [units, setUnits] = useState<UnitPelayananItem[]>([]);
  const [rooms, setRooms] = useState<Ruangan[]>([]);
  const [profesiList, setProfesiList] = useState<Record<string, unknown>[]>([]);

  // Subtab 1: SDM Pegawai
  const [stafRows, setStafRows] = useState<Record<string, unknown>[]>([]);
  const [stafMeta, setStafMeta] = useState<PaginationMeta | null>(null);
  const [stafPage, setStafPage] = useState(1);
  const [stafPerPage, setStafPerPage] = useState(10);
  const [stafQuery, setStafQuery] = useState('');
  const [stafLoading, setStafLoading] = useState(false);
  const [stafError, setStafError] = useState<string | null>(null);

  const [modalStafOpen, setModalStafOpen] = useState(false);
  const [editingStafId, setEditingStafId] = useState<string | null>(null);
  const [stNip, setStNip] = useState('');
  const [stNama, setStNama] = useState('');
  const [stJk, setStJk] = useState<'L' | 'P'>('L');
  const [stDob, setStDob] = useState('1990-05-15');
  const [stHp, setStHp] = useState('');
  const [stEmail, setStEmail] = useState('');
  const [stProfesiId, setStProfesiId] = useState('');
  const [stUnitId, setStUnitId] = useState('');
  const [stJabatan, setStJabatan] = useState('Dokter Spesialis');
  const [stAddress, setStAddress] = useState<StructuredAddressValue>({ ...EMPTY_ADDRESS });
  const [stLegacyAddr, setStLegacyAddr] = useState<string | null>(null);

  const [akunStafTarget, setAkunStafTarget] = useState<Record<string, unknown> | null>(null);
  const [akUser, setAkUser] = useState('');
  const [akPass, setAkPass] = useState('');
  const [akPeran, setAkPeran] = useState<'DOKTER' | 'ADMIN_LOKAL' | 'STAFF' | 'SUPERADMIN'>('DOKTER');
  const [akSub, setAkSub] = useState<'PERAWAT' | 'RESEPSIONIS'>('PERAWAT');

  // Subtab 2: Master Fasilitas
  const [layananRows, setLayananRows] = useState<Record<string, unknown>[]>([]);
  const [fasLoading, setFasLoading] = useState(false);
  const [modalRuangOpen, setModalRuangOpen] = useState(false);
  const [rgKode, setRgKode] = useState('');
  const [rgNama, setRgNama] = useState('');
  const [rgUnitId, setRgUnitId] = useState('');
  const [rgJenis, setRgJenis] = useState('POLI');
  const [rgLantai, setRgLantai] = useState(1);
  const [rgKapasitas, setRgKapasitas] = useState(4);

  // Subtab 3: Aset, Pemeliharaan & Insiden Keselamatan
  const [asetRows, setAsetRows] = useState<Record<string, unknown>[]>([]);
  const [asetMeta, setAsetMeta] = useState<PaginationMeta | null>(null);
  const [asetPage, setAsetPage] = useState(1);
  const [asetPerPage, setAsetPerPage] = useState(10);
  const [insidenRows, setInsidenRows] = useState<Record<string, unknown>[]>([]);
  const [mutuLoading, setMutuLoading] = useState(false);
  const [mutuError, setMutuError] = useState<string | null>(null);

  const [modalAsetOpen, setModalAsetOpen] = useState(false);
  const [asKode, setAsKode] = useState('');
  const [asNama, setAsNama] = useState('');
  const [asKategori, setAsKategori] = useState('ALKES_KRITIS');
  const [asRuanganId, setAsRuanganId] = useState('');
  const [asHarga, setAsHarga] = useState(75000000);

  const [modalInsidenOpen, setModalInsidenOpen] = useState(false);
  const [inUnitId, setInUnitId] = useState('');
  const [inJenis, setInJenis] = useState('KEJADIAN_NYARIS_CEDERA');
  const [inSeverity, setInSeverity] = useState('RENDAH');
  const [inDeskripsi, setInDeskripsi] = useState('');

  // Subtab 4: Laporan Eksekutif & Audit Log + CSV Export
  const [auditRows, setAuditRows] = useState<Record<string, unknown>[]>([]);
  const [auditMeta, setAuditMeta] = useState<PaginationMeta | null>(null);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPerPage, setAuditPerPage] = useState(25);
  const [auditAksi, setAuditAksi] = useState('');
  const [auditQuery, setAuditQuery] = useState('');
  const [auditSort, setAuditSort] = useState<'desc' | 'asc'>('desc');
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [ringkasanLaporan, setRingkasanLaporan] = useState<Record<string, unknown> | null>(null);

  const loadRefs = useCallback(async () => {
    try {
      const [uRes, rRes, pfRes] = await Promise.all([
        simrsApi.listUnit({ limit: 100 }),
        simrsApi.listRuangan({ limit: 100 }),
        simrsApi.listProfesi()
      ]);
      const uList = uRes.data.data ?? [];
      const rList = rRes.data.data ?? [];
      const pfList = pfRes.data.data ?? [];
      setUnits(uList);
      setRooms(rList);
      setProfesiList(pfList);
      if (uList[0]) {
        setStUnitId((prev) => prev || uList[0]!.unit_id);
        setRgUnitId((prev) => prev || uList[0]!.unit_id);
        setInUnitId((prev) => prev || uList[0]!.unit_id);
      }
      if (rList[0]) setAsRuanganId((prev) => prev || rList[0]!.ruangan_id);
      if (pfList[0]) setStProfesiId((prev) => prev || String(pfList[0]!.profesi_id));
    } catch {
      // Abaikan bila sebagian referensi dibatasi peran
    }
  }, []);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  const loadStaf = useCallback(async () => {
    if (!isAdmin) return;
    setStafLoading(true);
    setStafError(null);
    try {
      const res = await simrsApi.listStaf({
        page: stafPage,
        limit: stafPerPage,
        ...(stafQuery.trim() ? { q: stafQuery.trim() } : {})
      });
      setStafRows(res.data.data ?? []);
      setStafMeta(res.data.meta ?? null);
    } catch (err) {
      setStafError(pesanErrorApi(err, 'Gagal memuat direktori pegawai rumah sakit.'));
    } finally {
      setStafLoading(false);
    }
  }, [isAdmin, stafPage, stafPerPage, stafQuery]);

  const loadFasilitas = useCallback(async () => {
    setFasLoading(true);
    try {
      const [uRes, rRes, lRes] = await Promise.all([
        simrsApi.listUnit({ limit: 100 }),
        simrsApi.listRuangan({ limit: 100 }),
        simrsApi.listLayananMaster({ limit: 100 })
      ]);
      setUnits(uRes.data.data ?? []);
      setRooms(rRes.data.data ?? []);
      setLayananRows(lRes.data.data ?? []);
    } finally {
      setFasLoading(false);
    }
  }, []);

  const loadMutuDanAset = useCallback(async () => {
    setMutuLoading(true);
    setMutuError(null);
    try {
      const inRes = await simrsApi.listInsiden({ page: 1, limit: 25 });
      setInsidenRows(inRes.data.data ?? []);
      if (isAdmin) {
        const asRes = await simrsApi.listAset({ page: asetPage, limit: asetPerPage });
        setAsetRows(asRes.data.data ?? []);
        setAsetMeta(asRes.data.meta ?? null);
      }
    } catch (err) {
      setMutuError(pesanErrorApi(err, 'Gagal memuat data aset dan laporan insiden.'));
    } finally {
      setMutuLoading(false);
    }
  }, [isAdmin, asetPage, asetPerPage]);

  const loadAuditDanLaporan = useCallback(async () => {
    if (!isAdmin) return;
    setAuditLoading(true);
    setAuditError(null);
    try {
      const today = getTodayIsoWib();
      const firstOfMonth = `${today.slice(0, 7)}-01`;
      const [audRes, lapRes] = await Promise.all([
        simrsApi.listAuditLogs({
          page: auditPage,
          limit: auditPerPage,
          ...(auditAksi ? { aksi: auditAksi } : {}),
          ...(auditQuery.trim() ? { q: auditQuery.trim() } : {}),
          sort_dir: auditSort
        }),
        simrsApi.laporanRingkasan(firstOfMonth, today)
      ]);
      setAuditRows(audRes.data.data ?? []);
      setAuditMeta(audRes.data.meta ?? null);
      setRingkasanLaporan(lapRes.data.data ?? null);
    } catch (err) {
      setAuditError(pesanErrorApi(err, 'Gagal memuat log audit dan ringkasan laporan.'));
    } finally {
      setAuditLoading(false);
    }
  }, [isAdmin, auditPage, auditPerPage, auditAksi, auditQuery, auditSort]);

  useEffect(() => {
    if (subtab === 'sdm') void loadStaf();
    if (subtab === 'fasilitas') void loadFasilitas();
    if (subtab === 'mutu-aset') void loadMutuDanAset();
    if (subtab === 'audit-laporan') void loadAuditDanLaporan();
  }, [subtab, loadStaf, loadFasilitas, loadMutuDanAset, loadAuditDanLaporan]);

  const openTambahStaf = () => {
    setEditingStafId(null);
    setStNip('');
    setStNama('');
    setStJk('L');
    setStDob('1990-05-15');
    setStHp('');
    setStEmail('');
    setStJabatan('Dokter Spesialis');
    setStAddress({ ...EMPTY_ADDRESS });
    setStLegacyAddr(null);
    setModalStafOpen(true);
  };

  const openEditStaf = (row: Record<string, unknown>) => {
    setEditingStafId(String(row.staf_id));
    setStNip(String(row.nip ?? ''));
    setStNama(String(row.nama ?? ''));
    setStJk(row.jenis_kelamin === 'P' ? 'P' : 'L');
    setStDob(String(row.tgl_lahir ?? '1990-01-01').slice(0, 10));
    setStHp(sanitizePhoneInput(String(row.no_telepon ?? '')));
    setStEmail(String(row.email ?? ''));
    setStProfesiId(String(row.profesi_id ?? stProfesiId));
    setStUnitId(String(row.unit_id ?? stUnitId));
    setStJabatan(String(row.jabatan ?? ''));
    setStLegacyAddr(typeof row.alamat === 'string' ? row.alamat : null);
    setStAddress({
      province_id: String(row.province_id ?? ''),
      regency_id: String(row.regency_id ?? ''),
      district_id: String(row.district_id ?? ''),
      village_id: String(row.village_id ?? ''),
      province_name: String(row.province_name ?? ''),
      regency_name: String(row.regency_name ?? ''),
      district_name: String(row.district_name ?? ''),
      village_name: String(row.village_name ?? ''),
      street_address: String(row.street_address ?? ''),
      house_number: String(row.house_number ?? ''),
      rt: String(row.rt ?? ''),
      rw: String(row.rw ?? ''),
      postal_code: String(row.postal_code ?? ''),
      alamat: String(row.alamat ?? '')
    });
    setModalStafOpen(true);
  };

  const handleSaveStaf = async (e: React.FormEvent) => {
    e.preventDefault();
    const dobErr = validateBirthdate(stDob, true);
    if (dobErr) {
      setFeedback({ type: 'err', text: dobErr });
      return;
    }
    const hpErr = validatePhone(stHp, true);
    if (hpErr) {
      setFeedback({ type: 'err', text: hpErr });
      return;
    }
    const emErr = validateEmail(stEmail, false);
    if (emErr) {
      setFeedback({ type: 'err', text: emErr });
      return;
    }
    const hasStruct = Boolean(stAddress.province_id || stAddress.street_address.trim());
    if (hasStruct) {
      const dup = validateNoRegionDuplicationClient(stAddress.street_address, stAddress.house_number, {
        provinceName: stAddress.province_name,
        regencyName: stAddress.regency_name,
        districtName: stAddress.district_name,
        villageName: stAddress.village_name
      });
      if (dup.length > 0) {
        setFeedback({ type: 'err', text: dup[0] ?? 'Perbaiki duplikasi wilayah pada alamat pegawai.' });
        return;
      }
    }

    const payload: Record<string, unknown> = {
      nip: stNip.trim(),
      nama: stNama.trim(),
      jenis_kelamin: stJk,
      tgl_lahir: stDob,
      no_telepon: stHp.trim(),
      profesi_id: stProfesiId,
      unit_id: stUnitId,
      jabatan: stJabatan.trim() || 'Staf Rumah Sakit',
      status_kepegawaian: 'TETAP',
      tgl_masuk: getTodayIsoWib(),
      aktif: true,
      ...(stEmail.trim() ? { email: stEmail.trim().toLowerCase() } : {})
    };
    if (hasStruct) {
      payload.province_id = stAddress.province_id;
      payload.regency_id = stAddress.regency_id;
      payload.district_id = stAddress.district_id;
      payload.village_id = stAddress.village_id;
      payload.street_address = stAddress.street_address.trim();
      payload.house_number = stAddress.house_number.trim() || null;
      payload.rt = stAddress.rt.trim();
      payload.rw = stAddress.rw.trim();
      payload.postal_code = stAddress.postal_code.trim() || null;
    }

    try {
      if (editingStafId) {
        await simrsApi.ubahStaf(editingStafId, payload);
        setFeedback({ type: 'ok', text: `Data pegawai ${stNama} berhasil diperbarui.` });
      } else {
        await simrsApi.tambahStaf(payload);
        setFeedback({ type: 'ok', text: `Pegawai baru ${stNama} berhasil ditambahkan.` });
      }
      setModalStafOpen(false);
      await loadStaf();
    } catch (err) {
      setFeedback({ type: 'err', text: pesanErrorApi(err, 'Gagal menyimpan data pegawai.') });
    }
  };

  const handleCreateAkunStaf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!akunStafTarget) return;
    try {
      await simrsApi.buatAkunStaf(String(akunStafTarget.staf_id), {
        username: akUser.trim(),
        password: akPass,
        peran: akPeran,
        ...(akPeran === 'STAFF' ? { sub_peran: akSub } : {})
      });
      setFeedback({ type: 'ok', text: `Akun login ${akUser} berhasil dibuat untuk ${String(akunStafTarget.nama)}.` });
      setAkunStafTarget(null);
      setAkUser('');
      setAkPass('');
      await loadStaf();
    } catch (err) {
      setFeedback({ type: 'err', text: pesanErrorApi(err, 'Gagal membuat akun login staf.') });
    }
  };

  const handleCreateRuang = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await simrsApi.buatRuangan({
        kode: rgKode.trim().toUpperCase(),
        nama: rgNama.trim(),
        unit_id: rgUnitId,
        jenis: rgJenis,
        lantai: Number(rgLantai),
        kapasitas: Number(rgKapasitas),
        status: 'AKTIF'
      });
      setFeedback({ type: 'ok', text: `Ruangan ${rgNama} berhasil ditambahkan.` });
      setModalRuangOpen(false);
      setRgKode('');
      setRgNama('');
      await loadFasilitas();
    } catch (err) {
      setFeedback({ type: 'err', text: pesanErrorApi(err, 'Gagal menambahkan ruangan.') });
    }
  };

  const handleCreateAset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await simrsApi.tambahAset({
        kode: asKode.trim().toUpperCase(),
        nama: asNama.trim(),
        kategori: asKategori,
        ruangan_id: asRuanganId,
        tgl_perolehan: getTodayIsoWib(),
        harga_perolehan: Number(asHarga),
        kondisi: 'BAIK',
        status: 'OPERASIONAL'
      });
      setFeedback({ type: 'ok', text: `Aset medis ${asNama} berhasil didaftarkan.` });
      setModalAsetOpen(false);
      setAsKode('');
      setAsNama('');
      await loadMutuDanAset();
    } catch (err) {
      setFeedback({ type: 'err', text: pesanErrorApi(err, 'Gagal menambahkan aset medis.') });
    }
  };

  const handleCreateInsiden = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const firstStafId = stafRows[0]?.staf_id ? String(stafRows[0].staf_id) : undefined;
      await simrsApi.laporInsiden({
        unit_id: inUnitId,
        ...(firstStafId ? { pelapor_staf_id: firstStafId } : {}),
        jenis: inJenis,
        tingkat_keparahan: inSeverity,
        deskripsi: inDeskripsi.trim(),
        status: 'DILAPORKAN',
        tgl: getTodayIsoWib()
      });
      setFeedback({ type: 'ok', text: 'Laporan insiden keselamatan pasien berhasil dicatat.' });
      setModalInsidenOpen(false);
      setInDeskripsi('');
      await loadMutuDanAset();
    } catch (err) {
      setFeedback({ type: 'err', text: pesanErrorApi(err, 'Gagal mencatat laporan insiden.') });
    }
  };

  const handleExportAuditCsv = async () => {
    setExportingCsv(true);
    setFeedback(null);
    try {
      const res = await simrsApi.exportAuditCsv({
        ...(auditAksi ? { aksi: auditAksi } : {}),
        ...(auditQuery.trim() ? { q: auditQuery.trim() } : {}),
        sort_dir: auditSort
      });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-log-ftsd-mc-${getTodayIsoWib()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setFeedback({ type: 'ok', text: 'Berkas CSV Log Audit Sistem berhasil diunduh dari server.' });
    } catch (err) {
      setFeedback({ type: 'err', text: pesanErrorApi(err, 'Gagal mengunduh CSV Log Audit dari server.') });
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <div>
      <div className="simrs-subtabs" role="tablist" aria-label="Submodul manajemen, mutu, dan audit">
        {perms.manajemenSubtabs.includes('sdm') && (
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={subtab === 'sdm'}
            onClick={() => setSubtab('sdm')}
          >
            SDM Pegawai &amp; Akun Staf
          </button>
        )}
        {perms.manajemenSubtabs.includes('fasilitas') && (
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={subtab === 'fasilitas'}
            onClick={() => setSubtab('fasilitas')}
          >
            Master Unit, Ruangan &amp; Layanan
          </button>
        )}
        {perms.manajemenSubtabs.includes('mutu-aset') && (
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={subtab === 'mutu-aset'}
            onClick={() => setSubtab('mutu-aset')}
          >
            Aset Medis &amp; Insiden Keselamatan
          </button>
        )}
        {perms.manajemenSubtabs.includes('audit-laporan') && (
          <button
            type="button"
            role="tab"
            className="subtab-btn"
            aria-selected={subtab === 'audit-laporan'}
            onClick={() => setSubtab('audit-laporan')}
          >
            Laporan Eksekutif &amp; Audit Log CSV
          </button>
        )}
      </div>

      {feedback && (
        <div className={`banner-alert ${feedback.type === 'ok' ? 'banner-ok' : 'banner-error'}`}>
          {feedback.text}
        </div>
      )}

      {subtab === 'sdm' && isAdmin && (
        <div className="surface-card">
          <div className="surface-card-header">
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <label htmlFor="staf-q" className="field-label">
                Cari Pegawai:
              </label>
              <input
                id="staf-q"
                type="text"
                className="field-input"
                style={{ width: '260px', minHeight: '40px' }}
                placeholder="Nama, NIP, jabatan..."
                value={stafQuery}
                onChange={(e) => {
                  setStafQuery(e.target.value);
                  setStafPage(1);
                }}
              />
            </div>
            <button type="button" className="btn btn-navy btn-sm" onClick={openTambahStaf}>
              Tambah Pegawai RS
            </button>
          </div>

          {stafLoading ? (
            <div className="surface-card-body">
              <StatePanel kind="loading" title="Memuat data SDM rumah sakit..." />
            </div>
          ) : stafError ? (
            <div className="surface-card-body">
              <StatePanel kind="error" title="Gagal Memuat Pegawai" description={stafError} onRetry={loadStaf} />
            </div>
          ) : stafRows.length === 0 ? (
            <div className="surface-card-body">
              <StatePanel kind="empty" title="Tidak ada pegawai yang sesuai pencarian." />
            </div>
          ) : (
            <>
              <div className="table-scroll">
                <table className="clinical-table">
                  <thead>
                    <tr>
                      <th>NIP</th>
                      <th>Nama &amp; Jabatan</th>
                      <th>Profesi &amp; Unit</th>
                      <th>Akun SIMRS</th>
                      <th>Aksi SDM</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stafRows.map((s) => (
                      <tr key={String(s.staf_id)}>
                        <td className="tabular-nums">
                          <strong>{String(s.nip)}</strong>
                        </td>
                        <td>
                          <strong>{String(s.nama)}</strong>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                            {String(s.jabatan ?? '')}
                          </div>
                        </td>
                        <td>
                          {String(s.profesi_nama ?? '-')}
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                            {String(s.unit_nama ?? '-')}
                          </div>
                        </td>
                        <td>
                          {s.akun_username ? (
                            <span className="status-tag tag-ok">
                              @{String(s.akun_username)} ({String(s.akun_peran)}
                              {s.akun_sub_peran ? `:${String(s.akun_sub_peran)}` : ''})
                            </span>
                          ) : (
                            <span className="status-tag tag-neutral">Belum ada akun</span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => openEditStaf(s)}
                            >
                              Edit
                            </button>
                            {isSuperadmin && !s.akun_username && (
                              <button
                                type="button"
                                className="btn btn-teal btn-sm"
                                onClick={() => setAkunStafTarget(s)}
                              >
                                Buat Akun
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                meta={stafMeta}
                page={stafPage}
                perPage={stafPerPage}
                rowCount={stafRows.length}
                loading={stafLoading}
                onPageChange={setStafPage}
                onPerPageChange={(n) => {
                  setStafPerPage(n);
                  setStafPage(1);
                }}
              />
            </>
          )}
        </div>
      )}

      {subtab === 'fasilitas' && (
        <div>
          <div className="surface-card">
            <div className="surface-card-header">
              <h2 style={{ fontSize: '1.08rem' }}>Master Ruangan &amp; Instalasi Rumah Sakit ({rooms.length})</h2>
              {perms.canCreateRuangan && (
                <button type="button" className="btn btn-navy btn-sm" onClick={() => setModalRuangOpen(true)}>
                  Tambah Ruangan Baru
                </button>
              )}
            </div>
            {fasLoading ? (
              <div className="surface-card-body">
                <StatePanel kind="loading" title="Memuat master fasilitas rumah sakit..." />
              </div>
            ) : (
              <div className="table-scroll">
                <table className="clinical-table">
                  <thead>
                    <tr>
                      <th>Kode</th>
                      <th>Nama Ruangan</th>
                      <th>Kategori</th>
                      <th>Lantai</th>
                      <th>Kapasitas</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rooms.map((r) => (
                      <tr key={r.ruangan_id}>
                        <td>
                          <strong>{r.kode}</strong>
                        </td>
                        <td>{r.nama}</td>
                        <td>{r.jenis}</td>
                        <td className="tabular-nums">Lantai {r.lantai ?? 1}</td>
                        <td className="tabular-nums">{r.kapasitas}</td>
                        <td>
                          <span className="status-tag tag-ok">{r.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="surface-card">
            <div className="surface-card-header">
              <h2 style={{ fontSize: '1.08rem' }}>Katalog Layanan &amp; Tindakan Medis ({layananRows.length})</h2>
            </div>
            <div className="table-scroll" style={{ maxHeight: '420px', overflowY: 'auto' }}>
              <table className="clinical-table">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Nama Layanan / Tindakan</th>
                    <th>Kategori</th>
                    <th>ICD-9-CM</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {layananRows.map((l) => (
                    <tr key={String(l.layanan_id)}>
                      <td>
                        <strong>{String(l.kode ?? '-')}</strong>
                      </td>
                      <td>{String(l.nama)}</td>
                      <td>{String(l.kategori)}</td>
                      <td className="tabular-nums">{String(l.kode_icd9 ?? '-')}</td>
                      <td>
                        <span className={`status-tag ${l.aktif ? 'tag-ok' : 'tag-neutral'}`}>
                          {l.aktif ? 'AKTIF' : 'NONAKTIF'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subtab === 'mutu-aset' && (
        <div>
          {mutuLoading ? (
            <StatePanel kind="loading" title="Memuat inventaris aset medis dan laporan insiden..." />
          ) : mutuError ? (
            <StatePanel kind="error" title="Gagal Memuat Modul Mutu" description={mutuError} onRetry={loadMutuDanAset} />
          ) : (
            <>
              {perms.canManageAset && (
                <div className="surface-card">
                  <div className="surface-card-header">
                    <h2 style={{ fontSize: '1.08rem' }}>Inventaris Aset Alat Medis &amp; Kalibrasi</h2>
                    <button type="button" className="btn btn-navy btn-sm" onClick={() => setModalAsetOpen(true)}>
                      Daftarkan Aset Medis
                    </button>
                  </div>
                  {asetRows.length === 0 ? (
                    <div className="surface-card-body">
                      <StatePanel kind="empty" title="Belum ada aset alat medis terdaftar." />
                    </div>
                  ) : (
                    <>
                      <div className="table-scroll">
                        <table className="clinical-table">
                          <thead>
                            <tr>
                              <th>Kode Aset</th>
                              <th>Nama Peralatan Medis</th>
                              <th>Lokasi Ruangan</th>
                              <th>Nilai Perolehan</th>
                              <th>Kondisi &amp; Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {asetRows.map((a) => (
                              <tr key={String(a.aset_id)}>
                                <td>
                                  <strong>{String(a.kode)}</strong>
                                </td>
                                <td>
                                  <strong>{String(a.nama)}</strong>
                                  <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                                    {String(a.kategori)}
                                  </div>
                                </td>
                                <td>{String(a.nama_ruangan ?? '-')}</td>
                                <td className="tabular-nums">{formatRupiah(a.harga_perolehan)}</td>
                                <td>
                                  <span className="status-tag tag-ok">
                                    {String(a.kondisi)} • {String(a.status)}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <PaginationBar
                        meta={asetMeta}
                        page={asetPage}
                        perPage={asetPerPage}
                        rowCount={asetRows.length}
                        onPageChange={setAsetPage}
                        onPerPageChange={(n) => {
                          setAsetPerPage(n);
                          setAsetPage(1);
                        }}
                      />
                    </>
                  )}
                </div>
              )}

              <div className="surface-card">
                <div className="surface-card-header">
                  <h2 style={{ fontSize: '1.08rem' }}>Pelaporan Insiden Keselamatan Pasien (Komite Mutu RS)</h2>
                  <button type="button" className="btn btn-navy btn-sm" onClick={() => setModalInsidenOpen(true)}>
                    Laporkan Insiden Baru
                  </button>
                </div>
                {insidenRows.length === 0 ? (
                  <div className="surface-card-body">
                    <StatePanel kind="empty" title="Tidak ada laporan insiden keselamatan pasien (Zero Incident)." />
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table className="clinical-table">
                      <thead>
                        <tr>
                          <th>Tanggal</th>
                          <th>Unit</th>
                          <th>Jenis &amp; Keparahan</th>
                          <th>Kronologi Singkat</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {insidenRows.map((ins) => (
                          <tr key={String(ins.insiden_id)}>
                            <td className="tabular-nums">{formatTanggalId(String(ins.tgl_iso ?? ins.tgl ?? ''))}</td>
                            <td>{String(ins.nama_unit ?? '-')}</td>
                            <td>
                              <strong>{String(ins.jenis)}</strong> ({String(ins.tingkat_keparahan)})
                            </td>
                            <td>{String(ins.deskripsi)}</td>
                            <td>
                              <span className="status-tag tag-warn">{String(ins.status)}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {subtab === 'audit-laporan' && isAdmin && (
        <div>
          {ringkasanLaporan && (
            <div className="bed-summary-strip">
              <div className="metric-tile">
                <div className="metric-tile-label">Kunjungan Periode Bulan Berjalan</div>
                <div className="metric-tile-value">
                  {String(ringkasanLaporan.total_kunjungan ?? ringkasanLaporan.jumlah_kunjungan ?? 0)}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-tile-label">Pendapatan Terbukukan Bulan Ini</div>
                <div className="metric-tile-value">
                  {formatRupiah(ringkasanLaporan.total_pendapatan ?? ringkasanLaporan.pendapatan ?? 0)}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-tile-label">Total Aktivitas Audit Sesuai Filter</div>
                <div className="metric-tile-value">{Number(auditMeta?.total ?? auditRows.length)}</div>
              </div>
            </div>
          )}

          <div className="surface-card">
            <div className="surface-card-header">
              <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <select
                  aria-label="Filter jenis aksi audit"
                  className="field-select"
                  style={{ width: 'auto', minHeight: '40px' }}
                  value={auditAksi}
                  onChange={(e) => {
                    setAuditAksi(e.target.value);
                    setAuditPage(1);
                  }}
                >
                  <option value="">Semua Aksi</option>
                  <option value="LOGIN">LOGIN</option>
                  <option value="INSERT">INSERT</option>
                  <option value="UPDATE">UPDATE</option>
                  <option value="DELETE">DELETE</option>
                </select>
                <select
                  aria-label="Urutan waktu audit"
                  className="field-select"
                  style={{ width: 'auto', minHeight: '40px' }}
                  value={auditSort}
                  onChange={(e) => {
                    setAuditSort(e.target.value as 'desc' | 'asc');
                    setAuditPage(1);
                  }}
                >
                  <option value="desc">Terbaru</option>
                  <option value="asc">Terlama</option>
                </select>
                <input
                  type="text"
                  aria-label="Cari catatan log audit"
                  className="field-input"
                  style={{ width: '240px', minHeight: '40px' }}
                  placeholder="Cari pengguna, tabel, keterangan..."
                  value={auditQuery}
                  onChange={(e) => {
                    setAuditQuery(e.target.value);
                    setAuditPage(1);
                  }}
                />
              </div>

              <button
                type="button"
                className="btn btn-navy btn-sm"
                disabled={exportingCsv}
                onClick={handleExportAuditCsv}
              >
                {exportingCsv ? 'Menyiapkan CSV...' : 'Unduh CSV Audit (Server)'}
              </button>
            </div>

            {auditLoading ? (
              <div className="surface-card-body">
                <StatePanel kind="loading" title="Memuat jejak audit basis data dari backend..." />
              </div>
            ) : auditError ? (
              <div className="surface-card-body">
                <StatePanel kind="error" title="Gagal Memuat Audit Log" description={auditError} onRetry={loadAuditDanLaporan} />
              </div>
            ) : auditRows.length === 0 ? (
              <div className="surface-card-body">
                <StatePanel kind="empty" title="Tidak ada catatan log audit yang sesuai filter." />
              </div>
            ) : (
              <>
                <div className="table-scroll">
                  <table className="clinical-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Waktu</th>
                        <th>Pengguna &amp; Peran</th>
                        <th>Aksi &amp; Tabel</th>
                        <th>Keterangan Aktivitas</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditRows.map((a, idx) => (
                        <tr key={String(a.audit_id ?? a.log_id ?? idx)}>
                          <td className="tabular-nums">#{String(a.audit_id ?? a.log_id ?? idx + 1)}</td>
                          <td className="tabular-nums">{String(a.waktu ?? '').slice(0, 19).replace('T', ' ')}</td>
                          <td>
                            <strong>{String(a.username ?? a.nama_pengguna ?? a.user_ref ?? 'Sistem')}</strong>
                            <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                              {String(a.peran_pengguna ?? a.peran ?? a.user_ref ?? '-')}
                            </div>
                          </td>
                          <td>
                            <span className="status-tag tag-info">{String(a.aksi ?? '')}</span>{' '}
                            <span style={{ fontSize: '0.8rem' }}>{String(a.tabel ?? '')}</span>
                          </td>
                          <td>{String(a.keterangan ?? '-')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <PaginationBar
                  meta={auditMeta}
                  page={auditPage}
                  perPage={auditPerPage}
                  rowCount={auditRows.length}
                  loading={auditLoading}
                  onPageChange={setAuditPage}
                  onPerPageChange={(n) => {
                    setAuditPerPage(n);
                    setAuditPage(1);
                  }}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Pegawai */}
      <ModalDialog
        open={modalStafOpen}
        title={editingStafId ? 'Edit Data Pegawai Rumah Sakit' : 'Registrasi Pegawai & Tenaga Medis Baru'}
        maxWidth="760px"
        onClose={() => setModalStafOpen(false)}
      >
        <form onSubmit={handleSaveStaf}>
          <div className="form-grid-3">
            <div className="field-group">
              <label className="field-label" htmlFor="st-nip">
                NIP *
              </label>
              <input
                id="st-nip"
                type="text"
                className="field-input"
                placeholder="NIP-RS-401"
                value={stNip}
                onChange={(e) => setStNip(e.target.value)}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="st-nama">
                Nama Lengkap &amp; Gelar *
              </label>
              <input
                id="st-nama"
                type="text"
                className="field-input"
                value={stNama}
                onChange={(e) => setStNama(e.target.value)}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="st-jk">
                Jenis Kelamin *
              </label>
              <select
                id="st-jk"
                className="field-select"
                value={stJk}
                onChange={(e) => setStJk(e.target.value as 'L' | 'P')}
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
          </div>

          <div className="form-grid-3">
            <div className="field-group">
              <label className="field-label" htmlFor="st-dob">
                Tanggal Lahir *
              </label>
              <input
                id="st-dob"
                type="date"
                className="field-input"
                min={getMinBirthDateIsoWib()}
                max={getTodayIsoWib()}
                value={stDob}
                onChange={(e) => setStDob(e.target.value)}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="st-hp">
                Nomor Telepon *
              </label>
              <input
                id="st-hp"
                type="tel"
                inputMode="numeric"
                className="field-input"
                value={stHp}
                onChange={(e) => setStHp(sanitizePhoneInput(e.target.value))}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="st-em">
                Email Resmi
              </label>
              <input
                id="st-em"
                type="email"
                className="field-input"
                value={stEmail}
                onChange={(e) => setStEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-3">
            <div className="field-group">
              <label className="field-label" htmlFor="st-pf">
                Profesi *
              </label>
              <select
                id="st-pf"
                className="field-select"
                value={stProfesiId}
                onChange={(e) => setStProfesiId(e.target.value)}
                required
              >
                {profesiList.map((pf) => (
                  <option key={String(pf.profesi_id)} value={String(pf.profesi_id)}>
                    {String(pf.nama)}
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="st-un">
                Unit Penempatan *
              </label>
              <select
                id="st-un"
                className="field-select"
                value={stUnitId}
                onChange={(e) => setStUnitId(e.target.value)}
                required
              >
                {units.map((u) => (
                  <option key={u.unit_id} value={u.unit_id}>
                    {u.nama}
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="st-jb">
                Jabatan *
              </label>
              <input
                id="st-jb"
                type="text"
                className="field-input"
                value={stJabatan}
                onChange={(e) => setStJabatan(e.target.value)}
                required
              />
            </div>
          </div>

          <AddressInput value={stAddress} onChange={setStAddress} legacyAddress={stLegacyAddr} />

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-outline" onClick={() => setModalStafOpen(false)}>
              Batal
            </button>
            <button type="submit" className="btn btn-navy">
              Simpan Data Pegawai
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Buat Akun Staf */}
      <ModalDialog
        open={akunStafTarget !== null}
        title={`Buat Akun Login SIMRS: ${String(akunStafTarget?.nama ?? '')}`}
        onClose={() => setAkunStafTarget(null)}
      >
        <form onSubmit={handleCreateAkunStaf}>
          <div className="form-grid-2">
            <div className="field-group">
              <label className="field-label" htmlFor="ak-u">
                Username *
              </label>
              <input
                id="ak-u"
                type="text"
                className="field-input"
                value={akUser}
                onChange={(e) => setAkUser(e.target.value.replace(/\s+/g, ''))}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="ak-p">
                Kata Sandi Awal (min. 8 karakter) *
              </label>
              <input
                id="ak-p"
                type="password"
                minLength={8}
                className="field-input"
                value={akPass}
                onChange={(e) => setAkPass(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field-group">
              <label className="field-label" htmlFor="ak-pr">
                Peran RBAC *
              </label>
              <select
                id="ak-pr"
                className="field-select"
                value={akPeran}
                onChange={(e) =>
                  setAkPeran(e.target.value as 'DOKTER' | 'ADMIN_LOKAL' | 'STAFF' | 'SUPERADMIN')
                }
              >
                <option value="DOKTER">DOKTER (Medis / DPJP)</option>
                <option value="STAFF">STAFF (Perawat / Resepsionis)</option>
                <option value="ADMIN_LOKAL">ADMIN LOKAL (Manajemen RS)</option>
                <option value="SUPERADMIN">SUPERADMIN</option>
              </select>
            </div>
            {akPeran === 'STAFF' && (
              <div className="field-group">
                <label className="field-label" htmlFor="ak-sub">
                  Sub-Peran Staf *
                </label>
                <select
                  id="ak-sub"
                  className="field-select"
                  value={akSub}
                  onChange={(e) => setAkSub(e.target.value as 'PERAWAT' | 'RESEPSIONIS')}
                >
                  <option value="PERAWAT">PERAWAT</option>
                  <option value="RESEPSIONIS">RESEPSIONIS / KASIR</option>
                </select>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-outline" onClick={() => setAkunStafTarget(null)}>
              Batal
            </button>
            <button type="submit" className="btn btn-navy">
              Aktifkan Akun Staf
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Tambah Ruangan */}
      <ModalDialog
        open={modalRuangOpen}
        title="Tambah Ruangan Fasilitas Rumah Sakit"
        onClose={() => setModalRuangOpen(false)}
      >
        <form onSubmit={handleCreateRuang}>
          <div className="form-grid-2">
            <div className="field-group">
              <label className="field-label" htmlFor="rg-kd">
                Kode Ruangan *
              </label>
              <input
                id="rg-kd"
                type="text"
                className="field-input"
                placeholder="RG-POLI-MATA"
                value={rgKode}
                onChange={(e) => setRgKode(e.target.value)}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="rg-nm">
                Nama Ruangan *
              </label>
              <input
                id="rg-nm"
                type="text"
                className="field-input"
                value={rgNama}
                onChange={(e) => setRgNama(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="form-grid-4">
            <div className="field-group">
              <label className="field-label" htmlFor="rg-un">
                Unit *
              </label>
              <select
                id="rg-un"
                className="field-select"
                value={rgUnitId}
                onChange={(e) => setRgUnitId(e.target.value)}
              >
                {units.map((u) => (
                  <option key={u.unit_id} value={u.unit_id}>
                    {u.nama}
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="rg-jn">
                Jenis *
              </label>
              <select
                id="rg-jn"
                className="field-select"
                value={rgJenis}
                onChange={(e) => setRgJenis(e.target.value)}
              >
                <option value="POLI">POLI</option>
                <option value="BANGSAL">BANGSAL</option>
                <option value="IGD">IGD</option>
                <option value="OK">OK</option>
                <option value="PENUNJANG">PENUNJANG</option>
              </select>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="rg-lt">
                Lantai
              </label>
              <input
                id="rg-lt"
                type="number"
                min={1}
                className="field-input"
                value={rgLantai}
                onChange={(e) => setRgLantai(Number(e.target.value))}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="rg-kp">
                Kapasitas
              </label>
              <input
                id="rg-kp"
                type="number"
                min={1}
                className="field-input"
                value={rgKapasitas}
                onChange={(e) => setRgKapasitas(Number(e.target.value))}
              />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-outline" onClick={() => setModalRuangOpen(false)}>
              Batal
            </button>
            <button type="submit" className="btn btn-navy">
              Simpan Ruangan
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Tambah Aset */}
      <ModalDialog
        open={modalAsetOpen}
        title="Registrasi Aset Peralatan Medis"
        onClose={() => setModalAsetOpen(false)}
      >
        <form onSubmit={handleCreateAset}>
          <div className="form-grid-2">
            <div className="field-group">
              <label className="field-label" htmlFor="as-kd">
                Kode Inventaris Aset *
              </label>
              <input
                id="as-kd"
                type="text"
                className="field-input"
                placeholder="AST-USG-006"
                value={asKode}
                onChange={(e) => setAsKode(e.target.value)}
                required
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="as-nm">
                Nama Alat Medis *
              </label>
              <input
                id="as-nm"
                type="text"
                className="field-input"
                value={asNama}
                onChange={(e) => setAsNama(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="form-grid-3">
            <div className="field-group">
              <label className="field-label" htmlFor="as-kt">
                Kategori *
              </label>
              <select
                id="as-kt"
                className="field-select"
                value={asKategori}
                onChange={(e) => setAsKategori(e.target.value)}
              >
                <option value="ALKES_KRITIS">Alkes Kritis</option>
                <option value="DIAGNOSTIK">Diagnostik</option>
                <option value="BEDAH">Bedah Sentral</option>
                <option value="UMUM">Fasilitas Umum</option>
              </select>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="as-rg">
                Ruangan Penempatan
              </label>
              <select
                id="as-rg"
                className="field-select"
                value={asRuanganId}
                onChange={(e) => setAsRuanganId(e.target.value)}
              >
                {rooms.map((r) => (
                  <option key={r.ruangan_id} value={r.ruangan_id}>
                    {r.nama}
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="as-hr">
                Harga Perolehan (Rp)
              </label>
              <input
                id="as-hr"
                type="number"
                min={0}
                className="field-input"
                value={asHarga}
                onChange={(e) => setAsHarga(Number(e.target.value))}
              />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-outline" onClick={() => setModalAsetOpen(false)}>
              Batal
            </button>
            <button type="submit" className="btn btn-navy">
              Simpan Aset
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Lapor Insiden */}
      <ModalDialog
        open={modalInsidenOpen}
        title="Formulir Pelaporan Insiden Keselamatan Pasien"
        onClose={() => setModalInsidenOpen(false)}
      >
        <form onSubmit={handleCreateInsiden}>
          <div className="form-grid-3">
            <div className="field-group">
              <label className="field-label" htmlFor="in-un">
                Unit Kejadian *
              </label>
              <select
                id="in-un"
                className="field-select"
                value={inUnitId}
                onChange={(e) => setInUnitId(e.target.value)}
              >
                {units.map((u) => (
                  <option key={u.unit_id} value={u.unit_id}>
                    {u.nama}
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="in-jn">
                Klasifikasi Insiden *
              </label>
              <select
                id="in-jn"
                className="field-select"
                value={inJenis}
                onChange={(e) => setInJenis(e.target.value)}
              >
                <option value="KEJADIAN_NYARIS_CEDERA">Kejadian Nyaris Cedera (KNC)</option>
                <option value="KEJADIAN_TIDAK_CEDERA">Kejadian Tidak Cedera (KTC)</option>
                <option value="KEJADIAN_TIDAK_DIHARAPKAN">Kejadian Tidak Diharapkan (KTD)</option>
              </select>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="in-sv">
                Grading Risiko *
              </label>
              <select
                id="in-sv"
                className="field-select"
                value={inSeverity}
                onChange={(e) => setInSeverity(e.target.value)}
              >
                <option value="RENDAH">Rendah (Biru/Hijau)</option>
                <option value="SEDANG">Sedang (Kuning)</option>
                <option value="TINGGI">Tinggi (Merah)</option>
              </select>
            </div>
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="in-ds">
              Kronologi &amp; Tindakan Segera *
            </label>
            <textarea
              id="in-ds"
              className="field-textarea"
              value={inDeskripsi}
              onChange={(e) => setInDeskripsi(e.target.value)}
              required
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-outline" onClick={() => setModalInsidenOpen(false)}>
              Batal
            </button>
            <button type="submit" className="btn btn-navy">
              Kirim Laporan Insiden
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
