'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { User as UserIcon } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { FormField } from '@/components/auth/form-field';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/error-state';
import { cn } from '@/lib/utils';

const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

export default function EditProfilePage() {
  const { isAuthenticated, loading: authLoading, refreshSession } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const profileQuery = useQuery({
    queryKey: ['my-profile'],
    queryFn: api.getMyProfile,
    enabled: isAuthenticated,
  });
  const genresQuery = useQuery({ queryKey: ['genres'], queryFn: api.getGenres });

  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [favoriteGenreIds, setFavoriteGenreIds] = useState<number[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState<string | null>(null);

  const avatarUploadMutation = useMutation({
    mutationFn: (file: File) => api.uploadAvatar(file),
    onSuccess: async (updated) => {
      setAvatarUrl(updated.avatarUrl ?? '');
      setAvatarUploadError(null);
      queryClient.invalidateQueries({ queryKey: ['my-profile'] });
      queryClient.invalidateQueries({ queryKey: ['public-profile'] });
      // Keeps the Header's avatar in sync right away, without a reload.
      await refreshSession();
    },
    onError: (error) => {
      setAvatarUploadError(
        error instanceof ApiError ? error.message : 'Failed to upload avatar.',
      );
    },
  });

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allows re-selecting the same file later
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setAvatarUploadError('Please choose an image file.');
      return;
    }
    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      setAvatarUploadError('Image must be 5MB or smaller.');
      return;
    }
    avatarUploadMutation.mutate(file);
  };

  useEffect(() => {
    if (profileQuery.data) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUsername(profileQuery.data.username);
      setAvatarUrl(profileQuery.data.avatarUrl ?? '');
      setFavoriteGenreIds(profileQuery.data.favoriteGenreIds);
    }
  }, [profileQuery.data]);

  const toggleGenre = (id: number) => {
    setFavoriteGenreIds((prev) =>
      prev.includes(id) ? prev.filter((g) => g !== id) : [...prev, id],
    );
  };

  const validate = () => {
    const errors: Record<string, string> = {};
    if (username.trim().length < 3) {
      errors.username = 'Username must be at least 3 characters.';
    }
    if (avatarUrl.trim() && !/^https?:\/\/.+/i.test(avatarUrl.trim())) {
      errors.avatarUrl = 'Enter a valid URL (starting with http:// or https://).';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSuccess(false);
    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await api.updateProfile({
        username: username.trim(),
        avatarUrl: avatarUrl.trim() || undefined,
        favoriteGenreIds,
      });
      setSuccess(true);
    } catch (error) {
      if (error instanceof ApiError) {
        setFormError(error.message);
      } else {
        setFormError('Something went wrong. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading || (isAuthenticated && profileQuery.isLoading)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 px-4 py-20 text-center sm:px-6">
        <p className="text-neutral-400">Log in to edit your profile.</p>
        <Link
          href={`/login?redirect=${encodeURIComponent('/profile/edit')}`}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500"
        >
          Log in
        </Link>
      </div>
    );
  }

  if (profileQuery.isError) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <ErrorState message="Failed to load your profile." />
      </div>
    );
  }

  const allGenres = genresQuery.data
    ? [
        ...genresQuery.data.movie,
        ...genresQuery.data.tv.filter(
          (tvGenre) => !genresQuery.data!.movie.some((m) => m.id === tvGenre.id),
        ),
      ]
    : [];

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-white">Edit Profile</h1>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormField
          label="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          error={fieldErrors.username}
          disabled={isSubmitting}
        />
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-neutral-300">Avatar</label>
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-neutral-800">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <UserIcon className="h-6 w-6 text-neutral-500" />
              )}
            </div>
            <div className="flex flex-col gap-1">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileSelected}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={avatarUploadMutation.isPending}
                onClick={() => fileInputRef.current?.click()}
              >
                {avatarUploadMutation.isPending ? 'Uploading…' : 'Upload Photo'}
              </Button>
              <span className="text-xs text-neutral-500">JPEG, PNG, WebP or GIF, up to 5MB.</span>
            </div>
          </div>
          {avatarUploadError && (
            <p className="text-xs text-red-400">{avatarUploadError}</p>
          )}
        </div>

        <FormField
          label="Or paste an image URL instead"
          placeholder="https://example.com/avatar.png"
          value={avatarUrl}
          onChange={(e) => setAvatarUrl(e.target.value)}
          error={fieldErrors.avatarUrl}
          disabled={isSubmitting}
        />

        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-neutral-300">
            Favorite Genres
          </label>
          <div className="flex flex-wrap gap-2">
            {allGenres.map((genre) => {
              const selected = favoriteGenreIds.includes(genre.id);
              return (
                <button
                  key={genre.id}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => toggleGenre(genre.id)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-sm font-medium transition-colors',
                    selected
                      ? 'border-red-600 bg-red-600/10 text-white'
                      : 'border-neutral-700 text-neutral-300 hover:bg-neutral-800',
                  )}
                >
                  {genre.name}
                </button>
              );
            })}
          </div>
        </div>

        {formError && <p className="text-sm text-red-400">{formError}</p>}
        {success && (
          <p className="text-sm text-green-400">Profile updated successfully.</p>
        )}

        <div className="flex gap-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save Changes'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push('/profile')}
          >
            Back to Profile
          </Button>
        </div>
      </form>
    </div>
  );
}
