'use client';

import { useState, useRef, FormEvent, useMemo, useEffect } from 'react';
import AdminLayout from '@/components/admin/AdminLayout';
import Image from 'next/image';
import { sportsCategories } from '@/components/SportsCategory';
import { useMedia } from '@/hooks/useMedia';
import { useEvent } from '@/contexts/EventContext';
import { uploadFile } from '@/lib/supabase/client';
import { compressImage } from '@/lib/compressImage';
import { LoadingSpinner, LoadingOverlay } from '@/components/ui/LoadingSpinner';
import { ErrorMessage, SuccessMessage } from '@/components/ui/ErrorMessage';

const MAX_PER_CATEGORY = 10;
const MAX_FILE_BYTES = 15 * 1024 * 1024;

type PreviewItem = { id: string; file: File; preview: string };

const AdminMediaPage = () => {
  const { eventLabel } = useEvent();
  const { media, loading, error, addMedia, deleteMedia } = useMedia();
  const [activeTab, setActiveTab] = useState<'photos' | 'videos'>('photos');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [mediaType, setMediaType] = useState<'photo' | 'video'>('photo');
  const [selectedSport, setSelectedSport] = useState('');
  const [previews, setPreviews] = useState<PreviewItem[]>([]);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const photos = media.filter((m) => m.type === 'photo');
  const videos = media.filter((m) => m.type === 'video');

  const categoryCount = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const photo of photos) {
      counts[photo.sport] = (counts[photo.sport] || 0) + 1;
    }
    return counts;
  }, [photos]);

  const remainingSlots = selectedSport
    ? Math.max(0, MAX_PER_CATEGORY - (categoryCount[selectedSport] || 0))
    : MAX_PER_CATEGORY;

  const sportOrder = useMemo(() => {
    const known = ['General', ...sportsCategories.map((s) => s.name)];
    const present = new Set(photos.map((p) => p.sport));
    const ordered = known.filter((name) => present.has(name));
    const extras = [...present].filter((name) => !known.includes(name)).sort();
    return [...ordered, ...extras];
  }, [photos]);

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.preview));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const extractYouTubeId = (url: string): string | null => {
    const match = url.match(
      /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?]+)/
    );
    return match?.[1] || null;
  };

  const clearPreviews = () => {
    previews.forEach((p) => URL.revokeObjectURL(p.preview));
    setPreviews([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    if (!selectedSport) {
      setSubmitError('Select a sport category first, then add photos');
      e.target.value = '';
      return;
    }

    const available = remainingSlots - previews.length;
    if (available <= 0) {
      setSubmitError(`This category already has ${MAX_PER_CATEGORY} photos. Remove some first.`);
      e.target.value = '';
      return;
    }

    const accepted: PreviewItem[] = [];
    const rejected: string[] = [];

    for (const file of files) {
      if (accepted.length >= available) {
        rejected.push(`${file.name} (category limit)`);
        continue;
      }
      if (!file.type.startsWith('image/')) {
        rejected.push(`${file.name} (not an image)`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        rejected.push(`${file.name} (over 15MB)`);
        continue;
      }
      accepted.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        preview: URL.createObjectURL(file),
      });
    }

    if (accepted.length) {
      setPreviews((prev) => [...prev, ...accepted]);
    }

    if (rejected.length) {
      setSubmitError(
        `Added ${accepted.length}. Skipped: ${rejected.slice(0, 3).join(', ')}${
          rejected.length > 3 ? ` (+${rejected.length - 3} more)` : ''
        }. Max ${MAX_PER_CATEGORY} per category.`
      );
    } else {
      setSubmitError(null);
    }

    e.target.value = '';
  };

  const removePreview = (id: string) => {
    setPreviews((prev) => {
      const item = prev.find((p) => p.id === id);
      if (item) URL.revokeObjectURL(item.preview);
      return prev.filter((p) => p.id !== id);
    });
    setSubmitError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitLoading(true);
    setSubmitError(null);
    setSubmitSuccess(null);
    setUploadStatus(null);

    const formData = new FormData(e.currentTarget);
    const title = (formData.get('title') as string)?.trim();
    const sport = (formData.get('sport') as string) || selectedSport;
    const description = formData.get('description') as string;
    const tagsInput = formData.get('tags') as string;
    const tags = tagsInput ? tagsInput.split(',').map((t) => t.trim()).filter(Boolean) : null;

    try {
      if (!title || !sport) {
        throw new Error('Please fill in all required fields');
      }

      if (mediaType === 'photo') {
        if (!previews.length) {
          throw new Error('Please select at least one image');
        }

        const existing = categoryCount[sport] || 0;
        const room = MAX_PER_CATEGORY - existing;
        if (room <= 0) {
          throw new Error(`"${sport}" already has ${MAX_PER_CATEGORY} photos`);
        }
        if (previews.length > room) {
          throw new Error(
            `Only ${room} more photo${room === 1 ? '' : 's'} allowed for "${sport}" (${existing}/${MAX_PER_CATEGORY})`
          );
        }

        let uploaded = 0;
        for (let i = 0; i < previews.length; i++) {
          const item = previews[i];
          setUploadStatus(`Compressing ${i + 1} of ${previews.length}…`);
          const compressed = await compressImage(item.file, {
            maxSide: 1920,
            maxBytes: 1.5 * 1024 * 1024,
          });

          setUploadStatus(`Uploading ${i + 1} of ${previews.length}…`);
          const fileName = `${Date.now()}-${i}-${compressed.name.replace(/\s/g, '-')}`;
          const { url, error: uploadError } = await uploadFile(
            'media-photos',
            fileName,
            compressed
          );

          if (uploadError || !url) {
            throw new Error(
              uploadError?.message || `Failed to upload image ${i + 1}`
            );
          }

          const photoTitle =
            previews.length === 1 ? title : `${title} (${i + 1})`;

          const { error: addError } = await addMedia({
            title: photoTitle,
            type: 'photo',
            sport,
            url,
            youtube_url: null,
            description: description || null,
            tags,
          });

          if (addError) throw new Error(addError);
          uploaded += 1;
        }

        setSubmitSuccess(
          `${uploaded} photo${uploaded === 1 ? '' : 's'} uploaded to ${sport}`
        );
      } else {
        const videoUrl = formData.get('youtubeUrl') as string;
        if (!videoUrl) throw new Error('Please enter a YouTube URL');

        const videoId = extractYouTubeId(videoUrl);
        if (!videoId) {
          throw new Error('Invalid YouTube URL. Please use a valid YouTube video link');
        }

        const { error: addError } = await addMedia({
          title,
          type: 'video',
          sport,
          url: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
          youtube_url: videoUrl,
          description: description || null,
          tags,
        });

        if (addError) throw new Error(addError);
        setSubmitSuccess('Video added successfully!');
      }

      setTimeout(() => {
        setIsAddModalOpen(false);
        resetForm();
      }, 1200);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to add media');
    } finally {
      setSubmitLoading(false);
      setUploadStatus(null);
    }
  };

  const handleDelete = async (id: string, url: string, title: string) => {
    if (!confirm(`Are you sure you want to delete "${title}"?`)) return;

    setDeleteLoading(id);
    const { error: delError } = await deleteMedia(id, url);

    if (delError) {
      alert(`Failed to delete: ${delError}`);
    }
    setDeleteLoading(null);
  };

  const resetForm = () => {
    clearPreviews();
    setMediaType('photo');
    setSelectedSport('');
    setSubmitError(null);
    setSubmitSuccess(null);
    setUploadStatus(null);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mb-2">Media Management</h1>
            <p className="text-gray-400 text-sm sm:text-base">
              Manage photos and videos for {eventLabel}
            </p>
          </div>

          <button
            onClick={() => setIsAddModalOpen(true)}
            disabled={loading}
            className="flex items-center justify-center gap-2 px-5 sm:px-6 py-3 bg-gradient-to-r from-orange-500 to-pink-500 text-white font-semibold rounded-xl hover:from-orange-600 hover:to-pink-600 transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Upload Media
          </button>
        </div>

        {error && <ErrorMessage message={error} />}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="bg-white/5 backdrop-blur-md rounded-xl p-4 border border-white/10">
            <p className="text-gray-400 text-sm mb-1">Total Media</p>
            <p className="text-3xl font-bold text-white">{loading ? '...' : media.length}</p>
          </div>
          <div className="bg-white/5 backdrop-blur-md rounded-xl p-4 border border-white/10">
            <p className="text-gray-400 text-sm mb-1">Photos</p>
            <p className="text-3xl font-bold text-purple-400">{loading ? '...' : photos.length}</p>
          </div>
          <div className="bg-white/5 backdrop-blur-md rounded-xl p-4 border border-white/10">
            <p className="text-gray-400 text-sm mb-1">Videos</p>
            <p className="text-3xl font-bold text-pink-400">{loading ? '...' : videos.length}</p>
          </div>
        </div>

        <div className="bg-white/5 backdrop-blur-md rounded-2xl p-2 border border-white/10 inline-flex gap-2 w-full sm:w-auto">
          <button
            onClick={() => setActiveTab('photos')}
            className={`flex-1 sm:flex-none px-4 sm:px-6 py-3 rounded-xl font-semibold transition-all text-sm sm:text-base ${
              activeTab === 'photos'
                ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Photos ({photos.length})
          </button>
          <button
            onClick={() => setActiveTab('videos')}
            className={`flex-1 sm:flex-none px-4 sm:px-6 py-3 rounded-xl font-semibold transition-all text-sm sm:text-base ${
              activeTab === 'videos'
                ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            Videos ({videos.length})
          </button>
        </div>

        {loading && (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        )}

        {!loading && activeTab === 'photos' && (
          photos.length > 0 ? (
            <div className="space-y-10">
              {sportOrder.map((sport) => {
                const group = photos.filter((p) => p.sport === sport);
                const count = group.length;
                return (
                  <section key={sport}>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                      <h2 className="text-lg sm:text-xl font-bold text-white">{sport}</h2>
                      <span
                        className={`text-xs sm:text-sm px-3 py-1 rounded-full border ${
                          count >= MAX_PER_CATEGORY
                            ? 'bg-amber-500/20 text-amber-300 border-amber-400/30'
                            : 'bg-white/10 text-gray-300 border-white/15'
                        }`}
                      >
                        {count}/{MAX_PER_CATEGORY} photos
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
                      {group.map((photo) => (
                        <div
                          key={photo.id}
                          className="relative bg-white/5 backdrop-blur-md rounded-2xl overflow-hidden border border-white/10 hover:border-white/20 transition-all group"
                        >
                          {deleteLoading === photo.id && <LoadingOverlay message="Deleting..." />}

                          <div className="relative aspect-video bg-neutral-800">
                            <Image
                              src={photo.url}
                              alt={photo.title}
                              fill
                              className="object-cover group-hover:scale-110 transition-transform duration-500"
                            />
                          </div>

                          <div className="p-4">
                            <h3 className="text-white font-bold mb-2 line-clamp-1">{photo.title}</h3>
                            {photo.description && (
                              <p className="text-gray-500 text-xs mb-2 line-clamp-2">{photo.description}</p>
                            )}
                            <p className="text-gray-500 text-xs mb-4">
                              {new Date(photo.created_at).toLocaleDateString()}
                            </p>
                            <button
                              onClick={() => handleDelete(photo.id, photo.url, photo.title)}
                              disabled={deleteLoading === photo.id}
                              className="w-full px-3 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors text-sm disabled:opacity-50"
                            >
                              {deleteLoading === photo.id ? <LoadingSpinner size="sm" /> : 'Delete'}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 bg-white/5 rounded-2xl">
              <p className="text-gray-400 text-lg">No photos available</p>
              <p className="text-gray-500 text-sm mt-2">Upload your first photo to get started</p>
            </div>
          )
        )}

        {!loading && activeTab === 'videos' && (
          videos.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
              {videos.map((video) => {
                const videoId = video.youtube_url ? extractYouTubeId(video.youtube_url) : null;
                const thumbnailUrl = videoId
                  ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`
                  : video.url;

                return (
                  <div
                    key={video.id}
                    className="relative bg-white/5 backdrop-blur-md rounded-2xl overflow-hidden border border-white/10 hover:border-white/20 transition-all group"
                  >
                    {deleteLoading === video.id && <LoadingOverlay message="Deleting..." />}

                    <a
                      href={video.youtube_url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="relative aspect-video bg-neutral-800 cursor-pointer block"
                    >
                      <Image src={thumbnailUrl} alt={video.title} fill className="object-cover" />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40 group-hover:bg-black/60 transition-all">
                        <div className="w-14 h-14 sm:w-16 sm:h-16 bg-red-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                          <svg className="w-7 h-7 sm:w-8 sm:h-8 text-white ml-1" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M8 5v14l11-7z" />
                          </svg>
                        </div>
                      </div>
                    </a>

                    <div className="p-4">
                      <h3 className="text-white font-bold mb-2 line-clamp-1">{video.title}</h3>
                      <p className="text-gray-400 text-sm mb-2">{video.sport}</p>
                      <p className="text-gray-500 text-xs mb-4">
                        {new Date(video.created_at).toLocaleDateString()}
                      </p>
                      <button
                        onClick={() => handleDelete(video.id, video.url, video.title)}
                        disabled={deleteLoading === video.id}
                        className="w-full px-3 py-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors text-sm disabled:opacity-50"
                      >
                        {deleteLoading === video.id ? <LoadingSpinner size="sm" /> : 'Delete'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 bg-white/5 rounded-2xl">
              <p className="text-gray-400 text-lg">No videos available</p>
              <p className="text-gray-500 text-sm mt-2">Add your first YouTube video to get started</p>
            </div>
          )
        )}

        {isAddModalOpen && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="bg-neutral-900 rounded-t-2xl sm:rounded-2xl border border-white/20 w-full max-w-2xl max-h-[92vh] overflow-y-auto custom-scrollbar">
              <div className="sticky top-0 bg-gradient-to-r from-purple-500 to-pink-500 p-4 sm:p-6 flex items-center justify-between z-10">
                <h2 className="text-xl sm:text-2xl font-bold text-white">Upload Media</h2>
                <button
                  onClick={() => {
                    setIsAddModalOpen(false);
                    resetForm();
                  }}
                  disabled={submitLoading}
                  className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors disabled:opacity-50"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5 sm:space-y-6">
                {submitError && <ErrorMessage message={submitError} />}
                {submitSuccess && <SuccessMessage message={submitSuccess} />}
                {uploadStatus && (
                  <div className="flex items-center gap-3 rounded-xl bg-purple-500/15 border border-purple-400/30 px-4 py-3 text-purple-200 text-sm">
                    <LoadingSpinner size="sm" />
                    {uploadStatus}
                  </div>
                )}

                <div>
                  <label className="block text-white font-medium mb-3">Media Type *</label>
                  <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    <button
                      type="button"
                      onClick={() => setMediaType('photo')}
                      disabled={submitLoading}
                      className={`p-3 sm:p-4 bg-white/10 border-2 rounded-xl hover:bg-white/20 transition-all disabled:opacity-50 ${
                        mediaType === 'photo'
                          ? 'border-purple-500 bg-purple-500/20'
                          : 'border-white/20'
                      }`}
                    >
                      <div className="text-3xl sm:text-4xl mb-2">📸</div>
                      <p className="text-white font-medium text-sm sm:text-base">Photo</p>
                      <p className="text-gray-400 text-xs">Multiple images</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMediaType('video')}
                      disabled={submitLoading}
                      className={`p-3 sm:p-4 bg-white/10 border-2 rounded-xl hover:bg-white/20 transition-all disabled:opacity-50 ${
                        mediaType === 'video'
                          ? 'border-purple-500 bg-purple-500/20'
                          : 'border-white/20'
                      }`}
                    >
                      <div className="text-3xl sm:text-4xl mb-2">🎥</div>
                      <p className="text-white font-medium text-sm sm:text-base">Video</p>
                      <p className="text-gray-400 text-xs">YouTube link</p>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-white font-medium mb-2">Title *</label>
                  <input
                    type="text"
                    name="title"
                    required
                    disabled={submitLoading}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-purple-400 transition-all disabled:opacity-50"
                    placeholder={
                      mediaType === 'photo'
                        ? 'Base title (e.g. Opening Ceremony)'
                        : 'Enter media title'
                    }
                  />
                  {mediaType === 'photo' && previews.length > 1 && (
                    <p className="text-gray-400 text-xs mt-2">
                      Multiple photos will be named Title (1), Title (2), …
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-white font-medium mb-2">Sport Category *</label>
                  <select
                    name="sport"
                    required
                    value={selectedSport}
                    onChange={(e) => {
                      setSelectedSport(e.target.value);
                      if (previews.length) clearPreviews();
                      setSubmitError(null);
                    }}
                    disabled={submitLoading}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:border-purple-400 transition-all disabled:opacity-50"
                  >
                    <option value="">Select sport category</option>
                    {(() => {
                      const used = categoryCount['General'] || 0;
                      const full = used >= MAX_PER_CATEGORY;
                      return (
                        <option
                          value="General"
                          className="bg-neutral-900"
                          disabled={mediaType === 'photo' && full}
                        >
                          General / Ceremony ({used}/{MAX_PER_CATEGORY})
                          {full ? ' — full' : ''}
                        </option>
                      );
                    })()}
                    {sportsCategories.map((sport, index) => {
                      const used = categoryCount[sport.name] || 0;
                      const full = used >= MAX_PER_CATEGORY;
                      return (
                        <option
                          key={index}
                          value={sport.name}
                          className="bg-neutral-900"
                          disabled={mediaType === 'photo' && full}
                        >
                          {sport.name} ({used}/{MAX_PER_CATEGORY})
                          {full ? ' — full' : ''}
                        </option>
                      );
                    })}
                  </select>
                  {mediaType === 'photo' && selectedSport && (
                    <p
                      className={`text-xs mt-2 ${
                        remainingSlots === 0 ? 'text-amber-300' : 'text-gray-400'
                      }`}
                    >
                      {remainingSlots === 0
                        ? `"${selectedSport}" is full (${MAX_PER_CATEGORY}/${MAX_PER_CATEGORY}). Delete photos to add more.`
                        : `${remainingSlots} slot${remainingSlots === 1 ? '' : 's'} left for "${selectedSport}" (${
                            categoryCount[selectedSport] || 0
                          }/${MAX_PER_CATEGORY})`}
                    </p>
                  )}
                </div>

                {mediaType === 'photo' && (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <label className="block text-white font-medium">
                        Photos *{' '}
                        <span className="text-gray-400 font-normal">
                          ({previews.length} selected
                          {selectedSport ? `, ${Math.max(0, remainingSlots - previews.length)} more allowed` : ''})
                        </span>
                      </label>
                      {previews.length > 0 && (
                        <button
                          type="button"
                          onClick={clearPreviews}
                          disabled={submitLoading}
                          className="text-xs text-red-300 hover:text-red-200 disabled:opacity-50"
                        >
                          Clear all
                        </button>
                      )}
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageChange}
                      disabled={submitLoading || !selectedSport || remainingSlots <= 0}
                      className="hidden"
                    />
                    <div
                      onClick={() => {
                        if (submitLoading || !selectedSport || remainingSlots <= 0) return;
                        fileInputRef.current?.click();
                      }}
                      className={`border-2 border-dashed rounded-xl p-6 sm:p-8 text-center transition-colors ${
                        !selectedSport || remainingSlots <= 0
                          ? 'border-white/10 opacity-60 cursor-not-allowed'
                          : 'border-white/20 hover:border-purple-400 cursor-pointer'
                      }`}
                    >
                      <svg
                        className="w-10 h-10 sm:w-12 sm:h-12 text-gray-400 mx-auto mb-3"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                      <p className="text-white font-medium mb-1 text-sm sm:text-base">
                        {!selectedSport
                          ? 'Select a category first'
                          : remainingSlots <= 0
                            ? 'Category is full'
                            : 'Tap to select multiple photos'}
                      </p>
                      <p className="text-gray-400 text-xs sm:text-sm">
                        PNG, JPG, WEBP · auto-compressed · max {MAX_PER_CATEGORY} per category
                      </p>
                    </div>

                    {previews.length > 0 && (
                      <div className="mt-4 grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-3">
                        {previews.map((item) => (
                          <div
                            key={item.id}
                            className="relative aspect-square rounded-lg overflow-hidden border border-white/15 bg-neutral-800 group"
                          >
                            <Image
                              src={item.preview}
                              alt={item.file.name}
                              fill
                              className="object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => removePreview(item.id)}
                              disabled={submitLoading}
                              className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/70 text-white text-sm hover:bg-red-500/80 disabled:opacity-50"
                              aria-label="Remove photo"
                            >
                              ×
                            </button>
                            <div className="absolute bottom-0 inset-x-0 bg-black/60 px-1 py-0.5">
                              <p className="text-[10px] text-white truncate">{item.file.name}</p>
                            </div>
                          </div>
                        ))}
                        {selectedSport && remainingSlots - previews.length > 0 && (
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={submitLoading}
                            className="aspect-square rounded-lg border-2 border-dashed border-white/20 hover:border-purple-400 text-gray-400 hover:text-white transition-colors flex items-center justify-center text-2xl disabled:opacity-50"
                            aria-label="Add more photos"
                          >
                            +
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {mediaType === 'video' && (
                  <div>
                    <label className="block text-white font-medium mb-2">YouTube URL *</label>
                    <input
                      type="url"
                      name="youtubeUrl"
                      required={mediaType === 'video'}
                      disabled={submitLoading}
                      className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-purple-400 transition-all disabled:opacity-50"
                      placeholder="https://youtube.com/watch?v=..."
                    />
                    <p className="text-gray-400 text-xs mt-2">Paste the full YouTube video URL</p>
                  </div>
                )}

                <div>
                  <label className="block text-white font-medium mb-2">Description</label>
                  <textarea
                    name="description"
                    rows={3}
                    disabled={submitLoading}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-purple-400 transition-all resize-none disabled:opacity-50"
                    placeholder="Add a description (optional)"
                  />
                </div>

                <div>
                  <label className="block text-white font-medium mb-2">Tags</label>
                  <input
                    type="text"
                    name="tags"
                    disabled={submitLoading}
                    className="w-full px-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-purple-400 transition-all disabled:opacity-50"
                    placeholder="e.g., highlights, final, opening (comma separated)"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddModalOpen(false);
                      resetForm();
                    }}
                    disabled={submitLoading}
                    className="flex-1 px-6 py-3 bg-white/10 text-white rounded-xl hover:bg-white/20 transition-colors font-semibold disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      submitLoading ||
                      (mediaType === 'photo' &&
                        (!previews.length || !selectedSport || remainingSlots <= 0))
                    }
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-xl hover:from-purple-600 hover:to-pink-600 transition-all font-semibold disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {submitLoading && <LoadingSpinner size="sm" />}
                    {submitLoading
                      ? uploadStatus || 'Uploading…'
                      : mediaType === 'photo'
                        ? `Upload ${previews.length || ''} Photo${previews.length === 1 ? '' : 's'}`.trim()
                        : 'Upload Media'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminMediaPage;
