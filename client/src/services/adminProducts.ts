import { API_BASE_URL } from '../config';

export interface AdminProduct {
  _id: string;
  name: string;
  sku?: string;
  image: string;
  category?: { _id?: string; name: string } | string | null;
  price: number;
  oldPrice?: number | null;
  stock?: number;
  status: string;
}

export const categoryName = (product: AdminProduct) =>
  (typeof product.category === 'object' ? product.category?.name : product.category) || '';

/** All products (of one category, if given). The API sends at most 100 at a time, so ask until all are here. */
export const fetchAdminProducts = async (accessToken: string, categoryId = ''): Promise<AdminProduct[]> => {
  const all: AdminProduct[] = [];
  for (let page = 1; ; page++) {
    const params = new URLSearchParams({ limit: '100', page: String(page), category: categoryId });
    const response = await fetch(`${API_BASE_URL}/admin/products?${params}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) throw new Error('Failed to load products');
    const { products = [], total } = await response.json();
    all.push(...products.map((product: AdminProduct) => ({ ...product, name: product.name || '' })));
    if (products.length === 0 || all.length >= total) return all;
  }
};
