import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { budgets, catalogUpdates, filterProducts, money, soldLabel } from './catalog.js';
import Admin from './admin.jsx';
import { trackVisit } from './visits.js';
import './style.css';

const family = 'gia-dinh-tiet-kiem';
const categoryIcons = ['🍳', '🧹', '🧺', '🎧', '🫧', '🧳', '🐾', '👜', '👗', '👔', '🍵', '🧸', '💍', '🧧', '🧩', '🏕️', '🔌'];
const categoryOrder = [8, 9, 0, 10, 4, 3, 11, 12, 13, 7, 16, 1, 2, 5, 6, 14, 15];
const catalogLink = '/#san-pham';
const collectionPath = slug => '/bo-suu-tap/' + slug;

function Icon({ name, size = 20 }) {
  const paths = {
    bag: 'M5 8h14l1 13H4L5 8Zm4 1V6a3 3 0 0 1 6 0v3',
    search: 'M21 21l-4.4-4.4M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    external: 'm7 17 10-10M7 7h10v10',
    spark: 'M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8L12 2Z',
    tag: 'M20 13l-7 7-9-9V4h7l9 9ZM8 8h.01',
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

function Brand() {
  return <a href="/" className="brand"><span className="brand-icon"><Icon name="bag" /></span> Gia đình <strong>tiết kiệm</strong></a>;
}

function Header({ initialQuery = '' }) {
  return <header><div className="wrap top">
    <Brand />
    <nav aria-label="Điều hướng chính">
      <a href={catalogLink}>Sản phẩm</a>
      <a href={collectionPath(family)} className="nav-trend"><Icon name="spark" size={16} /> Gia đình tiết kiệm</a>
    </nav>
    <form action="/#san-pham" className="search" role="search">
      <Icon name="search" size={18} />
      <input type="search" name="q" defaultValue={initialQuery} aria-label="Tìm sản phẩm" placeholder="Bạn đang tìm món gì?" maxLength={100} />
      <button aria-label="Tìm kiếm"><Icon name="arrow" size={18} /></button>
    </form>
  </div></header>;
}

function Product({ product }) {
  const [failedImage, setFailedImage] = useState(null);
  return <article className="product">
    {product.image && failedImage !== product.image ? <img src={product.image} alt={product.sample ? 'Ảnh minh họa' : product.name}
      loading="lazy" onError={() => setFailedImage(product.image)} /> :
      <div className="product-placeholder"><Icon name="bag" size={29} /><span>Xem ảnh trên Shopee</span></div>}
    <div className="product-body">
      <span className="product-category">{product.category}</span>
      <h3>{product.name}</h3>
      <div className="price">{money(product.price)}</div>
      <small>Giá tham khảo{product.sample ? ' · giá minh họa' : ''}</small>
      {product.sold_count != null && <span className="product-sold">{soldLabel(product.sold_count, product.sold_period)}</span>}
      <p>{product.description}</p>
      <a className="buy" href={'/go/' + product.id} target="_blank" rel="noopener sponsored" aria-label={'Mua ngay: ' + product.name + ' trên Shopee (mở tab mới)'}>Mua ngay <Icon name="external" size={16} /></a>
    </div>
  </article>;
}

function Hero() {
  return <section className="hero">
    <div className="hero-copy">
      <h1>Sắm Tết vui,<br /><em>vừa túi tiền.</em></h1>
      <p>Tìm nhanh đồ gia dụng, đồ trang trí Tết và quà biếu theo ngân sách.</p>
      <div className="hero-actions">
        <a className="primary" href={catalogLink}>Xem sản phẩm <Icon name="arrow" size={18} /></a>
        <a className="hero-link" href={collectionPath(family)}>Gia đình tiết kiệm <Icon name="external" size={17} /></a>
      </div>
    </div>
    <img src="/static/tet.webp" alt="Đèn lồng đỏ, hộp quà và hoa đào ngày Tết" fetchPriority="high" />
  </section>;
}

function Shop({ data, slug }) {
  const params = new URLSearchParams(window.location.search);
  const query = params.get('q') || '';
  const [budget, setBudget] = useState(() => budgets.find(value => String(value) === params.get('budget')) || 0);
  const [category, setCategory] = useState(() => data.categories.includes(params.get('category')) ? params.get('category') : '');
  const [order, setOrder] = useState('');
  const collection = data.collections.find(item => item.slug === slug);
  const collectionName = collection?.name;
  useEffect(() => {
    if (collectionName) document.title = collectionName;
    if (window.location.hash === '#san-pham' || window.location.hash === '#bo-suu-tap') {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    }
  }, [collectionName]);
  const products = filterProducts([...data.products].reverse(), { query, budget, category, order, collection: slug });
  const resultsLink = (slug ? collectionPath(slug) : '/') + '#san-pham';
  function clearFilters(event) {
    if (query) return;
    event.preventDefault();
    setBudget(0);
    setCategory('');
  }

  if (slug && !collection) return <p className="empty">Không tìm thấy bộ sưu tập. <a href="/">Về trang chủ</a></p>;

  return <>
    {collection ? <div className="collection-head">
      <a href="/">← Trang chủ</a><h1>{collection.name}</h1><p>{collection.subtitle}</p>
    </div> : <Hero />}
    <section className="browse" aria-label="Bộ lọc nhanh">
      <div className="browse-head">
        <h2><Icon name="tag" size={17} /> Theo ngân sách</h2>
        {!collection && <select className="mobile-category" value={category} onChange={event => setCategory(event.target.value)} aria-label="Danh mục mua sắm">
          <option value="">Tất cả danh mục</option>
          {categoryOrder.map(index => data.categories[index]).filter(Boolean).map(name => <option key={name}>{name}</option>)}
        </select>}
      </div>
      <div className="budget-row">
        <div className="chips">
          <button className="chip" aria-pressed={!budget} onClick={() => setBudget(0)}>Tất cả</button>
          {budgets.map(value => <button className="chip" key={value} aria-pressed={value === budget} onClick={() => setBudget(value === budget ? 0 : value)}>Dưới {value / 1000}K</button>)}
        </div>
      </div>
      {!collection && <div className="desktop-categories">
        <h2 className="categories-title">Danh mục mua sắm</h2>
        <div className="categories">
          {categoryOrder.map(index => [data.categories[index], index]).filter(([name]) => name).map(([name, index]) => <button className="category-tile" key={name} aria-pressed={category === name} onClick={() => setCategory(category === name ? '' : name)}>
            <span aria-hidden="true" className="category-icon">{categoryIcons[index]}</span>{name}
          </button>)}
        </div>
      </div>}
      {!collection && (budget > 0 || category) && <a href="#san-pham" className="filter-result">Xem {products.length} sản phẩm phù hợp →</a>}
    </section>
    {!collection && <section id="bo-suu-tap">
      <div className="section-heading"><div><h2>Bộ sưu tập</h2></div></div>
      <div className="collections">
        {data.collections.map(item => <a className="collection" href={collectionPath(item.slug)} key={item.slug} style={{ backgroundImage: 'linear-gradient(transparent,#471313ee),url(' + item.image + ')' }}>
          <div><h3>{item.name}</h3><p>{item.subtitle}</p></div><span><Icon name="arrow" size={17} /></span>
        </a>)}
      </div>
    </section>}
    <section id="san-pham" aria-label="Danh sách sản phẩm">
      <div className="section-heading results">
        <div><h2>{query ? 'Kết quả cho “' + query + '”' : 'Sản phẩm'}</h2><p aria-live="polite">{products.length} sản phẩm{category && ' · ' + category}{budget > 0 && ' · Dưới ' + budget / 1000 + 'K'}</p></div>
        <div className="sort">
          {(query || budget > 0 || category) && <a href={resultsLink} onClick={clearFilters}>Xóa bộ lọc</a>}
          <select aria-label="Sắp xếp sản phẩm" value={order} onChange={event => setOrder(event.target.value)}><option value="">Mới thêm</option><option value="price">Giá thấp trước</option></select>
        </div>
      </div>
      {products.length ? <div className="products">{products.map(product => <Product key={product.id} product={product} />)}</div> :
        <p className="empty">Chưa tìm thấy món phù hợp. <a href={resultsLink} onClick={clearFilters}>Xem tất cả sản phẩm</a></p>}
    </section>
  </>;
}

function App() {
  const path = window.location.pathname.replace(/\/$/, '');
  const admin = path === '/admin';
  const query = new URLSearchParams(window.location.search).get('q') || '';
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!admin) trackVisit();
  }, [admin]);
  useEffect(() => {
    if (admin) return;
    let controller;
    async function refresh() {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch('/api/catalog', { cache: 'no-store', signal: request.signal });
        if (!response.ok) throw new Error('catalog');
        const latest = await response.json();
        if (request.signal.aborted) return;
        setData(latest);
        setError(false);
      } catch {
        if (!request.signal.aborted) setError(true);
      }
    }

    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(catalogUpdates) : null;
    channel?.addEventListener('message', refresh);
    window.addEventListener('focus', refresh);
    refresh();
    return () => {
      controller?.abort();
      channel?.close();
      window.removeEventListener('focus', refresh);
    };
  }, [admin]);

  return <>
    <Header initialQuery={query} />
    <main className="wrap">{admin ? <Admin /> : error ? <p className="empty" role="alert">Chưa tải được danh mục. <a href="">Tải lại trang</a></p> :
      data ? <Shop data={data} slug={path.split('/')[2] || ''} /> : <p className="empty" role="status">Đang tải sản phẩm…</p>}</main>
    <footer><div className="wrap footer"><Brand />
      <p>Giá có thể thay đổi theo phân loại, ưu đãi và thời điểm.<br />Trang có thể nhận hoa hồng qua liên kết mua hàng.<br />Lượt truy cập được thống kê ẩn danh.</p>
      <a href="/admin">Quản lý sản phẩm</a>
    </div></footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App />);
