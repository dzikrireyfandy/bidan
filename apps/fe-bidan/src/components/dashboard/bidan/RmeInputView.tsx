import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { apiClient } from '../../../api/client';
import { pesanErrorApi } from '../../../api/errors';
import {
  GUID_CLIENT_REGEX,
  MasterLayananRow,
  NotifyFn,
  RmeHandoff,
  resolvePatientRecord as resolvePatientRecordBase
} from '../helpers';

interface RmeInputViewProps {
  notify: NotifyFn;
  queue: any[];
  patients: any[];
  masterLayananList: MasterLayananRow[];
  masterObatList: Array<{ obat_id: string; nama_generik: string; harga_jual: number; satuan?: string }>;
  handoff?: RmeHandoff | null;
  onHandoffConsumed?: () => void;
}

export const RmeInputView: React.FC<RmeInputViewProps> = ({
  notify,
  queue,
  patients,
  masterLayananList,
  masterObatList,
  handoff,
  onHandoffConsumed
}) => {
  const [masterDiagnosaList, setMasterDiagnosaList] = useState<Array<{
    diagnosa_id: string;
    kode_icd: string;
    nama: string;
  }>>([]);
  const [rmeDiagnosaId, setRmeDiagnosaId] = useState<string>('');
  const [rmeKoreksiDariId, setRmeKoreksiDariId] = useState<string | null>(null);
  const [rmeKoreksiLabel, setRmeKoreksiLabel] = useState<string | null>(null);
  const [rmeAlergiWarning, setRmeAlergiWarning] = useState<string | null>(null);
  const [rmeOverrideAlergi, setRmeOverrideAlergi] = useState<boolean>(false);
  const [rmeAlasanOverride, setRmeAlasanOverride] = useState<string>('');
  const [rmeQueueFilter, setRmeQueueFilter] = useState<string>('');
  const [rmeLeftMode, setRmeLeftMode] = useState<'antrean' | 'pasien'>('antrean');
  const [selectedRmePatient, setSelectedRmePatient] = useState<any>(null);
  const [isSavingRme, setIsSavingRme] = useState<boolean>(false);
  const [rmeLayananId, setRmeLayananId] = useState<string>('');
  const [rmePickObatId, setRmePickObatId] = useState<string>('');
  const [rmePickObatQty, setRmePickObatQty] = useState<number>(1);
  const [rmeObatItems, setRmeObatItems] = useState<Array<{
    obat_id: string;
    nama: string;
    qty: number;
    harga_satuan: number;
  }>>([]);
  const [rmeForm, setRmeForm] = useState({
    tekanan_darah_sistolik: '',
    tekanan_darah_diastolik: '',
    tinggi_fundus: '',
    djj: '',
    berat_badan: '',
    usia_kehamilan: '',
    presentasi: '',
    keluhan: '',
    pemeriksaan_fisik: '',
    diagnosa: '',
    kode_icd10: '',
    tindakan_resep: '',
    protokol_tambahan: '',
    catatan_edukasi: '',
    tgl_kontrol_ulang: ''
  });

  const queueList = queue;
  const registeredPatients = patients;
  const resolvePatientRecord = (raw: any) => resolvePatientRecordBase(raw, registeredPatients, queueList);

  useEffect(() => {
    apiClient
      .post('/master/diagnosa/list', { limit: 200 })
      .then((res) => {
        if (Array.isArray(res.data?.data)) {
          setMasterDiagnosaList(
            res.data.data.map((d: any) => ({
              diagnosa_id: String(d.diagnosa_id || ''),
              kode_icd: String(d.kode_icd || '-'),
              nama: String(d.nama || '')
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  const selectPatientForRme = (patient: any, _switchView = false) => {
    const resolved = resolvePatientRecord(patient);
    if (!resolved) return;
    setSelectedRmePatient(resolved);
    if (resolved.layanan_id && GUID_CLIENT_REGEX.test(resolved.layanan_id)) {
      setRmeLayananId(resolved.layanan_id);
    }
  };

  useEffect(() => {
    if (!handoff) return;
    selectPatientForRme(handoff.patient);
    if (handoff.koreksiDariId !== undefined) setRmeKoreksiDariId(handoff.koreksiDariId);
    if (handoff.koreksiLabel !== undefined) setRmeKoreksiLabel(handoff.koreksiLabel);
    if (handoff.prefill) setRmeForm((prev) => ({ ...prev, ...handoff.prefill }));
    onHandoffConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handoff]);

    const handleAddRmeObat = () => {
      if (!rmePickObatId) return;
      const found = masterObatList.find((o) => o.obat_id === rmePickObatId);
      if (!found) return;
      const qty = Math.max(1, Number(rmePickObatQty) || 1);
      setRmeObatItems((prev) => {
        const existingIdx = prev.findIndex((x) => x.obat_id === found.obat_id);
        if (existingIdx >= 0) {
          return prev.map((x, i) => (i === existingIdx ? { ...x, qty: x.qty + qty } : x));
        }
        return [
          ...prev,
          {
            obat_id: found.obat_id,
            nama: found.nama_generik,
            qty,
            harga_satuan: found.harga_jual
          }
        ];
      });
      setRmePickObatId('');
      setRmePickObatQty(1);
    };

    const handleSaveRme = async () => {
      const activePatient = resolvePatientRecord(selectedRmePatient);
      if (!activePatient) {
        notify('Pilih pasien dari daftar antrean atau daftar pasien di panel kiri terlebih dahulu.', 'error');
        return;
      }

      // Validasi kelengkapan identitas dari record pasien aktif (bukan input NIK terpisah)
      const missingIdentityFields: string[] = [];
      if (!activePatient.pasien_id || !GUID_CLIENT_REGEX.test(activePatient.pasien_id)) {
        missingIdentityFields.push('ID Rekam Medis (UUID)');
      }
      if (!activePatient.nama || activePatient.nama.trim().length < 2) {
        missingIdentityFields.push('Nama Lengkap');
      }
      if (!activePatient.nik || !/^\d{16}$/.test(activePatient.nik)) {
        missingIdentityFields.push('NIK (16 digit angka)');
      }
      if (missingIdentityFields.length > 0) {
        notify(
          `Data pasien terpilih (${activePatient.nama || 'Pasien'}) belum lengkap pada field: ${missingIdentityFields.join(', ')}.`,
          'error'
        );
        return;
      }

      const sistolik = Number(rmeForm.tekanan_darah_sistolik);
      const diastolik = Number(rmeForm.tekanan_darah_diastolik);
      if (!sistolik || sistolik < 50 || sistolik > 260) {
        notify('Tekanan darah Sistolik wajib diisi (50 - 260 mmHg).', 'error');
        return;
      }
      if (!diastolik || diastolik < 30 || diastolik > 160) {
        notify('Tekanan darah Diastolik wajib diisi (30 - 160 mmHg).', 'error');
        return;
      }
      if (!rmeForm.keluhan || rmeForm.keluhan.trim().length < 3) {
        notify('Keluhan pasien (S — Subjektif) wajib diisi minimal 3 karakter.', 'error');
        return;
      }
      if (!rmeForm.diagnosa || rmeForm.diagnosa.trim().length < 3) {
        notify('Diagnosa klinis (A — Asesmen) wajib diisi minimal 3 karakter.', 'error');
        return;
      }

      const obatSummaryText = rmeObatItems.map((o) => `${o.nama} (${o.qty}x)`).join(', ');
      const combinedPlan = [rmeForm.tindakan_resep.trim(), obatSummaryText ? `Resep: ${obatSummaryText}` : '']
        .filter(Boolean)
        .join(' | ');

      if (!combinedPlan) {
        notify('Isi rencana tindakan (P — Plan) atau tambahkan minimal satu resep obat.', 'error');
        return;
      }

      setIsSavingRme(true);
      const pasienNama = activePatient.nama;
      const validLayananId =
        rmeLayananId && GUID_CLIENT_REGEX.test(rmeLayananId.trim()) ? rmeLayananId.trim() : undefined;
      const validDiagnosaId =
        rmeDiagnosaId && GUID_CLIENT_REGEX.test(rmeDiagnosaId.trim()) ? rmeDiagnosaId.trim() : undefined;
      const validKoreksiId =
        rmeKoreksiDariId && GUID_CLIENT_REGEX.test(rmeKoreksiDariId.trim()) ? rmeKoreksiDariId.trim() : undefined;

      try {
        await apiClient.post('/klinis/rme/simpan', {
          pasien_id: activePatient.pasien_id,
          layanan_id: validLayananId,
          diagnosa_id: validDiagnosaId,
          koreksi_dari_id: validKoreksiId,
          override_alergi: rmeOverrideAlergi,
          alasan_override: rmeOverrideAlergi ? rmeAlasanOverride.trim() : undefined,
          keluhan: rmeForm.keluhan.trim(),
          pemeriksaan_fisik: [
            rmeForm.pemeriksaan_fisik.trim() || 'Kondisi umum baik',
            rmeForm.presentasi.trim() ? `Presentasi: ${rmeForm.presentasi.trim()}` : ''
          ]
            .filter(Boolean)
            .join(' | '),
          asesmen: rmeForm.diagnosa.trim(),
          rencana: combinedPlan,
          diagnosa: rmeForm.diagnosa.trim(),
          tindakan_resep: combinedPlan,
          protokol_tambahan: rmeForm.protokol_tambahan || undefined,
          sistolik,
          diastolik,
          tinggi_fundus: rmeForm.tinggi_fundus ? Number(rmeForm.tinggi_fundus) : undefined,
          djj: rmeForm.djj ? Number(rmeForm.djj) : undefined,
          berat_badan: rmeForm.berat_badan ? Number(rmeForm.berat_badan) : undefined,
          usia_kehamilan: rmeForm.usia_kehamilan || undefined,
          kode_icd10: rmeForm.kode_icd10 || undefined,
          catatan_edukasi: rmeForm.catatan_edukasi || undefined,
          tgl_kontrol_ulang: rmeForm.tgl_kontrol_ulang || undefined,
          resep_obat: rmeObatItems
            .filter((item) => GUID_CLIENT_REGEX.test(String(item.obat_id || '').trim()))
            .map((item) => ({
              obat_id: item.obat_id.trim(),
              qty: item.qty,
              harga_satuan: item.harga_satuan
            }))
        });



        notify(
          validKoreksiId
            ? `Koreksi pemeriksaan ${pasienNama} berhasil disimpan secara append-only.`
            : `Pemeriksaan ${pasienNama} tersimpan, stok obat terpotong FEFO & tagihan otomatis diterbitkan.`,
          'success'
        );
        setRmeObatItems([]);
        setRmeDiagnosaId('');
        setRmeKoreksiDariId(null);
        setRmeKoreksiLabel(null);
        setRmeAlergiWarning(null);
        setRmeOverrideAlergi(false);
        setRmeAlasanOverride('');
        setRmeForm({
          tekanan_darah_sistolik: '',
          tekanan_darah_diastolik: '',
          tinggi_fundus: '',
          djj: '',
          berat_badan: '',
          usia_kehamilan: '',
          presentasi: '',
          keluhan: '',
          pemeriksaan_fisik: '',
          diagnosa: '',
          kode_icd10: '',
          tindakan_resep: '',
          protokol_tambahan: '',
          catatan_edukasi: '',
          tgl_kontrol_ulang: ''
        });
      } catch (err) {
        if (axios.isAxiosError(err)) {
          const errBody = err.response?.data as {
            error?: { errorId?: string; message?: string; details?: { obat_alergi?: string[] } };
          } | undefined;
          const errId = errBody?.error?.errorId;
          if (errId === 'ERR-RME-01' || errId === 'ERR-RME-02') {
            const daftar = errBody?.error?.details?.obat_alergi?.join(', ');
            setRmeAlergiWarning(
              daftar
                ? `${errBody?.error?.message || 'Peringatan alergi obat'}: ${daftar}`
                : errBody?.error?.message || 'Peringatan: obat pada resep tercatat sebagai alergi pasien.'
            );
          }
        }
        // Seluruh isian formulir tetap utuh bila gagal (mis. stok tidak mencukupi / ERR-INV-01)!
        notify(pesanErrorApi(err, 'Gagal menyimpan pemeriksaan RME.'), 'error');
      } finally {
        setIsSavingRme(false);
      }
    };

  const sortedRmeQueue = [...queueList].sort((a, b) => {
    const rank = (st: string) => (st === 'DIPANGGIL' ? 0 : st === 'MENUNGGU' ? 1 : 2);
    return rank(a.status) - rank(b.status);
  });

  const effectiveMode = queueList.length === 0 ? 'pasien' : rmeLeftMode;
  const filterLower = rmeQueueFilter.toLowerCase().trim();

  const visibleQueueCards = sortedRmeQueue.filter((q) => {
    if (!filterLower) return true;
    const resolvedQ = resolvePatientRecord(q);
    return (
      String(q.nama || '').toLowerCase().includes(filterLower) ||
      String(q.no || '').toLowerCase().includes(filterLower) ||
      String(resolvedQ?.nik || '').includes(filterLower) ||
      String(resolvedQ?.no_rm || '').toLowerCase().includes(filterLower) ||
      String(q.layanan || '').toLowerCase().includes(filterLower)
    );
  });

  const visiblePatientCards = registeredPatients.filter((p) => {
    if (!filterLower) return true;
    return (
      String(p.nama || '').toLowerCase().includes(filterLower) ||
      String(p.nik || '').includes(filterLower) ||
      String(p.no_rm || '').toLowerCase().includes(filterLower)
    );
  });

  const activePatientView = resolvePatientRecord(selectedRmePatient);
  const isIdentityComplete = Boolean(
    activePatientView &&
      GUID_CLIENT_REGEX.test(activePatientView.pasien_id) &&
      activePatientView.nama.length >= 2 &&
      /^\d{16}$/.test(activePatientView.nik)
  );

  const selectedLayananObj = masterLayananList.find((l) => l.layanan_id === rmeLayananId);
  const layananTarif = selectedLayananObj?.harga || 0;
  const obatTotal = rmeObatItems.reduce((acc, o) => acc + o.harga_satuan * o.qty, 0);
  const autoBillEstimate = layananTarif + obatTotal;

  const sisNum = Number(rmeForm.tekanan_darah_sistolik) || 0;
  const diaNum = Number(rmeForm.tekanan_darah_diastolik) || 0;
  const bpStatus =
    sisNum >= 140 || diaNum >= 90
      ? { label: `${sisNum}/${diaNum} mmHg • Waspada Hipertensi`, bg: '#fef2f2', color: '#991b1b', border: '#fecaca' }
      : sisNum > 0 && diaNum > 0
      ? { label: `${sisNum}/${diaNum} mmHg • Tekanan Darah Normal`, bg: '#ecfdf5', color: '#065f46', border: '#a7f3d0' }
      : null;

  return (
    <div className="rme-workspace">
      {/* LEFT PANEL: 1-CLICK PATIENT QUEUE & DIRECTORY */}
      <div className="rme-queue-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
          <div>
            <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f172a' }}>Daftar Pasien Periksa</div>
            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>Pilih pasien untuk mengisi RME SOAP</div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.3rem', background: '#e2e8f0', padding: '0.22rem', borderRadius: '8px', marginBottom: '0.65rem' }}>
          <button
            type="button"
            onClick={() => setRmeLeftMode('antrean')}
            style={{
              padding: '0.36rem 0.4rem',
              borderRadius: '6px',
              fontSize: '0.73rem',
              fontWeight: 700,
              background: effectiveMode === 'antrean' ? '#ffffff' : 'transparent',
              color: effectiveMode === 'antrean' ? '#0f172a' : '#475569',
              boxShadow: effectiveMode === 'antrean' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
            }}
          >
            Antrean ({queueList.length})
          </button>
          <button
            type="button"
            onClick={() => setRmeLeftMode('pasien')}
            style={{
              padding: '0.36rem 0.4rem',
              borderRadius: '6px',
              fontSize: '0.73rem',
              fontWeight: 700,
              background: effectiveMode === 'pasien' ? '#ffffff' : 'transparent',
              color: effectiveMode === 'pasien' ? '#0f172a' : '#475569',
              boxShadow: effectiveMode === 'pasien' ? '0 1px 2px rgba(0,0,0,0.06)' : 'none'
            }}
          >
            Semua Pasien ({registeredPatients.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <input
            type="text"
            className="dash-input"
            placeholder="Cari nama, No. RM, atau NIK..."
            value={rmeQueueFilter}
            onChange={(e) => setRmeQueueFilter(e.target.value)}
            style={{ padding: '0.45rem 0.7rem', fontSize: '0.78rem' }}
          />
          {/^\d{16}$/.test(rmeQueueFilter.trim()) && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.42rem 0.65rem', fontSize: '0.72rem', flexShrink: 0 }}
              onClick={() => {
                const nikClean = rmeQueueFilter.trim();
                apiClient
                  .post('/public/pasien/cek', { nik: nikClean })
                  .then((res) => {
                    if (res.data?.data?.terdaftar) {
                      selectPatientForRme(
                        {
                          pasien_id: res.data.data.pasien_id,
                          nama: res.data.data.nama || 'Pasien Terdaftar',
                          nik: nikClean,
                          no_rm: res.data.data.no_rm || ''
                        },
                        false
                      );
                    } else {
                      notify('NIK belum terdaftar di database pasien.', 'error');
                    }
                  })
                  .catch(() => notify('Gagal memeriksa NIK pasien.', 'error'));
              }}
            >
              Cek
            </button>
          )}
        </div>

        <div className="rme-queue-list">
          {effectiveMode === 'antrean' ? (
            visibleQueueCards.length === 0 ? (
              <div style={{ padding: '1.5rem 0.75rem', textAlign: 'center', fontSize: '0.78rem', color: '#64748b' }}>
                Tidak ada antrean yang cocok.
              </div>
            ) : (
              visibleQueueCards.map((q, idx) => {
                const resolvedQ = resolvePatientRecord(q);
                const isSelected = Boolean(
                  activePatientView &&
                    ((resolvedQ?.pasien_id && activePatientView.pasien_id === resolvedQ.pasien_id) ||
                      (resolvedQ?.nik && activePatientView.nik === resolvedQ.nik))
                );

                return (
                  <button
                    key={q.reservasi_id || `${q.no}-${idx}`}
                    type="button"
                    className={`rme-patient-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => selectPatientForRme(resolvedQ || q, false)}
                  >
                    <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', marginBottom: '0.22rem' }}>
                      <span style={{ fontWeight: 700, color: q.status === 'DIPANGGIL' ? 'var(--color-primary)' : q.status === 'SELESAI' ? '#059669' : '#475569' }}>
                        {q.no} &bull; {q.status}
                      </span>
                      <span style={{ fontFamily: 'monospace', color: '#64748b', fontWeight: 600 }}>
                        {resolvedQ?.no_rm ? `RM ${resolvedQ.no_rm}` : ''}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {q.nama}
                      </div>
                      <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.08rem 0.38rem', borderRadius: '4px', background: '#f1f5f9', color: '#475569', flexShrink: 0 }}>
                        {resolvedQ?.jenis_kelamin || 'P'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '0.12rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {q.layanan}
                    </div>
                  </button>
                );
              })
            )
          ) : visiblePatientCards.length === 0 ? (
            <div style={{ padding: '1.5rem 0.75rem', textAlign: 'center', fontSize: '0.78rem', color: '#64748b' }}>
              Pasien tidak ditemukan.
            </div>
          ) : (
            visiblePatientCards.map((p, idx) => {
              const isSelected = Boolean(
                activePatientView &&
                  ((p.pasien_id && activePatientView.pasien_id === p.pasien_id) ||
                    (p.nik && activePatientView.nik === p.nik))
              );
              return (
                <button
                  key={p.pasien_id || idx}
                  type="button"
                  className={`rme-patient-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => selectPatientForRme(p, false)}
                >
                  <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#64748b', marginBottom: '0.18rem' }}>
                    <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--color-primary-dark)' }}>
                      RM {p.no_rm || String(idx + 1).padStart(6, '0')}
                    </span>
                    <span style={{ fontFamily: 'monospace' }}>{p.nik}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {p.nama}
                    </div>
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.08rem 0.38rem', borderRadius: '4px', background: '#f1f5f9', color: '#475569', flexShrink: 0 }}>
                      {p.jenis_kelamin === 'L' ? 'L' : 'P'}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT PANEL: REDESIGNED STRUCTURED CLINICAL SOAP WORKSPACE */}
      <div className="rme-form-panel">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          {/* 1. Active Patient Identity Banner Card */}
          <div className="rme-identity-card">
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem', minWidth: 0 }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '10px',
                  background: activePatientView ? 'var(--color-primary)' : '#e2e8f0',
                  color: activePatientView ? '#ffffff' : '#64748b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: '1rem',
                  flexShrink: 0
                }}
              >
                {activePatientView?.nama ? activePatientView.nama.charAt(0).toUpperCase() : '?'}
              </div>

              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                    {activePatientView ? activePatientView.nama : 'Belum Ada Pasien Dipilih'}
                  </span>
                  {activePatientView && (
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        padding: '0.16rem 0.5rem',
                        borderRadius: '9999px',
                        background: isIdentityComplete ? '#ecfdf5' : '#fffbeb',
                        color: isIdentityComplete ? '#065f46' : '#92400e',
                        border: `1px solid ${isIdentityComplete ? '#a7f3d0' : '#fde68a'}`
                      }}
                    >
                      {isIdentityComplete ? 'Identitas Terverifikasi' : 'Periksa Kelengkapan Data'}
                    </span>
                  )}
                </div>

                {activePatientView ? (
                  <div className="tabular-nums" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 0.9rem', marginTop: '0.3rem', fontSize: '0.76rem', color: '#475569' }}>
                    <span>
                      No. RM: <strong style={{ fontFamily: 'monospace', color: '#0f172a' }}>{activePatientView.no_rm || '-'}</strong>
                    </span>
                    <span>
                      NIK: <strong style={{ fontFamily: 'monospace', color: '#0f172a' }}>{activePatientView.nik || 'Belum diisi'}</strong>
                    </span>
                    <span>
                      JK: <strong>{activePatientView.jenis_kelamin === 'L' ? 'Laki-laki (L)' : 'Perempuan (P)'}</strong>
                    </span>
                    {activePatientView.tgl_lahir && (
                      <span>
                        Lahir: <strong>{new Date(activePatientView.tgl_lahir).toLocaleDateString('id-ID')}</strong>
                      </span>
                    )}
                    {activePatientView.no_antrean && (
                      <span style={{ color: 'var(--color-primary-dark)', fontWeight: 700 }}>
                        Antrean {activePatientView.no_antrean}
                      </span>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '0.2rem' }}>
                    Klik nama pasien pada daftar antrean atau direktori di sebelah kiri untuk memulai pemeriksaan SOAP.
                  </div>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', minWidth: '235px' }}>
              <label style={{ fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Layanan Pemeriksaan
              </label>
              <select
                className="dash-select"
                style={{ padding: '0.45rem 0.7rem', fontSize: '0.8rem', fontWeight: 600 }}
                value={rmeLayananId}
                onChange={(e) => setRmeLayananId(e.target.value)}
              >
                <option value="">-- Pilih Layanan Medis --</option>
                {masterLayananList.map((l) => (
                  <option key={l.layanan_id} value={l.layanan_id}>
                    {l.nama}{l.harga > 0 ? ` — Rp ${l.harga.toLocaleString('id-ID')}` : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 2. Section: Tanda Vital & Obstetri */}
          <div className="rme-section-box">
            <div className="rme-section-header">
              <div style={{ fontSize: '0.825rem', fontWeight: 800, color: '#0f172a' }}>
                1. Tanda Vital &amp; Pemeriksaan Obstetri
              </div>
              {bpStatus ? (
                <span
                  className="tabular-nums"
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '0.18rem 0.55rem',
                    borderRadius: '6px',
                    background: bpStatus.bg,
                    color: bpStatus.color,
                    border: `1px solid ${bpStatus.border}`
                  }}
                >
                  {bpStatus.label}
                </span>
              ) : (
                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Tanda (*) wajib diisi</span>
              )}
            </div>

            <div className="rme-vital-strip">
              <div>
                <label className="dash-label" style={{ fontSize: '0.72rem' }}>Sistolik (mmHg) *</label>
                <input
                  type="number"
                  className="dash-input tabular-nums"
                  style={{ padding: '0.46rem 0.6rem', fontSize: '0.84rem', fontWeight: 600 }}
                  placeholder="120"
                  value={rmeForm.tekanan_darah_sistolik}
                  onChange={(e) => setRmeForm({ ...rmeForm, tekanan_darah_sistolik: e.target.value })}
                />
              </div>
              <div>
                <label className="dash-label" style={{ fontSize: '0.72rem' }}>Diastolik (mmHg) *</label>
                <input
                  type="number"
                  className="dash-input tabular-nums"
                  style={{ padding: '0.46rem 0.6rem', fontSize: '0.84rem', fontWeight: 600 }}
                  placeholder="80"
                  value={rmeForm.tekanan_darah_diastolik}
                  onChange={(e) => setRmeForm({ ...rmeForm, tekanan_darah_diastolik: e.target.value })}
                />
              </div>
              <div>
                <label className="dash-label" style={{ fontSize: '0.72rem' }}>Berat Badan (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  className="dash-input tabular-nums"
                  style={{ padding: '0.46rem 0.6rem', fontSize: '0.84rem', fontWeight: 600 }}
                  placeholder="60"
                  value={rmeForm.berat_badan}
                  onChange={(e) => setRmeForm({ ...rmeForm, berat_badan: e.target.value })}
                />
              </div>
              <div>
                <label className="dash-label" style={{ fontSize: '0.72rem' }}>Usia Hamil (mgg)</label>
                <input
                  type="text"
                  className="dash-input tabular-nums"
                  style={{ padding: '0.46rem 0.6rem', fontSize: '0.84rem', fontWeight: 600 }}
                  placeholder="28"
                  value={rmeForm.usia_kehamilan}
                  onChange={(e) => setRmeForm({ ...rmeForm, usia_kehamilan: e.target.value })}
                />
              </div>
              <div>
                <label className="dash-label" style={{ fontSize: '0.72rem' }}>TFU (cm)</label>
                <input
                  type="number"
                  className="dash-input tabular-nums"
                  style={{ padding: '0.46rem 0.6rem', fontSize: '0.84rem', fontWeight: 600 }}
                  placeholder="24"
                  value={rmeForm.tinggi_fundus}
                  onChange={(e) => setRmeForm({ ...rmeForm, tinggi_fundus: e.target.value })}
                />
              </div>
              <div>
                <label className="dash-label" style={{ fontSize: '0.72rem' }}>DJJ (dpm)</label>
                <input
                  type="number"
                  className="dash-input tabular-nums"
                  style={{ padding: '0.46rem 0.6rem', fontSize: '0.84rem', fontWeight: 600 }}
                  placeholder="142"
                  value={rmeForm.djj}
                  onChange={(e) => setRmeForm({ ...rmeForm, djj: e.target.value })}
                />
              </div>
              <div>
                <label className="dash-label" style={{ fontSize: '0.72rem' }}>Presentasi</label>
                <input
                  type="text"
                  className="dash-input"
                  style={{ padding: '0.46rem 0.6rem', fontSize: '0.84rem' }}
                  placeholder="Kepala"
                  value={rmeForm.presentasi}
                  onChange={(e) => setRmeForm({ ...rmeForm, presentasi: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* 3. Section: Dokumentasi Klinis SOAP */}
          <div className="rme-section-box">
            <div className="rme-section-header">
              <div style={{ fontSize: '0.825rem', fontWeight: 800, color: '#0f172a' }}>
                2. Catatan Pemeriksaan Klinis (SOAP)
              </div>
              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Standar Rekam Medis Kebidanan</span>
            </div>

            <datalist id="rekomendasi-diagnosa-icd10">
              <option value="Z34.8 - Pengawasan Kehamilan Normal" />
              <option value="Z35.9 - Pengawasan Kehamilan Risiko Tinggi" />
              <option value="O80 - Persalinan Tunggal Spontan" />
              <option value="Z39.2 - Perawatan Masa Nifas Rutin" />
              <option value="Z30.0 - Konseling & Pelayanan Kontrasepsi (KB)" />
              <option value="Z76.2 - Pemantauan Tumbuh Kembang Bayi Sehat" />
            </datalist>

            <div className="dash-grid-2" style={{ gap: '0.9rem' }}>
              <div>
                <label className="dash-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem' }}>
                  <span className="rme-soap-tag" style={{ background: '#ede9fe', color: '#5b21b6' }}>S</span>
                  <span>Subjektif (Keluhan Pasien) *</span>
                </label>
                <textarea
                  rows={2}
                  className="dash-textarea"
                  style={{ fontSize: '0.835rem', padding: '0.55rem 0.7rem' }}
                  placeholder="Tuliskan keluhan utama dan riwayat singkat pasien..."
                  value={rmeForm.keluhan}
                  onChange={(e) => setRmeForm({ ...rmeForm, keluhan: e.target.value })}
                />
              </div>
              <div>
                <label className="dash-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem' }}>
                  <span className="rme-soap-tag" style={{ background: '#e0f2fe', color: '#0369a1' }}>O</span>
                  <span>Objektif (Pemeriksaan Fisik)</span>
                </label>
                <textarea
                  rows={2}
                  className="dash-textarea"
                  style={{ fontSize: '0.835rem', padding: '0.55rem 0.7rem' }}
                  placeholder="Keadaan umum, kesadaran, konjungtiva, ekstremitas..."
                  value={rmeForm.pemeriksaan_fisik}
                  onChange={(e) => setRmeForm({ ...rmeForm, pemeriksaan_fisik: e.target.value })}
                />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', gap: '0.5rem' }}>
                  <label className="dash-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', margin: 0 }}>
                    <span className="rme-soap-tag" style={{ background: '#fef3c7', color: '#92400e' }}>A</span>
                    <span>Asesmen (Diagnosa Kebidanan) *</span>
                  </label>
                  <input
                    type="text"
                    list="rekomendasi-diagnosa-icd10"
                    className="dash-input"
                    style={{ width: '165px', padding: '0.24rem 0.55rem', fontSize: '0.72rem' }}
                    placeholder="Kode ICD-10 (opsional)"
                    value={rmeForm.kode_icd10}
                    onChange={(e) => setRmeForm({ ...rmeForm, kode_icd10: e.target.value })}
                  />
                </div>
                <select
                  className="dash-select"
                  style={{ marginBottom: '0.45rem', padding: '0.42rem 0.6rem', fontSize: '0.8rem' }}
                  value={rmeDiagnosaId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setRmeDiagnosaId(nextId);
                    const picked = masterDiagnosaList.find((d) => d.diagnosa_id === nextId);
                    if (picked) {
                      setRmeForm({
                        ...rmeForm,
                        kode_icd10: picked.kode_icd !== '-' ? picked.kode_icd : '',
                        diagnosa: picked.nama
                      });
                    }
                  }}
                >
                  <option value="">-- Pilih dari Master Diagnosis ICD-10 (atau ketik baru di bawah) --</option>
                  {masterDiagnosaList.map((d) => (
                    <option key={d.diagnosa_id} value={d.diagnosa_id}>
                      [{d.kode_icd}] {d.nama}
                    </option>
                  ))}
                </select>
                <textarea
                  rows={2}
                  className="dash-textarea"
                  style={{ fontSize: '0.835rem', padding: '0.55rem 0.7rem' }}
                  placeholder="Contoh: Pengawasan Kehamilan Normal Rutin (ANC Terpadu)..."
                  value={rmeForm.diagnosa}
                  onChange={(e) => {
                    setRmeDiagnosaId('');
                    setRmeForm({ ...rmeForm, diagnosa: e.target.value });
                  }}
                />
              </div>
              <div>
                <label className="dash-label" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem' }}>
                  <span className="rme-soap-tag" style={{ background: '#dcfce7', color: '#166534' }}>P</span>
                  <span>Plan (Tindakan &amp; Tata Laksana) *</span>
                </label>
                <textarea
                  rows={2}
                  className="dash-textarea"
                  style={{ fontSize: '0.835rem', padding: '0.55rem 0.7rem' }}
                  placeholder="Rencana asuhan, instruksi konsumsi obat, dan edukasi..."
                  value={rmeForm.tindakan_resep}
                  onChange={(e) => setRmeForm({ ...rmeForm, tindakan_resep: e.target.value })}
                />
              </div>
            </div>
          </div>

          {/* 4. Section: Resep Obat, Protokol & Rencana Kontrol */}
          <div className="rme-section-box" style={{ background: '#f8fafc' }}>
            <div className="rme-section-header" style={{ borderBottomColor: '#e2e8f0' }}>
              <div style={{ fontSize: '0.825rem', fontWeight: 800, color: '#0f172a' }}>
                3. Resep Obat, Protokol Kebidanan &amp; Jadwal Kontrol
              </div>
              <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                Otomatis masuk ke rincian tagihan Kasir
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <select
                className="dash-select"
                style={{ flex: '1 1 220px', padding: '0.44rem 0.65rem', fontSize: '0.8rem' }}
                value={rmePickObatId}
                onChange={(e) => setRmePickObatId(e.target.value)}
              >
                <option value="">-- Pilih Obat / Vitamin / Alkes (Opsional) --</option>
                {masterObatList.map((o) => (
                  <option key={o.obat_id} value={o.obat_id}>
                    {o.nama_generik}{o.harga_jual > 0 ? ` — Rp ${o.harga_jual.toLocaleString('id-ID')}` : ''}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                className="dash-input tabular-nums"
                style={{ width: '76px', padding: '0.44rem 0.55rem', fontSize: '0.8rem' }}
                placeholder="Qty"
                value={rmePickObatQty}
                onChange={(e) => setRmePickObatQty(Math.max(1, parseInt(e.target.value, 10) || 1))}
              />
              <button
                type="button"
                disabled={!rmePickObatId}
                onClick={handleAddRmeObat}
                className="btn btn-secondary"
                style={{ padding: '0.45rem 0.85rem', fontSize: '0.78rem', borderRadius: '7px' }}
              >
                + Tambah Obat
              </button>
            </div>

            {rmeObatItems.length > 0 && (
              <div style={{ marginTop: '0.65rem', display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                {rmeObatItems.map((item) => (
                  <span
                    key={item.obat_id}
                    className="tabular-nums"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.28rem 0.65rem',
                      borderRadius: '7px',
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.76rem',
                      fontWeight: 600,
                      color: '#0f172a'
                    }}
                  >
                    <span>
                      {item.nama} ({item.qty}x &bull; Rp {(item.harga_satuan * item.qty).toLocaleString('id-ID')})
                    </span>
                    <button
                      type="button"
                      onClick={() => setRmeObatItems((prev) => prev.filter((x) => x.obat_id !== item.obat_id))}
                      style={{ color: '#dc2626', fontWeight: 800, fontSize: '0.92rem', lineHeight: 1 }}
                      aria-label="Hapus obat"
                    >
                      &times;
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="dash-grid-3" style={{ gap: '0.75rem', marginTop: '0.8rem', paddingTop: '0.8rem', borderTop: '1px solid #e2e8f0' }}>
              <div>
                <label className="dash-label" style={{ fontSize: '0.72rem' }}>Protokol Tambahan</label>
                <select
                  className="dash-select"
                  style={{ padding: '0.42rem 0.6rem', fontSize: '0.78rem' }}
                  value={rmeForm.protokol_tambahan}
                  onChange={(e) => setRmeForm({ ...rmeForm, protokol_tambahan: e.target.value })}
                >
                  <option value="">Tidak Ada</option>
                  <option value="Edukasi Tanda Bahaya Kehamilan">Edukasi Tanda Bahaya</option>
                  <option value="Inisiasi Menyusu Dini (IMD)">Inisiasi Menyusu Dini (IMD)</option>
                  <option value="Injeksi Vitamin K1 (1 mg IM)">Injeksi Vitamin K1</option>
                  <option value="Salep Mata Antibiotik Gentamisin">Salep Mata Gentamisin</option>
                  <option value="Paket Asuhan BBL Lengkap (IMD, Vit K1, Salep Mata)">Paket BBL Lengkap</option>
                </select>
              </div>
              <div>
                <label className="dash-label" style={{ fontSize: '0.72rem' }}>Catatan Edukasi</label>
                <input
                  type="text"
                  className="dash-input"
                  style={{ padding: '0.42rem 0.6rem', fontSize: '0.78rem' }}
                  placeholder="Nutrisi, tanda bahaya, istirahat..."
                  value={rmeForm.catatan_edukasi}
                  onChange={(e) => setRmeForm({ ...rmeForm, catatan_edukasi: e.target.value })}
                />
              </div>
              <div>
                <label className="dash-label" style={{ fontSize: '0.72rem' }}>Rencana Kontrol Ulang</label>
                <input
                  type="date"
                  className="dash-input tabular-nums"
                  style={{ padding: '0.42rem 0.6rem', fontSize: '0.78rem' }}
                  value={rmeForm.tgl_kontrol_ulang}
                  onChange={(e) => setRmeForm({ ...rmeForm, tgl_kontrol_ulang: e.target.value })}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Banner Mode Koreksi Kunjungan Append-Only */}
        {rmeKoreksiDariId && (
          <div
            style={{
              marginBottom: '0.85rem',
              padding: '0.75rem 1rem',
              borderRadius: '8px',
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              color: '#1e3a8a',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              flexWrap: 'wrap'
            }}
          >
            <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>
              Mode Koreksi Kunjungan Append-Only ({rmeKoreksiLabel || rmeKoreksiDariId.slice(0, 8)}) — entri asal tidak diubah.
            </span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setRmeKoreksiDariId(null);
                setRmeKoreksiLabel(null);
              }}
              style={{ padding: '0.28rem 0.65rem', fontSize: '0.74rem' }}
            >
              Batalkan Mode Koreksi
            </button>
          </div>
        )}

        {/* Banner Peringatan Red-Flag Alergi Obat (ERR-RME-01 / ERR-RME-02) */}
        {rmeAlergiWarning && (
          <div
            role="alert"
            style={{
              marginBottom: '0.85rem',
              padding: '0.85rem 1rem',
              borderRadius: '8px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#991b1b'
            }}
          >
            <div style={{ fontSize: '0.82rem', fontWeight: 800, marginBottom: '0.45rem' }}>
              {rmeAlergiWarning}
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', marginBottom: '0.45rem' }}>
              <input
                type="checkbox"
                checked={rmeOverrideAlergi}
                onChange={(e) => setRmeOverrideAlergi(e.target.checked)}
              />
              <span>Saya sudah membaca peringatan alergi obat pasien ini</span>
            </label>
            {rmeOverrideAlergi && (
              <input
                type="text"
                className="dash-input"
                placeholder="Wajib isi alasan klinis pemberian obat..."
                value={rmeAlasanOverride}
                onChange={(e) => setRmeAlasanOverride(e.target.value)}
                style={{ fontSize: '0.78rem', padding: '0.4rem 0.65rem', background: '#ffffff' }}
              />
            )}
          </div>
        )}

        {/* Bottom Auto-Billing Summary & Action Footer */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem', paddingTop: '0.95rem', borderTop: '1px solid #e2e8f0' }}>
          <div className="tabular-nums" style={{ fontSize: '0.78rem', color: '#475569', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem 0.85rem' }}>
            <span>Layanan: <strong>Rp {layananTarif.toLocaleString('id-ID')}</strong></span>
            <span>+</span>
            <span>Obat: <strong>Rp {obatTotal.toLocaleString('id-ID')}</strong></span>
            <span>=</span>
            <span style={{ fontSize: '0.85rem', color: '#0f172a' }}>
              Tagihan Kasir: <strong style={{ color: 'var(--color-primary-dark)', fontSize: '1rem' }}>Rp {autoBillEstimate.toLocaleString('id-ID')}</strong>
            </span>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button
              type="button"
              disabled={isSavingRme}
              onClick={() => {
                setRmeObatItems([]);
                setRmeDiagnosaId('');
                setRmeKoreksiDariId(null);
                setRmeKoreksiLabel(null);
                setRmeAlergiWarning(null);
                setRmeOverrideAlergi(false);
                setRmeAlasanOverride('');
                setRmeForm({
                  tekanan_darah_sistolik: '',
                  tekanan_darah_diastolik: '',
                  tinggi_fundus: '',
                  djj: '',
                  berat_badan: '',
                  usia_kehamilan: '',
                  presentasi: '',
                  keluhan: '',
                  pemeriksaan_fisik: '',
                  diagnosa: '',
                  kode_icd10: '',
                  tindakan_resep: '',
                  protokol_tambahan: '',
                  catatan_edukasi: '',
                  tgl_kontrol_ulang: ''
                });
              }}
              className="btn btn-secondary"
              style={{ padding: '0.62rem 1rem', fontSize: '0.8rem', borderRadius: '8px' }}
            >
              Bersihkan Form
            </button>
            <button
              type="button"
              disabled={isSavingRme}
              onClick={handleSaveRme}
              className="btn btn-primary"
              style={{ padding: '0.65rem 1.4rem', fontSize: '0.84rem', fontWeight: 700, borderRadius: '8px' }}
            >
              {isSavingRme ? 'Menyimpan Pemeriksaan...' : 'Simpan RME & Kirim ke Kasir'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RmeInputView;
