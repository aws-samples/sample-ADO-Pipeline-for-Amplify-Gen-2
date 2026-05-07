import { Link } from "@repo/ui/link";
import { CounterButton } from "@repo/ui/counter-button";

export const metadata = {
	title: "NextJs | SSG + SSR + ISR + API",
};

// This root page is fully static (rendered at build time).
// It links out to routes that exercise SSR, ISR, and API behaviour.
export default function Home() {
	return (
		<div className="container">
			<h1 className="title">
				Next.js on SST <br />
				<span>Kitchen Sink</span>
			</h1>

			<CounterButton />

			<nav className="nav">
				<Link href="/products" newTab={false}>
					SSR list →
				</Link>
				<Link href="/posts" newTab={false}>
					SSG + ISR list →
				</Link>
				<Link href="/time" newTab={false}>
					Server time (SSR) →
				</Link>
			</nav>

			<p className="description">
				Built With{" "}
				<Link href="https://turborepo.dev" newTab>
					Turborepo
				</Link>
				{" & "}
				<Link href="https://nextjs.org/" newTab>
					Next.js
				</Link>
			</p>
		</div>
	);
}
