import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store';

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, register } = useAuthStore();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isRegister = mode === 'register';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const normalizedUsername = username.trim();
    if (!normalizedUsername || !password.trim()) {
      setError('请输入用户名和密码');
      return;
    }
    if (normalizedUsername.length < 3 || normalizedUsername.length > 20 || !/^[a-zA-Z0-9_]+$/.test(normalizedUsername)) {
      setError('用户名需为 3-20 位字母/数字/下划线');
      return;
    }
    if (password.length < 6) {
      setError('密码至少 6 位');
      return;
    }
    if (isRegister && password !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }

    setLoading(true);
    const result = isRegister
      ? await register(normalizedUsername, password, nickname.trim() || undefined)
      : await login(normalizedUsername, password);
    setLoading(false);

    if (result.success) navigate('/');
    else setError(result.message);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-orange-50 flex items-center justify-center p-4">
      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-sky-600 shadow-lg shadow-sky-500/25 mb-4" />
          <h1 className="text-2xl font-bold text-sky-900 tracking-tight">Tracel</h1>
          <p className="text-sm text-sky-600/70 mt-1">{isRegister ? '注册' : '登录'}</p>
        </div>

        <div className="glass rounded-2xl shadow-xl shadow-sky-900/5 p-8">
          <form onSubmit={handleSubmit} className="space-y-5">
            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-sky-800 mb-1.5">昵称（可选）</label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/80 border border-sky-200/60 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-sky-800 mb-1.5">用户名</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white/80 border border-sky-200/60 text-sm"
                autoFocus
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-sky-800 mb-1.5">密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-white/80 border border-sky-200/60 text-sm"
              />
            </div>
            {isRegister && (
              <div>
                <label className="block text-xs font-semibold text-sky-800 mb-1.5">确认密码</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/80 border border-sky-200/60 text-sm"
                />
              </div>
            )}

            {error && <div className="text-xs text-red-600">{error}</div>}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-sky-600 text-white text-sm font-semibold disabled:opacity-60"
            >
              {loading ? (isRegister ? '注册中...' : '登录中...') : (isRegister ? '注册并登录' : '登录')}
            </button>
          </form>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode(isRegister ? 'login' : 'register');
              }}
              className="text-xs text-sky-700 hover:text-sky-900 underline underline-offset-2"
            >
              {isRegister ? '已有账号？去登录' : '没有账号？去注册'}
            </button>
          </div>

          <div className="mt-6 p-3 rounded-xl bg-sky-50/80 border border-sky-100 text-xs text-sky-700">
            演示管理员账号：admin / admin123
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;

