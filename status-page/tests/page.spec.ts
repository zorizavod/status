import { expect, test } from "@playwright/test";

for (const width of [360, 390, 1280, 1440]) {
	test(`Статусы, уведомления, история и восстановление при ${width}`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: width < 640 ? 844 : 720 });
		const now = Date.now();
		await page.clock.setFixedTime(now);
		const day = 86400000;
		const start = now - 40 * day;
		const ok = {
			start,
			observedUntil: now,
			status: "up",
			events: [{ at: start, status: "up" }],
		};
		const down = {
			...ok,
			status: "down",
			events: [...ok.events, { at: now - 0.3 * day, status: "down" }],
		};
		const checks = {
			mrp: ok,
			api: ok,
			database: ok,
			website: ok,
			docs: ok,
			read: ok,
			write: ok,
		};
		let error = false;
		await page.route("**/data.json", (route) =>
			error
				? route.fulfill({ status: 503 })
				: route.fulfill({ json: { version: 1, generatedAt: now, checks } }),
		);
		async function show(text: string, path = "/") {
			await page.goto(path);
			await expect(page.locator(".card")).toHaveCount(2);
			await expect(page.locator(".card").first()).toContainText(text);
			await expect(page.getByRole("img").and(page.locator(".bar"))).toHaveCount(
				60,
			);
			expect(
				await page.evaluate(
					() =>
						document.documentElement.scrollWidth <=
						document.documentElement.clientWidth,
				),
			).toBe(true);
		}
		await show("Можно работать");
		await expect(page.getByText("100 %")).toHaveCount(2);
		await expect(page.locator(".card").last()).toContainText("Открывается");
		await expect(page.getByRole("alert")).toHaveCount(0);
		checks.write = down;
		checks.docs = down;
		await show("Изменения не сохраняются", "/?service=docs");
		await expect(page.getByRole("alert")).toHaveText("Справка не открывается");
		await expect(page.getByText("99 %")).toBeVisible();
		checks.write = ok;
		checks.docs = ok;
		checks.api = { ...ok, observedUntil: now - 3 * day };
		await show("Нет свежих данных");
		await expect(page.locator(".bar.unknown[role=img]")).toHaveCount(3);
		await expect(
			page.getByText("Данные за часть периода отсутствуют"),
		).toBeVisible();
		await expect(page.getByRole("alert")).toHaveCount(0);
		checks.api = ok;
		checks.mrp = down;
		checks.website = down;
		await show("Программа не открывается");
		await expect(page.locator(".card").last()).toContainText("Не открывается");
		error = true;
		await show("Нет свежих данных");
		await expect(page.getByText("Нет свежих данных")).toHaveCount(2);
		error = false;
		checks.mrp = ok;
		checks.website = ok;
		await show("Можно работать");
		await expect(
			page.getByRole("link", { name: "Написать в Telegram" }),
		).toHaveAttribute("href", "https://t.me/zolotenkova_mrp");
	});
}

for (const width of [390, 1440]) {
	test(`Восстановление без перезагрузки при ${width}`, async ({ page }) => {
		await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
		const now = Date.now();
		const minute = 60000;
		await page.clock.install({ time: now - minute });
		await page.clock.pauseAt(now);
		const start = now - 40 * 86400000;
		const ok = {
			start,
			observedUntil: now,
			status: "up",
			events: [{ at: start, status: "up" }],
		};
		const down = {
			...ok,
			status: "down",
			events: [...ok.events, { at: now - minute, status: "down" }],
		};
		let recovered = false;
		let failed = false;
		await page.route("**/data.json", (route) => {
			if (failed) return route.fulfill({ status: 503 });
			const generatedAt = recovered ? now + 16 * minute : now;
			const healthy = { ...ok, observedUntil: generatedAt };
			const auxiliary = recovered
				? {
						...healthy,
						events: [...down.events, { at: generatedAt, status: "up" }],
					}
				: down;
			return route.fulfill({
				json: {
					version: 1,
					generatedAt,
					checks: {
						mrp: healthy,
						api: healthy,
						database: healthy,
						website: healthy,
						docs: auxiliary,
						developer: auxiliary,
						"external-api": auxiliary,
					},
				},
			});
		});
		const alerts = page.getByRole("alert");
		for (const path of [
			"/",
			"/?service=unknown",
			"/?service=docs&service=developer",
		]) {
			await page.goto(path);
			await expect(page.getByText("Можно работать")).toBeVisible();
			await expect(alerts).toHaveCount(0);
		}
		for (const [slug, message] of [
			["docs", "Справка не открывается"],
			["developer", "Портал разработчика не открывается"],
			["external-api", "Нет связи с внешними программами"],
		]) {
			await page.goto(`/?service=${slug}`);
			await expect(alerts).toHaveText([message]);
		}
		await expect(alerts).toHaveText(["Нет связи с внешними программами"]);
		failed = true;
		const failure = page.waitForResponse((r) => r.status() === 503, {
			timeout: 3000,
		});
		await page.clock.fastForward(15 * minute + 1000);
		await failure;
		await expect(page.getByText("Нет свежих данных")).toHaveCount(2);
		await expect(alerts).toHaveText(["Нет связи с внешними программами"]);
		failed = false;
		recovered = true;
		await page.clock.fastForward(minute);
		await expect(alerts).toHaveCount(0);
		await expect(page.getByText("Можно работать")).toBeVisible();
		await expect(page.locator(".card").last()).toContainText("Открывается");
	});
}
