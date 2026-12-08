'use client';

import React, { useMemo, useState } from 'react';
import Image from 'next/image';
import { useMedia } from '@/hooks/useMedia';
import { useEvent } from '@/contexts/EventContext';
import { sportsCategories } from '@/components/SportsCategory';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

const MediaPage = () => {
  const { eventLabel } = useEvent();
  const { media, loading } = useMedia();
  const [activeTab, setActiveTab] = useState<'photos' | 'videos'>('photos');
  const [selectedVideo, setSelectedVideo] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [lightbox, setLightbox] = useState<{ url: string; title: string; sport: string } | null>(
    null
  );

  const photos = media.filter((m) => m.type === 'photo');
  const videos = media.filter((m) => m.type === 'video');

  const sportOrder = useMemo(() => {
    const known = ['General', ...sportsCategories.map((s) => s.name)];
    const present = new Set(photos.map((p) => p.sport));
    const ordered = known.filter((name) => present.has(name));
    const extras = [...present].filter((name) => !known.includes(name)).sort();
    return [...ordered, ...extras];
  }, [photos]);

  const filteredPhotos =
    categoryFilter === 'all' ? photos : photos.filter((p) => p.sport === categoryFilter);

  const groupedPhotos = useMemo(() => {
    const order =
      categoryFilter === 'all' ? sportOrder : sportOrder.filter((s) => s === categoryFilter);
    return order
      .map((sport) => ({
        sport,
        items: filteredPhotos.filter((p) => p.sport === sport),
      }))
      .filter((g) => g.items.length > 0);
  }, [filteredPhotos, sportOrder, categoryFilter]);

  const getYouTubeVideoId = (url: string): string | null => {
    const match = url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?]+)/
    );
    return match?.[1] || null;
  };

  const mediaTypes = [
    {
      id: 'photos' as const,
      name: 'Photos',
      icon: '📸',
      color: 'from-pink-400 to-rose-500',
      count: photos.length,
    },
    {
      id: 'videos' as const,
      name: 'Videos',
      icon: '🎥',
      color: 'from-blue-400 to-cyan-500',
      count: videos.length,
    },
  ];

  return (
    <div className="min-h-screen bg-neutral-900">
      <main>
        <section className="relative bg-gradient-to-br from-neutral-900 via-purple-900 to-neutral-800 py-16 sm:py-20 px-4 sm:px-6 lg:px-8 overflow-hidden">
          <div className="absolute inset-0">
            <div className="absolute top-20 left-10 w-32 h-32 bg-gradient-to-tr from-pink-500 to-purple-500 opacity-20 rounded-full blur-3xl" />
            <div className="absolute bottom-20 right-10 w-40 h-40 bg-gradient-to-br from-blue-400 to-cyan-500 opacity-15 rounded-full blur-3xl" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto text-center">
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-white mb-6 tracking-tight">
              Media Gallery
            </h1>
            <div className="w-24 h-1 bg-gradient-to-r from-orange-500 to-pink-500 mx-auto rounded-full mb-6" />
            <p className="text-base sm:text-xl text-gray-200 max-w-3xl mx-auto">
              Relive the excitement through our collection of photos and videos from {eventLabel}
            </p>
          </div>
        </section>

        <section className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 bg-neutral-900">
          <div className="max-w-7xl mx-auto">
            <div className="flex flex-wrap justify-center gap-3 sm:gap-4 mb-8 sm:mb-12">
              {mediaTypes.map((type) => (
                <button
                  key={type.id}
                  onClick={() => {
                    setActiveTab(type.id);
                    setCategoryFilter('all');
                  }}
                  className={`flex items-center gap-2 sm:gap-3 px-4 sm:px-6 py-2.5 sm:py-3 rounded-xl font-semibold transition-all duration-300 ${
                    activeTab === type.id
                      ? `bg-gradient-to-r ${type.color} text-white shadow-lg`
                      : 'bg-white/10 text-gray-300 hover:bg-white/20'
                  }`}
                >
                  <span className="text-lg sm:text-xl">{type.icon}</span>
                  <span className="text-sm sm:text-base">{type.name}</span>
                  <span className="text-xs bg-white/20 px-2 py-1 rounded-full">
                    {loading ? '...' : type.count}
                  </span>
                </button>
              ))}
            </div>

            {loading && (
              <div className="flex justify-center py-12">
                <LoadingSpinner size="lg" />
              </div>
            )}

            {!loading && activeTab === 'photos' && (
              <div className="animate-fade-in">
                <div className="text-center mb-8 sm:mb-12">
                  <h2 className="text-2xl sm:text-4xl font-extrabold text-white mb-4 tracking-tight">
                    Photos Gallery
                  </h2>
                  <div className="w-24 h-1 bg-gradient-to-r from-orange-500 to-pink-500 mx-auto rounded-full mb-6" />
                  <p className="text-base sm:text-xl text-gray-300 max-w-3xl mx-auto">
                    Capture the moments and memories from {eventLabel}
                  </p>
                </div>

                {sportOrder.length > 0 && (
                  <div className="mb-8 sm:mb-10 -mx-4 px-4 sm:mx-0 sm:px-0">
                    <div className="flex gap-2 overflow-x-auto pb-2 sm:flex-wrap sm:justify-center sm:overflow-visible scrollbar-thin">
                      <button
                        onClick={() => setCategoryFilter('all')}
                        className={`shrink-0 px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all ${
                          categoryFilter === 'all'
                            ? 'bg-white text-neutral-900'
                            : 'bg-white/10 text-gray-300 hover:bg-white/20'
                        }`}
                      >
                        All ({photos.length})
                      </button>
                      {sportOrder.map((sport) => {
                        const count = photos.filter((p) => p.sport === sport).length;
                        return (
                          <button
                            key={sport}
                            onClick={() => setCategoryFilter(sport)}
                            className={`shrink-0 px-3 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium transition-all ${
                              categoryFilter === sport
                                ? 'bg-white text-neutral-900'
                                : 'bg-white/10 text-gray-300 hover:bg-white/20'
                            }`}
                          >
                            {sport} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {groupedPhotos.length > 0 ? (
                  <div className="space-y-12 sm:space-y-16">
                    {groupedPhotos.map((group) => (
                      <section key={group.sport}>
                        <div className="flex items-end justify-between gap-3 mb-5 sm:mb-6 border-b border-white/10 pb-3">
                          <h3 className="text-xl sm:text-2xl font-bold text-white">{group.sport}</h3>
                          <span className="text-xs sm:text-sm text-gray-400">
                            {group.items.length} photo{group.items.length === 1 ? '' : 's'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6">
                          {group.items.map((photo, index) => (
                            <button
                              key={photo.id}
                              type="button"
                              onClick={() =>
                                setLightbox({
                                  url: photo.url,
                                  title: photo.title,
                                  sport: photo.sport,
                                })
                              }
                              className="relative group text-left"
                              style={{ animationDelay: `${index * 40}ms` }}
                            >
                              <div className="absolute inset-0 bg-gradient-to-br from-pink-400 to-rose-500 opacity-20 rounded-xl sm:rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500" />

                              <div className="relative bg-white/5 backdrop-blur-md rounded-xl sm:rounded-2xl overflow-hidden border border-white/10 shadow-xl group-hover:shadow-2xl transition-all duration-500 group-hover:scale-[1.02]">
                                <div className="aspect-square sm:aspect-video relative bg-neutral-800">
                                  <Image
                                    src={photo.url}
                                    alt={photo.title}
                                    fill
                                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                                  />
                                </div>

                                <div className="p-2.5 sm:p-4">
                                  <h4 className="text-sm sm:text-lg font-bold text-white leading-tight mb-1 sm:mb-2 line-clamp-2">
                                    {photo.title}
                                  </h4>
                                  {photo.description && (
                                    <p className="hidden sm:block text-sm text-gray-400 mb-2 line-clamp-2">
                                      {photo.description}
                                    </p>
                                  )}
                                  <div className="flex items-center gap-2 text-[10px] sm:text-xs text-gray-500">
                                    <svg
                                      className="w-3 h-3 sm:w-4 sm:h-4"
                                      fill="none"
                                      stroke="currentColor"
                                      viewBox="0 0 24 24"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                                      />
                                    </svg>
                                    {new Date(photo.created_at).toLocaleDateString('en-US', {
                                      month: 'short',
                                      day: 'numeric',
                                      year: 'numeric',
                                    })}
                                  </div>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </section>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-white/5 rounded-2xl">
                    <p className="text-gray-400 text-lg">No photos available yet</p>
                    <p className="text-gray-500 text-sm mt-2">Photos will be added soon</p>
                  </div>
                )}
              </div>
            )}

            {!loading && activeTab === 'videos' && (
              <div className="animate-fade-in">
                <div className="text-center mb-8 sm:mb-12">
                  <h2 className="text-2xl sm:text-4xl font-extrabold text-white mb-4 tracking-tight">
                    Videos Gallery
                  </h2>
                  <div className="w-24 h-1 bg-gradient-to-r from-orange-500 to-pink-500 mx-auto rounded-full mb-6" />
                  <p className="text-base sm:text-xl text-gray-300 max-w-3xl mx-auto">
                    Watch the thrilling action and highlights from all competitions
                  </p>
                </div>

                {videos.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                    {videos.map((video, index) => {
                      const videoId = video.youtube_url
                        ? getYouTubeVideoId(video.youtube_url)
                        : null;

                      return (
                        <div
                          key={video.id}
                          className="relative group"
                          style={{ animationDelay: `${index * 50}ms` }}
                        >
                          <div className="absolute inset-0 bg-gradient-to-br from-blue-400 to-cyan-500 opacity-20 rounded-2xl blur-xl group-hover:blur-2xl transition-all duration-500" />

                          <div className="relative bg-white/5 backdrop-blur-md rounded-2xl overflow-hidden border border-white/10 shadow-xl group-hover:shadow-2xl transition-all duration-500 group-hover:scale-[1.02]">
                            <div className="aspect-video relative bg-neutral-800">
                              {videoId ? (
                                <button
                                  onClick={() => setSelectedVideo(video.id)}
                                  className="w-full h-full relative"
                                >
                                  <Image
                                    src={`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`}
                                    alt={video.title}
                                    fill
                                    className="object-cover"
                                  />
                                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 group-hover:bg-black/60 transition-all">
                                    <div className="w-16 h-16 sm:w-20 sm:h-20 bg-red-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform shadow-2xl">
                                      <svg
                                        className="w-8 h-8 sm:w-10 sm:h-10 text-white ml-1"
                                        fill="currentColor"
                                        viewBox="0 0 24 24"
                                      >
                                        <path d="M8 5v14l11-7z" />
                                      </svg>
                                    </div>
                                  </div>
                                </button>
                              ) : (
                                <div className="flex items-center justify-center h-full text-gray-400">
                                  No video available
                                </div>
                              )}
                            </div>

                            <div className="p-4">
                              <h3 className="text-base sm:text-lg font-bold text-white leading-tight mb-2 line-clamp-2">
                                {video.title}
                              </h3>
                              <div className="flex items-center gap-2 mb-3">
                                <span className="px-2 py-1 rounded-full text-xs font-medium bg-white/20 text-white border border-white/30">
                                  {video.sport}
                                </span>
                              </div>
                              {video.description && (
                                <p className="text-sm text-gray-400 mb-3 line-clamp-2">
                                  {video.description}
                                </p>
                              )}
                              <div className="flex items-center gap-2 text-xs text-gray-500">
                                <svg
                                  className="w-4 h-4"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                                  />
                                </svg>
                                {new Date(video.created_at).toLocaleDateString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-12 bg-white/5 rounded-2xl">
                    <p className="text-gray-400 text-lg">No videos available yet</p>
                    <p className="text-gray-500 text-sm mt-2">Videos will be added soon</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </main>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-sm"
          onClick={() => setLightbox(null)}
        >
          <div
            className="relative w-full max-w-5xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setLightbox(null)}
              className="absolute -top-10 right-0 sm:top-0 sm:-right-12 text-white hover:bg-white/20 p-2 rounded-full bg-white/10"
              aria-label="Close"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
            <div className="relative aspect-[4/3] sm:aspect-video bg-neutral-900 rounded-xl overflow-hidden border border-white/20">
              <Image
                src={lightbox.url}
                alt={lightbox.title}
                fill
                className="object-contain"
                sizes="100vw"
                priority
              />
            </div>
            <div className="mt-3 sm:mt-4">
              <h3 className="text-white font-bold text-base sm:text-xl">{lightbox.title}</h3>
              <p className="text-gray-400 text-sm mt-1">{lightbox.sport}</p>
            </div>
          </div>
        </div>
      )}

      {selectedVideo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 sm:bg-black/70 backdrop-blur-sm sm:backdrop-blur">
          <div className="w-full max-w-lg sm:max-w-xl md:max-w-2xl lg:max-w-3xl xl:max-w-4xl mx-auto bg-transparent">
            <div className="flex justify-end mb-2 sm:mb-4">
              <button
                onClick={() => setSelectedVideo(null)}
                className="text-white hover:bg-white/20 p-2 sm:p-3 rounded-full transition-colors bg-white/10"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="relative bg-neutral-900 rounded-xl sm:rounded-2xl overflow-hidden border border-white/20 shadow-2xl">
              {(() => {
                const video = videos.find((v) => v.id === selectedVideo);
                const videoId = video?.youtube_url
                  ? getYouTubeVideoId(video.youtube_url)
                  : null;

                return videoId ? (
                  <>
                    <div className="aspect-video">
                      <iframe
                        src={`https://www.youtube.com/embed/${videoId}?autoplay=1`}
                        title={video?.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full h-full"
                      />
                    </div>
                    <div className="p-4 sm:p-6 border-t border-white/10">
                      <h3 className="text-lg sm:text-2xl font-bold text-white mb-2">
                        {video?.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 sm:gap-4 mb-2 sm:mb-3">
                        <span className="px-2 py-1 sm:px-3 sm:py-1 rounded-full text-xs sm:text-sm font-medium bg-blue-500/20 text-blue-300 border border-blue-400/30">
                          {video?.sport}
                        </span>
                        <span className="text-gray-400 text-xs sm:text-sm">
                          {video?.created_at &&
                            new Date(video.created_at).toLocaleDateString('en-US', {
                              month: 'long',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                        </span>
                      </div>
                      {video?.description && (
                        <p className="text-gray-300 text-sm sm:text-base">{video.description}</p>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="aspect-video flex items-center justify-center">
                    <p className="text-gray-400">Video not available</p>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MediaPage;
