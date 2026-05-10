const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database(
  './myDataBase.sqlite',
  sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE,
  (err) => {
    if (err) {
      console.error(err.message);
      return;
    }

    console.log('Connected to the SQLite DB.');

    const seedUsers = () => {
      db.get('SELECT COUNT(*) AS count FROM users', [], (countErr, row) => {
        if (countErr) {
          console.error(countErr.message);
          return;
        }

        if (row.count === 0) {
          const users = [
            { name: 'Bob', address: 'Tunis' },
            { name: 'Alice', address: 'Sousse' },
            { name: 'Charlie', address: 'Sfax' },
          ];

          users.forEach(({ name, address }) => {
            db.run('INSERT INTO users (name, address) VALUES (?, ?)', [name, address]);
          });
        }
      });
    };

    const ensureAddressColumn = () => {
      db.all('PRAGMA table_info(users)', [], (tableErr, columns) => {
        if (tableErr) {
          console.error(tableErr.message);
          return;
        }

        const hasAddress = columns.some((column) => column.name === 'address');
        if (hasAddress) {
          seedUsers();
          return;
        }

        db.run('ALTER TABLE users ADD COLUMN address TEXT', (alterErr) => {
          if (alterErr) {
            console.error(alterErr.message);
            return;
          }

          seedUsers();
        });
      });
    };

    db.run(
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        address TEXT
      )`,
      (createErr) => {
        if (createErr) {
          console.error(createErr.message);
          return;
        }

        ensureAddressColumn();
      },
    );
  },
);

module.exports = db;
