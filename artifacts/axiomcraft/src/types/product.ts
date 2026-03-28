export interface LocalProduct {
  id: number;
  name: string;
  slug: string;
  category: string;
  categorySlug: string;
  shortDescription: string;
  description: string;
  basePrice: number;
  salePrice: number | null;
  stock: number;
  sku: string;
  imageUrl: string;
  badge: string | null;
  specs: Array<{ name: string; value: string }>;
  variants: unknown[];
  tags: string[];
}
