import React, { useEffect, useState } from 'react';
import { authApi } from '../api/endpoints';
import { BrandMark } from '../components/common/BrandMark';
import { ThemeToggle, type ThemeMode } from '../components/common/ThemeToggle';
import { AdmisiPasienView } from '../components/simrs/AdmisiPasienView';
import { FarmasiKeuanganView } from '../components/simrs/FarmasiKeuanganView';
import { IgdRanapOperasiView } from '../components/simrs/IgdRanapOperasiView';
import { KlinisPenunjangView } from '../components/simrs/KlinisPenunjangView';
import { ManajemenMutuAuditView } from '../components/simrs/ManajemenMutuAuditView';
import { RingkasanRsView } from '../components/simrs/RingkasanRsView';

interface DashboardPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onBackToPublic: () => void;
  onLogout: () => void;
}

type ModuleKey = 'ringkasan' | 'admisi' | 'igd-ranap' | 'klinis' | 'farmasi-kasir' | 'manajemen';

export const DashboardPage: React.FC<DashboardPageProps> = ({
  theme,
  onToggleTheme,
  onBackToPublic,
  onLogout
}) => {
  const [activeModule, setActiveModule] = useState<ModuleKey>('ringkasan');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [role, setRole] = useState<string>(() => localStorage.getItem('rs_user_role') || 'STAFF');
  const [subRole, setSubRole] = useState<string | null>(() => localStorage.getItem('rs_user_subrole'));
  const [userName, setUserName] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    authApi
      .me()
      .then((res) => {
        if (!mounted) return;
        const me = res.data.data;
        if (me.peran) {
          setRole(me.peran);
          localStorage.setItem('rs_user_role', me.peran);
        }
        const sr = me.sub_peran ?? me.subPeran ?? null;
        setSubRole(sr);
        if (sr) localStorage.setItem('rs_user_subrole', sr);
        if (me.nama || me.username) setUserName(String(me.nama ?? me.username));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const effectiveProfile = role === 'STAFF' && subRole ? `STAFF:${subRole}` : role;

  const navGroups: Array<{
    group: string;
    items: Array<{ key: ModuleKey; label: string; subtitle: string }>;
  }> = [
    {
      group: 'OPERASIONAL & PELAYANAN',
      items: [
        { key: 'ringkasan', label: 'Pusat Komando RS', subtitle: 'Indikator Okupansi & Aktivitas Live' },
        { key: 'admisi', label: 'Admisi & Rawat Jalan', subtitle: 'Master Pasien, Antrean & Jadwal Poli' },
        { key: 'igd-ranap', label: 'IGD, Ranap, OK & Ambulans', subtitle: 'Triase, Bangsal, Visite, Bedah & Evakuasi' }
      ]
    },
    {
      group: 'KLINIS, PENUNJANG & KEUANGAN',
      items: [
        { key: 'klinis', label: 'RME & Penunjang Medis', subtitle: 'SOAP, Tanda Vital, Lab & Radiologi' },
        { key: 'farmasi-kasir', label: 'Farmasi, Kasir & Klaim', subtitle: 'Multi-Gudang, Resep, Tagihan & SEP BPJS' }
      ]
    },
    {
      group: 'TATA KELOLA RUMAH SAKIT',
      items: [
        { key: 'manajemen', label: 'SDM, Aset, Mutu & Audit', subtitle: 'Pegawai, Ruangan, Alkes, Insiden & Audit CSV' }
      ]
    }
  ];

  const allItems = navGroups.flatMap((g) => g.items);
  const currentItem = allItems.find((i) => i.key === activeModule) ?? allItems[0]!;

  return (
    <div className="simrs-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`simrs-sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Menu modul SIMRS">
        <div className="simrs-sidebar-head">
          <BrandMark subtitle="Workspace SIMRS Terintegrasi" compact />
        </div>

        <nav className="simrs-sidebar-scroll" aria-label="Daftar modul rumah sakit">
          {navGroups.map((grp) => (
            <div key={grp.group}>
              <div className="simrs-group-title">{grp.group}</div>
              {grp.items.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="simrs-nav-btn"
                  aria-current={activeModule === item.key ? 'page' : undefined}
                  onClick={() => {
                    setActiveModule(item.key);
                    setSidebarOpen(false);
                  }}
                >
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="simrs-sidebar-foot">
          <div style={{ fontSize: '0.8rem' }}>
            <div style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
              {userName || 'Petugas SIMRS'}
            </div>
            <div style={{ color: 'var(--ink-muted)', fontSize: '0.75rem' }}>
              Profil: {effectiveProfile}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={onBackToPublic}>
              Web Publik
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={onLogout}>
              Keluar
            </button>
          </div>
        </div>
      </aside>

      <div className="simrs-main">
        <header className="simrs-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm mobile-nav-btn"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-expanded={sidebarOpen}
            >
              Modul
            </button>
            <div>
              <h1 style={{ fontSize: '1.35rem' }}>{currentItem.label}</h1>
              <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{currentItem.subtitle}</p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span className="status-tag tag-info">{effectiveProfile}</span>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </header>

        <main className="simrs-content">
          {activeModule === 'ringkasan' && (
            <RingkasanRsView
              onNavigateModule={(key) => setActiveModule(key as ModuleKey)}
            />
          )}
          {activeModule === 'admisi' && <AdmisiPasienView effectiveProfile={effectiveProfile} />}
          {activeModule === 'igd-ranap' && <IgdRanapOperasiView effectiveProfile={effectiveProfile} />}
          {activeModule === 'klinis' && <KlinisPenunjangView effectiveProfile={effectiveProfile} />}
          {activeModule === 'farmasi-kasir' && <FarmasiKeuanganView effectiveProfile={effectiveProfile} />}
          {activeModule === 'manajemen' && <ManajemenMutuAuditView effectiveProfile={effectiveProfile} />}
        </main>
      </div>
    </div>
  );
};
