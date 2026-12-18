const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');

function openRepository(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  const one = (sql, ...params) => db.prepare(sql).get(...params);
  const run = (sql, ...params) => db.prepare(sql).run(...params);
  function migrate(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = work();
      db.exec('COMMIT');
      return value;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000');
  migrate(() => {
    const version = one('PRAGMA user_version').user_version;
    const migrations = ['001.sql', '002.sql'];
    if (version < 0 || version > migrations.length) throw Error('Unsupported workspace schema');
    for (const migration of migrations.slice(version)) {
      db.exec(fs.readFileSync(path.join(__dirname, migration), 'utf8'));
    }
  });
  // DatabaseSync has one connection. Keep other requests out until the
  // transaction callback (including all asynchronous writes) has settled.
  let tail = Promise.resolve();
  function transaction(work) {
    const result = tail.then(async () => {
      db.exec('BEGIN IMMEDIATE');
      try {
        const value = await work(repository);
        db.exec('COMMIT');
        return value;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    });
    tail = result.catch(() => {});
    return result;
  }
  function scoped({ team, tenure }) {
    return {
      list(kind) {
        return db
          .prepare('SELECT data FROM records WHERE team=? AND tenure=? AND kind=? ORDER BY rowid DESC')
          .all(team, tenure, kind)
          .map((r) => JSON.parse(r.data));
      },
      get(kind, id) {
        const r = one(
          'SELECT data FROM records WHERE team=? AND tenure=? AND kind=? AND id=?',
          team,
          tenure,
          kind,
          id,
        );
        return r && JSON.parse(r.data);
      },
      insert(kind, row) {
        run('INSERT INTO records VALUES (?,?,?,?,?)', kind, row.id, team, tenure, JSON.stringify(row));
        return row;
      },
      update(kind, row) {
        if (
          !run(
            'UPDATE records SET data=? WHERE team=? AND tenure=? AND kind=? AND id=?',
            JSON.stringify(row),
            team,
            tenure,
            kind,
            row.id,
          ).changes
        )
          throw Error('Missing scoped record');
        return row;
      },
    };
  }
  const repository = {
    transaction,
    scoped,
    close: () => db.close(),
    user: (login) => one('SELECT * FROM users WHERE login=?', login),
    directory(team, date) {
      return db
        .prepare(
          `SELECT u.id,u.name,m.role,m.id membership,m.team,m.tenure,m.profile
    FROM memberships m JOIN users u ON u.id=m.userId JOIN tenures t ON t.id=m.tenure
    WHERE m.team=? AND m.active=1 AND u.active=1 AND t.active=1 AND ? BETWEEN t.start AND t.end`,
        )
        .all(team, date)
        .map(({ profile, ...row }) => ({ ...JSON.parse(profile), ...row }));
    },
    session: (id) => one('SELECT * FROM sessions WHERE id=?', id),
    issue(id, actor, expires) {
      run('DELETE FROM sessions WHERE expires<=?', Date.now());
      run(
        'INSERT INTO sessions VALUES (?,?,?,?,?,?,?)',
        id,
        actor.membership,
        actor.role,
        actor.id,
        actor.team,
        actor.tenure,
        expires,
      );
    },
    revoke: (id) => run('DELETE FROM sessions WHERE id=?', id),
    addUser: ({ id, login, hash, name, active }) =>
      run('INSERT INTO users VALUES(?,?,?,?,?)', id, login, hash, name, +active),
    addTenure: (id, start, end) => run('INSERT INTO tenures VALUES(?,?,?,1)', id, start, end),
    addMembership: ({ id, userId, team, tenure, role, profile }) =>
      run(
        'INSERT INTO memberships VALUES (?,?,?,?,?,1,?)',
        id,
        userId,
        team,
        tenure,
        role,
        JSON.stringify(profile),
      ),
  };
  return repository;
}
module.exports = { openRepository };
