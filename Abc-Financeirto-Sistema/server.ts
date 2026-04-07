import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Initialize SQLite database for the preview
  const db = new Database('preview.db');

  // Create tables if they don't exist (matching PHP schema)
  db.exec(`
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      type TEXT,
      category TEXT,
      amount REAL,
      description TEXT,
      dueDate TEXT,
      competenceDate TEXT,
      paymentDate TEXT,
      entryDate TEXT,
      status TEXT,
      isTransfer INTEGER,
      fromAccount TEXT,
      toAccount TEXT,
      costCenter TEXT,
      account TEXT,
      transferId TEXT,
      group_name TEXT,
      costType TEXT,
      tags TEXT,
      notes TEXT,
      recurrence TEXT,
      auditLogs TEXT,
      attachments TEXT
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT,
      name TEXT,
      role TEXT,
      email TEXT,
      active INTEGER DEFAULT 1,
      reset_token TEXT,
      reset_token_expires_at TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      type TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cost_centers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      title TEXT,
      message TEXT,
      date TEXT,
      isRead INTEGER DEFAULT 0,
      type TEXT
    );

    CREATE TABLE IF NOT EXISTS settings (
      setting_key TEXT PRIMARY KEY,
      setting_value TEXT
    );
  `);

  // Seed default admin if not exists
  const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
  if (!adminExists) {
    const hashedPassword = bcrypt.hashSync('123456', 10);
    db.prepare('INSERT INTO users (id, username, password, name, role, email, active) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run('admin-default', 'admin', hashedPassword, 'Administrador', 'Admin', 'admin@sistema.com', 1);
  }

  app.use(express.json());

  // Handle the PHP API route (Mocking the PHP behavior in Node for the preview)
  app.all('/financeiro/api/api.php', (req, res) => {
    const action = req.query.action || req.body.action;
    const method = req.method;

    console.log(`[API MOCK] Method: ${method}, Action: ${action}`);

    try {
      if (method === 'GET') {
        if (action === 'get-users') {
          const users = db.prepare('SELECT id, username, name, role, email, active FROM users').all();
          return res.json(users.map((u: any) => ({ ...u, active: !!u.active })));
        }
        if (action === 'transactions') {
          const transactions = db.prepare('SELECT * FROM transactions ORDER BY dueDate DESC').all();
          return res.json(transactions.map((t: any) => ({ ...t, group: t.group_name || t.group, amount: Number(t.amount), isTransfer: !!t.isTransfer })));
        }
        if (action === 'get-categories') {
          const categories = db.prepare('SELECT * FROM categories').all();
          return res.json(categories);
        }
        if (action === 'get-cost-centers') {
          const costCenters = db.prepare('SELECT * FROM cost_centers').all();
          return res.json(costCenters);
        }
        if (action === 'get-notifications') {
          const notifications = db.prepare('SELECT * FROM notifications ORDER BY date DESC').all();
          return res.json(notifications.map((n: any) => ({ ...n, isRead: !!n.isRead })));
        }
        if (action === 'get-settings') {
          const settings = db.prepare('SELECT * FROM settings').all();
          const result: any = {};
          settings.forEach((s: any) => {
            result[s.setting_key] = JSON.parse(s.setting_value);
          });
          return res.json(result);
        }
        // Add other GET actions as needed
      }

      if (method === 'POST') {
        const data = req.body;
        if (action === 'login') {
          const username = data.username;
          const password = data.password;
          console.log(`[LOGIN ATTEMPT] Username: ${username}`);
          
          const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(username, username) as any;
          if (user) {
            if (!user.active) {
              return res.json({ success: false, message: 'Usuário desativado' });
            }
            
            // Check password using bcrypt
            const isValid = bcrypt.compareSync(password, user.password);
            if (isValid) {
              const { password: _, ...userWithoutPassword } = user;
              return res.json({ success: true, user: userWithoutPassword });
            } else {
              return res.json({ success: false, message: 'Senha incorreta' });
            }
          } else {
            return res.json({ success: false, message: 'Usuário não encontrado' });
          }
        }
        if (action === 'save') {
          const stmt = db.prepare(`
            INSERT INTO transactions (id, type, category, amount, description, dueDate, competenceDate, paymentDate, entryDate, status, isTransfer, fromAccount, toAccount, costCenter, account, transferId, group_name, costType, tags, notes, recurrence, auditLogs, attachments)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
            type=excluded.type, category=excluded.category, amount=excluded.amount, description=excluded.description, dueDate=excluded.dueDate, competenceDate=excluded.competenceDate, paymentDate=excluded.paymentDate, status=excluded.status, isTransfer=excluded.isTransfer, fromAccount=excluded.fromAccount, toAccount=excluded.toAccount, costCenter=excluded.costCenter, account=excluded.account, transferId=excluded.transferId, group_name=excluded.group_name, costType=excluded.costType, tags=excluded.tags, notes=excluded.notes, recurrence=excluded.recurrence, auditLogs=excluded.auditLogs, attachments=excluded.attachments
          `);
          stmt.run(
            data.id, data.type, data.category, data.amount, data.description, data.dueDate, data.competenceDate, data.paymentDate || null, data.entryDate || new Date().toISOString(), data.status, data.isTransfer ? 1 : 0, data.fromAccount, data.toAccount, data.costCenter, data.account, data.transferId, data.group_name || data.group, data.costType, JSON.stringify(data.tags || []), data.notes, JSON.stringify(data.recurrence || null), JSON.stringify(data.auditLogs || []), JSON.stringify(data.attachments || [])
          );
          return res.json({ success: true, id: data.id });
        }
        if (action === 'save-user') {
          const stmt = db.prepare(`
            INSERT INTO users (id, username, name, role, email, active)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
            username=excluded.username, name=excluded.name, role=excluded.role, email=excluded.email, active=excluded.active
          `);
          stmt.run(data.id, data.username, data.name, data.role, data.email, data.active ? 1 : 0);
          if (data.password) {
            const hashedPassword = bcrypt.hashSync(data.password, 10);
            db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashedPassword, data.id);
          }
          return res.json({ success: true });
        }
        if (action === 'register-user') {
          const id = Math.random().toString(36).substr(2, 9);
          const hashedPassword = bcrypt.hashSync(data.password, 10);
          const stmt = db.prepare('INSERT INTO users (id, username, password, name, role, email, active) VALUES (?, ?, ?, ?, ?, ?, ?)');
          stmt.run(id, data.username, hashedPassword, data.name, data.role || 'User', data.email || '', 1);
          return res.json({ success: true, id });
        }
        if (action === 'request-password-reset') {
          const email = data.email;
          const token = Math.random().toString(36).substr(2, 15);
          const expires = new Date(Date.now() + 3600000).toISOString();
          const stmt = db.prepare('UPDATE users SET reset_token = ?, reset_token_expires_at = ? WHERE email = ?');
          const result = stmt.run(token, expires, email);
          if (result.changes > 0) {
            console.log(`[MOCK EMAIL] Password reset token for ${email}: ${token}`);
            return res.json({ success: true, message: 'Token de recuperação enviado para o e-mail (simulado no log)' });
          } else {
            return res.json({ success: false, message: 'E-mail não encontrado' });
          }
        }
        if (action === 'reset-password') {
          const { token, password } = data;
          const hashedPassword = bcrypt.hashSync(password, 10);
          const stmt = db.prepare('UPDATE users SET password = ?, reset_token = NULL, reset_token_expires_at = NULL WHERE reset_token = ? AND reset_token_expires_at > ?');
          const result = stmt.run(hashedPassword, token, new Date().toISOString());
          if (result.changes > 0) {
            return res.json({ success: true });
          } else {
            return res.json({ success: false, message: 'Token inválido ou expirado' });
          }
        }
        if (action === 'save-category') {
          const stmt = db.prepare('INSERT INTO categories (name, type) VALUES (?, ?) ON CONFLICT(name) DO UPDATE SET type=excluded.type');
          stmt.run(data.name, data.type);
          return res.json({ success: true });
        }
        if (action === 'save-cost-center') {
          const stmt = db.prepare('INSERT INTO cost_centers (name) VALUES (?) ON CONFLICT(name) DO NOTHING');
          stmt.run(data.name);
          return res.json({ success: true });
        }
        if (action === 'save-notification') {
          const stmt = db.prepare(`
            INSERT INTO notifications (id, title, message, date, isRead, type)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
            title=excluded.title, message=excluded.message, date=excluded.date, isRead=excluded.isRead, type=excluded.type
          `);
          stmt.run(data.id, data.title, data.message, data.date, data.isRead ? 1 : 0, data.type);
          return res.json({ success: true });
        }
        if (action === 'save-setting') {
          const stmt = db.prepare('INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value');
          stmt.run(data.key, JSON.stringify(data.value));
          return res.json({ success: true });
        }
        if (action === 'send-alert') {
          console.log(`[MOCK EMAIL] To: ${data.to}, Subject: ${data.subject}, Message: ${data.message}`);
          return res.json({ success: true });
        }
        if (action === 'clear-transactions') {
          db.prepare('DELETE FROM transactions').run();
          return res.json({ success: true });
        }
        // Add other POST actions
      }

      if (method === 'PUT') {
        const id = req.query.id as string;
        const updates = Object.keys(req.body).filter(k => k !== 'id').map(k => `${k} = ?`).join(', ');
        const values = Object.values(req.body).filter((_, i) => Object.keys(req.body)[i] !== 'id').map(v => typeof v === 'object' ? JSON.stringify(v) : v);
        const stmt = db.prepare(`UPDATE transactions SET ${updates} WHERE id = ?`);
        stmt.run(...values, id);
        return res.json({ success: true });
      }

      if (method === 'DELETE') {
        const id = req.query.id as string;
        const action = req.query.action;
        if (action === 'delete-user') {
          db.prepare('DELETE FROM users WHERE id = ?').run(id);
        } else if (action === 'delete-category') {
          db.prepare('DELETE FROM categories WHERE name = ?').run(req.query.name);
        } else if (action === 'delete-cost-center') {
          db.prepare('DELETE FROM cost_centers WHERE name = ?').run(req.query.name);
        } else if (action === 'delete-notification') {
          db.prepare('DELETE FROM notifications WHERE id = ?').run(id);
        } else {
          db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
        }
        return res.json({ success: true });
      }

      // Default response for unhandled actions
      return res.json({ success: true, message: 'Action handled by mock server' });
    } catch (err: any) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
      base: '/financeiro/'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use('/financeiro/', express.static(distPath));
    app.get('/financeiro/*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    // Redirect root to /financeiro/
    app.get('/', (req, res) => res.redirect('/financeiro/'));
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
