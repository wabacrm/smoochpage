import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';

type Summary = { counts: Record<string, number>; paid_template_orders: number };
export function ConversionSummary() {
  const [report, setReport] = useState<Summary | null>();
  useEffect(() => {
    let active = true;
    apiRequest<Summary>('/api/funnel.php', { auth: true })
      .then(r => active && setReport(r))
      .catch(() => active && setReport(null));
    return () => { active = false; };
  }, []);
  return <section style={{ margin: '20px 0', padding: 18, border: '1px solid #8884', borderRadius: 16 }}>
    <h3>Template conversions · Last 7 days (UTC)</h3>
    {!report ? <p role="status">{report === null ? 'Conversion counts unavailable' : 'Loading conversions…'}</p> : <>
      <p>Paid template orders <strong>{report.paid_template_orders}</strong> · From order records</p>
      <dl style={{display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(135px,1fr))', gap:14}}>
        {Object.entries(report.counts).map(([key, count]) =>
          <div key={key}><dt style={{textTransform:'capitalize'}}>{key.replaceAll('_',' ')}</dt>
            <dd style={{margin:0,fontSize:20,fontWeight:700}}>{count}</dd></div>)}
      </dl>
      <small>Event totals since tracking began. Repeat visits and retries count separately. Private browsing preferences can reduce totals.</small>
    </>}
  </section>;
}
