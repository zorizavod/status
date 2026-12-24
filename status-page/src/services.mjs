import {
	DAY,
	dayLabel,
	HOUR,
	intervalsFor,
	validateCheck,
} from "./history.mjs";

const freshness = HOUR / 4;
export const labels = {
	up: "Работает",
	degraded: "Частичный сбой",
	down: "Не работает",
	unknown: "Нет данных",
};
const notices = {
	docs: "Справка не открывается",
	developer: "Портал разработчика не открывается",
	"external-api": "Нет связи с внешними программами",
};

export function publicChecks(data) {
	if (data?.version !== 1 || !Number.isFinite(data.generatedAt)) return {};
	const checks = {};
	for (const [slug, record] of Object.entries(data.checks ?? {})) {
		try {
			validateCheck(record);
			if (record.events.at(-1).status === record.status) checks[slug] = record;
		} catch {}
	}
	return checks;
}

export function mergeChecks(previous, incoming) {
	const next = { ...incoming };
	for (const [key, record] of Object.entries(previous)) {
		const update = incoming[key];
		if (
			update
				? update.observedUntil < record.observedUntil
				: record.status === "down"
		) {
			next[key] = record;
		}
	}
	return next;
}

function current(record, now) {
	if (!record || record.observedUntil > now + freshness) return "unknown";
	return record.status === "up" && now - record.observedUntil > freshness
		? "unknown"
		: record.status;
}
function combined(states) {
	if (states[0] === "down") return "down";
	if (states.some((s) => s === "down" || s === "degraded")) return "degraded";
	return states.includes("unknown") ? "unknown" : "up";
}
function programText([app, api, db, read, write]) {
	const messages = [];
	if (app === "down") messages.push("Программа не открывается");
	if (app === "degraded") messages.push("Программа открывается медленно");
	const load = [api, db, read],
		save = [api, db, write];
	if (load.includes("down") && save.includes("down"))
		messages.push("Данные не загружаются, изменения не сохраняются");
	else {
		if (load.includes("down")) messages.push("Данные не загружаются");
		else if (load.includes("degraded"))
			messages.push("Данные загружаются медленно");
		if (save.includes("down")) messages.push("Изменения не сохраняются");
		else if (save.includes("degraded"))
			messages.push("Изменения сохраняются медленно");
	}
	return (
		messages.join(". ") ||
		([app, api, db, read, write].includes("unknown")
			? "Нет свежих данных"
			: "Можно работать")
	);
}
export function month(records, now) {
	const last = Math.min(...records.map((r) => r?.observedUntil ?? now), now);
	const end = now - last <= freshness ? last : now;
	const start = end - 30 * DAY;
	const series = records.map(intervalsFor);
	let up = 0,
		missing = false;
	const slots = Array.from({ length: 30 }, (_, i) => {
		const from = start + i * DAY,
			to = from + DAY;
		const boundaries = new Set([from, to]);
		for (const interval of series.flat()) {
			for (const t of [interval.start, interval.end])
				if (t > from && t < to) boundaries.add(t);
		}
		const times = [...boundaries].sort((a, b) => a - b);
		const states = new Set();
		for (const [index, t] of times.slice(0, -1).entries()) {
			const values = series.map(
				(list) =>
					list.find((x) => x.start <= t && t < x.end)?.status ?? "unknown",
			);
			const status = combined(values);
			if (values.includes("unknown")) {
				missing = true;
				states.add("unknown");
			}
			states.add(status);
			if (status === "up") up += times[index + 1] - t;
		}
		const status = ["down", "degraded", "unknown", "up"].find((s) =>
			states.has(s),
		);
		return { from, status, hint: `${dayLabel(to - 1)}, ${labels[status]}` };
	});
	const percent = missing
		? "—"
		: `${new Intl.NumberFormat("ru-RU", {
				maximumFractionDigits: 3,
				roundingMode: "floor",
			}).format((100 * up) / (30 * DAY))} %`;
	return { slots, percent, missing };
}
export function overview(checks, now, search = "") {
	const params = new URLSearchParams(search);
	const requested = params.size === 1 ? params.get("service") : null;
	const program = [checks.mrp, checks.api, checks.database];
	if ("read" in checks || "write" in checks)
		program.push(checks.read, checks.write);
	const states = program.map((r) => current(r, now));
	const site = current(checks.website, now);
	const siteLabels = {
		up: "Открывается",
		down: "Не открывается",
		degraded: "Открывается медленно",
		unknown: "Нет свежих данных",
	};
	return {
		services: [
			{
				name: "Золотенков МРП",
				status: combined(states),
				text: programText(states),
				...month(program, now),
			},
			{
				name: "Сайт zolotenkov.ru",
				status: site,
				text: siteLabels[site],
				...month([checks.website], now),
			},
		],
		alerts: Object.entries(notices)
			.filter(
				([key]) => key === requested && current(checks[key], now) === "down",
			)
			.map(([, text]) => text),
	};
}
