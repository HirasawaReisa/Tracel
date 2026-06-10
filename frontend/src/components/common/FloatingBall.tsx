import React, { useRef, useCallback, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSidePanelStore, useTabStore } from '../../store';
import type { SidePanelMessage } from '../../types';

// 消息泡组件
const MessageBubble: React.FC<{
  message: SidePanelMessage;
  onDismiss: () => void;
  ballPosition: { x: number; y: number };
}> = ({ message, onDismiss, ballPosition }) => {
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const { markRead } = useSidePanelStore();
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsExiting(true);
      setTimeout(onDismiss, 300);
    }, 4700);
    return () => clearTimeout(timer);
  }, [onDismiss]);

  const handleClick = () => {
    markRead(message.id);
    if (message.type === 'clickable' && message.targetRoute) {
      addTab({ title: message.title, route: message.targetRoute, icon: 'home', closable: true });
      navigate(message.targetRoute);
    }
    setIsExiting(true);
    setTimeout(onDismiss, 300);
  };

  // 判断气泡方向：根据悬浮球位置决定弹出方向
  const showLeft = ballPosition.x > window.innerWidth / 2;

  return (
    <div
      className={`fixed z-[9998] ${isExiting ? 'message-exit' : 'message-enter'}`}
      style={{
        bottom: window.innerHeight - ballPosition.y - 20,
        ...(showLeft ? { right: window.innerWidth - ballPosition.x + 4 } : { left: ballPosition.x + 60 }),
        maxWidth: '240px',
      }}
    >
      <div
        className={`glass rounded-2xl p-3 shadow-lg border border-white/80 ${
          message.type === 'clickable' ? 'cursor-pointer hover:shadow-xl transition-shadow' : ''
        }`}
        onClick={message.type === 'clickable' ? handleClick : undefined}
      >
        {/* 标题 */}
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-semibold text-primary-800 truncate">{message.title}</span>
          {message.type === 'clickable' && (
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-primary-500 flex-shrink-0">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          )}
        </div>
        {/* 内容 */}
        <p className="text-xs text-text-secondary leading-relaxed">{message.content}</p>
        {/* 进度条 */}
        <div className="mt-2 h-0.5 bg-primary-100 rounded-full overflow-hidden">
          <div className="h-full bg-primary-400 rounded-full" style={{ animation: 'shrink 5s linear forwards' }} />
        </div>
      </div>
    </div>
  );
};

// 历史消息面板
const HistoryPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { messages, voteMessage, markRead } = useSidePanelStore();
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const unreadCount = messages.filter((message) => !message.isRead).length;

  return (
    <div className="fixed inset-0 z-[9999] flex items-end justify-end pr-4 pb-24 pointer-events-none">
      <div className="w-80 max-h-[480px] glass rounded-2xl shadow-2xl border border-white/80 pointer-events-auto animate-fade-in flex flex-col">
        {/* 头部 */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-primary-100/50">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-primary-500" />
            <span className="text-sm font-semibold text-primary-900">侧窗消息</span>
            <span className="text-xs bg-primary-100 text-primary-600 px-1.5 py-0.5 rounded-full">
              {unreadCount}
            </span>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-primary-100 transition-colors cursor-pointer text-text-secondary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* 消息列表 */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {messages.length === 0 ? (
            <div className="text-center py-8 text-text-muted text-sm">暂无消息</div>
          ) : (
            messages.map(msg => (
              <div key={msg.id} className={`rounded-xl p-3 ${msg.isRead ? 'bg-white/40' : 'bg-white/70'} border border-white/60`}>
                {/* 消息头 */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      {!msg.isRead && <div className="w-1.5 h-1.5 rounded-full bg-primary-500 flex-shrink-0" />}
                      <span
                        className={`text-xs font-medium text-primary-900 truncate ${msg.type === 'clickable' ? 'cursor-pointer hover:text-primary-600' : ''}`}
                        onClick={() => {
                          markRead(msg.id);
                          if (msg.type === 'clickable' && msg.targetRoute) {
                            addTab({ title: msg.title, route: msg.targetRoute, icon: 'home', closable: true });
                            navigate(msg.targetRoute);
                            onClose();
                          }
                        }}
                      >
                        {msg.title}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed">{msg.content}</p>
                  </div>
                  {msg.type === 'clickable' && (
                    <span className="text-[10px] bg-primary-100 text-primary-600 px-1.5 py-0.5 rounded-full flex-shrink-0">可跳转</span>
                  )}
                </div>
                {/* 时间 + 投票 */}
                <div className="flex items-center justify-between mt-2">
                  <span className="text-[10px] text-text-muted">
                    {new Date(msg.createdAt).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => voteMessage(msg.id, 'up')}
                      className={`flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                        msg.userVote === 'up' ? 'bg-green-100 text-green-600' : 'hover:bg-green-50 text-text-muted hover:text-green-500'
                      }`}
                    >
                      <svg width="10" height="10" viewBox="0 0 24 24" fill={msg.userVote === 'up' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                        <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/>
                        <path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
                      </svg>
                      {msg.thumbsUp > 0 && msg.thumbsUp}
                    </button>
                    <button
                      onClick={() => voteMessage(msg.id, 'down')}
                      className={`flex items-center gap-0.5 text-[10px] px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                        msg.userVote === 'down' ? 'bg-red-100 text-red-500' : 'hover:bg-red-50 text-text-muted hover:text-red-400'
                      }`}
                    >
                      <svg width="10" height="10" viewBox="0 0 24 24" fill={msg.userVote === 'down' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
                        <path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3H10z"/>
                        <path d="M17 2h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/>
                      </svg>
                      {msg.thumbsDown > 0 && msg.thumbsDown}
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// 主悬浮球组件
const FloatingBall: React.FC = () => {
  const { visibleMessage, isHistoryOpen, ballPosition, setBallPosition, openHistory, closeHistory, dismissVisible, messages, markAllRead } = useSidePanelStore();
  const ballRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const [dragging, setDragging] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const hasMoved = useRef(false);

  const unreadCount = messages.filter(m => !m.isRead).length;

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    isDragging.current = true;
    setDragging(true);
    hasMoved.current = false;
    dragOffset.current = {
      x: e.clientX - ballPosition.x,
      y: e.clientY - ballPosition.y,
    };
    e.preventDefault();
  }, [ballPosition]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging.current) return;
    hasMoved.current = true;
    const newX = Math.max(20, Math.min(window.innerWidth - 60, e.clientX - dragOffset.current.x));
    const newY = Math.max(20, Math.min(window.innerHeight - 60, e.clientY - dragOffset.current.y));
    setBallPosition({ x: newX, y: newY });
  }, [setBallPosition]);

  const handleMouseUp = useCallback(() => {
    isDragging.current = false;
    setDragging(false);
  }, []);

  useEffect(() => {
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [handleMouseMove, handleMouseUp]);

  const handleClick = () => {
    if (!hasMoved.current) {
      if (isHistoryOpen) closeHistory();
      else {
        markAllRead();
        openHistory();
      }
    }
  };

  return (
    <>
      {/* 悬浮球 */}
      <div
        ref={ballRef}
        className="fixed z-[9997] select-none"
        style={{ left: ballPosition.x, top: ballPosition.y }}
        onMouseDown={handleMouseDown}
        onClick={handleClick}
      >
        <div className={`w-12 h-12 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 shadow-lg hover:shadow-xl transition-shadow cursor-pointer flex items-center justify-center ${!dragging ? 'floating-ball' : ''}`}>
          {/* 图标 */}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
          </svg>
          {/* 未读数角标 */}
          {unreadCount > 0 && (
            <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-accent text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
              {unreadCount > 9 ? '9+' : unreadCount}
            </div>
          )}
        </div>
      </div>

      {/* 消息气泡 */}
      {visibleMessage && (
        <MessageBubble
          message={visibleMessage}
          onDismiss={dismissVisible}
          ballPosition={ballPosition}
        />
      )}

      {/* 历史面板 */}
      {isHistoryOpen && <HistoryPanel onClose={closeHistory} />}
    </>
  );
};

export default FloatingBall;
