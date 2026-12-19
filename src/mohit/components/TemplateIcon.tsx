import type { MohitProduct } from '../data/catalog';

export function TemplateIcon({product, compact=false}: {product: MohitProduct; compact?:boolean}) {
  if (product.templateKey === 'midnightbday' && !product.pkg) {
    return compact
      ? <img src="/assets/midnightbday/heart.svg" alt="" className="m-midnight-icon"/>
      : <img src="/assets/midnightbday/thumbnail.webp" width="1200" height="720"
          alt="Aim the bow, make a wish and see a tree of hearts" className="m-midnight-cover"/>;
  }
  return compact ? <>{product.emoji}</> : <span className="m-card-emoji">{product.emoji}</span>;
}
