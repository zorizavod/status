import { useEffect, useState } from "react";
import { FOOTER_LINKS, HEADER_LINKS, INK, SITE_FONT } from "./content";
import { StatusHistory } from "./StatusHistory";
import { mergeChecks, publicChecks } from "./services.mjs";
export default function App() {
	const [checks, setChecks] = useState({});
	const [now, setNow] = useState(Date.now);
	const [loading, setLoading] = useState(true);
	useEffect(() => {
		let request: AbortController | undefined;
		async function load() {
			setNow(Date.now());
			request?.abort();
			const controller = new AbortController();
			request = controller;
			try {
				const response = await fetch("/data.json", {
					signal: controller.signal,
					cache: "no-store",
				});
				if (!response.ok) throw new Error("StatusFetchFailed");
				const data = publicChecks(await response.json());
				if (!controller.signal.aborted) {
					setChecks((previous) => mergeChecks(previous, data));
				}
			} catch {
				return;
			} finally {
				if (!controller.signal.aborted) setLoading(false);
			}
		}
		void load();
		const timer = setInterval(load, 60000);
		function resume() {
			if (document.visibilityState === "visible") void load();
		}
		document.addEventListener("visibilitychange", resume);
		return () => {
			document.removeEventListener("visibilitychange", resume);
			request?.abort();
			clearInterval(timer);
		};
	}, []);
	return (
		<div
			className="min-h-screen bg-white text-[#1a2029] antialiased"
			style={{ fontFamily: SITE_FONT }}
		>
			<header className="border-b border-slate-100 bg-white/80 backdrop-blur-md">
				<div className="mx-auto flex max-w-[880px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-4 md:h-16 md:py-0">
					<a
						href="https://zolotenkov.ru/"
						aria-label="Золотенков МРП"
						className="flex items-center"
					>
						<img
							src="/logo.svg"
							alt="Золотенков МРП"
							width={174}
							height={32}
							className="h-8 w-auto"
						/>
					</a>
					<nav className="-mx-3 flex flex-wrap items-center max-sm:w-full">
						{HEADER_LINKS.map((link) => (
							<a
								key={link.href}
								href={link.href}
								className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-800 transition-colors hover:text-[#0A7269]"
							>
								{link.label}
							</a>
						))}
					</nav>
				</div>
			</header>

			<main className="mx-auto max-w-[880px] px-[18px] sm:px-6">
				<h1 className="pt-[26px] sm:pt-12 text-[26px] sm:text-4xl leading-tight tracking-tight font-bold">
					Что работает сейчас
				</h1>
				{loading ? (
					<p role="status">Загружаем</p>
				) : (
					<StatusHistory checks={checks} now={now} />
				)}
				<section className="py-14">
					<div className="rounded-2xl bg-[#FAFAF7] px-6 py-8 sm:px-10 sm:py-10">
						<h2
							className="text-2xl font-bold leading-tight"
							style={{ color: INK }}
						>
							Видите сбой?
						</h2>
						<p className="mt-3 max-w-[600px] text-base leading-relaxed text-slate-600">
							Напишите нам, мы проверим. Часто дело в сети или у провайдера, но
							мы хотим знать о каждом случае. Опишите, что не открывается, и
							пришлите снимок экрана, так разберемся быстрее.
						</p>
						<div className="mt-6 flex flex-wrap gap-3 max-sm:flex-col">
							<a
								href="https://t.me/zolotenkova_mrp"
								className="inline-flex items-center justify-center gap-2 rounded-lg border-2 border-[#1F2024] bg-[#D8FF54] px-6 py-3 text-center font-bold text-[#1F2024] shadow-[0_4px_0_#1F2024] transition-colors hover:bg-[#C7EE3D]"
							>
								Написать в Telegram
							</a>
							<a
								href="mailto:svetlana@zolotenkov.ru"
								className="inline-flex items-center justify-center gap-2 rounded-md border-2 border-[#1F2024] bg-white px-6 py-3 text-center font-bold text-[#1F2024] transition-colors hover:bg-stone-50"
							>
								svetlana@zolotenkov.ru
							</a>
						</div>
					</div>
				</section>
			</main>

			<footer className="bg-[#15161A] text-stone-300">
				<div className="mx-auto max-w-[880px] px-6 py-10 text-sm leading-relaxed">
					<p className="font-semibold text-white">
						Золотенков МРП. Помощник для учета и планирования производства,
						заказов и закупок.
					</p>
					<p className="mt-2 text-stone-400">
						Проверки идут несколько раз в час с отдельного сервера, поэтому
						короткий сбой может сюда не попасть.
					</p>
					<nav className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
						{FOOTER_LINKS.map((link) => (
							<a
								key={link.href}
								href={link.href}
								className="text-stone-300 transition-colors hover:text-white"
							>
								{link.label}
							</a>
						))}
					</nav>
				</div>
			</footer>
		</div>
	);
}
