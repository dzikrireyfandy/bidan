import React, { useEffect, useMemo, useRef, useState } from 'react';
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
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <label className="dash-label">
        {label} {required ? '*' : ''}
      </label>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            setQuery('');
            setOpen((prev) => !prev);
          }
        }}
        className="dash-input"
        style={{
          width: '100%',
          textAlign: 'left',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.5rem',
          cursor: disabled ? 'not-allowed' : 'pointer',
          background: disabled ? '#f1f5f9' : '#ffffff',
          color: displayLabel ? '#0f172a' : '#64748b'
        }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {loading ? 'Memuat data wilayah...' : displayLabel || placeholder}
        </span>
        <span style={{ fontSize: '0.7rem', color: '#64748b', flexShrink: 0 }}>
          {loading ? '...' : open ? '▲' : '▼'}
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
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            borderRadius: '8px',
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.12)',
            zIndex: 1400,
            overflow: 'hidden'
          }}
        >
          <div style={{ padding: '0.45rem', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
            <input
              type="text"
              autoFocus
              className="dash-input"
              placeholder={`Cari ${label.toLowerCase()}...`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ padding: '0.38rem 0.6rem', fontSize: '0.8rem' }}
            />
          </div>
          <div style={{ maxHeight: '210px', overflowY: 'auto' }}>
            {loading ? (
              <div style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.8rem', color: '#64748b' }}>
                Memuat daftar wilayah...
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ padding: '0.75rem', textAlign: 'center', fontSize: '0.8rem', color: '#64748b' }}>
                Wilayah tidak ditemukan.
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.id === value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt);
                      setOpen(false);
                      setQuery('');
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      padding: '0.5rem 0.75rem',
                      fontSize: '0.82rem',
                      border: 'none',
                      background: isSelected ? '#eff6ff' : '#ffffff',
                      color: isSelected ? '#1d4ed8' : '#0f172a',
                      fontWeight: isSelected ? 700 : 400,
                      cursor: 'pointer'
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
  legacyAlamat?: string | null;
  required?: boolean;
  onValidationChange?: (warnings: string[]) => void;
}

export const AddressInput: React.FC<AddressInputProps> = ({
  value,
  onChange,
  legacyAlamat,
  required = true,
  onValidationChange
}) => {
  const [provinces, setProvinces] = useState<WilayahOption[]>([]);
  const [regencies, setRegencies] = useState<WilayahOption[]>([]);
  const [districts, setDistricts] = useState<WilayahOption[]>([]);
  const [villages, setVillages] = useState<WilayahOption[]>([]);

  const [loadingProv, setLoadingProv] = useState(false);
  const [loadingReg, setLoadingReg] = useState(false);
  const [loadingDist, setLoadingDist] = useState(false);
  const [loadingVil, setLoadingVil] = useState(false);

  useEffect(() => {
    setLoadingProv(true);
    apiClient
      .post('/wilayah/provinsi/list', {})
      .then((res) => {
        if (Array.isArray(res.data?.data)) setProvinces(res.data.data);
      })
      .catch(() => {})
      .finally(() => setLoadingProv(false));
  }, []);

  useEffect(() => {
    if (!value.province_id) {
      setRegencies([]);
      return;
    }
    setLoadingReg(true);
    apiClient
      .post('/wilayah/kabupaten/list', { province_id: value.province_id })
      .then((res) => {
        if (Array.isArray(res.data?.data)) setRegencies(res.data.data);
      })
      .catch(() => setRegencies([]))
      .finally(() => setLoadingReg(false));
  }, [value.province_id]);

  useEffect(() => {
    if (!value.regency_id) {
      setDistricts([]);
      return;
    }
    setLoadingDist(true);
    apiClient
      .post('/wilayah/kecamatan/list', { regency_id: value.regency_id })
      .then((res) => {
        if (Array.isArray(res.data?.data)) setDistricts(res.data.data);
      })
      .catch(() => setDistricts([]))
      .finally(() => setLoadingDist(false));
  }, [value.regency_id]);

  useEffect(() => {
    if (!value.district_id) {
      setVillages([]);
      return;
    }
    setLoadingVil(true);
    apiClient
      .post('/wilayah/kelurahan/list', { district_id: value.district_id })
      .then((res) => {
        if (Array.isArray(res.data?.data)) setVillages(res.data.data);
      })
      .catch(() => setVillages([]))
      .finally(() => setLoadingVil(false));
  }, [value.district_id]);

  const provinceName = provinces.find((p) => p.id === value.province_id)?.nama || value.province_name || '';
  const regencyName = regencies.find((r) => r.id === value.regency_id)?.nama || value.regency_name || '';
  const districtName = districts.find((d) => d.id === value.district_id)?.nama || value.district_name || '';
  const villageName = villages.find((v) => v.id === value.village_id)?.nama || value.village_name || '';

  const dupWarnings = useMemo(
    () =>
      validateNoRegionDuplicationClient(value.street_address, value.house_number, {
        provinceName,
        regencyName,
        districtName,
        villageName
      }),
    [value.street_address, value.house_number, provinceName, regencyName, districtName, villageName]
  );

  useEffect(() => {
    onValidationChange?.(dupWarnings);
  }, [dupWarnings, onValidationChange]);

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

  const isLegacyOnly = Boolean(legacyAlamat && !value.province_id);

  return (
    <div style={{ display: 'grid', gap: '0.75rem' }}>
      {isLegacyOnly && (
        <div
          style={{
            padding: '0.65rem 0.8rem',
            background: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: '8px',
            fontSize: '0.78rem',
            color: '#92400e'
          }}
        >
          <strong>Alamat lama tersimpan:</strong> {legacyAlamat}
          <div style={{ marginTop: '0.2rem', color: '#78350f' }}>
            Anda dapat memperbarui dengan memilih wilayah Indonesia di bawah ini, atau membiarkannya tetap aman jika tidak mengubah alamat.
          </div>
        </div>
      )}

      <div className="dash-grid-2">
        <SearchableRegionSelect
          label="Provinsi"
          placeholder="Pilih Provinsi"
          options={provinces}
          value={value.province_id}
          selectedLabel={provinceName}
          loading={loadingProv}
          required={required && !isLegacyOnly}
          onChange={(opt) =>
            onChange({
              ...value,
              province_id: opt?.id || '',
              province_name: opt?.nama || '',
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
          placeholder="Pilih Kabupaten/Kota"
          options={regencies}
          value={value.regency_id}
          selectedLabel={regencyName}
          disabled={!value.province_id}
          loading={loadingReg}
          required={required && !isLegacyOnly}
          onChange={(opt) =>
            onChange({
              ...value,
              regency_id: opt?.id || '',
              regency_name: opt?.nama || '',
              district_id: '',
              district_name: '',
              village_id: '',
              village_name: ''
            })
          }
        />
      </div>

      <div className="dash-grid-2">
        <SearchableRegionSelect
          label="Kecamatan"
          placeholder="Pilih Kecamatan"
          options={districts}
          value={value.district_id}
          selectedLabel={districtName}
          disabled={!value.regency_id}
          loading={loadingDist}
          required={required && !isLegacyOnly}
          onChange={(opt) =>
            onChange({
              ...value,
              district_id: opt?.id || '',
              district_name: opt?.nama || '',
              village_id: '',
              village_name: ''
            })
          }
        />
        <SearchableRegionSelect
          label="Kelurahan / Desa"
          placeholder="Pilih Kelurahan/Desa"
          options={villages}
          value={value.village_id}
          selectedLabel={villageName}
          disabled={!value.district_id}
          loading={loadingVil}
          required={required && !isLegacyOnly}
          onChange={(opt) =>
            onChange({
              ...value,
              village_id: opt?.id || '',
              village_name: opt?.nama || ''
            })
          }
        />
      </div>

      <div className="dash-grid-2">
        <div>
          <label className="dash-label">
            Nama Jalan / Gang {required && !isLegacyOnly ? '*' : ''}
          </label>
          <input
            type="text"
            required={required && !isLegacyOnly && Boolean(value.village_id)}
            className="dash-input"
            placeholder="Contoh: Jalan Slamet Riyadi"
            value={value.street_address}
            onChange={(e) => onChange({ ...value, street_address: e.target.value })}
          />
        </div>
        <div>
          <label className="dash-label">Nomor Rumah (Opsional)</label>
          <input
            type="text"
            className="dash-input"
            placeholder="Contoh: 15 atau Blok A-2"
            value={value.house_number}
            onChange={(e) => onChange({ ...value, house_number: e.target.value })}
          />
        </div>
      </div>

      <div className="dash-grid-3">
        <div>
          <label className="dash-label">RT</label>
          <input
            type="text"
            maxLength={3}
            className="dash-input"
            placeholder="cth: 02"
            value={value.rt}
            onChange={(e) => onChange({ ...value, rt: e.target.value.replace(/\D/g, '').slice(0, 3) })}
          />
        </div>
        <div>
          <label className="dash-label">RW</label>
          <input
            type="text"
            maxLength={3}
            className="dash-input"
            placeholder="cth: 03"
            value={value.rw}
            onChange={(e) => onChange({ ...value, rw: e.target.value.replace(/\D/g, '').slice(0, 3) })}
          />
        </div>
        <div>
          <label className="dash-label">Kode Pos (Opsional)</label>
          <input
            type="text"
            maxLength={5}
            className="dash-input"
            placeholder="5 digit"
            value={value.postal_code}
            onChange={(e) => onChange({ ...value, postal_code: e.target.value.replace(/\D/g, '').slice(0, 5) })}
          />
        </div>
      </div>

      {dupWarnings.length > 0 && (
        <div
          style={{
            padding: '0.65rem 0.8rem',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            fontSize: '0.78rem',
            color: '#b91c1c',
            fontWeight: 600
          }}
        >
          {dupWarnings.map((w, idx) => (
            <div key={idx}>{w}</div>
          ))}
        </div>
      )}

      {previewAddress && (
        <div
          style={{
            padding: '0.55rem 0.75rem',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            fontSize: '0.77rem',
            color: '#334155'
          }}
        >
          <strong>Pratinjau Alamat Lengkap:</strong> {previewAddress}
        </div>
      )}
    </div>
  );
};

export default AddressInput;
