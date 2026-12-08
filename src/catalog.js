export const catalogUpdates = 'catalog-updates';
export const budgets = [9000, 19000, 39000, 99000, 199000];
const currency = new Intl.NumberFormat('vi-VN');
export const money = value => currency.format(value).replace(/\s/g, '.') + ' ₫';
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
