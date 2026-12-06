import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import { SafeImage } from '../components/SafeImage';
import { SeoHead } from '../components/SeoHead';
import { useSchoolData } from '../context/SchoolDataContext';

export const GalleryPage: React.FC = () => {
  const { data } = useSchoolData();
  const { galleryImages, galleryCategories, settings } = data;
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const visibleImages = galleryImages.filter(
    (img) => img.status === 'published' && img.consent_verified
  );

  const filtered =
    selectedCategory === 'All'
      ? visibleImages
      : visibleImages.filter((img) => img.category_name === selectedCategory);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeIndex === null) return;
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowRight') setActiveIndex((idx) => (idx === null ? null : (idx + 1) % filtered.length));
      if (e.key === 'ArrowLeft')
        setActiveIndex((idx) => (idx === null ? null : (idx - 1 + filtered.length) % filtered.length));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered.length]);

  const activeImage = activeIndex !== null ? filtered[activeIndex] : null;

  return (
    <>
      <SeoHead
        title={`Gallery | ${settings.school_name}`}
        description={`Curated campus, classroom, laboratory, and activity photographs from ${settings.school_name}.`}
      />

      <PageHeader
        kicker="Visual Archive"
        title="Campus & Activity Gallery"
        subtitle="Only authorised, consent-verified school photographs are published here. No private student information is exposed in captions or file metadata."
        breadcrumbs={[{ label: 'Campus Life' }, { label: 'Gallery' }]}
      />

      <section className="py-16 lg:py-20 bg-[#F7F6F1]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Gallery category filter">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setActiveIndex(null);
              }}
              className={`px-4 py-2 text-xs font-semibold cursor-pointer ${
                selectedCategory === 'All'
                  ? 'bg-[#0F294A] text-white'
                  : 'bg-white text-[#252A29] border border-[#252A29]/12'
              }`}
            >
              All ({visibleImages.length})
            </button>
            {galleryCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.name);
                  setActiveIndex(null);
                }}
                className={`px-4 py-2 text-xs font-semibold cursor-pointer ${
                  selectedCategory === cat.name
                    ? 'bg-[#0F294A] text-white'
                    : 'bg-white text-[#252A29] border border-[#252A29]/12'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="bg-white border border-[#252A29]/12 p-12 text-center">
              <p className="font-serif text-xl text-[#0F294A]">
                No authorised photographs in this category yet.
              </p>
              <p className="text-sm text-[#525957] mt-2">
                School administrators can upload verified campus images under Admin Dashboard → Gallery.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className="group bg-white border border-[#252A29]/12 text-left overflow-hidden cursor-pointer"
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <SafeImage
                      src={img.image_url}
                      alt={img.alt_text}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-5">
                    <p className="text-xs text-[#525957]">{img.category_name}</p>
                    <h2 className="mt-1 font-serif text-lg font-semibold text-[#0F294A]">
                      {img.title}
                    </h2>
                    <p className="mt-1.5 text-xs text-[#525957] line-clamp-2">{img.caption}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {activeImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeImage.title}
          className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-4"
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="bg-white max-w-5xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#252A29]/12">
              <div>
                <p className="text-xs text-[#525957]">{activeImage.category_name}</p>
                <h3 className="font-serif text-lg font-semibold text-[#0F294A]">
                  {activeImage.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label="Close lightbox"
                className="w-10 h-10 inline-flex items-center justify-center hover:bg-[#F7F6F1] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="relative aspect-[16/10] bg-black">
              <SafeImage
                src={activeImage.image_url}
                alt={activeImage.alt_text}
                className="w-full h-full object-contain"
              />
              {filtered.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setActiveIndex((idx) =>
                        idx === null ? 0 : (idx - 1 + filtered.length) % filtered.length
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 text-[#0F294A] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() =>
                      setActiveIndex((idx) => (idx === null ? 0 : (idx + 1) % filtered.length))
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/90 text-[#0F294A] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
            <p className="px-5 py-3.5 text-sm text-[#525957] bg-[#F7F6F1]">
              {activeImage.caption}
            </p>
          </div>
        </div>
      )}
    </>
  );
};
