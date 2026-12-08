import React, { useEffect, useState } from 'react';

const labels = {
  device: { mobile: 'Điện thoại', desktop: 'Máy tính', tablet: 'Máy tính bảng', unknown: 'Chưa rõ' },
  source: { facebook: 'Facebook', tiktok: 'TikTok', google: 'Google', zalo: 'Zalo', other: 'Trang khác', direct: 'Trực tiếp / chưa rõ' },
};
const countries = new Intl.DisplayNames(['vi'], { type: 'region' });
const number = new Intl.NumberFormat('vi-VN');

export default function VisitStats({ auth }) {
  const [day, setDay] = useState('');
  const [revision, setRevision] = useState(0);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const query = day ? '?' + new URLSearchParams({ date: day }) : '';
    fetch('/api/admin/visits' + query, {
      headers: { Authorization: auth }, cache: 'no-store', signal: controller.signal,
    }).then(async response => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Chưa tải được thống kê.');
      if (!controller.signal.aborted) setReport(body);
    }).catch(failure => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, [auth, day, revision]);

  const groups = report?.groups ?? [];
  const visitors = groups.reduce((sum, group) => sum + group.visitors, 0);
  const views = groups.reduce((sum, group) => sum + group.views, 0);

  function changeDay(value) {
    if (!value || value === day) return;
    setError('');
    setReport(null);
    setDay(value);
  }

  return <section className="visit-stats" aria-labelledby="visit-title">
    <div className="visit-heading">
      <h2 id="visit-title">Lượt truy cập</h2>
      <div className="flags">
        <input type="date" aria-label="Ngày thống kê" value={day || report?.day || ''} max={report?.today} onChange={event => changeDay(event.target.value)} />
        <button type="button" className="chip" onClick={() => { setError(''); setRevision(value => value + 1); }}>Làm mới</button>
      </div>
    </div>
    {error ? <p className="notice error" role="alert">{error}</p> : !report ? <p role="status">Đang tải thống kê…</p> : <>
      <dl className="visit-counts">
        <div><dt>Trình duyệt riêng</dt><dd>{number.format(visitors)}</dd></div>
        <div><dt>Lượt xem trang</dt><dd>{number.format(views)}</dd></div>
      </dl>
      {groups.length > 0 && <div className="table"><table>
        <thead><tr><th>Quốc gia</th><th>Thiết bị</th><th>Nguồn</th><th>Trình duyệt</th><th>Lượt xem</th></tr></thead>
        <tbody>{groups.map(group => <tr key={[group.country, group.device, group.source].join(':')}>
          <td>{group.country === 'XX' ? 'Chưa rõ' : countries.of(group.country)}</td>
          <td>{labels.device[group.device]}</td><td>{labels.source[group.source]}</td>
          <td>{number.format(group.visitors)}</td><td>{number.format(group.views)}</td>
        </tr>)}</tbody>
      </table></div>}
      <p className="visit-help">Gộp theo trình duyệt và nguồn đầu tiên trong ngày, tính theo giờ Việt Nam.</p>
    </>}
  </section>;
}
