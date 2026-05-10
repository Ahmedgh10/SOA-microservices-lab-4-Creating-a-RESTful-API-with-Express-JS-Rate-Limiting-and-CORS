const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const session = require('express-session');
const Keycloak = require('keycloak-connect');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
const db = require('./database');

const app = express();
const PORT = 3000;

app.use(express.json());

// CORS Configuration: Allow all origins.
app.use(cors());
// To restrict to allowed domains, uncomment and adapt the following line:
// app.use(cors({ origin: ['http://localhost:3000', 'http://localhost:4200'] }));

// Rate Limiting: 100 requests per 15 minutes for each IP.
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: {
    message: 'Too many requests made from this IP, please try again after 15 minutes.',
  },
});
app.use(limiter);

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(YAML.load('./openapi.yaml')));

// Small route-specific limiter for quick classroom/Postman demonstration.
const demoLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 3,
  message: {
    message: 'Too many requests made from this IP, please try again after 15 minutes.',
  },
});

const memoryStore = new session.MemoryStore();
app.use(
  session({
    secret: 'api-secret',
    resave: false,
    saveUninitialized: true,
    store: memoryStore,
  }),
);

const keycloak = new Keycloak({ store: memoryStore }, './keycloak-config.json');
app.use(keycloak.middleware());

app.get('/', (req, res) => {
  res.json('Person Registry, choose the right routing!');
});

app.get('/secure', keycloak.protect(), (req, res) => {
  res.json({ message: 'Authenticated Successfully!' });
});

const listUsers = (req, res) => {
  db.all('SELECT * FROM users', [], (err, rows) => {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }

    res.json({
      message: 'success',
      data: rows,
    });
  });
};

// Recuperer toutes les users
app.get('/users', listUsers);
app.get('/personnes', listUsers);

app.get('/rate-limit-test', (req, res) => {
  res.json({
    message: 'success',
    route: '/rate-limit-test',
  });
});

app.get('/rate-limit-demo', demoLimiter, (req, res) => {
  res.json({
    message: 'success',
    route: '/rate-limit-demo',
  });
});

app.get('/users/:id', (req, res) => {
  const { id } = req.params;

  db.get('SELECT * FROM users WHERE id = ?', [id], (err, row) => {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }

    if (!row) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({
      message: 'success',
      data: row,
    });
  });
});

app.post('/users', (req, res) => {
  const { name, address } = req.body;

  if (!name) {
    res.status(400).json({ error: 'Name is required' });
    return;
  }

  db.run('INSERT INTO users (name, address) VALUES (?, ?)', [name, address], function insertUser(err) {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }

    res.json({
      message: 'success',
      data: {
        id: this.lastID,
      },
    });
  });
});

app.put('/users/:id', (req, res) => {
  const { id } = req.params;
  const { name, address } = req.body;

  if (!name) {
    res.status(400).json({ error: 'Name is required' });
    return;
  }

  db.run('UPDATE users SET name = ?, address = ? WHERE id = ?', [name, address, id], function updateUser(err) {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }

    if (this.changes === 0) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({ message: 'success' });
  });
});

app.delete('/users/:id', (req, res) => {
  const { id } = req.params;

  db.run('DELETE FROM users WHERE id = ?', [id], function deleteUser(err) {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }

    if (this.changes === 0) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.json({ message: 'success' });
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
