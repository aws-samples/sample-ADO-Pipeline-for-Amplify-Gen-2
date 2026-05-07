import { Link } from "@repo/ui/link";

// Plain SSR sanity page. Every request hits the SSR Lambda and
// returns a fresh timestamp — useful to confirm CloudFront is
// not serving stale content for dynamic routes.
export const dynamic = "force-dynamic";

export const metadata = {
	title: "Server Time (SSR) | NextJs",
};

export default function TimePage() {
	const now = new Date();
	return (
		<main className="container">
			<h1 className="title">
				Server Time <span>SSR</span>
			</h1>
			<p className="description">{now.toISOString()}</p>
			<p className="description muted">
				Epoch ms: {now.getTime()} — reload and this value changes on
				every request.
			</p>
			<p className="description">
				<Link href="/" newTab={false}>
					← Home
				</Link>
			</p>
		</main>
	);
}
