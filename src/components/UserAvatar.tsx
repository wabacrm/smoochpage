import React, { useEffect, useState } from 'react';

interface UserAvatarProps {
  name: string;
  photoUrl?: string | null;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Renders the user's profile image (e.g. Google/Gmail photo or uploaded avatar)
 * with no-referrer policy and automatic fallback to the user's initial letter.
 */
export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  photoUrl,
  className = 'm-profile-avatar-btn',
  style,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const initial = (name || 'U').trim().slice(0, 1).toUpperCase() || 'U';
  const showImg = Boolean(photoUrl && !imgFailed);

  return (
    <div className={className} style={style}>
      {showImg ? (
        <img
          src={photoUrl!}
          alt={name || 'Profile'}
          referrerPolicy="no-referrer"
          className="m-profile-avatar-img"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span>{initial}</span>
      )}
    </div>
  );
};
