import { notFound } from "next/navigation";
import { Link } from "@repo/ui/link";

// Dynamic per-request SSR. Each /products/<id> request hits the
// origin fetch below with no caching.
export const dynamic = "force-dynamic";

type Product = {
	id: number;
	title: string;
	body: string;
	userId: number;
};

function isValidId(id: string): boolean {
	return /^\d+$/.test(id);
}

async function getProduct(id: string): Promise<Product | null> {
	const res = await fetch(
		`https://jsonplaceholder.typicode.com/posts/${encodeURIComponent(id)}`,
		{
			cache: "no-store",
		}
	);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`Failed to load product ${id}: ${res.status}`);
	return res.json();
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	if (!isValidId(id)) return { title: "Not found" };
	const product = await getProduct(id);
	return {
		title: product ? `${product.title} | Products` : "Not found",
	};
}

export default async function ProductDetail({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	if (!isValidId(id)) notFound();
	const product = await getProduct(id);
	if (!product) notFound();

	const renderedAt = new Date().toISOString();

	return (
		<main className="container wide">
			<h1 className="title">
				Product #{product.id} <span>SSR</span>
			</h1>
			<p className="description">Rendered server-side at {renderedAt}.</p>

			<article className="card">
				<h2>{product.title}</h2>
				<p>{product.body}</p>
				<p className="muted">Owner id: {product.userId}</p>
			</article>

			<p className="description">
				<Link href="/products" newTab={false}>
					← All products
				</Link>
			</p>
		</main>
	);
}
