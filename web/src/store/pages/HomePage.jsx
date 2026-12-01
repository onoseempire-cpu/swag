import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ArrowRight, Play } from 'lucide-react';
import { useStoreData } from '../context/StoreDataContext';
import { resolveMediaUrl } from '../../shared/api';
import { formatDateShort } from '../../shared/format';
import ProductCard from '../components/ProductCard';
import CountdownTimer from '../components/CountdownTimer';

export default function HomePage({ heroReady, fastReveal, onReplayIntro }) {
  const { settings, products, collections, comingSoon, loading } = useStoreData();

  const featuredProducts = useMemo(
    () => products.filter((p) => p.featured).slice(0, 4),
    [products]
  );

  const newArrivals = useMemo(
    () => products.filter((p) => p.new_arrival).slice(0, 4),
    [products]
  );

  const welcomeWords = useMemo(() => {
    const raw = (settings.hero_welcome_prefix || 'WELCOME TO SWAG THEORY').trim();
    return raw.split(/\s+/);
  }, [settings.hero_welcome_prefix]);

  const heroImg = resolveMediaUrl(settings.hero_image_url || '/uploads/seed/hero-campaign.jpg');

  return (
    <div className="home-page">
      {/* HERO CAMPAIGN SECTION */}
      <section className={`hero-stage ${heroReady ? 'is-revealed' : ''} ${fastReveal ? 'is-fast' : ''}`}>
        <div className="hero-grid-bg" aria-hidden="true" />

        <div className="hero-layout">
          <div className="hero-copy">
            <div className="hero-eyebrow">
              <span className="hero-dot" aria-hidden="true" />
              <span>CAMPAIGN // DROP 01</span>
            </div>

            <h1 className="hero-staircase" aria-label={settings.hero_welcome_prefix || 'WELCOME TO SWAG THEORY'}>
              {welcomeWords.map((word, idx) => {
                const isBrandWord = word.toUpperCase() === 'SWAG' || word.toUpperCase() === 'THEORY';
                return (
                  <span
                    className={`stair-row stair-row--${Math.min(idx, 5)}`}
                    key={`${word}-${idx}`}
                    style={{ '--step': idx }}
                  >
                    <span className="stair-mask">
                      <span
                        className={`stair-word ${
                          word.toUpperCase() === 'THEORY' ? 'stair-word--crimson' : ''
                        } ${isBrandWord ? 'stair-word--brand' : ''}`}
                      >
                        {word}
                      </span>
                    </span>
                  </span>
                );
              })}
            </h1>

            <p className="hero-slogan">
              {settings.hero_slogan || 'WHERE STYLE MEETS ATTITUDE.'}
            </p>

            <p className="hero-subcopy">
              {settings.hero_subcopy ||
                'Heavyweight silhouettes, razor-sharp tailoring, and unapologetic urban discipline engineered for the streets.'}
            </p>

            <div className="hero-ctas">
              <Link to="/shop" className="btn btn--crimson btn--lg">
                SHOP NOW <ArrowRight size={17} />
              </Link>
              <a href="#collections" className="btn btn--outline btn--lg">
                EXPLORE COLLECTION
              </a>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-image-frame">
              <img src={heroImg} alt="SWAG THEORY editorial campaign" />
              <div className="hero-image-caption">
                <span>ARCHIVE SERIES // LAGOS</span>
                <button
                  type="button"
                  className="hero-replay-pill"
                  onClick={onReplayIntro}
                  title="Replay opening animation"
                >
                  <Play size={11} /> REPLAY INTRO
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED PRODUCTS */}
      <section className="editorial-section">
        <div className="section-head">
          <div>
            <span className="eyebrow-mono">CURATED SELECTION</span>
            <h2>FEATURED PIECES</h2>
          </div>
          <Link to="/shop?featured=true" className="section-link">
            VIEW ALL FEATURED <ArrowUpRight size={16} />
          </Link>
        </div>

        {loading ? (
          <div className="skeleton-grid">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton-card" />
            ))}
          </div>
        ) : featuredProducts.length === 0 ? (
          <p className="empty-inline">Featured pieces will appear here once marked in the studio.</p>
        ) : (
          <div className="product-grid">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* COLLECTIONS CREATIVE EDITORIAL LAYOUT */}
      <section className="editorial-section editorial-section--charcoal" id="collections">
        <div className="section-head">
          <div>
            <span className="eyebrow-mono">CAPSULE SERIES</span>
            <h2>THE COLLECTIONS</h2>
          </div>
          <Link to="/shop" className="section-link">
            BROWSE CATALOG <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className="collections-mosaic">
          {collections.map((col, idx) => (
            <Link
              to={`/shop?collection=${col.slug}`}
              key={col.id}
              className={`collection-tile ${idx === 0 ? 'collection-tile--lead' : ''}`}
            >
              <div className="collection-tile__media">
                {col.image_url ? (
                  <img src={resolveMediaUrl(col.image_url)} alt={col.title} loading="lazy" />
                ) : (
                  <div className="product-card__placeholder">{col.title}</div>
                )}
              </div>
              <div className="collection-tile__overlay" />
              <div className="collection-tile__content">
                <span className="collection-tile__idx">
                  {String(idx + 1).padStart(2, '0')} // {col.subtitle || 'CAPSULE'}
                </span>
                <h3>{col.title}</h3>
                <p>{col.description}</p>
                <span className="collection-tile__cta">
                  EXPLORE CAPSULE <ArrowUpRight size={15} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* NEW ARRIVALS */}
      <section className="editorial-section">
        <div className="section-head">
          <div>
            <span className="eyebrow-mono">FRESH FROM THE STUDIO</span>
            <h2>NEW ARRIVALS</h2>
          </div>
          <Link to="/shop?newArrival=true" className="section-link">
            SHOP NEW DROPS <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className="product-grid">
          {newArrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* COMING SOON DROPS */}
      {comingSoon.length > 0 && (
        <section className="editorial-section editorial-section--coming-soon">
          <div className="section-head">
            <div>
              <span className="eyebrow-mono eyebrow-mono--crimson">NEXT ON THE CALENDAR</span>
              <h2>COMING SOON</h2>
            </div>
          </div>

          <div className="coming-soon-stack">
            {comingSoon.map((drop) => (
              <div className="coming-soon-card" key={drop.id}>
                <div className="coming-soon-card__media">
                  {drop.image_url ? (
                    <img src={resolveMediaUrl(drop.image_url)} alt={drop.title} loading="lazy" />
                  ) : (
                    <div className="product-card__placeholder">TEASER</div>
                  )}
                </div>
                <div className="coming-soon-card__body">
                  <div className="coming-soon-card__tag">{drop.tag || 'UPCOMING DROP'}</div>
                  <h3>{drop.title}</h3>
                  <p>{drop.description}</p>
                  <div className="coming-soon-card__date">
                    SCHEDULED RELEASE: <strong>{formatDateShort(drop.launch_date)}</strong>
                  </div>
                  {drop.countdown_enabled && <CountdownTimer launchDate={drop.launch_date} />}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* BRAND STATEMENT MANIFESTO */}
      <section className="manifesto-section">
        <div className="manifesto-inner">
          <span className="eyebrow-mono eyebrow-mono--crimson">
            {settings.brand_statement_eyebrow || 'MANIFESTO // 001'}
          </span>
          <h2>
            {settings.brand_statement_title ||
              'ENGINEERED FOR PRESENCE. BUILT TO OUTLAST HYPE.'}
          </h2>
          <p>
            {settings.brand_statement_body ||
              'SWAG THEORY was born from the intersection of brutalist form and street culture. Every gram of cotton, every reinforced seam, and every cut is deliberate—designed for those who command a room before speaking.'}
          </p>
          <div className="manifesto-actions">
            <Link to="/shop" className="btn btn--primary btn--lg">
              ENTER THE SHOP <ArrowRight size={17} />
            </Link>
            <Link to="/track-order" className="btn btn--outline-dark btn--lg">
              TRACK YOUR ORDER
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
