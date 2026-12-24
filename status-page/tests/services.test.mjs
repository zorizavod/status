import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR } from "../src/history.mjs";
import {
	mergeChecks,
	month,
	overview,
	publicChecks,
} from "../src/services.mjs";

const now = 31 * DAY;
const ok = {
	start: 0,
	observedUntil: now,
	status: "up",
	events: [{ at: 0, status: "up" }],
};
const outage = (start, end) => ({
	...ok,
	events: [
		...ok.events,
		{ at: start, status: "down" },
		{ at: end, status: "up" },
	],
});
test("Совместная доступность учитывает пересечение и раздельные сбои", () => {
	const result = month(
		[outage(DAY, 4 * DAY), outage(2 * DAY, 5 * DAY), outage(6 * DAY, 8 * DAY)],
		now,
	);
	assert.equal(result.percent, "80 %");
	assert.equal(result.slots.filter((s) => s.status === "down").length, 3);
	assert.equal(result.slots.filter((s) => s.status === "degraded").length, 3);
});
test("Пропуск не скрывает подтвержденный сбой и не дает полный процент", () => {
	const down = {
		...ok,
		observedUntil: now - DAY,
		status: "down",
		events: [{ at: 0, status: "down" }],
	};
	const checks = {
		mrp: ok,
		database: ok,
		api: down,
		developer: down,
		"external-api": down,
		website: ok,
	};
	const result = overview(checks, now);
	assert.equal(
		result.services[0].text,
		"Данные не загружаются, изменения не сохраняются",
	);
	assert.equal(result.services[0].percent, "—");
	assert.equal(result.services[0].slots.at(-1).status, "unknown");
	for (const search of [
		"",
		"?service=other",
		"?service=developer&service=external-api",
		"?service=developer&service=developer",
		"?service=developer&extra=x",
		"?service=docs",
		"?service=constructor",
	]) {
		assert.deepEqual(overview(checks, now, search).alerts, []);
	}
	assert.deepEqual(overview(checks, now, "?service=developer").alerts, [
		"Портал разработчика не открывается",
	]);
	assert.deepEqual(overview(checks, now, "?service=external-api").alerts, [
		"Нет связи с внешними программами",
	]);
	assert.equal(
		overview({ ...checks, api: { ...ok, observedUntil: now - HOUR } }, now)
			.services[0].status,
		"unknown",
	);
	assert.equal(
		overview(
			{ ...checks, api: ok, database: { ...ok, status: "degraded" } },
			now,
		).services[0].text,
		"Данные загружаются медленно. Изменения сохраняются медленно",
	);
});
test("Повреждение одного источника не скрывает остальные", () => {
	const checks = publicChecks({
		version: 1,
		generatedAt: now,
		checks: { website: ok, mrp: null, api: ok, database: ok },
	});
	assert.deepEqual(
		overview(checks, now).services.map((s) => s.status),
		["unknown", "up"],
	);
});

test("Только актуальный замер снимает подтвержденный сбой", () => {
	const docs = { observedUntil: 10, status: "down" };
	const older = { observedUntil: 9, status: "up" };
	const fresh = { observedUntil: 11, status: "up" };
	assert.deepEqual(mergeChecks({ docs }, {}), { docs });
	assert.deepEqual(mergeChecks({ docs }, { docs: older }), { docs });
	assert.deepEqual(mergeChecks({ docs }, { docs: fresh }), { docs: fresh });
});
