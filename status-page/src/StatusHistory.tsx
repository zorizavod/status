import { labels, overview } from "./services.mjs";

const icons = { up: "✓", degraded: "!", down: "!", unknown: "?" };
export function StatusHistory({
	checks,
	now,
}: {
	checks: Record<string, unknown>;
	now: number;
}) {
	const { services, alerts } = overview(checks, now, window.location.search);
	return (
		<>
			<div
				className="grid sm:grid-cols-2 gap-2.5 sm:gap-4 mt-4 sm:mt-6"
				aria-live="polite"
			>
				{services.map((service) => (
					<section
						key={service.name}
						className={`card ${service.status} rounded-2xl border p-4 sm:px-6 sm:py-[22px]`}
					>
						<h2 className="text-[15px] sm:text-lg leading-[1.3] font-bold text-[#293743] tracking-tight">
							{service.name}
						</h2>
						<p className="flex gap-2.5 mt-1.5 sm:mt-3 text-lg sm:text-[22px] font-bold leading-tight tracking-tight">
							<span
								aria-hidden
								className="size-[19px] sm:size-[23px] mt-0.5 rounded-full text-white text-sm grid place-items-center shrink-0"
							>
								{icons[service.status]}
							</span>
							{service.text}
						</p>
					</section>
				))}
			</div>
			{alerts.map((text) => (
				<p
					role="alert"
					key={text}
					className="mt-3.5 rounded-xl bg-[#fff5df] text-[#934200] font-bold px-4 py-3 leading-snug"
				>
					{text}
				</p>
			))}
			<h2 className="mt-7 sm:mt-10 text-xl sm:text-[22px] leading-snug font-bold tracking-tight">
				Доступность за 30 дней
			</h2>
			<section className="mt-3.5 sm:mt-5 rounded-2xl border border-slate-200 p-4 sm:p-6 text-sm text-slate-600">
				{services.map((service) => (
					<div key={service.name} className="not-first:mt-5">
						<h3 className="flex justify-between font-semibold text-[15px] sm:text-[17px] leading-snug text-[#1a2029]">
							{service.name}
							<strong>{service.percent}</strong>
						</h3>
						<div className="grid grid-cols-[repeat(30,1fr)] gap-0.5 sm:gap-1 mt-2.5">
							{service.slots.map((slot) => (
								<span
									key={slot.from}
									role="img"
									aria-label={slot.hint}
									title={slot.hint}
									className={`bar ${slot.status} rounded-xs sm:rounded-[3px] h-[26px] sm:h-8`}
								/>
							))}
						</div>
					</div>
				))}
				<div className="flex justify-between mt-2 text-[13px] sm:text-sm">
					<span>30 дней назад</span>
					<span>сегодня</span>
				</div>
				<ul className="border-t border-slate-200 mt-[18px] pt-4 grid grid-cols-2 sm:flex gap-2 sm:gap-6 text-[13px] sm:text-sm">
					{Object.entries(labels).map(([key, label]) => (
						<li key={key} className="flex items-center gap-[7px]">
							<span className={`bar ${key} size-3 rounded-[3px]`} />
							{label}
						</li>
					))}
				</ul>
				{services.some((s) => s.missing) && (
					<p className="mt-4">Данные за часть периода отсутствуют</p>
				)}
			</section>
		</>
	);
}
