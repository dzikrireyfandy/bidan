import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { apiClient } from '../../api/client';
import { formatStructuredAddressClient, validateNoRegionDuplicationClient } from '../../utils/validators';

export interface WilayahOption {
  id: string;
  nama: string;
}

export interface StructuredAddressValue {
  province_id: string;
  regency_id: string;
  district_id: string;
  village_id: string;
  province_name?: string;
  regency_name?: string;
  district_name?: string;
  village_name?: string;
  street_address: string;
  house_number: string;
  rt: string;
  rw: string;
  postal_code: string;
  alamat?: string;
}

export const EMPTY_ADDRESS: StructuredAddressValue = {
  province_id: '',
  regency_id: '',
  district_id: '',
  village_id: '',
  province_name: '',
  regency_name: '',
  district_name: '',
  village_name: '',
  street_address: '',
  house_number: '',
  rt: '',
  rw: '',
  postal_code: '',
  alamat: ''
};

interface SearchableRegionSelectProps {
  label: string;
  placeholder: string;
  options: WilayahOption[];
  value: string;
  selectedLabel?: string;
  disabled?: boolean;
  loading?: boolean;
  required?: boolean;
  onChange: (opt: WilayahOption | null) => void;
}

const SearchableRegionSelect: React.FC<SearchableRegionSelectProps> = ({
  label,
  placeholder,
  options,
  value,
  selectedLabel,
  disabled = false,
  loading = false,
  required = false,
  onChange
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnId = useId();
  const searchId = useId();

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentOpt = options.find((o) => o.id === value);
  const displayLabel = currentOpt?.nama || selectedLabel || '';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.nama.toLowerCase().includes(q));
  }, [options, query]);

  return (
    <div ref={wrapRef} className="field-group" style={{ position: 'relative', marginBottom: 0 }}>
      <label className="field-label" htmlFor={btnId}>
        {label} {required ? '*' : ''}
      </label>
      <button
        id={btnId}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!disabled) {
            setQuery('');
            setOpen((prev) => !prev);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
        className="field-input"
        style={{
          textAlign: 'left',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          color: displayLabel ? 'var(--ink-primary)' : 'var(--ink-muted)'
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {loading ? 'Memuat wilayah...' : displayLabel || placeholder}
        </span>
        <span aria-hidden="true" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', flexShrink: 0 }}>
          {loading ? '...' : open ? 'Tutup' : 'Pilih'}
        </span>
      </button>

      {open && !disabled && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: '4px',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-strong)',
            borderRadius: '8px',
            boxShadow: 'var(--shadow-elevated)',
            zIndex: 1400,
            overflow: 'hidden'
          }}
        >
          <div style={{ padding: '0.5rem', borderBottom: '1px solid var(--border-subtle)', background: 'var(--bg-subtle)' }}>
            <label htmlFor={searchId} className="field-label" style={{ fontSize: '0.75rem', marginBottom: '0.2rem', display: 'block' }}>
              Cari {label}
            </label>
            <input
              id={searchId}
              type="text"
              autoFocus
              className="field-input"
              placeholder={`Ketik nama ${label.toLowerCase()}...`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setOpen(false);
              }}
              style={{ minHeight: '38px', padding: '0.35rem 0.6rem', fontSize: '0.84rem' }}
            />
          </div>
          <div role="listbox" aria-label={label} style={{ maxHeight: '210px', overflowY: 'auto' }}>
            {loading ? (
              <div style={{ padding: '0.85rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Memuat daftar wilayah...
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ padding: '0.85rem', textAlign: 'center', fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                Wilayah tidak ditemukan.
              </div>
            ) : (
              filtered.slice(0, 250).map((opt) => {
                const isSelected = opt.id === value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt);
                      setOpen(false);
                    }}
                    style={{
                      width: '100%',
                      minHeight: '40px',
                      textAlign: 'left',
                      padding: '0.5rem 0.75rem',
                      border: 'none',
                      borderBottom: '1px solid var(--border-subtle)',
                      background: isSelected ? 'var(--brand-teal-soft)' : 'var(--bg-surface)',
                      color: isSelected ? 'var(--brand-teal)' : 'var(--ink-primary)',
                      fontSize: '0.84rem',
                      fontWeight: isSelected ? 700 : 500
                    }}
                  >
                    {opt.nama}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

interface AddressInputProps {
  value: StructuredAddressValue;
  onChange: (next: StructuredAddressValue) => void;
  required?: boolean;
  legacyAddress?: string | null;
}

export const AddressInput: React.FC<AddressInputProps> = ({
  value,
  onChange,
  required = false,
  legacyAddress
}) => {
  const streetId = useId();
  const houseId = useId();
  const rtId = useId();
  const rwId = useId();
  const postalId = useId();

  const [provinces, setProvinces] = useState<WilayahOption[]>([]);
  const [regencies, setRegencies] = useState<WilayahOption[]>([]);
  const [districts, setDistricts] = useState<WilayahOption[]>([]);
  const [villages, setVillages] = useState<WilayahOption[]>([]);

  const [loadingProv, setLoadingProv] = useState(false);
  const [loadingReg, setLoadingReg] = useState(false);
  const [loadingDist, setLoadingDist] = useState(false);
  const [loadingVil, setLoadingVil] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoadingProv(true);
    apiClient
      .post('/wilayah/provinsi/list', {})
      .then((res) => {
        if (!mounted) return;
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        setProvinces(
          rows.map((r: { province_id?: string; id?: string; nama?: string }) => ({
            id: String(r.province_id ?? r.id ?? ''),
            nama: String(r.nama ?? '')
          }))
        );
      })
      .catch(() => {
        if (mounted) setProvinces([]);
      })
      .finally(() => {
        if (mounted) setLoadingProv(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!value.province_id) {
      setRegencies([]);
      return;
    }
    let mounted = true;
    setLoadingReg(true);
    apiClient
      .post('/wilayah/kabupaten/list', { province_id: value.province_id })
      .then((res) => {
        if (!mounted) return;
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        setRegencies(
          rows.map((r: { regency_id?: string; id?: string; nama?: string }) => ({
            id: String(r.regency_id ?? r.id ?? ''),
            nama: String(r.nama ?? '')
          }))
        );
      })
      .catch(() => {
        if (mounted) setRegencies([]);
      })
      .finally(() => {
        if (mounted) setLoadingReg(false);
      });
    return () => {
      mounted = false;
    };
  }, [value.province_id]);

  useEffect(() => {
    if (!value.regency_id) {
      setDistricts([]);
      return;
    }
    let mounted = true;
    setLoadingDist(true);
    apiClient
      .post('/wilayah/kecamatan/list', { regency_id: value.regency_id })
      .then((res) => {
        if (!mounted) return;
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        setDistricts(
          rows.map((r: { district_id?: string; id?: string; nama?: string }) => ({
            id: String(r.district_id ?? r.id ?? ''),
            nama: String(r.nama ?? '')
          }))
        );
      })
      .catch(() => {
        if (mounted) setDistricts([]);
      })
      .finally(() => {
        if (mounted) setLoadingDist(false);
      });
    return () => {
      mounted = false;
    };
  }, [value.regency_id]);

  useEffect(() => {
    if (!value.district_id) {
      setVillages([]);
      return;
    }
    let mounted = true;
    setLoadingVil(true);
    apiClient
      .post('/wilayah/kelurahan/list', { district_id: value.district_id })
      .then((res) => {
        if (!mounted) return;
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        setVillages(
          rows.map((r: { village_id?: string; id?: string; nama?: string }) => ({
            id: String(r.village_id ?? r.id ?? ''),
            nama: String(r.nama ?? '')
          }))
        );
      })
      .catch(() => {
        if (mounted) setVillages([]);
      })
      .finally(() => {
        if (mounted) setLoadingVil(false);
      });
    return () => {
      mounted = false;
    };
  }, [value.district_id]);

  const provinceName = provinces.find((p) => p.id === value.province_id)?.nama || value.province_name || '';
  const regencyName = regencies.find((r) => r.id === value.regency_id)?.nama || value.regency_name || '';
  const districtName = districts.find((d) => d.id === value.district_id)?.nama || value.district_name || '';
  const villageName = villages.find((v) => v.id === value.village_id)?.nama || value.village_name || '';

  const duplicationWarnings = useMemo(
    () =>
      validateNoRegionDuplicationClient(value.street_address, value.house_number, {
        provinceName,
        regencyName,
        districtName,
        villageName
      }),
    [value.street_address, value.house_number, provinceName, regencyName, districtName, villageName]
  );

  const previewAddress = useMemo(
    () =>
      formatStructuredAddressClient({
        street_address: value.street_address,
        house_number: value.house_number,
        rt: value.rt,
        rw: value.rw,
        postal_code: value.postal_code,
        villageName,
        districtName,
        regencyName,
        provinceName
      }),
    [value.street_address, value.house_number, value.rt, value.rw, value.postal_code, villageName, districtName, regencyName, provinceName]
  );

  return (
    <fieldset
      style={{
        border: '1px solid var(--border-subtle)',
        borderRadius: '8px',
        padding: '1rem',
        background: 'var(--bg-subtle)',
        marginBottom: '1rem'
      }}
    >
      <legend style={{ fontSize: '0.84rem', fontWeight: 700, padding: '0 0.45rem', color: 'var(--ink-primary)' }}>
        Alamat Domisili Wilayah Indonesia {required ? '*' : ''}
      </legend>

      {legacyAddress && !value.province_id && (
        <div className="banner-alert banner-warn" style={{ marginBottom: '0.85rem', fontSize: '0.82rem' }}>
          Alamat tersimpan sebelumnya: <strong>{legacyAddress}</strong>. Anda dapat mempertahankan alamat lama atau memperbaruinya ke wilayah terstruktur di bawah ini.
        </div>
      )}

      <div className="form-grid-2" style={{ marginBottom: '0.85rem' }}>
        <SearchableRegionSelect
          label="Provinsi"
          placeholder="Pilih Provinsi"
          options={provinces}
          value={value.province_id}
          selectedLabel={value.province_name}
          loading={loadingProv}
          required={required}
          onChange={(opt) =>
            onChange({
              ...value,
              province_id: opt?.id ?? '',
              province_name: opt?.nama ?? '',
              regency_id: '',
              regency_name: '',
              district_id: '',
              district_name: '',
              village_id: '',
              village_name: ''
            })
          }
        />

        <SearchableRegionSelect
          label="Kabupaten / Kota"
          placeholder={value.province_id ? 'Pilih Kabupaten/Kota' : 'Pilih Provinsi dahulu'}
          options={regencies}
          value={value.regency_id}
          selectedLabel={value.regency_name}
          disabled={!value.province_id}
          loading={loadingReg}
          required={required}
          onChange={(opt) =>
            onChange({
              ...value,
              regency_id: opt?.id ?? '',
              regency_name: opt?.nama ?? '',
              district_id: '',
              district_name: '',
              village_id: '',
              village_name: ''
            })
          }
        />

        <SearchableRegionSelect
          label="Kecamatan"
          placeholder={value.regency_id ? 'Pilih Kecamatan' : 'Pilih Kabupaten/Kota dahulu'}
          options={districts}
          value={value.district_id}
          selectedLabel={value.district_name}
          disabled={!value.regency_id}
          loading={loadingDist}
          required={required}
          onChange={(opt) =>
            onChange({
              ...value,
              district_id: opt?.id ?? '',
              district_name: opt?.nama ?? '',
              village_id: '',
              village_name: ''
            })
          }
        />

        <SearchableRegionSelect
          label="Kelurahan / Desa"
          placeholder={value.district_id ? 'Pilih Kelurahan/Desa' : 'Pilih Kecamatan dahulu'}
          options={villages}
          value={value.village_id}
          selectedLabel={value.village_name}
          disabled={!value.district_id}
          loading={loadingVil}
          required={required}
          onChange={(opt) =>
            onChange({
              ...value,
              village_id: opt?.id ?? '',
              village_name: opt?.nama ?? ''
            })
          }
        />
      </div>

      <div className="form-grid-2" style={{ marginBottom: '0.85rem' }}>
        <div className="field-group" style={{ marginBottom: 0 }}>
          <label className="field-label" htmlFor={streetId}>
            Nama Jalan / Gang {required ? '*' : ''}
          </label>
          <input
            id={streetId}
            type="text"
            className="field-input"
            placeholder="Contoh: Jalan Slamet Riyadi"
            value={value.street_address}
            onChange={(e) => onChange({ ...value, street_address: e.target.value })}
          />
        </div>
        <div className="field-group" style={{ marginBottom: 0 }}>
          <label className="field-label" htmlFor={houseId}>
            Nomor Rumah (opsional)
          </label>
          <input
            id={houseId}
            type="text"
            className="field-input"
            placeholder="Contoh: 15A"
            value={value.house_number}
            onChange={(e) => onChange({ ...value, house_number: e.target.value })}
          />
        </div>
      </div>

      <div className="form-grid-3">
        <div className="field-group" style={{ marginBottom: 0 }}>
          <label className="field-label" htmlFor={rtId}>
            RT {required ? '*' : ''}
          </label>
          <input
            id={rtId}
            type="text"
            inputMode="numeric"
            className="field-input"
            placeholder="02"
            value={value.rt}
            onChange={(e) => onChange({ ...value, rt: e.target.value.replace(/\D/g, '').slice(0, 3) })}
          />
        </div>
        <div className="field-group" style={{ marginBottom: 0 }}>
          <label className="field-label" htmlFor={rwId}>
            RW {required ? '*' : ''}
          </label>
          <input
            id={rwId}
            type="text"
            inputMode="numeric"
            className="field-input"
            placeholder="03"
            value={value.rw}
            onChange={(e) => onChange({ ...value, rw: e.target.value.replace(/\D/g, '').slice(0, 3) })}
          />
        </div>
        <div className="field-group" style={{ marginBottom: 0 }}>
          <label className="field-label" htmlFor={postalId}>
            Kode Pos (opsional)
          </label>
          <input
            id={postalId}
            type="text"
            inputMode="numeric"
            className="field-input"
            placeholder="57126"
            value={value.postal_code}
            onChange={(e) => onChange({ ...value, postal_code: e.target.value.replace(/\D/g, '').slice(0, 5) })}
          />
        </div>
      </div>

      {duplicationWarnings.length > 0 && (
        <div className="banner-alert banner-error" style={{ marginTop: '0.85rem', marginBottom: 0 }} role="alert">
          {duplicationWarnings.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>
      )}

      {previewAddress && (
        <div style={{ marginTop: '0.75rem', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
          <strong>Pratinjau Alamat Lengkap:</strong> {previewAddress}
        </div>
      )}
    </fieldset>
  );
};
