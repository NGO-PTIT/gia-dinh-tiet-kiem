import assert from 'node:assert/strict';
import { test } from 'node:test';
import { budgets, filterProducts, priceLabel, soldLabel } from './catalog.js';

const products = [
  { id: 1, name: 'Đầu vòi xoay', category: 'Đồ bếp', price: 39000, collections: ['bep'] },
  { id: 2, name: 'Khay chia ngăn kéo', category: 'Đồ bếp', price: 49000, collections: ['bep', 'tro'] },
  { id: 3, name: 'Gương để bàn', category: 'Sắp xếp đồ', price: 29000, collections: ['tro'] },
];

test('tìm không dấu, kết hợp ngân sách, danh mục và bộ sưu tập', () => {
  assert.deepEqual(filterProducts(products, { query: 'voi dau', budget: 49000, category: 'Đồ bếp', collection: 'bep' }).map(product => product.id), [1]);
  assert.deepEqual(filterProducts(products, { budget: 49000, category: 'Đồ bếp' }).map(product => product.id), [1]);
  assert.deepEqual(filterProducts(products, { collection: 'tro', order: 'price' }).map(product => product.id), [3, 2]);
});

test('bộ lọc có đúng năm mốc và loại trừ giá bằng mốc', () => {
  assert.deepEqual(budgets, [9000, 19000, 39000, 99000, 199000]);
  for (const budget of budgets) {
    const picks = [budget - 1, budget, budget + 1].map(price => ({ ...products[0], price }));
    assert.deepEqual(filterProducts(picks, { budget }).map(product => product.price), [budget - 1]);
  }
});

test('lượt đã bán phân biệt tổng, mốc tối thiểu và ước tính 30 ngày', () => {
  assert.equal(soldLabel(null, 'total'), '');
  assert.equal(soldLabel(0, 'total'), 'Đã bán 0');
  assert.equal(soldLabel(50000, 'total_min'), 'Đã bán 50.000+');
  assert.equal(soldLabel(1227, '30d'), 'Đã bán ≈1.227 · 30 ngày');
});

test('hiển thị khoảng giá hoặc một giá khi chưa có giá cao nhất', () => {
  assert.equal(priceLabel({ price: 5000, price_max: 7000 }), '5.000 ₫ – 7.000 ₫');
  assert.equal(priceLabel({ price: 5000, price_max: null }), '5.000 ₫');
  assert.equal(priceLabel({ price: 5000, price_max: 5000 }), '5.000 ₫');
});
