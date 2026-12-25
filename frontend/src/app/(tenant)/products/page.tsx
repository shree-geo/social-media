import { ProductsView } from "./products-view";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("products");

export default function ProductsPage() {
  return <ProductsView />;
}
