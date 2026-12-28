const session = require('express-session');
const { get, run } = require('./db');

/**
 * Minimal persistent SQLite session store backed by the `sessions` table.
 */
class SQLiteSessionStore extends session.Store {
  constructor() {
    super();
    this.cleanupExpired();
    // Periodically clean expired sessions every 30 minutes
    const timer = setInterval(() => this.cleanupExpired(), 30 * 60 * 1000);
    if (timer.unref) timer.unref();
  }

  cleanupExpired() {
    try {
      run('DELETE FROM sessions WHERE expires <= ?', [Date.now()]);
    } catch (_) {
      // Database may not be ready yet during early construction
    }
  }

  get(sid, callback) {
    try {
      const row = get('SELECT data, expires FROM sessions WHERE sid = ?', [sid]);
      if (!row) return callback(null, null);
      if (row.expires <= Date.now()) {
        run('DELETE FROM sessions WHERE sid = ?', [sid]);
        return callback(null, null);
      }
      const parsed = JSON.parse(row.data);
      return callback(null, parsed);
    } catch (err) {
      return callback(err);
    }
  }

  set(sid, sess, callback) {
    try {
      const maxAge = sess && sess.cookie && sess.cookie.maxAge ? sess.cookie.maxAge : 24 * 60 * 60 * 1000;
      const expires = Date.now() + maxAge;
      const data = JSON.stringify(sess);
      run(
        `INSERT INTO sessions (sid, data, expires)
         VALUES (?, ?, ?)
         ON CONFLICT(sid) DO UPDATE SET data = excluded.data, expires = excluded.expires`,
        [sid, data, expires]
      );
      return callback(null);
    } catch (err) {
      return callback(err);
    }
  }

  touch(sid, sess, callback) {
    try {
      const maxAge = sess && sess.cookie && sess.cookie.maxAge ? sess.cookie.maxAge : 24 * 60 * 60 * 1000;
      const expires = Date.now() + maxAge;
      run('UPDATE sessions SET expires = ? WHERE sid = ?', [expires, sid]);
      return callback(null);
    } catch (err) {
      return callback(err);
    }
  }

  destroy(sid, callback) {
    try {
      run('DELETE FROM sessions WHERE sid = ?', [sid]);
      return callback(null);
    } catch (err) {
      return callback(err);
    }
  }
}

module.exports = SQLiteSessionStore;
