import React, { useState } from 'react';

export default function DoctorAvatar({ doctor, size = 'md' }) {
  const [imgError, setImgError] = useState(false);

  const sizeClasses = {
    sm: 'h-11 w-11 text-sm rounded-xl',
    md: 'h-16 w-16 text-lg rounded-2xl',
    lg: 'h-20 w-20 text-xl rounded-2xl',
  }[size] || 'h-16 w-16 text-lg rounded-2xl';

  if (doctor.photo && !imgError) {
    return (
      <img
        src={doctor.photo}
        alt={doctor.name}
        onError={() => setImgError(true)}
        className={`${sizeClasses} shrink-0 object-cover border border-slate-200 bg-slate-100`}
      />
    );
  }

  return (
    <div
      className={`${sizeClasses} flex shrink-0 items-center justify-center bg-gradient-to-br ${doctor.avatarBg} font-bold text-white shadow-xs`}
    >
      {doctor.initials}
    </div>
  );
}
