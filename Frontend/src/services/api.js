import axios from 'axios';

const DEFAULT_BASE_URL = 'http://192.168.0.158:5000';

export const BASE_URL = (
  process.env.REACT_APP_API_URL || DEFAULT_BASE_URL
).replace(/\/+$/, '');

export const API_BASE = `${BASE_URL}/api`;

export const API_ENDPOINTS = {
  bhomra: `${API_BASE}/bhomra`,
  exports: `${API_BASE}/exports`,
  imports: `${API_BASE}/imports`,
  payorder: `${API_BASE}/payorder`,
  shortposition: `${API_BASE}/shortposition`,
  provisionalassessment: `${API_BASE}/provisionalassessment`,
  users: `${API_BASE}/users`,
};

export const STREAM_ENDPOINTS = {
  bhomra: `${API_BASE}/bhomra/stream`,
  exports: `${API_BASE}/exports/stream`,
  imports: `${API_BASE}/imports/stream`,
  payorder: `${API_BASE}/payorder/stream`,
  shortposition: `${API_BASE}/shortposition/stream`,
  provisionalassessment: `${API_BASE}/provisionalassessment/stream`,
};

export function getModuleEndpoints(moduleName) {
  const clean = String(moduleName || '').replace(/^\/+|\/+$/g, '');
  return {
    apiUrl: API_ENDPOINTS[clean] || `${API_BASE}/${clean}`,
    streamUrl: STREAM_ENDPOINTS[clean] || `${API_BASE}/${clean}/stream`,
  };
}

export const fetchData = async (moduleName) => {
  const response = await axios.get(`${API_BASE}/${moduleName}`);
  return response.data;
};

export const addData = async (moduleName, item) => {
  const response = await axios.post(`${API_BASE}/${moduleName}`, item);
  return response.data;
};

export const deleteData = async (moduleName, id) => {
  const response = await axios.delete(`${API_BASE}/${moduleName}/${id}`);
  return response.data;
};