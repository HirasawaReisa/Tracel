import React, { useId } from 'react';

interface DestinationAvatarProps {
  type: 'scenic' | 'campus';
  name?: string;
  size?: number;
  fill?: boolean;
  className?: string;
}

/** 景区默认头像：蓝绿渐变 + 山峦图标 */
const ScenicAvatar: React.FC<{ size: number; id: string; fill?: boolean }> = ({ size, id, fill = false }) => (
  <svg width={fill ? '100%' : size} height={fill ? '100%' : size} viewBox="0 0 80 80" preserveAspectRatio={fill ? 'xMidYMid slice' : undefined} fill="none" className="block">
    <defs>
      <linearGradient id={`scenic-bg-${id}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#0ea5e9" />
        <stop offset="100%" stopColor="#34d399" />
      </linearGradient>
    </defs>
    <rect width="80" height="80" rx="12" fill={`url(#scenic-bg-${id})`} />
    {/* 远山 */}
    <path d="M0 60 L15 35 L30 50 L45 25 L60 45 L80 30 L80 80 L0 80Z" fill="rgba(255,255,255,0.25)" />
    {/* 近山 */}
    <path d="M0 65 L20 45 L35 55 L55 35 L80 55 L80 80 L0 80Z" fill="rgba(255,255,255,0.35)" />
    {/* 太阳 */}
    <circle cx="60" cy="25" r="8" fill="rgba(255,255,255,0.5)" />
    {/* 底部文字装饰 */}
    <rect x="20" y="70" width="40" height="3" rx="1.5" fill="rgba(255,255,255,0.3)" />
  </svg>
);

/** 校园默认头像：紫粉渐变 + 教学楼图标 */
const CampusAvatar: React.FC<{ size: number; id: string; fill?: boolean }> = ({ size, id, fill = false }) => (
  <svg width={fill ? '100%' : size} height={fill ? '100%' : size} viewBox="0 0 80 80" preserveAspectRatio={fill ? 'xMidYMid slice' : undefined} fill="none" className="block">
    <defs>
      <linearGradient id={`campus-bg-${id}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#8b5cf6" />
        <stop offset="100%" stopColor="#f472b6" />
      </linearGradient>
    </defs>
    <rect width="80" height="80" rx="12" fill={`url(#campus-bg-${id})`} />
    {/* 教学楼主体 */}
    <rect x="20" y="35" width="40" height="30" rx="2" fill="rgba(255,255,255,0.35)" />
    {/* 屋顶 */}
    <polygon points="16,35 40,18 64,35" fill="rgba(255,255,255,0.25)" />
    {/* 门 */}
    <rect x="34" y="50" width="12" height="15" rx="1" fill="rgba(255,255,255,0.4)" />
    {/* 窗户 */}
    <rect x="24" y="40" width="7" height="6" rx="1" fill="rgba(255,255,255,0.4)" />
    <rect x="49" y="40" width="7" height="6" rx="1" fill="rgba(255,255,255,0.4)" />
    {/* 太阳 */}
    <circle cx="58" cy="22" r="6" fill="rgba(255,255,255,0.4)" />
    {/* 底部装饰 */}
    <rect x="20" y="70" width="40" height="3" rx="1.5" fill="rgba(255,255,255,0.3)" />
  </svg>
);

const DestinationAvatar: React.FC<DestinationAvatarProps> = ({ type, size = 32, fill = false, className = '' }) => {
  const id = useId();
  const style = fill ? undefined : { width: size, height: size };
  return (
    <div className={`flex-shrink-0 overflow-hidden ${className}`} style={style}>
      {type === 'scenic' ? (
        <ScenicAvatar size={size} id={id} fill={fill} />
      ) : (
        <CampusAvatar size={size} id={id} fill={fill} />
      )}
    </div>
  );
};

export default DestinationAvatar;
