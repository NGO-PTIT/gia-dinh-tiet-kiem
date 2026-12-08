export const catalogUpdates = 'catalog-updates';
export const budgets = [9000, 19000, 39000, 99000, 199000];
const currency = new Intl.NumberFormat('vi-VN');
export const money = value => currency.format(value).replace(/\s/g, '.') + ' ₫';

export function priceLabel({ price, price_max }) {
  const minimum = money(price);
  return price_max > price ? minimum + ' – ' + money(price_max) : minimum;
}

export function soldLabel(count, period) {
  if (count == null) return '';
  const amount = currency.format(count);
  if (period === '30d') return 'Đã bán ≈' + amount + ' · 30 ngày';
  return 'Đã bán ' + amount + (period === 'total_min' ? '+' : '');
}

const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

export function filterProducts(products, { query = '', budget = 0, category = '', order = '', collection = '' }) {
  const terms = normalize(query.trim()).split(/\s+/);
  const matches = products.filter(product =>
    (!collection || product.collections.includes(collection)) &&
    (!category || product.category === category) &&
    (!budget || product.price < budget) &&
    terms.every(term => normalize(product.name + ' ' + product.category).includes(term))
  );
  if (order === 'price') matches.sort((a, b) => a.price - b.price);
  return matches;
}
