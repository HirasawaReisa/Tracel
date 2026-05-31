export const loadLoginPage = () => import('../pages/LoginPage');
export const loadSettingsPage = () => import('../pages/SettingsPage');
export const loadHomePage = () => import('../pages/HomePage');
export const loadDestinationDetailPage = () => import('../pages/DestinationDetailPage');
export const loadDestinationListPage = () => import('../pages/DestinationListPage');
export const loadMapPage = () => import('../pages/MapPage');
export const loadIndoorMapPage = () => import('../pages/IndoorMapPage');
export const loadDiaryHallPage = () => import('../pages/DiaryHallPage');
export const loadFoodPage = () => import('../pages/FoodPage');
export const loadFacilitySearchPage = () => import('../pages/FacilitySearchPage');
export const loadDestAdminPage = () => import('../pages/admin/DestAdminPage');
export const loadFoodAdminPage = () => import('../pages/admin/FoodAdminPage');
export const loadDiaryAdminPage = () => import('../pages/admin/DiaryAdminPage');
export const loadRoadAdminPage = () => import('../pages/admin/RoadAdminPage');
export const loadRoadDrawPage = () => import('../pages/admin/RoadDrawPage');

export function prefetchRoutePage(route: string): void {
  if (route === '/' || route.startsWith('/?')) {
    void loadHomePage();
    return;
  }
  if (route.startsWith('/destination/')) {
    void loadDestinationDetailPage();
    return;
  }

  const prefetchers: Record<string, () => Promise<unknown>> = {
    '/destinations': loadDestinationListPage,
    '/food': loadFoodPage,
    '/facilities': loadFacilitySearchPage,
    '/diary': loadDiaryHallPage,
    '/settings': loadSettingsPage,
    '/map': loadMapPage,
    '/indoor': loadIndoorMapPage,
    '/admin/destinations': loadDestAdminPage,
    '/admin/foods': loadFoodAdminPage,
    '/admin/diaries': loadDiaryAdminPage,
    '/admin/roads': loadRoadAdminPage,
    '/admin/roads/draw': loadRoadDrawPage,
  };

  const match = Object.keys(prefetchers).find((prefix) => route === prefix || route.startsWith(`${prefix}?`));
  if (match) void prefetchers[match]();
}
