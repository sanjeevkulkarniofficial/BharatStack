import axios from 'axios';

export const TOKEN_KEY = 'bharatstack_jwt';

export const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && err.response?.data?.code === 'SESSION_REVOKED') {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new CustomEvent('bs:session-revoked', { detail: err.response.data.message }));
    }
    return Promise.reject(err);
  }
);

export function extractErrorMessage(err) {
  const data = err?.response?.data;
  if (data?.details?.length) {
    return data.details.map((d) => `${d.path ? `${d.path}: ` : ''}${d.message}`).join(' · ');
  }
  return data?.message || err?.message || 'Unexpected request failure.';
}

/**
 * Shared helper for downloading a verified PDF Erasure Certificate.
 * Eliminates duplicate blob-download logic across User and Company views.
 */
export async function downloadCertificatePdf(certId) {
  const res = await api.get(`/privacy/certificates/${certId}/download`, { responseType: 'blob' });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${certId}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
