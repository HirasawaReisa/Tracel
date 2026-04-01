import React, { useRef } from 'react';
import { useTraceStore } from '../../store';
import { useSidePanelStore } from '../../store';

interface CameraButtonProps {
  variant?: 'sidebar' | 'floating';
  destinationId?: string;
  className?: string;
}

const CameraButton: React.FC<CameraButtonProps> = ({ variant = 'sidebar', destinationId, className = '' }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { addPhoto } = useTraceStore();
  const { pushMessage } = useSidePanelStore();

  const handleCapture = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = ev.target?.result as string;
      // 获取模拟位置（实际应用中使用 GPS）
      const lat = 39.9 + Math.random() * 0.1;
      const lng = 116.3 + Math.random() * 0.1;

      addPhoto({
        url,
        lat,
        lng,
        takenAt: new Date().toISOString(),
        destinationId,
      });

      pushMessage({
        type: 'clickable',
        title: '照片已保存',
        content: '新照片已存入旅游行迹，点击查看',
        targetRoute: '/trace',
        source: 'camera',
        recommendScore: 0.8,
      });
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
        {variant === 'sidebar' && <span>拍摄行迹</span>}
      </button>
    </>
  );
};

export default CameraButton;
