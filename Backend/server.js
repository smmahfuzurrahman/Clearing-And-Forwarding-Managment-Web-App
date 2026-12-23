require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const connectDB = require('./Config/db');

const cruds = {
  bhomra: require('./CRUD/bhomra'),
  exports: require('./CRUD/export'),
  imports: require('./CRUD/import'),
  payorder: require('./CRUD/payorder'),
  shortposition: require('./CRUD/shortPosition'),
  provisionalassessment: require('./CRUD/provisionalassessment'),
  users: require('./CRUD/users'),
};

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: 'mongodb', port: PORT });
});

for (const [name, crud] of Object.entries(cruds)) {
  const url = `/api/${name}`;

  app.get(url, async (req, res) => {
    res.json(await crud.readAll());
  });

  app.get(`${url}/:id`, async (req, res) => {
    const item = await crud.readOne(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Record not found' });
    res.json(item);
  });

  app.post(url, async (req, res) => {
    if (Array.isArray(req.body) && crud.replaceAll) {
      const data = await crud.replaceAll(req.body);
      return res.status(200).json({ success: true, message: 'Saved successfully', data });
    }
    const out = await crud.create(req.body);
    res.status(out.status).json(out.body);
  });

  app.post(`${url}/item`, async (req, res) => {
    const out = await crud.create(req.body);
    res.status(out.status).json(out.body);
  });

  app.patch(`${url}/:id`, async (req, res) => {
    const { data, baseVersion } = req.body || {};
    const out = await crud.updateById(req.params.id, data || req.body, baseVersion);
    res.status(out.status).json(out.body);
  });

  app.delete(`${url}/:id`, async (req, res) => {
    const out = await crud.deleteById(req.params.id);
    res.status(out.status).json(out.body);
  });
}

const buildDir = path.join(__dirname, 'build');
if (fs.existsSync(buildDir)) {
  app.use(express.static(buildDir));
  app.get('*', (req, res) => res.sendFile(path.join(buildDir, 'index.html')));
}

connectDB()
  .then(() => app.listen(PORT, '0.0.0.0', () => console.log(`Backend running on port ${PORT}`)))
  .catch((err) => {
    console.error('DB connection failed:', err.message);
    process.exit(1);
  });