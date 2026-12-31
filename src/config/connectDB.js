import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import md5 from "md5";

const hasMySqlConfig = Boolean(
  (process.env.MYSQLHOST || "").trim() ||
    (process.env.DB_HOST || "").trim() ||
    (process.env.DATABASE_HOST || "").trim(),
);
const explicitSkipDb = (process.env.SKIP_DB || "").toString().trim().toLowerCase();
const _SKIP_DB =
  explicitSkipDb === "true" || explicitSkipDb === "false"
    ? explicitSkipDb
    : hasMySqlConfig
      ? "false"
      : "true";
if (!process.env.SKIP_DB && _SKIP_DB === "true") {
  process.env.SKIP_DB = "true";
}

const dbConfig = {
  host:
    process.env.MYSQLHOST ||
    process.env.DB_HOST ||
    process.env.DATABASE_HOST ||
    "localhost",
  user:
    process.env.MYSQLUSER ||
    process.env.DB_USER ||
    process.env.DATABASE_USER ||
    "",
  password:
    process.env.MYSQLPASSWORD ||
    process.env.DB_PASSWORD ||
    process.env.DATABASE_PASSWORD ||
    "",
  database:
    process.env.MYSQLDATABASE ||
    process.env.DB_NAME ||
    process.env.DATABASE_NAME ||
    "",
  port: Number(
    process.env.MYSQLPORT ||
      process.env.DB_PORT ||
      process.env.DATABASE_PORT ||
      3306,
  ),
  waitForConnections: true,
  connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
  queueLimit: 0,
};

const clone = (value) => JSON.parse(JSON.stringify(value));
const normalizePhone = (value) => String(value || "").replace(/\D/g, "");
const phoneMatches = (storedPhone, inputPhone) => {
  const stored = normalizePhone(storedPhone);
  const input = normalizePhone(inputPhone);
  if (!stored || !input) return false;
  if (stored === input) return true;
  // Only allow national-to-international suffix matching when one value is a bare
  // national number (<=10 digits) and the other is a longer international number.
  // Never let two different international numbers collide (e.g. +91... vs +1...).
  const shorterLen = Math.min(stored.length, input.length);
  const longerLen = Math.max(stored.length, input.length);
  if (shorterLen >= 10 && shorterLen <= 10 && longerLen > 10) {
    return input.endsWith(stored) || stored.endsWith(input);
  }
  return false;
};

const pickFields = (row, sql) => {
  if (!row) return row;
  const match = sql.match(/select\s+(.+?)\s+from\s+/i);
  if (!match) return clone(row);
  const fields = match[1].trim();
  if (fields === "*") return clone(row);

  return fields
    .split(",")
    .map((field) => field.replace(/[`"' ]/g, "").trim())
    .filter(Boolean)
    .reduce((result, field) => {
      result[field] = row[field];
      return result;
    }, {});
};

const createMockConnection = () => {
  const seededPhone = "8972182034";
  const seededPassword = "qwert";
  const seededBalance = 5000;
  const users = [
    {
      id: 1,
      id_user: "10001",
      phone: "1000000001",
      email: null,
      name_user: "Admin",
      password: md5("admin123"),
      plain_password: "admin123",
      money: 0,
      total_money: 0,
      code: "BOOTSTRAP01",
      invite: "BOOTSTRAP01",
      ctv: "",
      veri: 1,
      otp: "123456",
      ip_address: "127.0.0.1",
      status: 1,
      time: Date.now(),
      token: "",
      level: 1,
      user_level: 0,
      free_bonus: 0,
      first_deposit: 0,
      roses_f: 0,
      roses_f1: 0,
      roses_today: 0,
      recharge: 0,
    },
    {
      id: 2,
      id_user: "89721",
      phone: seededPhone,
      email: null,
      name_user: "Member89721",
      password: md5(seededPassword),
      plain_password: seededPassword,
      money: seededBalance,
      total_money: seededBalance,
      code: "LOCAL89721",
      invite: "BOOTSTRAP01",
      ctv: "",
      veri: 1,
      otp: "123456",
      ip_address: "127.0.0.1",
      status: 1,
      time: Date.now(),
      token: "",
      level: 0,
      user_level: 0,
      free_bonus: 500,
      first_deposit: 0,
      roses_f: 0,
      roses_f1: 0,
      roses_today: 0,
      recharge: 0,
    },
  ];
  const pointLists = [
    {
      phone: "1000000001",
      money: 0,
      money_us: 0,
      telegram: "",
    },
    {
      phone: seededPhone,
      money: 0,
      money_us: 0,
      telegram: "",
    },
  ];
  const adminRows = [
    {
      id: 1,
      app: "Drakon",
      telegram: "",
      cskh: "",
      wingo1: "-1",
      wingo3: "-1",
      wingo5: "-1",
      wingo10: "-1",
      k5d: "-1",
      k5d3: "-1",
      k5d5: "-1",
      k5d10: "-1",
      k3d: "-1",
      k3d3: "-1",
      k3d5: "-1",
      k3d10: "-1",
      bs1: "1",
      bs3: "1",
      bs5: "1",
      bs10: "1",
      win_rate: 80,
    },
  ];
  const todayStr = new Date().toISOString().slice(0, 10);
  const nowTs = Date.now();
  users.push(
    {
      id: 3,
      id_user: "74128",
      phone: "9876543210",
      email: "aarav.sharma@example.com",
      name_user: "Aarav Sharma",
      password: md5("demo123"),
      plain_password: null,
      money: 18450,
      total_money: 25000,
      code: "AARAV741",
      invite: "BOOTSTRAP01",
      ctv: "",
      veri: 1,
      otp: "000000",
      ip_address: "103.21.58.14",
      status: 1,
      time: nowTs - 86400 * 1000 * 5,
      token: "",
      level: 0,
      user_level: 2,
      free_bonus: 250,
      first_deposit: 1,
      roses_f: 1200,
      roses_f1: 800,
      roses_today: 180,
      recharge: 25000,
    },
    {
      id: 4,
      id_user: "65209",
      phone: "9123456789",
      email: "priya.nair@example.com",
      name_user: "Priya Nair",
      password: md5("demo123"),
      plain_password: null,
      money: 9620,
      total_money: 14000,
      code: "PRIYA652",
      invite: "AARAV741",
      ctv: "",
      veri: 1,
      otp: "000000",
      ip_address: "103.21.58.42",
      status: 1,
      time: nowTs - 86400 * 1000 * 3,
      token: "",
      level: 2,
      user_level: 1,
      free_bonus: 150,
      first_deposit: 1,
      roses_f: 2450,
      roses_f1: 1650,
      roses_today: 420,
      recharge: 14000,
    },
    {
      id: 5,
      id_user: "58314",
      phone: "9988776655",
      email: "rohan.verma@example.com",
      name_user: "Rohan Verma",
      password: md5("demo123"),
      plain_password: null,
      money: 3150,
      total_money: 6000,
      code: "ROHAN583",
      invite: "PRIYA652",
      ctv: "9123456789",
      veri: 1,
      otp: "000000",
      ip_address: "103.21.58.77",
      status: 2,
      time: nowTs - 86400 * 1000 * 2,
      token: "",
      level: 0,
      user_level: 0,
      free_bonus: 0,
      first_deposit: 1,
      roses_f: 0,
      roses_f1: 0,
      roses_today: 0,
      recharge: 6000,
    },
  );

  const shouldPersistMockDb =
    process.env.MOCK_DB_PERSIST === "true" ||
    (!process.env.VERCEL &&
      process.env.MOCK_DB_PERSIST !== "false" &&
      process.env.NODE_ENV !== "test" &&
      !/verify-[^/\\]+\.js$/i.test(process.argv[1] || ""));
  const mockDbFile = path.resolve(
    process.cwd(),
    process.env.MOCK_DB_PATH || ".data/mock-db-state.json",
  );

  const hydratePersistedMockDb = () => {
    if (!shouldPersistMockDb) return;
    try {
      if (!fs.existsSync(mockDbFile)) return;
      const raw = JSON.parse(fs.readFileSync(mockDbFile, "utf8"));
      if (Array.isArray(raw?.users)) {
        for (const savedUser of raw.users) {
          if (!savedUser || !savedUser.phone) continue;
          const savedPhone = normalizePhone(savedUser.phone);
          const idx = users.findIndex((u) => normalizePhone(u.phone) === savedPhone);
          if (idx >= 0) {
            users[idx] = { ...users[idx], ...savedUser };
          } else {
            users.push({
              ...savedUser,
              id: Number(savedUser.id) || users.length + 1,
            });
          }
        }
        // Ensure unique sequential IDs if any conflict occurred
        const maxId = users.reduce((m, u) => Math.max(m, Number(u.id || 0)), 0);
        const seenIds = new Set();
        let nextId = maxId + 1;
        for (const u of users) {
          const uid = Number(u.id || 0);
          if (!uid || seenIds.has(uid)) {
            u.id = nextId++;
          }
          seenIds.add(u.id);
        }
      }
      if (Array.isArray(raw?.pointLists)) {
        for (const savedPoint of raw.pointLists) {
          if (!savedPoint || !savedPoint.phone) continue;
          const idx = pointLists.findIndex((p) => normalizePhone(p.phone) === normalizePhone(savedPoint.phone));
          if (idx >= 0) {
            pointLists[idx] = { ...pointLists[idx], ...savedPoint };
          } else {
            pointLists.push(savedPoint);
          }
        }
      }
    } catch (err) {
      console.warn("[mock-db] Failed to load persisted state:", err?.message || err);
    }
  };

  const persistMockDb = () => {
    if (!shouldPersistMockDb) return;
    try {
      const dir = path.dirname(mockDbFile);
      fs.mkdirSync(dir, { recursive: true });
      const sanitizedUsers = users.map((u) => {
        const isScrypt = typeof u.password === "string" && u.password.startsWith("scrypt:");
        return isScrypt ? { ...u, plain_password: "" } : { ...u };
      });
      const payload = JSON.stringify({
        version: 1,
        updatedAt: Date.now(),
        users: sanitizedUsers,
        pointLists,
      });
      const tmpPath = `${mockDbFile}.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, payload, "utf8");
      fs.renameSync(tmpPath, mockDbFile);
    } catch (err) {
      console.warn("[mock-db] Failed to persist state:", err?.message || err);
    }
  };

  hydratePersistedMockDb();

  const recharges = [
    {
      id: 1,
      id_order: "DMDEP2026123101",
      transaction_id: "TXN99812031",
      utr: "431982761055",
      phone: "9876543210",
      money: 5000,
      type: "upi_manual",
      status: 0,
      today: todayStr,
      time: String(nowTs - 1800 * 1000),
    },
    {
      id: 2,
      id_order: "DMDEP2026123102",
      transaction_id: "TXN99812042",
      utr: "431982761099",
      phone: "9123456789",
      money: 2500,
      type: "bank",
      status: 0,
      today: todayStr,
      time: String(nowTs - 900 * 1000),
    },
    {
      id: 3,
      id_order: "DMDEP2026123003",
      transaction_id: "TXN99811902",
      utr: "431982710022",
      phone: "9876543210",
      money: 12000,
      type: "upi_manual",
      status: 1,
      today: todayStr,
      time: String(nowTs - 86400 * 1000),
    },
    {
      id: 4,
      id_order: "DMDEP2026122904",
      transaction_id: "TXN99811711",
      utr: "431982654321",
      phone: "9123456789",
      money: 8000,
      type: "usdt_manual",
      status: 1,
      today: todayStr,
      time: String(nowTs - 86400 * 1000 * 2),
    },
  ];
  const withdraws = [
    {
      id: 1,
      id_order: "DMWDR2026123101",
      phone: "9876543210",
      money: 3200,
      stk: "50100482910034",
      name_bank: "HDFC Bank",
      name_user: "Aarav Sharma",
      ifsc: "HDFC0001234",
      status: 0,
      remark: "",
      today: todayStr,
      time: String(nowTs - 2400 * 1000),
    },
    {
      id: 2,
      id_order: "DMWDR2026123102",
      phone: "9123456789",
      money: 1800,
      stk: "04191010002819",
      name_bank: "ICICI Bank",
      name_user: "Priya Nair",
      ifsc: "ICIC0000419",
      status: 0,
      remark: "",
      today: todayStr,
      time: String(nowTs - 1200 * 1000),
    },
    {
      id: 3,
      id_order: "DMWDR2026123003",
      phone: "9876543210",
      money: 4500,
      stk: "50100482910034",
      name_bank: "HDFC Bank",
      name_user: "Aarav Sharma",
      ifsc: "HDFC0001234",
      status: 1,
      remark: "Settled via IMPS",
      today: todayStr,
      time: String(nowTs - 86400 * 1000),
    },
  ];
  const bankRecharges = [
    {
      id: 1,
      name_bank: "HDFC Bank",
      name_user: "Drakon Maxx Treasury",
      stk: "50200077889911",
      qr_code_image: "",
      type: "bank",
    },
    {
      id: 2,
      name_bank: "UPI Pay",
      name_user: "Drakon Maxx Payments",
      stk: "drakonmaxx@upi",
      qr_code_image: "TQ4sDrakonMaxxSampleWallet9x2K",
      type: "momo",
    },
  ];
  const redenvelopes = [
    {
      id: 1,
      id_redenvelope: "DRAKONWELCOME500",
      phone: "9576211749",
      money: 500,
      used: 1,
      amount: 1,
      status: 0,
      time: String(nowTs - 3600 * 1000 * 4),
    },
  ];
  const salaries = [
    {
      id: 1,
      phone: "9123456789",
      amount: 2500,
      type: "daily",
      time: new Date(nowTs - 86400 * 1000).toLocaleString("en-US"),
    },
  ];
  const levels = [
    { id: 1, level: 0, f1: 0.6, f2: 0.18, f3: 0.054, f4: 0.016 },
    { id: 2, level: 1, f1: 0.7, f2: 0.21, f3: 0.063, f4: 0.019 },
    { id: 3, level: 2, f1: 0.75, f2: 0.225, f3: 0.067, f4: 0.02 },
    { id: 4, level: 3, f1: 0.85, f2: 0.255, f3: 0.076, f4: 0.023 },
  ];
  const fixedDeposits = [];
  const referralLevelIncome = [
    {
      id: 1,
      transaction_id: "REF-DEMO-1001",
      fixed_deposit_id: 0,
      from_phone: "9123456789",
      from_code: "PRIYA652",
      to_phone: "9876543210",
      to_code: "AARAV741",
      level_no: 1,
      percentage: 5,
      package_amount: 10000,
      income_amount: 500,
      status: "credited",
      created_at: nowTs - 86400 * 1000,
    },
  ];

  const makeGameBasePeriod = () => {
    const d = new Date();
    const y = String(d.getFullYear());
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return Number(`${y}${m}${day}10000`);
  };
  const basePeriod = makeGameBasePeriod();
  const seedRoundRows = (games, resultFn) => {
    const rows = [];
    let id = 1;
    for (const game of games) {
      for (let i = 0; i < 15; i += 1) {
        rows.push({
          id: id++,
          period: String(basePeriod + i),
          ...resultFn(i),
          game,
          status: 1,
          time: nowTs - (15 - i) * 60000,
        });
      }
      rows.push({
        id: id++,
        period: String(basePeriod + 15),
        ...resultFn(-1),
        game,
        status: 0,
        time: nowTs,
      });
    }
    return rows;
  };
  const wingoRounds = seedRoundRows(["wingo", "wingo3", "wingo5", "wingo10"], (i) => ({
    amount: i < 0 ? 0 : (i * 7 + 3) % 10,
  }));
  const k3Rounds = seedRoundRows([1, 3, 5, 10], (i) => ({
    result: i < 0 ? "0" : `${((i * 2) % 6) + 1}${((i * 3 + 1) % 6) + 1}${((i * 5 + 2) % 6) + 1}`,
  }));
  const k5dRounds = seedRoundRows([1, 3, 5, 10], (i) => ({
    result: i < 0 ? "0" : `${(i + 1) % 10}${(i * 3 + 2) % 10}${(i * 7 + 4) % 10}${(i * 9 + 1) % 10}${(i * 5 + 6) % 10}`,
  }));
  const minutes1Bets = [];
  const resultK3Bets = [];
  const result5dBets = [];
  const gameRoundExecutions = new Map();
  const rosesRows = [];
  const turnOverRows = [];
  const activeLocks = new Set();

  const getRoundStore = (table) => {
    const t = String(table || "").replace(/[`"' ]/g, "").toLowerCase();
    if (t === "wingo") return wingoRounds;
    if (t === "k3") return k3Rounds;
    if (t === "5d") return k5dRounds;
    return null;
  };
  const getBetStore = (table) => {
    const t = String(table || "").replace(/[`"' ]/g, "").toLowerCase();
    if (t === "minutes_1") return minutes1Bets;
    if (t === "result_k3") return resultK3Bets;
    if (t === "result_5d") return result5dBets;
    return null;
  };
  const nextRowId = (rows) => rows.reduce((m, r) => Math.max(m, Number(r.id || 0)), 0) + 1;
  const parseSetAssignments = (setSql, params, startIdx = 0) => {
    const updates = [];
    let pIdx = startIdx;
    const parts = setSql.split(",");
    for (const raw of parts) {
      const assign = raw.trim();
      if (!assign) continue;
      const mParam = assign.match(/^`?([a-z0-9_]+)`?\s*=\s*\?$/i);
      if (mParam) {
        updates.push([mParam[1], params[pIdx++]]);
        continue;
      }
      const mLit = assign.match(/^`?([a-z0-9_]+)`?\s*=\s*(['"]?)([^'"]*)\2$/i);
      if (mLit) {
        const rawVal = mLit[3];
        const val = mLit[2] ? rawVal : (isNaN(Number(rawVal)) ? rawVal : Number(rawVal));
        updates.push([mLit[1], val]);
      }
    }
    return { updates, nextIdx: pIdx };
  };
  const extractWhereConditions = (sql, params, startIdx = 0) => {
    const whereMatch = sql.match(/\bwhere\s+([\s\S]+?)(?:\s+group\s+by\b|\s+order\s+by\b|\s+limit\b|\s+for\s+update\b|$)/i);
    if (!whereMatch) return { conditions: [], nextIdx: startIdx };
    const whereSql = whereMatch[1].trim();
    const parts = whereSql.split(/\s+and\s+/i);
    const conditions = [];
    let pIdx = startIdx;
    for (const raw of parts) {
      const part = raw.trim().replace(/^\(+|\)+$/g, "").trim();
      if (!part) continue;
      let m;
      if ((m = part.match(/^`?([a-z0-9_]+)`?\s+in\s*\(([^)]+)\)$/i))) {
        const tokens = m[2].split(",").map((s) => s.trim());
        const vals = tokens.map((tok) => (tok === "?" ? params[pIdx++] : tok.replace(/^['"]|['"]$/g, "")));
        conditions.push((row) => vals.map(String).includes(String(row[m[1]])));
      } else if ((m = part.match(/^`?([a-z0-9_]+)`?\s*!=\s*\?$/i))) {
        const v = params[pIdx++];
        conditions.push((row) => String(row[m[1]]) !== String(v));
      } else if ((m = part.match(/^`?([a-z0-9_]+)`?\s*=\s*\?$/i))) {
        const v = params[pIdx++];
        conditions.push((row) => String(row[m[1]]) === String(v));
      } else if ((m = part.match(/^`?([a-z0-9_]+)`?\s*!=\s*(['"]?)([^'"]*)\2$/i))) {
        const v = m[3];
        conditions.push((row) => String(row[m[1]]) !== String(v));
      } else if ((m = part.match(/^`?([a-z0-9_]+)`?\s*=\s*(['"]?)([^'"]*)\2$/i))) {
        const v = m[3];
        conditions.push((row) => String(row[m[1]]) === String(v));
      }
    }
    return { conditions, nextIdx: pIdx };
  };
  const parseLimit = (sql, params, startIdx) => {
    const mParam = sql.match(/\blimit\s+\?\s*,\s*\?/i);
    if (mParam) {
      return {
        offset: Math.max(0, Number(params[startIdx] || 0)),
        limit: Math.max(0, Number(params[startIdx + 1] || 0)),
        nextIdx: startIdx + 2,
      };
    }
    const mSingleParam = sql.match(/\blimit\s+\?/i);
    if (mSingleParam) {
      return { offset: 0, limit: Math.max(0, Number(params[startIdx] || 0)), nextIdx: startIdx + 1 };
    }
    const mLitTwo = sql.match(/\blimit\s+(\d+)\s*,\s*(\d+)/i);
    if (mLitTwo) {
      return { offset: Number(mLitTwo[1]), limit: Number(mLitTwo[2]), nextIdx: startIdx };
    }
    const mLitOne = sql.match(/\blimit\s+(\d+)/i);
    if (mLitOne) {
      return { offset: 0, limit: Number(mLitOne[1]), nextIdx: startIdx };
    }
    return { offset: 0, limit: null, nextIdx: startIdx };
  };

  const selectUsers = (sql, params = []) => {
    let rows = users;
    if (/count\(\s*(?:\*|id)\s*\)\s+as\s+total/i.test(sql)) {
      if (/where\s+status\s*=\s*0/i.test(sql)) {
        return [{ total: users.filter((user) => Number(user.status) === 0).length }];
      }
      if (/where\s+status\s*=\s*1/i.test(sql)) {
        return [{ total: users.filter((user) => Number(user.status) === 1).length }];
      }
      if (/where\s+veri\s*=\s*1/i.test(sql)) {
        return [{ total: users.filter((user) => Number(user.veri) === 1).length }];
      }
      return [{ total: users.length }];
    }
    if (/left\s+join\s+users\s+inviter/i.test(sql)) {
      const offset = Number(params[0] || 0);
      const limit = Number(params[1] || 30);
      const inviteCounts = new Map();
      users.forEach((user) => {
        if (Number(user.veri) === 1 && user.invite) {
          inviteCounts.set(user.invite, (inviteCounts.get(user.invite) || 0) + 1);
        }
      });
      return users
        .filter((user) => Number(user.veri) === 1)
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(offset, offset + limit)
        .map((user) => {
          const inviter = users.find((entry) => entry.code && entry.code === user.invite);
          return {
            ...clone(user),
            referral_phone: inviter?.phone || null,
            direct_count: inviteCounts.get(user.code) || 0,
          };
        });
    }
    if (/where\s+veri\s*=\s*1\s+and\s+level\s*=\s*2/i.test(sql)) {
      const offset = Number(params[0] || 0);
      const limit = Number(params[1] || 30);
      return users
        .filter((user) => Number(user.veri) === 1 && Number(user.level) === 2)
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(offset, offset + limit)
        .map((row) => clone(row));
    }
    if (/where\s+phone\s*=\s*\?\s+and\s+password\s*=\s*\?/i.test(sql)) {
      const [phone, password] = params;
      rows = users.filter(
        (user) => phoneMatches(user.phone, phone) && user.password === password,
      );
    } else if (/where\s+`?token`?\s*=\s*\?\s+and\s+`?password`?\s*=\s*\?/i.test(sql)) {
      const [token, password] = params;
      rows = users.filter((user) => user.token === token && user.password === password);
    } else if (/where\s+`?phone`?\s*=\s*\?/i.test(sql)) {
      const [phone] = params;
      const needle = normalizePhone(phone);
      const exact = users.filter((user) => normalizePhone(user.phone) === needle);
      rows = exact.length > 0 ? exact : users.filter((user) => phoneMatches(user.phone, phone));
    } else if (/where\s+`?email`?\s*=\s*\?/i.test(sql)) {
      const [email] = params;
      const needle = String(email || "").trim().toLowerCase();
      rows = users.filter((user) => String(user.email || "").trim().toLowerCase() === needle);
      if (/and\s+`?veri`?\s*=\s*1/i.test(sql)) {
        rows = rows.filter((user) => Number(user.veri) === 1);
      }
    } else if (/where\s+`?phone`?\s+like\s*\?/i.test(sql)) {
      const [phonePattern] = params;
      const rawPattern = String(phonePattern || "");
      const hasLeading = rawPattern.startsWith("%");
      const hasTrailing = rawPattern.endsWith("%");
      const core = rawPattern.replace(/^%+|%+$/g, "");
      rows = users.filter((user) => {
        const value = String(user.phone || "");
        if (!core) return hasLeading || hasTrailing;
        if (hasLeading && hasTrailing) return value.includes(core);
        if (hasLeading) return value.endsWith(core);
        if (hasTrailing) return value.startsWith(core);
        return value === core;
      });
    } else if (/where\s+`?token`?\s*=\s*\?/i.test(sql)) {
      const [token] = params;
      rows = users.filter((user) => user.token === token);
    } else if (/where\s+`?id_user`?\s*=\s*\?/i.test(sql)) {
      const [idUser] = params;
      rows = users.filter((user) => String(user.id_user) === String(idUser));
    } else if (/where\s+`?id`?\s*=\s*\?/i.test(sql)) {
      const [idVal] = params;
      rows = users.filter((user) => Number(user.id) === Number(idVal));
    } else if (/where\s+`?code`?\s*=\s*\?/i.test(sql)) {
      const [code] = params;
      rows = users.filter((user) => user.code === code);
    } else if (/where\s+`?invite`?\s+in\s*\(/i.test(sql)) {
      const inviteCodes = new Set(params.map((value) => String(value || "")));
      rows = users.filter((user) => inviteCodes.has(String(user.invite || "")));
      if (/count\(\*\)\s+as\s+invite_count/i.test(sql) && /group\s+by\s+`?invite`?/i.test(sql)) {
        const grouped = new Map();
        rows.forEach((user) => {
          const invite = String(user.invite || "");
          grouped.set(invite, (grouped.get(invite) || 0) + 1);
        });
        return [...grouped.entries()].map(([invite, inviteCount]) => ({
          invite,
          invite_count: inviteCount,
        }));
      }
    } else if (/where\s+`?invite`?\s*=\s*\?/i.test(sql)) {
      const [invite] = params;
      rows = users.filter((user) => user.invite === invite);
    } else if (/where\s+ip_address\s*=\s*\?/i.test(sql)) {
      const [ip] = params;
      rows = users.filter((user) => user.ip_address === ip);
    }
    if (/order\s+by\s+`?id`?\s+desc/i.test(sql)) {
      rows = [...rows].sort((a, b) => Number(b.id) - Number(a.id));
    } else if (/order\s+by\s+`?id`?\s+asc/i.test(sql)) {
      rows = [...rows].sort((a, b) => Number(a.id) - Number(b.id));
    }
    const limMatch = sql.match(/\blimit\s+(\d+)\b/i);
    if (limMatch) {
      rows = rows.slice(0, Number(limMatch[1]));
    }
    return rows.map((row) => pickFields(row, sql));
  };

  const selectPointList = (sql, params = []) => {
    let rows = pointLists;
    if (/where\s+phone\s*=\s*\?/i.test(sql)) {
      const [phone] = params;
      rows = pointLists.filter((row) => phoneMatches(row.phone, phone));
    }
    return rows.map((row) => pickFields(row, sql));
  };

  const selectRowsByPhone = (rows = [], sql, params = []) => {
    let filtered = rows;
    if (/where\s+`?phone`?\s*=\s*\?/i.test(sql)) {
      const [phone] = params;
      filtered = rows.filter((row) => phoneMatches(row.phone, phone));
    }
    if (/where\s+`?status`?\s*=\s*\?/i.test(sql)) {
      const statusParam = params[params.length - 1];
      filtered = filtered.filter((row) => String(row.status) === String(statusParam));
    }
    return filtered.map((row) => pickFields(row, sql));
  };

  const selectFixedDeposits = (sql, params = []) => {
    let rows = fixedDeposits;
    if (/where\s+id\s*=\s*\?\s+and\s+\(phone\s*=\s*\?/i.test(sql)) {
      const [id, ...phoneParams] = params;
      rows = fixedDeposits.filter((row) => (
        Number(row.id) === Number(id) && phoneParams.some((phone) => phoneMatches(row.phone, phone))
      ));
    } else if (/where\s+id\s*=\s*\?\s+and\s+phone\s*=\s*\?/i.test(sql)) {
      const [id, phone] = params;
      rows = fixedDeposits.filter((row) => Number(row.id) === Number(id) && String(row.phone) === String(phone));
    } else if (/where\s+\(phone\s*=\s*\?/i.test(sql)) {
      rows = fixedDeposits.filter((row) => params.some((phone) => phoneMatches(row.phone, phone)));
    } else if (/where\s+phone\s*=\s*\?/i.test(sql)) {
      const [phone] = params;
      rows = fixedDeposits.filter((row) => String(row.phone) === String(phone));
    }
    if (/sum\s*\(\s*case\s+when\s+amount/i.test(sql) && /as\s+total/i.test(sql)) {
      return [{ total: rows.reduce((sum, row) => sum + Math.max(0, Number(row.amount || 0)), 0) }];
    }
    return rows.map((row) => pickFields(row, sql));
  };

  const updateUsers = (sql, params = []) => {
    if (/^\s*update\s+`?users`?\s+set\s+`?roses_today`?\s*=\s*\?\s*$/i.test(sql)) {
      users.forEach((entry) => { entry.roses_today = Number(params[0] || 0); });
      return [{ affectedRows: users.length }, []];
    }

    const simpleUpdate = sql.match(/^\s*update\s+`?users`?\s+set\s+(.+?)\s+where\s+`?phone`?\s*=\s*\?\s*$/i);
    if (simpleUpdate) {
      const assignments = simpleUpdate[1].split(",").map((assignment) => assignment.trim());
      const fields = assignments.map((assignment) => {
        const match = assignment.match(/^`?([a-z0-9_]+)`?\s*=\s*\?$/i);
        return match?.[1];
      });

      if (fields.every(Boolean)) {
        const phone = params[fields.length];
        const needle = normalizePhone(phone);
        const user =
          users.find((entry) => normalizePhone(entry.phone) === needle) ||
          users.find((entry) => phoneMatches(entry.phone, phone));
        if (user) {
          fields.forEach((field, index) => {
            user[field] = params[index];
          });
        }
        return [{ affectedRows: user ? 1 : 0 }, []];
      }
    }

    if (/set\s+`?token`?\s*=\s*\?\s+where\s+`?phone`?\s*=\s*\?/i.test(sql)) {
      const [token, phone] = params;
      const needle = normalizePhone(phone);
      const user =
        users.find((entry) => normalizePhone(entry.phone) === needle) ||
        users.find((entry) => phoneMatches(entry.phone, phone));
      if (user) user.token = token;
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/^\s*update\s+`?users`?\s+set\s+`?token`?\s*=\s*\?\s+where\s+`?token`?\s*=\s*\?\s*$/i.test(sql)) {
      const [newToken, currentToken] = params;
      let affectedRows = 0;
      if (currentToken) {
        users.forEach((entry) => {
          if (entry.token === currentToken) {
            entry.token = newToken;
            affectedRows += 1;
          }
        });
      }
      return [{ affectedRows }, []];
    }
    if (/set\s+password\s*=\s*\?(?:,\s*plain_password\s*=\s*(?:null|''))?,\s*token\s*=\s*\?\s+where\s+token\s*=\s*\?\s+and\s+password\s*=\s*\?/i.test(sql)) {
      const [newPassword, invalidatedToken, token, oldPassword] = params;
      const user = users.find((entry) => entry.token === token && entry.password === oldPassword);
      if (user) {
        user.password = newPassword;
        if (/plain_password\s*=\s*null/i.test(sql)) user.plain_password = null;
        if (/plain_password\s*=\s*''/i.test(sql)) user.plain_password = '';
        user.token = invalidatedToken;
      }
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+name_user\s*=\s*\?\s+where\s+`?token`?\s*=\s*\?/i.test(sql)) {
      const [nameUser, token] = params;
      const user = users.find((entry) => entry.token === token);
      if (user) user.name_user = nameUser;
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+`?email`?\s*=\s*\?\s+where\s+`?id`?\s*=\s*\?\s+and\s+`?token`?\s*=\s*\?\s+and\s+`?password`?\s*=\s*\?/i.test(sql)) {
      const [email, id, token, password] = params;
      const duplicate = users.some((entry) => (
        Number(entry.id) !== Number(id) &&
        String(entry.email || '').toLowerCase() === String(email || '').toLowerCase()
      ));
      if (duplicate) {
        const error = new Error("Duplicate entry for key 'uq_users_email'");
        error.code = 'ER_DUP_ENTRY';
        throw error;
      }
      const user = users.find((entry) => (
        Number(entry.id) === Number(id) &&
        entry.token === token &&
        entry.password === password
      ));
      if (user) user.email = email;
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+`?email`?\s*=\s*\?\s+where\s+`?id`?\s*=\s*\?\s+and\s+`?token`?\s*=\s*\?\s+and\s+\(`?email`?\s+is\s+null\s+or\s+trim\(`?email`?\)\s*=\s*''\)/i.test(sql)) {
      const [email, id, token] = params;
      const duplicate = users.some((entry) => (
        Number(entry.id) !== Number(id) &&
        String(entry.email || '').toLowerCase() === String(email || '').toLowerCase()
      ));
      if (duplicate) {
        const error = new Error("Duplicate entry for key 'uq_users_email'");
        error.code = 'ER_DUP_ENTRY';
        throw error;
      }
      const user = users.find((entry) => (
        Number(entry.id) === Number(id) &&
        entry.token === token &&
        !String(entry.email || '').trim()
      ));
      if (user) user.email = email;
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+otp\s*=\s*\?,\s*password\s*=\s*\?\s+where\s+`?token`?\s*=\s*\?/i.test(sql)) {
      const [otp, password, token] = params;
      const user = users.find((entry) => entry.token === token);
      if (user) {
        user.otp = otp;
        user.password = password;
      }
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+`?money`?\s*=\s*`?money`?\s*-\s*\?\s+where\s+`?token`?\s*=\s*\?/i.test(sql)) {
      const [amount, token] = params;
      const numAmount = Number(amount || 0);
      const user = users.find((entry) => entry.token === token);
      if (!user) return [{ affectedRows: 0 }, []];
      if (/and\s+`?veri`?\s*=\s*1/i.test(sql) && Number(user.veri) !== 1) return [{ affectedRows: 0 }, []];
      if (/and\s+`?money`?\s*>=\s*\?/i.test(sql)) {
        const minMoney = Number(params[2] ?? numAmount);
        if (Number(user.money || 0) < minMoney) return [{ affectedRows: 0 }, []];
      }
      user.money = Number((Number(user.money || 0) - numAmount).toFixed(2));
      return [{ affectedRows: 1 }, []];
    }
    if (/set\s+`?money`?\s*=\s*`?money`?\s*\+\s*\?\s+where\s+`?token`?\s*=\s*\?/i.test(sql)) {
      const [amount, token] = params;
      const user = users.find((entry) => entry.token === token);
      if (user) user.money = Number((Number(user.money || 0) + Number(amount || 0)).toFixed(2));
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+`?money`?\s*=\s*`?money`?\s*\+\s*\?\s+where\s+`?id_user`?\s*=\s*\?/i.test(sql)) {
      const [amount, idUser] = params;
      const user = users.find((entry) => String(entry.id_user) === String(idUser));
      if (user) user.money = Number((Number(user.money || 0) + Number(amount || 0)).toFixed(2));
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+`?money`?\s*=\s*`?money`?\s*-\s*\?\s+where\s+`?id_user`?\s*=\s*\?/i.test(sql)) {
      const [amount, idUser] = params;
      const user = users.find((entry) => String(entry.id_user) === String(idUser));
      if (user) user.money = Number((Number(user.money || 0) - Number(amount || 0)).toFixed(2));
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+`?money`?\s*=\s*`?money`?\s*\+\s*\?,\s*`?roses_f1`?\s*=\s*`?roses_f1`?\s*\+\s*\?/i.test(sql)) {
      const [amount, rosesF1, rosesF, rosesToday, phone] = params;
      const user = users.find((entry) => phoneMatches(entry.phone, phone));
      if (user) {
        user.money = Number((Number(user.money || 0) + Number(amount || 0)).toFixed(2));
        user.roses_f1 = Number(user.roses_f1 || 0) + Number(rosesF1 || 0);
        user.roses_f = Number(user.roses_f || 0) + Number(rosesF || 0);
        user.roses_today = Number(user.roses_today || 0) + Number(rosesToday || 0);
      }
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+`?money`?\s*=\s*`?money`?\s*\+\s*\?,\s*`?roses_f`?\s*=\s*`?roses_f`?\s*\+\s*\?/i.test(sql)) {
      if (params.length === 4) {
        const [amount, rosesF, rosesToday, phone] = params;
        const user = users.find((entry) => phoneMatches(entry.phone, phone));
        if (user) {
          user.money = Number((Number(user.money || 0) + Number(amount || 0)).toFixed(2));
          user.roses_f = Number(user.roses_f || 0) + Number(rosesF || 0);
          user.roses_today = Number(user.roses_today || 0) + Number(rosesToday || 0);
        }
        return [{ affectedRows: user ? 1 : 0 }, []];
      }
      const [amount, rosesF, rosesF1, rosesToday, phone] = params;
      const user = users.find((entry) => phoneMatches(entry.phone, phone) && Number(entry.status) === 1 && Number(entry.veri) === 1);
      if (user) {
        user.money = Number((Number(user.money || 0) + Number(amount || 0)).toFixed(2));
        user.roses_f = Number(user.roses_f || 0) + Number(rosesF || 0);
        user.roses_f1 = Number(user.roses_f1 || 0) + Number(rosesF1 || 0);
        user.roses_today = Number(user.roses_today || 0) + Number(rosesToday || 0);
      }
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+`?money`?\s*=\s*(?:coalesce\(\s*money\s*,\s*0\s*\)|`?money`?)\s*\+\s*\?.*?where\s+`?phone`?\s*=\s*\?/i.test(sql)) {
      const amount = Number(params[0] || 0);
      const phone = params[params.length - 1];
      const user = users.find((entry) => phoneMatches(entry.phone, phone));
      if (user) {
        user.money = Number((Number(user.money || 0) + amount).toFixed(2));
        if (/total_money/i.test(sql)) {
          user.total_money = Number(user.total_money || 0) + amount;
        }
        if (/first_deposit/i.test(sql)) {
          user.first_deposit = 1;
        }
      }
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/set\s+status\s*=\s*(\d+)\s+where\s+id\s*=\s*\?/i.test(sql)) {
      const statusMatch = sql.match(/set\s+status\s*=\s*(\d+)/i);
      const nextStatus = Number(statusMatch?.[1] ?? 1);
      const [id] = params;
      const user = users.find((entry) => Number(entry.id) === Number(id));
      if (user) user.status = nextStatus;
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    if (/update\s+users\s+set\s+name_user\s*=\s*\?,\s*password\s*=\s*\?/i.test(sql)) {
      const username = params[params.length - 1];
      const user = users.find((entry) => phoneMatches(entry.phone, username));
      if (user) {
        const [
          nameUser,
          password,
          plainPassword,
          money,
          code,
          invite,
          ctv,
          veri,
          otp,
          ipAddress,
          status,
          time,
          freeBonus,
          firstDeposit,
        ] = params.slice(0, -1);
        user.name_user = nameUser;
        user.password = password;
        if (plainPassword !== undefined) user.plain_password = plainPassword;
        if (money !== undefined) user.money = money;
        if (code !== undefined) user.code = code;
        if (invite !== undefined) user.invite = invite;
        if (ctv !== undefined) user.ctv = ctv;
        if (veri !== undefined) user.veri = veri;
        if (otp !== undefined) user.otp = otp;
        if (ipAddress !== undefined) user.ip_address = ipAddress;
        if (status !== undefined) user.status = status;
        if (time !== undefined) user.time = time;
        if (freeBonus !== undefined) user.free_bonus = freeBonus;
        if (firstDeposit !== undefined) user.first_deposit = firstDeposit;
      }
      return [{ affectedRows: user ? 1 : 0 }, []];
    }
    return [{ affectedRows: 0 }, []];
  };

  const updateFixedDeposits = (sql, params = []) => {
    if (/set\s+referral_transaction_id\s*=\s*\?,\s*referral_processed\s*=\s*\?/i.test(sql)) {
      const [referralTransactionId, referralProcessed, id, phone] = params;
      const row = fixedDeposits.find((entry) => Number(entry.id) === Number(id) && phoneMatches(entry.phone, phone));
      if (row) {
        row.referral_transaction_id = referralTransactionId;
        row.referral_processed = referralProcessed;
      }
      return [{ affectedRows: row ? 1 : 0 }, []];
    }
    if (/set\s+status\s*=\s*\?,\s*withdrawn_time\s*=\s*\?,\s*total_interest\s*=\s*\?,\s*maturity_amount\s*=\s*\?,\s*maturity_time\s*=\s*\?/i.test(sql)) {
      const [status, withdrawnTime, totalInterest, maturityAmount, maturityTime, id, phone, excludedStatus] = params;
      const row = fixedDeposits.find((entry) => (
        Number(entry.id) === Number(id) &&
        phoneMatches(entry.phone, phone) &&
        entry.status !== excludedStatus
      ));
      if (row) {
        row.status = status;
        row.withdrawn_time = withdrawnTime;
        row.total_interest = totalInterest;
        row.maturity_amount = maturityAmount;
        row.maturity_time = maturityTime;
      }
      return [{ affectedRows: row ? 1 : 0 }, []];
    }
    if (/set\s+status\s*=\s*\?,\s*withdrawn_time\s*=\s*\?\s+where\s+id\s*=\s*\?/i.test(sql)) {
      const [status, withdrawnTime, id] = params;
      const row = fixedDeposits.find((entry) => Number(entry.id) === Number(id));
      if (row) {
        row.status = status;
        row.withdrawn_time = withdrawnTime;
      }
      return [{ affectedRows: row ? 1 : 0 }, []];
    }
    return [{ affectedRows: 0 }, []];
  };

  const insertUsers = (sql, params = []) => {
    let values = {};
    const fieldMatch = sql.match(/\(([^)]+)\)\s*values/i);
    const setMatch = sql.match(/insert\s+into\s+`?users`?\s+set\s+([\s\S]+)$/i);
    if (fieldMatch) {
      fieldMatch[1]
        .split(",")
        .map((field) => field.replace(/[`"' ]/g, "").trim())
        .forEach((field, index) => {
          values[field] = params[index];
        });
    } else if (setMatch) {
      const { updates } = parseSetAssignments(setMatch[1], params, 0);
      for (const [k, v] of updates) {
        values[k] = v;
      }
    } else {
      const [
        id_user,
        phone,
        name_user,
        password,
        plain_password,
        money,
        code,
        invite,
        ctv,
        veri,
        otp,
        ip_address,
        status,
        time,
        free_bonus,
        first_deposit,
      ] = params;
      values = { id_user, phone, name_user, password, plain_password, money, code, invite, ctv, veri, otp, ip_address, status, time, free_bonus, first_deposit };
    }

    users.push({
      id: users.length + 1,
      id_user: values.id_user,
      phone: values.phone,
      email: values.email ?? null,
      name_user: values.name_user,
      password: values.password,
      plain_password: values.plain_password,
      money: Number(values.money || 0),
      total_money: Number(values.total_money ?? values.money ?? 0),
      code: values.code,
      invite: values.invite,
      ctv: values.ctv,
      veri: Number(values.veri ?? 1),
      otp: values.otp,
      ip_address: values.ip_address,
      status: Number(values.status ?? 1),
      time: values.time,
      token: values.token || "",
      level: Number(values.level || 0),
      user_level: Number(values.user_level || 0),
      free_bonus: Number(values.free_bonus || 0),
      first_deposit: Number(values.first_deposit || 0),
      roses_f: Number(values.roses_f || 0),
      roses_f1: Number(values.roses_f1 || 0),
      roses_today: Number(values.roses_today || 0),
      recharge: 0,
    });

    persistMockDb();
    return [{ affectedRows: 1, insertId: users.length }, []];
  };

  const insertPointList = (params = []) => {
    const [phone] = params;
    if (!pointLists.some((row) => row.phone === phone)) {
      pointLists.push({ phone, money: 0, money_us: 0, telegram: "" });
      persistMockDb();
    }
    return [{ affectedRows: 1, insertId: pointLists.length }, []];
  };

  const insertFixedDeposit = (params = []) => {
    const [phone, amount, tenureDays, dailyRate, totalInterest, maturityAmount, status, startTime, maturityTime, withdrawnTime, createdAt] = params;
    fixedDeposits.push({
      id: fixedDeposits.length + 1,
      phone,
      amount,
      tenure_days: tenureDays,
      daily_rate: dailyRate,
      total_interest: totalInterest,
      maturity_amount: maturityAmount,
      status,
      start_time: startTime,
      maturity_time: maturityTime,
      withdrawn_time: withdrawnTime,
      created_at: createdAt,
      referral_transaction_id: null,
      referral_processed: 0,
    });
    return [{ affectedRows: 1, insertId: fixedDeposits.length }, []];
  };

  const selectReferralLevelIncome = (sql, params = []) => {
    if (/total_amount|order by id desc limit \? offset \?/i.test(sql)) {
      let parameterIndex = 0;
      let rows = [...referralLevelIncome];
      if (/transaction_id like \?/i.test(sql)) {
        const prefix = String(params[parameterIndex++]).replace(/%$/, '');
        rows = rows.filter((row) => row.transaction_id.startsWith(prefix));
      }
      if (/level_no = \?/i.test(sql)) {
        const level = Number(params[parameterIndex++]);
        rows = rows.filter((row) => Number(row.level_no) === level);
      }
      if (/from_phone = \? or to_phone = \?/i.test(sql)) {
        const fromPhone = params[parameterIndex++];
        const toPhone = params[parameterIndex++];
        rows = rows.filter((row) => row.from_phone === fromPhone || row.to_phone === toPhone);
      }
      if (/created_at >= \?/i.test(sql)) {
        const fromTime = Number(params[parameterIndex++]);
        rows = rows.filter((row) => Number(row.created_at) >= fromTime);
      }
      if (/created_at < \?/i.test(sql)) {
        const toTime = Number(params[parameterIndex++]);
        rows = rows.filter((row) => Number(row.created_at) < toTime);
      }
      if (/total_amount/i.test(sql)) {
        return [{ count: rows.length, total_amount: rows.reduce((sum, row) => sum + Number(row.income_amount), 0) }];
      }
      const limit = Number(params[parameterIndex++]);
      const offset = Number(params[parameterIndex]);
      return rows.sort((a, b) => Number(b.id) - Number(a.id)).slice(offset, offset + limit);
    }
    if (/count\(\*\)\s+as\s+count/i.test(sql)) {
      const [transactionId] = params;
      return [{ count: referralLevelIncome.filter((row) => row.transaction_id === transactionId).length }];
    }
    if (/where\s+transaction_id\s*=\s*\?/i.test(sql)) {
      const [transactionId] = params;
      return referralLevelIncome
        .filter((row) => row.transaction_id === transactionId)
        .sort((a, b) => Number(a.level_no) - Number(b.level_no));
    }
    if (/where\s+from_phone\s*=\s*\?/i.test(sql)) {
      const [fromPhone] = params;
      return referralLevelIncome.filter((row) => phoneMatches(row.from_phone, fromPhone));
    }
    if (/\bto_phone\b\s*=\s*\?/i.test(sql)) {
      return referralLevelIncome.filter((row) => (
        params.some((phone) => phoneMatches(row.to_phone, phone))
      ));
    }
    return referralLevelIncome;
  };

  const insertReferralLevelIncome = (params = []) => {
    const [transactionId, fixedDepositId, fromPhone, fromCode, toPhone, toCode, levelNo, percentage, packageAmount, incomeAmount, status, createdAt] = params;
    const exists = referralLevelIncome.some((row) => row.transaction_id === transactionId && Number(row.level_no) === Number(levelNo));
    if (exists) return [{ affectedRows: 0 }, []];
    referralLevelIncome.push({
      id: referralLevelIncome.length + 1,
      transaction_id: transactionId,
      fixed_deposit_id: fixedDepositId,
      from_phone: fromPhone,
      from_code: fromCode,
      to_phone: toPhone,
      to_code: toCode,
      level_no: levelNo,
      percentage,
      package_amount: packageAmount,
      income_amount: incomeAmount,
      status,
      created_at: createdAt,
    });
    return [{ affectedRows: 1, insertId: referralLevelIncome.length }, []];
  };

  const handleRoundSelect = (table, sql, params = []) => {
    const store = getRoundStore(table);
    if (!store) return null;

    if (/inner\s+join\s*\(\s*select\s+max\(id\)\s+as\s+id\s+from\s+/i.test(sql)) {
      const innerMatch = sql.match(/\(\s*select\s+max\(id\)\s+as\s+id\s+from\s+`?[a-z0-9_]+`?\s+where\s+([\s\S]+?)\s+group\s+by\s+period\s*\)/i);
      let pIdx = 0;
      let filtered = [...store];
      if (innerMatch) {
        const parsed = extractWhereConditions(`WHERE ${innerMatch[1]}`, params, pIdx);
        pIdx = parsed.nextIdx;
        filtered = filtered.filter((row) => parsed.conditions.every((fn) => fn(row)));
      }
      const byPeriod = new Map();
      for (const row of filtered) {
        const key = String(row.period);
        const cur = byPeriod.get(key);
        if (!cur || Number(row.id) > Number(cur.id)) byPeriod.set(key, row);
      }
      let results = [...byPeriod.values()].sort(
        (a, b) => Number(b.period) - Number(a.period) || Number(b.id) - Number(a.id),
      );
      const outerLimit = parseLimit(sql, params, pIdx);
      if (outerLimit.limit !== null) {
        results = results.slice(outerLimit.offset, outerLimit.offset + outerLimit.limit);
      }
      return [results.map((r) => clone(r)), []];
    }

    const { conditions, nextIdx } = extractWhereConditions(sql, params, 0);
    let filtered = store.filter((row) => conditions.every((fn) => fn(row)));

    if (/count\(\s*distinct\s+`?period`?\s*\)\s+as\s+total/i.test(sql)) {
      return [[{ total: new Set(filtered.map((r) => String(r.period))).size }], []];
    }
    if (/count\(\s*(?:\*|id)\s*\)\s+as\s+total/i.test(sql)) {
      return [[{ total: filtered.length }], []];
    }

    if (/order\s+by\s+cast\([^)]*period[^)]*\)\s+desc/i.test(sql)) {
      filtered = [...filtered].sort((a, b) => Number(b.period) - Number(a.period) || Number(b.id) - Number(a.id));
    } else if (/order\s+by\s+id\s+desc/i.test(sql)) {
      filtered = [...filtered].sort((a, b) => Number(b.id) - Number(a.id));
    }

    const lim = parseLimit(sql, params, nextIdx);
    if (lim.limit !== null) {
      filtered = filtered.slice(lim.offset, lim.offset + lim.limit);
    }
    return [filtered.map((r) => pickFields(r, sql)), []];
  };

  const handleBetSelect = (table, sql, params = []) => {
    const store = getBetStore(table);
    if (!store) return null;

    const { conditions, nextIdx } = extractWhereConditions(sql, params, 0);
    let filtered = store.filter((row) => conditions.every((fn) => fn(row)));

    if (/sum\(\s*`?money`?\s*\)\s+as\s+total_money/i.test(sql)) {
      const totalMoney = filtered.reduce((sum, r) => sum + Number(r.money || 0), 0);
      return [[{ total_money: totalMoney }], []];
    }
    if (/sum\(\s*`?money`?\s*\)\s+as\s+total/i.test(sql)) {
      const total = filtered.reduce((sum, r) => sum + Number(r.money || 0), 0);
      return [[{ total }], []];
    }
    if (/count\(\s*(?:\*|id)\s*\)\s+as\s+total/i.test(sql)) {
      return [[{ total: filtered.length }], []];
    }

    if (/order\s+by\s+id\s+desc/i.test(sql)) {
      filtered = [...filtered].sort((a, b) => Number(b.id) - Number(a.id));
    }

    const lim = parseLimit(sql, params, nextIdx);
    if (lim.limit !== null) {
      filtered = filtered.slice(lim.offset, lim.offset + lim.limit);
    }
    return [filtered.map((r) => pickFields(r, sql)), []];
  };

  const runMockQuery = async (sql, params = []) => {
    if (/select\s+1\s*\+\s*1\s+as\s+solution/i.test(sql)) {
      return [[{ solution: 2 }], []];
    }
    if (/select\s+get_lock\(/i.test(sql)) {
      const lockName = String(params[0] || "");
      activeLocks.add(lockName);
      return [[{ acquired: 1 }], []];
    }
    if (/select\s+release_lock\(/i.test(sql)) {
      const lockName = String(params[0] || "");
      activeLocks.delete(lockName);
      return [[{ released: 1 }], []];
    }
    if (/information_schema\.(columns|statistics)/i.test(sql)) {
      return [[{ count: 1, DATA_TYPE: "varchar" }], []];
    }
    if (/^\s*show\s+columns\s+from\s+`?users`?/i.test(sql)) {
      const fields = [
        'id', 'id_user', 'phone', 'email', 'name_user', 'password', 'plain_password',
        'token', 'money', 'total_money', 'code', 'invite', 'ctv', 'veri', 'otp', 'ip',
        'ip_address', 'status', 'time', 'time_otp', 'free_bonus', 'first_deposit',
        'level', 'user_level', 'roses_f', 'roses_f1', 'roses_today', 'recharge'
      ];
      const availableFields = process.env.MOCK_USER_COLUMNS === 'without-plain-password'
        ? fields.filter((field) => field !== 'plain_password')
        : fields;
      return [availableFields.map((Field) => ({ Field, Null: process.env.MOCK_PLAIN_PASSWORD_NOT_NULL === 'true' && Field === 'plain_password' ? 'NO' : 'YES' })), []];
    }
    if (/^\s*show\s+index\s+from\s+`?users`?/i.test(sql)) {
      return [[{ Key_name: 'uq_users_email', Column_name: 'email', Non_unique: 0 }], []];
    }
    if (/^\s*create\s+table/i.test(sql) || /^\s*alter\s+table/i.test(sql)) {
      return [{ affectedRows: 0 }, []];
    }
    // game_round_executions scheduler locks
    if (/^\s*insert\s+ignore\s+into\s+`?game_round_executions`?/i.test(sql)) {
      const key = `${params[0]}:${Number(params[1])}:${String(params[2])}`;
      if (gameRoundExecutions.has(key)) return [{ affectedRows: 0 }, []];
      gameRoundExecutions.set(key, Number(params[3] || Date.now()));
      return [{ affectedRows: 1 }, []];
    }
    if (/^\s*delete\s+from\s+`?game_round_executions`?/i.test(sql)) {
      const key = `${params[0]}:${Number(params[1])}:${String(params[2])}`;
      const existed = gameRoundExecutions.delete(key);
      return [{ affectedRows: existed ? 1 : 0 }, []];
    }
    // Round table DELETE / INSERT / UPDATE / SELECT (wingo, k3, 5d)
    const delRoundMatch = sql.match(/^\s*delete\s+from\s+`?(wingo|k3|5d)`?\s+/i);
    if (delRoundMatch) {
      const store = getRoundStore(delRoundMatch[1]);
      const { conditions } = extractWhereConditions(sql, params, 0);
      let removed = 0;
      for (let i = store.length - 1; i >= 0; i -= 1) {
        if (conditions.every((fn) => fn(store[i]))) {
          store.splice(i, 1);
          removed += 1;
        }
      }
      return [{ affectedRows: removed }, []];
    }
    const delBetMatch = sql.match(/^\s*delete\s+from\s+`?(minutes_1|result_k3|result_5d)`?\s+/i);
    if (delBetMatch) {
      const store = getBetStore(delBetMatch[1]);
      const { conditions } = extractWhereConditions(sql, params, 0);
      let removed = 0;
      for (let i = store.length - 1; i >= 0; i -= 1) {
        if (conditions.every((fn) => fn(store[i]))) {
          store.splice(i, 1);
          removed += 1;
        }
      }
      return [{ affectedRows: removed }, []];
    }
    const insRoundMatch = sql.match(/^\s*insert\s+into\s+`?(wingo|k3|5d)`?\s*\(([^)]+)\)\s*values\s*\(([^)]+)\)/i);
    if (insRoundMatch) {
      const store = getRoundStore(insRoundMatch[1]);
      const cols = insRoundMatch[2].split(",").map((c) => c.replace(/[`"' ]/g, "").trim());
      const vals = insRoundMatch[3].split(",").map((v) => v.trim());
      const row = { id: nextRowId(store) };
      let pIdx = 0;
      cols.forEach((col, i) => {
        const tok = vals[i];
        if (tok === "?") row[col] = params[pIdx++];
        else if (/^['"].*['"]$/.test(tok)) row[col] = tok.slice(1, -1);
        else row[col] = Number(tok);
      });
      if (row.period !== undefined) row.period = String(row.period);
      if (row.status !== undefined) row.status = Number(row.status);
      store.push(row);
      return [{ affectedRows: 1, insertId: row.id }, []];
    }
    const insBetMatch = sql.match(/^\s*insert\s+into\s+`?(minutes_1|result_k3|result_5d)`?\s+set\s+([\s\S]+)$/i);
    if (insBetMatch) {
      const store = getBetStore(insBetMatch[1]);
      const { updates } = parseSetAssignments(insBetMatch[2], params, 0);
      const row = { id: nextRowId(store), get: 0, result: "" };
      for (const [k, v] of updates) {
        row[k] = v;
      }
      if (row.stage !== undefined) row.stage = String(row.stage);
      if (row.status !== undefined) row.status = Number(row.status);
      if (row.money !== undefined) row.money = Number(row.money);
      store.push(row);
      return [{ affectedRows: 1, insertId: row.id }, []];
    }
    const updRoundMatch = sql.match(/^\s*update\s+`?(wingo|k3|5d)`?\s+set\s+([\s\S]+?)\s+where\s+([\s\S]+)$/i);
    if (updRoundMatch) {
      const store = getRoundStore(updRoundMatch[1]);
      const { updates, nextIdx } = parseSetAssignments(updRoundMatch[2], params, 0);
      const { conditions } = extractWhereConditions(`WHERE ${updRoundMatch[3]}`, params, nextIdx);
      let affectedRows = 0;
      for (const row of store) {
        if (conditions.every((fn) => fn(row))) {
          for (const [k, v] of updates) row[k] = k === "period" ? String(v) : v;
          affectedRows += 1;
        }
      }
      return [{ affectedRows }, []];
    }
    const updBetMatch = sql.match(/^\s*update\s+`?(minutes_1|result_k3|result_5d)`?\s+set\s+([\s\S]+?)\s+where\s+([\s\S]+)$/i);
    if (updBetMatch) {
      const store = getBetStore(updBetMatch[1]);
      const { updates, nextIdx } = parseSetAssignments(updBetMatch[2], params, 0);
      const { conditions } = extractWhereConditions(`WHERE ${updBetMatch[3]}`, params, nextIdx);
      let affectedRows = 0;
      for (const row of store) {
        if (conditions.every((fn) => fn(row))) {
          for (const [k, v] of updates) row[k] = k === "stage" ? String(v) : v;
          affectedRows += 1;
        }
      }
      return [{ affectedRows }, []];
    }
    if (/^\s*insert\s+into\s+`?roses`?\s+set\s+/i.test(sql)) {
      const setPart = sql.match(/set\s+([\s\S]+)$/i)?.[1] || "";
      const { updates } = parseSetAssignments(setPart, params, 0);
      const row = { id: nextRowId(rosesRows) };
      for (const [k, v] of updates) row[k] = v;
      rosesRows.push(row);
      return [{ affectedRows: 1, insertId: row.id }, []];
    }
    if (/^\s*insert\s+into\s+`?turn_over`?/i.test(sql)) {
      const [phone, code, invite, daily, total] = params;
      const existing = turnOverRows.find((r) => phoneMatches(r.phone, phone));
      if (existing) {
        existing.daily_turn_over = Number(existing.daily_turn_over || 0) + Number(daily || 0);
        existing.total_turn_over = Number(existing.total_turn_over || 0) + Number(total || 0);
      } else {
        turnOverRows.push({
          id: nextRowId(turnOverRows),
          phone,
          code,
          invite,
          daily_turn_over: Number(daily || 0),
          total_turn_over: Number(total || 0),
        });
      }
      return [{ affectedRows: 1 }, []];
    }
    if (/^\s*update\s+`?point_list`?\s+set\s+`?money`?\s*=\s*\?/i.test(sql)) {
      pointLists.forEach((p) => { p.money = Number(params[0] || 0); });
      persistMockDb();
      return [{ affectedRows: pointLists.length }, []];
    }
    if (/^\s*delete\s+from\s+`?bank_recharge`?/i.test(sql)) {
      const id = params[0];
      const idx = bankRecharges.findIndex((b) => b.type === "momo" && Number(b.id) === Number(id));
      if (idx >= 0) bankRecharges.splice(idx, 1);
      return [{ affectedRows: idx >= 0 ? 1 : 0 }, []];
    }
    if (/^\s*delete\s+from/i.test(sql)) {
      return [{ affectedRows: 0 }, []];
    }
    if (/^\s*select/i.test(sql) && /from\s+`?users`?/i.test(sql)) {
      return [selectUsers(sql, params), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+referral_level_income/i.test(sql)) {
      return [selectReferralLevelIncome(sql, params), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+point_list/i.test(sql)) {
      return [selectPointList(sql, params), []];
    }
    const selRoundMatch = sql.match(/^\s*select[\s\S]*?\bfrom\s+`?(wingo|k3|5d)`?\b/i);
    if (selRoundMatch) {
      return handleRoundSelect(selRoundMatch[1], sql, params);
    }
    const selBetMatch = sql.match(/^\s*select[\s\S]*?\bfrom\s+`?(minutes_1|result_k3|result_5d)`?\b/i);
    if (selBetMatch) {
      return handleBetSelect(selBetMatch[1], sql, params);
    }
    if (/^\s*select/i.test(sql) && /from\s+`?recharge`?/i.test(sql)) {
      let filtered = [...recharges];
      if (/where\s+`?id`?\s*=\s*\?/i.test(sql)) {
        filtered = filtered.filter((r) => Number(r.id) === Number(params[0]));
      } else {
        if (/status\s*=\s*0/i.test(sql)) filtered = filtered.filter((r) => Number(r.status) === 0);
        else if (/status\s*=\s*1/i.test(sql)) filtered = filtered.filter((r) => Number(r.status) === 1);
        else if (/status\s*!=\s*0/i.test(sql)) filtered = filtered.filter((r) => Number(r.status) !== 0);
        if (/today\s*=\s*\?/i.test(sql)) {
          const tVal = params[params.length - 1];
          filtered = filtered.filter((r) => String(r.today) === String(tVal));
        } else if (/phone\s*=\s*\?/i.test(sql)) {
          filtered = filtered.filter((r) => phoneMatches(r.phone, params[0]));
        }
      }
      if (/sum\(\s*money\s*\)\s+as\s+total/i.test(sql)) {
        return [[{ total: filtered.reduce((sum, row) => sum + Number(row.money || 0), 0) }], []];
      }
      if (/count\(\s*(?:\*|id)\s*\)\s+as\s+total/i.test(sql)) {
        return [[{ total: filtered.length }], []];
      }
      return [filtered.sort((a, b) => Number(b.id) - Number(a.id)).map((r) => pickFields(r, sql)), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+`?withdraw`?/i.test(sql)) {
      let filtered = [...withdraws];
      if (/where\s+`?id`?\s*=\s*\?/i.test(sql)) {
        filtered = filtered.filter((w) => Number(w.id) === Number(params[0]));
      } else {
        if (/status\s*=\s*0/i.test(sql)) filtered = filtered.filter((w) => Number(w.status) === 0);
        else if (/status\s*=\s*1/i.test(sql)) filtered = filtered.filter((w) => Number(w.status) === 1);
        else if (/status\s*!=\s*0/i.test(sql)) filtered = filtered.filter((w) => Number(w.status) !== 0);
        if (/today\s*=\s*\?/i.test(sql)) {
          const tVal = params[params.length - 1];
          filtered = filtered.filter((w) => String(w.today) === String(tVal));
        } else if (/phone\s*=\s*\?/i.test(sql)) {
          filtered = filtered.filter((w) => phoneMatches(w.phone, params[0]));
        }
      }
      if (/sum\(\s*money\s*\)\s+as\s+total/i.test(sql)) {
        return [[{ total: filtered.reduce((sum, row) => sum + Number(row.money || 0), 0) }], []];
      }
      if (/count\(\s*(?:\*|id)\s*\)\s+as\s+total/i.test(sql)) {
        return [[{ total: filtered.length }], []];
      }
      return [filtered.sort((a, b) => Number(b.id) - Number(a.id)).map((w) => pickFields(w, sql)), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+`?bank_recharge`?/i.test(sql)) {
      let rows = [...bankRecharges];
      if (/type\s*=\s*'bank'/i.test(sql)) rows = rows.filter((b) => b.type === "bank");
      else if (/type\s*=\s*'momo'/i.test(sql)) rows = rows.filter((b) => b.type === "momo");
      return [rows.map((r) => clone(r)), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+`?redenvelopes`?/i.test(sql)) {
      let rows = [...redenvelopes];
      if (/status\s*=\s*0/i.test(sql)) rows = rows.filter((r) => Number(r.status) === 0);
      if (/phone\s*=\s*\?/i.test(sql)) rows = rows.filter((r) => phoneMatches(r.phone, params[0]));
      return [rows.sort((a, b) => Number(b.id) - Number(a.id)).map((r) => clone(r)), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+`?salary`?/i.test(sql)) {
      return [salaries.slice().sort((a, b) => Number(b.id) - Number(a.id)).map((r) => clone(r)), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+`?level`?/i.test(sql)) {
      return [levels.map((r) => clone(r)), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+fixed_deposits/i.test(sql)) {
      return [selectFixedDeposits(sql, params), []];
    }
    if (/^\s*select/i.test(sql) && /from\s+admin/i.test(sql)) {
      return [adminRows.map((row) => pickFields(row, sql)), []];
    }
    if (/^\s*update\s+`?recharge`?\s+set\s+/i.test(sql)) {
      const id = params[params.length - 1];
      const row = recharges.find((r) => Number(r.id) === Number(id));
      if (!row) return [{ affectedRows: 0 }, []];
      if (/and\s+status\s*=\s*0/i.test(sql) && Number(row.status) !== 0) {
        return [{ affectedRows: 0 }, []];
      }
      const sm = sql.match(/status\s*=\s*(\d+)/i);
      if (sm) row.status = Number(sm[1]);
      if (/phone\s*=\s*\?/i.test(sql) && params.length >= 2) row.phone = params[0];
      return [{ affectedRows: 1 }, []];
    }
    if (/^\s*update\s+`?withdraw`?\s+set\s+/i.test(sql)) {
      const id = params[params.length - 1];
      const row = withdraws.find((w) => Number(w.id) === Number(id));
      if (!row) return [{ affectedRows: 0 }, []];
      if (/and\s+status\s*=\s*0/i.test(sql) && Number(row.status) !== 0) {
        return [{ affectedRows: 0 }, []];
      }
      const sm = sql.match(/status\s*=\s*(\d+)/i);
      if (sm) row.status = Number(sm[1]);
      if (/remark\s*=\s*\?/i.test(sql) && params.length >= 2) row.remark = params[0];
      return [{ affectedRows: 1 }, []];
    }
    if (/^\s*update\s+`?bank_recharge`?\s+set\s+/i.test(sql)) {
      if (/type\s*=\s*'bank'/i.test(sql)) {
        let row = bankRecharges.find((b) => b.type === "bank");
        if (!row) {
          row = { id: bankRecharges.length + 1, type: "bank", name_bank: "", name_user: "", stk: "", qr_code_image: "" };
          bankRecharges.push(row);
        }
        row.name_bank = params[0] ?? row.name_bank;
        row.name_user = params[1] ?? row.name_user;
        row.stk = params[2] ?? row.stk;
        return [{ affectedRows: 1 }, []];
      }
      return [{ affectedRows: 0 }, []];
    }
    if (/^\s*insert\s+into\s+`?bank_recharge`?/i.test(sql)) {
      const newRow = {
        id: bankRecharges.reduce((m, b) => Math.max(m, Number(b.id || 0)), 0) + 1,
        name_bank: params[0] || "",
        name_user: params[1] || "",
        stk: params[2] || "",
        qr_code_image: params[3] || "",
        type: /'momo'/i.test(sql) ? "momo" : "bank",
      };
      bankRecharges.push(newRow);
      return [{ affectedRows: 1, insertId: newRow.id }, []];
    }
    if (/^\s*insert\s+into\s+`?redenvelopes`?/i.test(sql)) {
      const newRow = {
        id: redenvelopes.reduce((m, r) => Math.max(m, Number(r.id || 0)), 0) + 1,
        id_redenvelope: params[0],
        phone: params[1],
        money: Number(params[2] || 0),
        used: Number(params[3] || 1),
        amount: Number(params[4] || 1),
        status: Number(params[5] || 0),
        time: String(params[6] || Date.now()),
      };
      redenvelopes.unshift(newRow);
      return [{ affectedRows: 1, insertId: newRow.id }, []];
    }
    if (/^\s*insert\s+into\s+`?salary`?/i.test(sql)) {
      const newRow = {
        id: salaries.reduce((m, s) => Math.max(m, Number(s.id || 0)), 0) + 1,
        phone: params[0],
        amount: Number(params[1] || 0),
        type: params[2] || "daily",
        time: params[3] || new Date().toLocaleString("en-US"),
      };
      salaries.unshift(newRow);
      return [{ affectedRows: 1, insertId: newRow.id }, []];
    }
    if (/^\s*update\s+`?level`?\s+set\s+/i.test(sql)) {
      const [f1, f2, f3, f4, id] = params;
      const row = levels.find((l) => Number(l.id) === Number(id));
      if (row) {
        row.f1 = Number(f1);
        row.f2 = Number(f2);
        row.f3 = Number(f3);
        row.f4 = Number(f4);
      }
      return [{ affectedRows: row ? 1 : 0 }, []];
    }
    if (/^\s*update\s+`?admin`?\s+set\s+/i.test(sql)) {
      const setPart = sql.match(/set\s+(.+?)(?:\s+where\s+.*)?$/i)?.[1] || "";
      const assigns = setPart.split(",").map((a) => a.trim());
      let pIdx = 0;
      assigns.forEach((assign) => {
        const m = assign.match(/^`?([a-z0-9_]+)`?\s*=\s*\?$/i);
        if (m && pIdx < params.length) {
          adminRows[0][m[1]] = params[pIdx++];
        }
      });
      return [{ affectedRows: 1 }, []];
    }
    if (/^\s*update\s+`?users`?/i.test(sql)) {
      const result = updateUsers(sql, params);
      if (result?.[0]?.affectedRows > 0) {
        persistMockDb();
      }
      return result;
    }
    if (/^\s*update\s+fixed_deposits/i.test(sql)) {
      return updateFixedDeposits(sql, params);
    }
    if (/^\s*insert\s+ignore\s+into\s+referral_level_income/i.test(sql) || /^\s*insert\s+into\s+referral_level_income/i.test(sql)) {
      return insertReferralLevelIncome(params);
    }
    if (/^\s*insert\s+into\s+`?users`?/i.test(sql)) {
      return insertUsers(sql, params);
    }
    if (/^\s*insert\s+into\s+point_list/i.test(sql)) {
      return insertPointList(params);
    }
    if (/^\s*insert\s+into\s+fixed_deposits/i.test(sql)) {
      return insertFixedDeposit(params);
    }
    return [[], []];
  };

  return {
    query: async (sql, params = []) => runMockQuery(sql, params),
    execute: async (sql, params = []) => runMockQuery(sql, params),
    getConnection: async () => ({
      query: async (sql, params = []) => runMockQuery(sql, params),
      execute: async (sql, params = []) => runMockQuery(sql, params),
      beginTransaction: async () => {},
      commit: async () => {},
      rollback: async () => {},
      release: () => {},
    }),
    end: async () => {},
  };
};

let connection;
if (_SKIP_DB === "true") {
  console.warn(
    "[dev] SKIP_DB is true - using mock DB connection (no MySQL operations will run)",
  );
  connection = createMockConnection();
} else {
  connection = mysql.createPool(dbConfig);
}

async function testConnection() {
  try {
    const [rows] = await connection.query("SELECT 1 + 1 AS solution");
    console.log(
      "Database connection successful. Test query result:",
      rows[0].solution,
    );
  } catch (error) {
    console.error("Error connecting to the database:", error);
  }
}

if (!process.env.VERCEL && _SKIP_DB !== "true") {
  testConnection();
}

export const isMockDatabase = _SKIP_DB === "true";
export default connection;
