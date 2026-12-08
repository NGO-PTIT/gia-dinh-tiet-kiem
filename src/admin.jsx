import React, { useState } from 'react';
import { catalogUpdates, priceLabel, soldLabel } from './catalog.js';
import VisitStats from './visit-stats.jsx';

const fields = [
  ['name', 'Tên sản phẩm', 'text'], ['image', 'Đường dẫn ảnh', 'text'],
  ['price', 'Giá thấp nhất (₫)', 'number'], ['price_max', 'Giá cao nhất (₫)', 'number'],
  ['description', 'Công dụng', 'text'],
  ['note', 'Ghi chú nội bộ', 'text'], ['link', 'Liên kết Shopee', 'url'],
];

async function adminRequest(auth, body) {
  const response = await fetch('/api/admin', { headers: { Authorization: auth }, ...(body && { method: 'POST', body }) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Không thể hoàn tất thao tác.');
  return data;
}

function notifyCatalog() {
  if (typeof BroadcastChannel !== 'function') return;
  const channel = new BroadcastChannel(catalogUpdates);
  channel.postMessage('refresh');
  channel.close();
}

export default function Admin() {
  const [auth, setAuth] = useState('');
  const [data, setData] = useState(null);
  const [edit, setEdit] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function login(event) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get('password');
    const bytes = new TextEncoder().encode('admin:' + password);
    const credentials = 'Basic ' + btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
    setBusy(true);
    try {
      setData(await adminRequest(credentials));
      setAuth(credentials);
      setMessage('');
    } catch (failure) {
      setError(true);
      setMessage(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    const form = new URLSearchParams(new FormData(event.currentTarget));
    form.set('id', edit?.id || '');
    form.set('csrf', data.csrf);
    setBusy(true);
    try {
      const { product } = await adminRequest(auth, form);
      setData(current => ({
        ...current,
        products: edit ? current.products.map(item => item.id === product.id ? product : item)
          : [...current.products, product],
      }));
      setEdit(product);
      notifyCatalog();
      setError(false);
      setMessage('Đã lưu sản phẩm.');
    } catch (failure) {
      setError(true);
      setMessage(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeProduct(product) {
    if (!window.confirm(`Xóa “${product.name}” khỏi danh sách sản phẩm?`)) return;
    setBusy(true);
    try {
      const body = new URLSearchParams({ action: 'delete', id: product.id, csrf: data.csrf });
      await adminRequest(auth, body);
      notifyCatalog();
      setData(current => ({ ...current, products: current.products.filter(item => item.id !== product.id) }));
      if (edit?.id === product.id) setEdit(null);
      setError(false);
      setMessage(`Đã xóa “${product.name}”.`);
    } catch (failure) {
      setError(true);
      setMessage(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <section className="admin">
    <div className="section-heading"><h1>Quản lý sản phẩm</h1>{data && <button className="chip" disabled={busy} onClick={() => { setAuth(''); setData(null); setEdit(null); setMessage(''); }}>Đăng xuất</button>}</div>
    {message && <p className={error ? 'notice error' : 'notice'} role={error ? 'alert' : 'status'}>{message}</p>}
    {!data ? <form className="editor login" onSubmit={login}>
      <label>Mật khẩu quản lý<input type="password" name="password" autoComplete="current-password" required /></label>
      <button className="primary" disabled={busy}>Đăng nhập</button>
    </form> : <>
      <VisitStats auth={auth} />
      <form id="product-editor" className="editor" key={edit?.id || 'new'} onSubmit={save}>
        <h2>{edit ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}</h2>
        <div className="fields">
          {fields.map(([name, label, type]) => <label key={name}>{label}<input name={name} type={type} defaultValue={edit?.[name] ?? ''} required={!['image', 'note', 'price_max'].includes(name)} {...(type === 'number' ? { min: 1, max: 1000000000 } : { maxLength: 2048 })} /></label>)}
          <label>Lượt đã bán<input type="number" name="sold_count" min="0" max="1000000000" step="1" defaultValue={edit?.sold_count ?? ''} placeholder="Để trống nếu chưa có số liệu" /></label>
          <label>Phạm vi lượt bán<select name="sold_period" defaultValue={edit?.sold_period || 'total'}>
            <option value="total">Tổng lượt bán</option>
            <option value="total_min">Tổng lượt bán có dấu +</option>
            <option value="30d">Ước tính trong 30 ngày</option>
          </select></label>
          <label>Danh mục<select name="category" defaultValue={edit?.category || data.categories[0]}>{data.categories.map(value => <option key={value}>{value}</option>)}</select></label>
        </div>
        <fieldset className="collection-choices">
          <legend>Bộ sưu tập</legend>
          <input type="hidden" name="collection_choices" value="1" />
          <div className="flags">
            {data.collections.map((item, index) => <label key={item.slug}>
              <input type="checkbox" name="collections" value={item.slug} defaultChecked={edit ? edit.collections.includes(item.slug) : index === 0} /> {item.name}
            </label>)}
          </div>
        </fieldset>
        <div className="flags">
          <label><input type="checkbox" name="visible" defaultChecked={edit ? Boolean(edit.visible) : true} /> Hiển thị sản phẩm</label>
          <label><input type="checkbox" name="sample" defaultChecked={Boolean(edit?.sample)} /> Giá minh họa</label>
        </div>
        <div className="flags"><button className="primary" disabled={busy}>Lưu sản phẩm</button>
          {edit && <button className="chip" type="button" disabled={busy} onClick={() => { setEdit(null); setMessage(''); }}>Thêm món mới</button>}</div>
      </form>
      <h2>Sản phẩm và lượt bấm Shopee</h2>
      <div className="table"><table>
        <thead><tr><th>Sản phẩm</th><th>Giá</th><th>Đã bán</th><th>Lượt bấm</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
        <tbody>{data.products.map(product => <tr key={product.id}>
          <td><button className="edit-button" type="button" disabled={busy} onClick={() => { setEdit(product); setMessage(''); document.getElementById('product-editor')?.scrollIntoView(); }}>{product.name}</button></td>
          <td>{priceLabel(product)}</td><td>{soldLabel(product.sold_count, product.sold_period) || '—'}</td><td>{product.clicks}</td><td>{product.visible ? 'Hiển thị' : 'Đã ẩn'}</td>
          <td><button className="delete-button" type="button" disabled={busy}
            aria-label={`Xóa ${product.name}`} onClick={() => removeProduct(product)}>Xóa</button></td>
        </tr>)}</tbody>
      </table></div>
    </>}
  </section>;
}
