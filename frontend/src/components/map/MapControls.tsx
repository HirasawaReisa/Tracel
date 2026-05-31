import React from 'react';

interface MapControlsProps {
  userLocation: { lat: number; lng: number } | null;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocateMe: () => void;
}

const MapControls: React.FC<MapControlsProps> = ({
  userLocation,
  onZoomIn,
  onZoomOut,
  onLocateMe,
}) => (
  <div className="absolute bottom-4 right-4 flex flex-col gap-2 z-[30]">
    <button onClick={onZoomIn} className="w-9 h-9 glass rounded-xl flex items-center justify-center shadow-md hover:shadow-lg transition-shadow cursor-pointer text-primary-700">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
    </button>
    <button onClick={onZoomOut} className="w-9 h-9 glass rounded-xl flex items-center justify-center shadow-md hover:shadow-lg transition-shadow cursor-pointer text-primary-700">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/></svg>
    </button>
    {userLocation && (
      <button onClick={onLocateMe} className="w-9 h-9 glass rounded-xl flex items-center justify-center shadow-md hover:shadow-lg transition-shadow cursor-pointer text-primary-500">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>
      </button>
    )}
  </div>
);

export default MapControls;
