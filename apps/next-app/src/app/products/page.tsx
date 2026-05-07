import { Link } from "@repo/ui/link";

// Per-request SSR. `no-store` opts out of Next's fetch cache so
// each request re-fetches from the origin.
export const dynamic = "force-dynamic";

type Product = {
	id: number;
	title: string;
	body: string;
};

async function getProducts(): Promise<Product[]> {
	const res = await fetch(
		"https://jsonplaceholder.typicode.com/posts?_limit=12",
		{ cache: "no-store" }
	);
	if (!res.ok) throw new Error(`Failed to load products: ${res.status}`);
	return res.json();
}

export const metadata = {
	title: "Products (SSR) | NextJs",
};

export default async function ProductsPage() {
	const products = await getProducts();
	const renderedAt = new Date().toISOString();

	return (
		<main className="container wide">
			<h1 className="title">
				Products <span>SSR</span>
			</h1>
			<p className="description">
				Rendered server-side at {renderedAt}. Reload the page — the
				timestamp and list refresh on every request.
			</p>

			<ul className="list">
				{products.map((p) => (
					<li key={p.id} className="card">
						<Link href={`/products/${p.id}`} newTab={false}>
							<h3>{p.title}</h3>
						</Link>
						<p>{p.body}</p>
					</li>
				))}
			</ul>

			<p className="description">
				<Link href="/" newTab={false}>
					← Home
				</Link>
			</p>
		</main>
	);
}
