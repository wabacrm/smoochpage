import React, { Suspense, useEffect, useState } from 'react';
import { PageSkeleton } from '../../components/PageSkeleton';
import type { MohitProduct } from '../data/catalog';
import { getRegisteredTemplate } from '../../templates/registry';
import { BOARDEXAM_DEFAULT_DATA } from '../../templates/boardexam/manifest';
import { STARLIGHT_DEFAULT_DATA } from '../../templates/starlight/manifest';
import { OPENWHEN_DEFAULT_DATA } from '../../templates/openwhen/manifest';
import { PHOTOPUZZLE_DEFAULT_DATA } from '../../templates/photopuzzle/manifest';
import { MIDNIGHTBDAY_DEFAULT_DATA } from '../../templates/midnightbday/manifest';
import { BDAYCOUNTDOWN_DEFAULT_DATA } from '../../templates/bdaycountdown/manifest';
import { MISSIONMANANA_DEFAULT_DATA } from '../../templates/missionmanana/manifest';
import { BESTIEWORLD_DEFAULT_DATA } from '../../templates/bestieworld/manifest';
import { DILSEFM_DEFAULT_DATA } from '../../templates/dilsefm/manifest';
import { LITTLEWORLD_DEFAULT_DATA } from '../../templates/littleworld/manifest';
import { OURLITTLEWORLD_DEFAULT_DATA } from '../../templates/ourlittleworld/manifest';
import { SUPPOSEDTOBEHERE_DEFAULT_DATA } from '../../templates/supposedtobehere/manifest';
import { MAKEYOUROWN_DEFAULT_DATA } from '../../templates/makeyourown/manifest';
import { OURSONG_DEFAULT_DATA } from '../../templates/oursong/manifest';
import { NIGHTOFLIGHTS_DEFAULT_DATA } from '../../templates/nightoflights/manifest';
import { DILSEBOOK_DEFAULT_DATA } from '../../templates/dilsebook/manifest';
import { MUSEUM3D_DEFAULT_DATA } from '../../templates/museum3d/manifest';
import { CHRISTMAS3D_DEFAULT_DATA } from '../../templates/christmas3d/manifest';
import { NEWYEAR3D_DEFAULT_DATA } from '../../templates/newyear3d/manifest';
import { DREAMYBDAY_DEFAULT_DATA } from '../../templates/dreamybday/manifest';
import { ALBUM3D_DEFAULT_DATA } from '../../templates/album3d/manifest';
import { MYHERO_DEFAULT_DATA } from '../../templates/myhero/manifest';

const CLASSIC_IFRAME_KEYS = new Set([
  'sorry',
  'miss',
  'thanks',
  'bday',
  'love',
  'cheer',
  'loveos',
  'bestie',
  'membook',
  'diwali',
  'dinner',
]);

const REGISTERED_DEMO_DATA: Record<string, Record<string, unknown>> = {
  boardexam: BOARDEXAM_DEFAULT_DATA as unknown as Record<string, unknown>,
  starlight: STARLIGHT_DEFAULT_DATA as unknown as Record<string, unknown>,
  openwhen: OPENWHEN_DEFAULT_DATA as unknown as Record<string, unknown>,
  photopuzzle: PHOTOPUZZLE_DEFAULT_DATA as unknown as Record<string, unknown>,
  midnightbday: MIDNIGHTBDAY_DEFAULT_DATA as unknown as Record<string, unknown>,
  bdaycountdown: BDAYCOUNTDOWN_DEFAULT_DATA as unknown as Record<string, unknown>,
  missionmanana: MISSIONMANANA_DEFAULT_DATA as unknown as Record<string, unknown>,
  bestieworld: BESTIEWORLD_DEFAULT_DATA as unknown as Record<string, unknown>,
  dilsefm: DILSEFM_DEFAULT_DATA as unknown as Record<string, unknown>,
  littleworld: LITTLEWORLD_DEFAULT_DATA as unknown as Record<string, unknown>,
  ourlittleworld: OURLITTLEWORLD_DEFAULT_DATA as unknown as Record<string, unknown>,
  supposedtobehere: SUPPOSEDTOBEHERE_DEFAULT_DATA as unknown as Record<string, unknown>,
  makeyourown: MAKEYOUROWN_DEFAULT_DATA as unknown as Record<string, unknown>,
  oursong: OURSONG_DEFAULT_DATA as unknown as Record<string, unknown>,
  nightoflights: NIGHTOFLIGHTS_DEFAULT_DATA as unknown as Record<string, unknown>,
  dilsebook: DILSEBOOK_DEFAULT_DATA as unknown as Record<string, unknown>,
  museum3d: MUSEUM3D_DEFAULT_DATA as unknown as Record<string, unknown>,
  christmas3d: CHRISTMAS3D_DEFAULT_DATA as unknown as Record<string, unknown>,
  newyear3d: NEWYEAR3D_DEFAULT_DATA as unknown as Record<string, unknown>,
  dreamybday: DREAMYBDAY_DEFAULT_DATA as unknown as Record<string, unknown>,
  album3d: ALBUM3D_DEFAULT_DATA as unknown as Record<string, unknown>,
  myhero: MYHERO_DEFAULT_DATA as unknown as Record<string, unknown>,
};

interface TemplateLivePreviewProps {
  product: MohitProduct;
  title?: string;
}

/**
 * Shared interactive preview renderer used by both MohitProductPage (embedded phone)
 * and MohitDemoPage (full-screen preview) so template identity never diverges.
 */
export const TemplateLivePreview: React.FC<TemplateLivePreviewProps> = ({ product, title }) => {
  const [iframeLoaded, setIframeLoaded] = useState(false);

  useEffect(() => {
    setIframeLoaded(false);
  }, [product.slug, product.templateKey]);

  const registered = getRegisteredTemplate(product.templateKey);
  if (registered) {
    const demoData = REGISTERED_DEMO_DATA[product.templateKey];
    if (demoData) {
      return (
        <div
          key={product.slug}
          data-testid={`live-preview-${product.templateKey}`}
          style={{ width: '100%', height: '100%', overflowY: 'auto', overflowX: 'hidden' }}
        >
          <Suspense fallback={<PageSkeleton variant="demo" />}>
            <registered.ExperienceComponent
              manifest={registered.manifest}
              data={demoData}
              mode="preview"
            />
          </Suspense>
        </div>
      );
    }
  }

  if (CLASSIC_IFRAME_KEYS.has(product.templateKey)) {
    return (
      <>
        {!iframeLoaded && (
          <div
            className="m-skeleton"
            aria-hidden="true"
            style={{ position: 'absolute', inset: 0, borderRadius: 0 }}
          />
        )}
        <iframe
          key={product.slug}
          src={`/${product.templateKey}/`}
          title={title || `${product.title} Demo`}
          onLoad={() => setIframeLoaded(true)}
          style={{ width: '100%', height: '100%', border: 'none' }}
        />
      </>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        textAlign: 'center',
        color: '#64667A',
        fontSize: 14,
      }}
    >
      <strong style={{ color: '#1D223B', marginBottom: 6 }}>{product.title}</strong>
      <span>Interactive preview is unavailable for this template.</span>
    </div>
  );
};
