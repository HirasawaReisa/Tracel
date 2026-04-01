import React, { useState, useMemo } from 'react';
import { useAdminStore } from '../../store';
import type { Food } from '../../types';

const CUISINE_OPTIONS = ['京菜', '川菜', '粤菜', '浙菜', '湘菜', '鲁菜', '徽菜', '闽菜', '苏菜', '西餐', '日料', '韩餐', '其他'];

const FoodAdminPage: React.FC = () => {
  const { adminFoods, adminDestinations, addFood, updateFood, deleteFood } = useAdminStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDest, setFilterDest] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingFood, setEditingFood] = useState<Food | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '', destinationId: '', cuisine: '', restaurant: '', price: '',
    rating: '4.0', hotScore: '0', image: '',
  });

  const filteredFoods = useMemo(() =>
    adminFoods.filter(f => {
      const matchSearch = !searchQuery || f.name.toLowerCase().includes(searchQuery.toLowerCase()) || f.restaurant.toLowerCase().includes(searchQuery.toLowerCase());
      const matchDest = !filterDest || f.destinationId === filterDest;
      return matchSearch && matchDest;
    }), [adminFoods, searchQuery, filterDest]);

  const getDestName = (id: string) => adminDestinations.find(d => d.id === id)?.name || '未知';

  const openCreate = () => {
    setEditingFood(null);
    setForm({ name: '', destinationId: adminDestinations[0]?.id || '', cuisine: '', restaurant: '', price: '', rating: '4.0', hotScore: '0', image: '' });
    setShowForm(true);
  };

  const openEdit = (food: Food) => {
    setEditingFood(food);
    setForm({
      name: food.name, destinationId: food.destinationId, cuisine: food.cuisine,
      restaurant: food.restaurant, price: String(food.price), rating: String(food.rating),
      hotScore: String(food.hotScore), image: food.image || '',
    });
    setShowForm(true);
  };

  const saveFood = () => {
    if (!form.name.trim() || !form.destinationId) return;
    const data = {
      destinationId: form.destinationId, name: form.name, cuisine: form.cuisine,
      restaurant: form.restaurant, price: parseFloat(form.price) || 0,
      rating: parseFloat(form.rating) || 4.0, hotScore: parseInt(form.hotScore) || 0,
      image: form.image || undefined,
    };
    if (editingFood) {
      updateFood(editingFood.id, data);
    } else {
      addFood(data);
    }
    setShowForm(false);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 顶栏 */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-sky-100/60">
        <div>
          <h1 className="text-lg font-bold text-sky-900">美食推荐管理</h1>
          <p className="text-xs text-sky-400 mt-0.5">共 {adminFoods.length} 道美食</p>
        </div>
        <button onClick={openCreate} className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold hover:bg-sky-600 transition-colors shadow-sm cursor-pointer flex items-center gap-1.5">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          新增美食
        </button>
      </div>

      {/* 筛选栏 */}
      <div className="flex items-center gap-3 px-6 py-3 border-b border-sky-100/40">
        <div className="flex items-center gap-2 flex-1 px-3 py-2 rounded-lg bg-white/60 border border-sky-100">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="搜索美食/餐厅..." className="flex-1 bg-transparent text-sm text-sky-900 placeholder-sky-300 outline-none" />
        </div>
        <select value={filterDest} onChange={e => setFilterDest(e.target.value)} className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100 text-sm text-sky-700 outline-none cursor-pointer">
          <option value="">全部目的地</option>
          {adminDestinations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>

      {/* 表格 */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <div className="glass rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-sky-100/60">
                <th className="text-left px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">美食名称</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">菜系</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">餐厅</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">目的地</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">价格</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">评分</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">热度</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredFoods.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-sky-300">暂无美食数据</td></tr>
              ) : (
                filteredFoods.map(food => (
                  <tr key={food.id} className="border-b border-sky-50 hover:bg-sky-50/50 transition-colors">
                    <td className="px-4 py-3 font-medium text-sky-900">{food.name}</td>
                    <td className="px-4 py-3 text-sky-600">{food.cuisine}</td>
                    <td className="px-4 py-3 text-sky-600">{food.restaurant}</td>
                    <td className="px-4 py-3 text-sky-500 text-xs">{getDestName(food.destinationId)}</td>
                    <td className="px-4 py-3 text-right text-orange-600 font-medium">&yen;{food.price}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center gap-1 text-orange-500">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                        {food.rating}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-sky-400">{food.hotScore}</td>
                    <td className="px-4 py-3 text-center">
                      {deleteConfirm === food.id ? (
                        <div className="flex justify-center gap-1">
                          <button onClick={() => { deleteFood(food.id); setDeleteConfirm(null); }} className="px-2 py-1 rounded bg-red-500 text-white text-xs cursor-pointer">确认</button>
                          <button onClick={() => setDeleteConfirm(null)} className="px-2 py-1 rounded bg-gray-200 text-xs cursor-pointer">取消</button>
                        </div>
                      ) : (
                        <div className="flex justify-center gap-1.5">
                          <button onClick={() => openEdit(food)} className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200/60 text-xs text-sky-600 hover:bg-sky-100 cursor-pointer">编辑</button>
                          <button onClick={() => setDeleteConfirm(food.id)} className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200/60 text-xs text-red-600 hover:bg-red-100 cursor-pointer">删除</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 表单弹窗 */}
      {showForm && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-md glass rounded-2xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-sky-900 mb-4">{editingFood ? '编辑美食' : '新增美食'}</h3>
            <div className="space-y-3">
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">美食名称 *</label><input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="如：北京烤鸭" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-semibold text-sky-700 mb-1">菜系</label><select value={form.cuisine} onChange={e => setForm(f => ({ ...f, cuisine: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none">{CUISINE_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
                <div><label className="block text-xs font-semibold text-sky-700 mb-1">所属目的地 *</label><select value={form.destinationId} onChange={e => setForm(f => ({ ...f, destinationId: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none">{adminDestinations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
              </div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">餐厅/窗口</label><input value={form.restaurant} onChange={e => setForm(f => ({ ...f, restaurant: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" placeholder="如：全聚德" /></div>
              <div className="grid grid-cols-3 gap-3">
                <div><label className="block text-xs font-semibold text-sky-700 mb-1">价格(元)</label><input type="number" min="0" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
                <div><label className="block text-xs font-semibold text-sky-700 mb-1">评分</label><input type="number" step="0.1" min="0" max="5" value={form.rating} onChange={e => setForm(f => ({ ...f, rating: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
                <div><label className="block text-xs font-semibold text-sky-700 mb-1">热度</label><input type="number" min="0" value={form.hotScore} onChange={e => setForm(f => ({ ...f, hotScore: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
              </div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">图片URL</label><input value={form.image} onChange={e => setForm(f => ({ ...f, image: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" placeholder="可选" /></div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl bg-gray-100 text-sm text-gray-600 cursor-pointer hover:bg-gray-200">取消</button>
              <button onClick={saveFood} className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold cursor-pointer hover:bg-sky-600">保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FoodAdminPage;
