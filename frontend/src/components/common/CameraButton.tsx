import React, { useRef } from 'react';
import { useDiaryStore } from '../../store';
import { useSidePanelStore } from '../../store';
import { useNavigationStore } from '../../store';
import { useAdminStore } from '../../store';

interface CameraButtonProps {
  variant?: 'sidebar' | 'floating';
  destinationId?: string;
  className?: string;
  deferOpenDiary?: boolean;
  onCaptured?: (url: string) => void;
}

const CameraButton: React.FC<CameraButtonProps> = ({
  variant = 'sidebar',
  destinationId,
  className = '',
  deferOpenDiary = false,
  onCaptured,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { openEditor } = useDiaryStore();
  const { pushMessage } = useSidePanelStore();
  const { userLocation } = useNavigationStore();
  const { adminDestinations } = useAdminStore();
  const successContent = deferOpenDiary
    ? '照片已加入本次导航记录，可点击“结束导航”后统一写日记'
    : '已为你创建日记草稿，可继续补充内容后发布';

  const openDiaryDraftWithPhoto = (url: string) => {
    const destination = destinationId
      ? adminDestinations.find((d) => d.id === destinationId)
      : null;
    if (deferOpenDiary) {
      onCaptured?.(url);
      return;
    }
    openEditor({
      title: destination ? `${destination.name}随手记` : '旅途随手记',
      content: '',
      destinationId: destination?.id || '',
      destinationName: destination?.name || '',
      media: [{ type: 'image', url }],
      rating: 5,
    });
  };

  const getCurrentGps = (): Promise<{ lat: number; lng: number }> =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('当前设备不支持定位'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        () => {
          reject(new Error('定位失败，请检查定位权限'));
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 30000,
        }
      );
    });

  const handleCapture = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const url = ev.target?.result as string;
      try {
        const loc = await getCurrentGps();
        if (!Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) {
          throw new Error('定位坐标无效');
        }

        openDiaryDraftWithPhoto(url);

        pushMessage({
          type: 'non-clickable',
          title: '照片已保存',
          content: successContent,
          source: 'camera',
          recommendScore: 0.8,
        });
      } catch {
        if (userLocation && Number.isFinite(userLocation.lat) && Number.isFinite(userLocation.lng)) {
          openDiaryDraftWithPhoto(url);
          pushMessage({
            type: 'non-clickable',
            title: '照片已保存',
            content: successContent,
            source: 'camera',
            recommendScore: 0.7,
          });
        } else {
          pushMessage({
            type: 'non-clickable',
            title: '保存失败',
            content: '无法获取真实定位，请开启定位权限后重试',
            source: 'camera',
            recommendScore: 0.1,
          });
        }
      }
    };
    reader.readAsDataURL(file);
    // 清空，允许重复选同一文件
    e.target.value = '';
  };

  const baseClass = variant === 'sidebar'
    ? `flex items-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-primary-500 to-primary-400 text-white text-sm font-medium shadow-sm hover:shadow-md hover:from-primary-600 hover:to-primary-500 transition-all cursor-pointer ${className}`
    : `w-10 h-10 rounded-full bg-gradient-to-br from-primary-500 to-primary-400 text-white flex items-center justify-center shadow-md hover:shadow-lg hover:scale-105 transition-all cursor-pointer ${className}`;

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />
      <button className={baseClass} onClick={handleCapture}>
        <svg width={variant === 'sidebar' ? 16 : 18} height={variant === 'sidebar' ? 16 : 18}
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
          <circle cx="12" cy="13" r="4"/>
        </svg>
        {variant === 'sidebar' && <span>拍照写日记</span>}
      </button>
    </>
  );
};

export default CameraButton;
