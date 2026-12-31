import crypto from "node:crypto";
import connection from "../config/connectDB.js";

const BETTING_DURATION_MS = 6000;
const CRASH_COOLDOWN_MS = 3500;
const TICK_INTERVAL_MS = 100;
const GROWTH_RATE = 0.095; // exponential curve speed (1.00x -> ~2.0x in ~7.3s)
const MIN_BET = 1;
const MAX_BET = 100000;
const MAX_MULTIPLIER = 50;

const generateFairCrashPoint = () => {
    const h = crypto.randomBytes(4).readUInt32BE(0);
    // ~3% house edge instant crash at 1.00x
    if (h % 33 === 0) return 1.0;
    const r = h / 0x100000000;
    const raw = Math.floor((0.97 / Math.max(1e-6, 1 - r)) * 100) / 100;
    return Math.min(MAX_MULTIPLIER, Math.max(1.01, raw));
};

const multiplierAtElapsed = (elapsedMs) => {
    const sec = Math.max(0, elapsedMs) / 1000;
    const value = Math.exp(GROWTH_RATE * sec);
    return Math.min(MAX_MULTIPLIER, Math.max(1.0, Math.floor(value * 100) / 100));
};

const maskPhone = (phone = "") => {
    const digits = String(phone).replace(/\D/g, "");
    if (digits.length < 4) return "Player";
    return `${digits.slice(0, 2)}***${digits.slice(-3)}`;
};

const state = {
    roundId: 1001,
    phase: "betting", // "betting" | "flying" | "crashed"
    phaseStartedAt: Date.now(),
    crashPoint: generateFairCrashPoint(),
    multiplier: 1.0,
    bets: new Map(), // phone -> bet object for current round
    history: [
        { roundId: 991, crashPoint: 1.42 },
        { roundId: 992, crashPoint: 3.18 },
        { roundId: 993, crashPoint: 1.15 },
        { roundId: 994, crashPoint: 8.64 },
        { roundId: 995, crashPoint: 2.04 },
        { roundId: 996, crashPoint: 1.08 },
        { roundId: 997, crashPoint: 4.55 },
        { roundId: 998, crashPoint: 1.79 },
        { roundId: 999, crashPoint: 2.91 },
        { roundId: 1000, crashPoint: 1.63 },
    ],
    myHistory: new Map(), // phone -> recent personal bets array
    io: null,
    loopHandle: null,
};

const recordPersonalBet = (phone, entry) => {
    const list = state.myHistory.get(phone) || [];
    const existingIdx = list.findIndex((item) => item.id === entry.id);
    if (existingIdx >= 0) list[existingIdx] = { ...entry };
    else list.unshift({ ...entry });
    state.myHistory.set(phone, list.slice(0, 30));
};

const publicRoundBets = () =>
    [...state.bets.values()]
        .map((bet) => ({
            id: bet.id,
            player: bet.displayName,
            amount: bet.amount,
            autoCashout: bet.autoCashout,
            cashedOut: bet.cashedOut,
            cashoutMultiplier: bet.cashoutMultiplier,
            payout: bet.payout,
            status: bet.status, // "active" | "cashed" | "lost"
        }))
        .sort((a, b) => b.amount - a.amount)
        .slice(0, 40);

const buildPublicSnapshot = (userPhone = null, userBalance = null) => {
    const now = Date.now();
    const elapsedMs = Math.max(0, now - state.phaseStartedAt);
    const countdownMs =
        state.phase === "betting"
            ? Math.max(0, BETTING_DURATION_MS - elapsedMs)
            : state.phase === "crashed"
              ? Math.max(0, CRASH_COOLDOWN_MS - elapsedMs)
              : 0;

    const currentBet = userPhone ? state.bets.get(userPhone) : null;
    const payload = {
        roundId: state.roundId,
        phase: state.phase,
        multiplier: state.multiplier,
        crashPoint: state.phase === "crashed" ? state.crashPoint : null,
        countdownMs,
        bettingDurationMs: BETTING_DURATION_MS,
        serverTime: now,
        history: state.history.slice(0, 18),
        roundBets: publicRoundBets(),
    };

    if (userPhone !== null) {
        payload.balance = userBalance !== null ? Number(userBalance) : null;
        payload.myBet = currentBet
            ? {
                  id: currentBet.id,
                  roundId: state.roundId,
                  amount: currentBet.amount,
                  autoCashout: currentBet.autoCashout,
                  cashedOut: currentBet.cashedOut,
                  cashoutMultiplier: currentBet.cashoutMultiplier,
                  payout: currentBet.payout,
                  status: currentBet.status,
              }
            : null;
        payload.myHistory = (state.myHistory.get(userPhone) || []).slice(0, 20);
    }

    return payload;
};

const hasAviatorSubscribers = () => {
    const room = state.io?.sockets?.adapter?.rooms?.get("aviator");
    return Boolean(room && room.size > 0);
};

const emitState = (eventName = "aviator:state") => {
    if (!hasAviatorSubscribers()) return;
    state.io.to("aviator").emit(eventName, buildPublicSnapshot());
};

const settleCashoutInternal = async (phone, targetMultiplier) => {
    const bet = state.bets.get(phone);
    if (!bet || bet.cashedOut || bet.status !== "active") return null;
    // Lock synchronously before awaiting DB so concurrent clicks cannot double-credit
    bet.cashedOut = true;
    bet.status = "cashed";
    const safeMult = Math.min(state.crashPoint, Math.max(1.0, Number(targetMultiplier.toFixed(2))));
    const payout = Number((bet.amount * safeMult).toFixed(2));
    bet.cashoutMultiplier = safeMult;
    bet.payout = payout;

    try {
        await connection.execute("UPDATE `users` SET `money` = `money` + ? WHERE `phone` = ?", [payout, phone]);
        const [rows] = await connection.query("SELECT `money` FROM users WHERE phone = ? LIMIT 1", [phone]);
        const newBalance = rows?.[0]?.money ?? null;
        recordPersonalBet(phone, {
            id: bet.id,
            roundId: state.roundId,
            amount: bet.amount,
            cashoutMultiplier: safeMult,
            payout,
            profit: Number((payout - bet.amount).toFixed(2)),
            status: "cashed",
            time: Date.now(),
        });
        if (hasAviatorSubscribers()) {
            state.io.to("aviator").emit("aviator:cashout", {
                roundId: state.roundId,
                betId: bet.id,
                player: bet.displayName,
                amount: bet.amount,
                multiplier: safeMult,
                payout,
                roundBets: publicRoundBets(),
            });
        }
        return { bet, payout, multiplier: safeMult, balance: newBalance };
    } catch (err) {
        bet.cashedOut = false;
        bet.status = "active";
        bet.cashoutMultiplier = null;
        bet.payout = 0;
        throw err;
    }
};

const finalizeCrash = () => {
    state.phase = "crashed";
    state.phaseStartedAt = Date.now();
    state.multiplier = state.crashPoint;

    for (const [phone, bet] of state.bets.entries()) {
        if (!bet.cashedOut && bet.status === "active") {
            bet.status = "lost";
            recordPersonalBet(phone, {
                id: bet.id,
                roundId: state.roundId,
                amount: bet.amount,
                cashoutMultiplier: null,
                payout: 0,
                profit: -bet.amount,
                status: "lost",
                time: Date.now(),
            });
        }
    }

    state.history.unshift({ roundId: state.roundId, crashPoint: state.crashPoint });
    state.history = state.history.slice(0, 24);
    emitState("aviator:crash");
};

const startNextRound = () => {
    state.roundId += 1;
    state.phase = "betting";
    state.phaseStartedAt = Date.now();
    state.crashPoint = generateFairCrashPoint();
    state.multiplier = 1.0;
    state.bets.clear();
    emitState("aviator:state");
};

const advanceEngine = async () => {
    const now = Date.now();
    const elapsed = now - state.phaseStartedAt;

    if (state.phase === "betting") {
        if (elapsed >= BETTING_DURATION_MS) {
            state.phase = "flying";
            state.phaseStartedAt = now;
            state.multiplier = 1.0;
            emitState("aviator:state");
            if (state.crashPoint <= 1.0) {
                finalizeCrash();
            }
        }
        return;
    }

    if (state.phase === "flying") {
        const nextMult = multiplierAtElapsed(elapsed);
        if (nextMult >= state.crashPoint) {
            // Settle auto-cashouts that were strictly below or equal to crashPoint before crash
            for (const [phone, bet] of state.bets.entries()) {
                if (
                    bet.status === "active" &&
                    !bet.cashedOut &&
                    bet.autoCashout !== null &&
                    bet.autoCashout <= state.crashPoint
                ) {
                    try {
                        await settleCashoutInternal(phone, bet.autoCashout);
                    } catch (err) {
                        console.error("Aviator auto-cashout failed:", err);
                    }
                }
            }
            finalizeCrash();
            return;
        }

        state.multiplier = nextMult;
        for (const [phone, bet] of state.bets.entries()) {
            if (
                bet.status === "active" &&
                !bet.cashedOut &&
                bet.autoCashout !== null &&
                nextMult >= bet.autoCashout
            ) {
                try {
                    await settleCashoutInternal(phone, bet.autoCashout);
                } catch (err) {
                    console.error("Aviator auto-cashout failed:", err);
                }
            }
        }

        if (hasAviatorSubscribers()) {
            state.io.to("aviator").emit("aviator:tick", {
                roundId: state.roundId,
                multiplier: state.multiplier,
                serverTime: now,
            });
        }
        return;
    }

    if (state.phase === "crashed" && elapsed >= CRASH_COOLDOWN_MS) {
        startNextRound();
    }
};

const startAviatorLoop = (io) => {
    state.io = io;
    if (state.loopHandle) return;
    let running = false;
    state.loopHandle = setInterval(async () => {
        if (running) return;
        running = true;
        try {
            await advanceEngine();
        } catch (err) {
            console.error("Aviator tick error:", err);
        } finally {
            running = false;
        }
    }, TICK_INTERVAL_MS);
    if (typeof state.loopHandle.unref === "function") {
        state.loopHandle.unref();
    }
};

const aviatorPage = async (req, res) => {
    return res.render("bet/aviator/aviator.ejs");
};

const getAviatorState = async (req, res) => {
    try {
        await advanceEngine();
        const auth = req.cookies.auth;
        const [users] = await connection.query(
            "SELECT `phone`, `money` FROM users WHERE token = ? AND veri = 1 LIMIT 1",
            [auth],
        );
        const user = users?.[0];
        if (!user) {
            return res.status(200).json({ status: false, message: "Unauthorized" });
        }
        return res.status(200).json({
            status: true,
            data: buildPublicSnapshot(user.phone, user.money),
        });
    } catch (error) {
        console.error("Aviator state error:", error);
        return res.status(500).json({ status: false, message: "Unable to load game state" });
    }
};

const placeAviatorBet = async (req, res) => {
    try {
        await advanceEngine();
        const auth = req.cookies.auth;
        const amount = Number(Number(req.body?.amount).toFixed(2));
        const rawAuto = req.body?.autoCashout;
        const autoCashout =
            rawAuto !== undefined && rawAuto !== null && rawAuto !== "" && Number(rawAuto) >= 1.05
                ? Math.min(MAX_MULTIPLIER, Number(Number(rawAuto).toFixed(2)))
                : null;

        if (!Number.isFinite(amount) || amount < MIN_BET || amount > MAX_BET) {
            return res.status(200).json({
                status: false,
                message: `Bet amount must be between ₹${MIN_BET} and ₹${MAX_BET}.`,
            });
        }

        if (state.phase !== "betting") {
            return res.status(200).json({
                status: false,
                message: "Round already in flight. Place your bet in the next round.",
            });
        }

        const [users] = await connection.query(
            "SELECT `phone`, `name_user`, `money` FROM users WHERE token = ? AND veri = 1 LIMIT 1",
            [auth],
        );
        const user = users?.[0];
        if (!user) {
            return res.status(200).json({ status: false, message: "Please sign in to play." });
        }

        if (state.bets.has(user.phone)) {
            return res.status(200).json({
                status: false,
                message: "You already placed a bet for this round.",
            });
        }

        const [deductResult] = await connection.execute(
            "UPDATE `users` SET `money` = `money` - ? WHERE `token` = ? AND `veri` = 1 AND `money` >= ?",
            [amount, auth, amount],
        );
        if (!deductResult?.affectedRows) {
            return res.status(200).json({
                status: false,
                message: "Insufficient wallet balance.",
            });
        }

        const betId = `AV-${state.roundId}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const bet = {
            id: betId,
            phone: user.phone,
            displayName: user.name_user ? String(user.name_user).slice(0, 14) : maskPhone(user.phone),
            amount,
            autoCashout,
            cashedOut: false,
            cashoutMultiplier: null,
            payout: 0,
            status: "active",
            placedAt: Date.now(),
        };
        state.bets.set(user.phone, bet);

        recordPersonalBet(user.phone, {
            id: bet.id,
            roundId: state.roundId,
            amount,
            cashoutMultiplier: null,
            payout: 0,
            profit: -amount,
            status: "active",
            time: bet.placedAt,
        });

        const [updatedRows] = await connection.query(
            "SELECT `money` FROM users WHERE phone = ? LIMIT 1",
            [user.phone],
        );
        const balance = Number(updatedRows?.[0]?.money ?? 0);

        if (state.io) {
            state.io.emit("aviator:bet", {
                roundId: state.roundId,
                roundBets: publicRoundBets(),
            });
        }

        return res.status(200).json({
            status: true,
            message: "Bet placed",
            data: buildPublicSnapshot(user.phone, balance),
        });
    } catch (error) {
        console.error("Aviator bet error:", error);
        return res.status(500).json({ status: false, message: "Unable to place bet right now." });
    }
};

const cashoutAviatorBet = async (req, res) => {
    try {
        await advanceEngine();
        const auth = req.cookies.auth;
        const [users] = await connection.query(
            "SELECT `phone`, `money` FROM users WHERE token = ? AND veri = 1 LIMIT 1",
            [auth],
        );
        const user = users?.[0];
        if (!user) {
            return res.status(200).json({ status: false, message: "Please sign in first." });
        }

        if (state.phase !== "flying") {
            return res.status(200).json({
                status: false,
                message: state.phase === "crashed" ? "Plane already flew away!" : "Round has not started yet.",
            });
        }

        const result = await settleCashoutInternal(user.phone, state.multiplier);
        if (!result) {
            return res.status(200).json({
                status: false,
                message: "No active bet to cash out.",
            });
        }

        return res.status(200).json({
            status: true,
            message: `Cashed out at ${result.multiplier.toFixed(2)}x`,
            payout: result.payout,
            multiplier: result.multiplier,
            data: buildPublicSnapshot(user.phone, result.balance),
        });
    } catch (error) {
        console.error("Aviator cashout error:", error);
        return res.status(500).json({ status: false, message: "Unable to cash out right now." });
    }
};

export default {
    aviatorPage,
    getAviatorState,
    placeAviatorBet,
    cashoutAviatorBet,
    startAviatorLoop,
};
