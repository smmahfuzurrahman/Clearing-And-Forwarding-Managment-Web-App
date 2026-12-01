import axios from 'axios';

const API_BASE = 'http://localhost:5000/api';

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