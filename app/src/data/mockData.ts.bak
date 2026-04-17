import type { Destination, Facility, Food, TravelDiary, DiaryComment, TourRoute, SidePanelMessage, User, Road, GateNode, FacilityCategory } from '../types';

// ===== Mock 用户数据 =====
export const MOCK_USERS: User[] = [
  {
    id: 'user-001', username: 'admin', password: 'admin123',
    nickname: '系统管理员', role: 'admin',
    avatar: 'https://api.dicebear.com/7.x/shapes/svg?seed=admin',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'user-002', username: 'user', password: 'user123',
    nickname: '旅行者小张', role: 'user',
    avatar: 'https://api.dicebear.com/7.x/shapes/svg?seed=user',
    createdAt: '2026-03-01T00:00:00.000Z',
  },
];

// ===== 20个著名景区/校园示例数据 =====
export const DESTINATIONS: Destination[] = [
  // --- 景区 ---
  {
    id: 'dest-001', name: '故宫博物院', type: 'scenic', category: '历史文化',
    tags: ['世界遗产', '博物馆', '明清建筑'], description: '中国最大的古代宫殿建筑群，世界五大宫殿之一。',
    coverImage: 'https://images.unsplash.com/photo-1508804052814-cd3ba865a116?w=400',
    location: { lat: 39.9163, lng: 116.3972, address: '北京市东城区景山前街4号', city: '北京' },
    hotScore: 9850, rating: 4.8, ratingCount: 12400, visitCount: 98500
  },
  {
    id: 'dest-002', name: '西湖风景名胜区', type: 'scenic', category: '自然风光',
    tags: ['UNESCO', '湖泊', '江南', '十景'], description: '中国著名的观光胜地，以其秀丽的湖光山色著称。',
    coverImage: 'https://images.unsplash.com/photo-1537531689826-e9c2c6c5ceaf?w=400',
    location: { lat: 30.2424, lng: 120.1551, address: '浙江省杭州市西湖区', city: '杭州' },
    hotScore: 9200, rating: 4.7, ratingCount: 8900, visitCount: 92000
  },
  {
    id: 'dest-003', name: '黄山风景区', type: 'scenic', category: '山岳',
    tags: ['UNESCO', '奇松', '怪石', '云海'], description: '中国十大名山之一，以奇松、怪石、云海、温泉四绝著称。',
    coverImage: 'https://images.unsplash.com/photo-1547595628-c61a29f496f0?w=400',
    location: { lat: 30.1303, lng: 118.1669, address: '安徽省黄山市', city: '黄山' },
    hotScore: 8700, rating: 4.9, ratingCount: 7600, visitCount: 87000
  },
  {
    id: 'dest-004', name: '张家界国家森林公园', type: 'scenic', category: '自然风光',
    tags: ['阿凡达取景地', '石柱', '峡谷'], description: '中国第一个国家森林公园，独特的砂岩峰林地貌。',
    coverImage: 'https://images.unsplash.com/photo-1566438480900-0609be27a4be?w=400',
    location: { lat: 29.3171, lng: 110.4343, address: '湖南省张家界市武陵源区', city: '张家界' },
    hotScore: 8300, rating: 4.7, ratingCount: 6800, visitCount: 83000
  },
  {
    id: 'dest-005', name: '九寨沟风景区', type: 'scenic', category: '自然风光',
    tags: ['UNESCO', '彩色湖泊', '瀑布'], description: '以其翠海、叠瀑、彩林、雪峰的自然风光享誉世界。',
    coverImage: 'https://images.unsplash.com/photo-1532274402911-5a369e4c4bb5?w=400',
    location: { lat: 33.1476, lng: 103.9170, address: '四川省阿坝藏族羌族自治州九寨沟县', city: '阿坝' },
    hotScore: 8100, rating: 4.8, ratingCount: 6200, visitCount: 81000
  },
  {
    id: 'dest-006', name: '三亚亚龙湾', type: 'scenic', category: '海滨',
    tags: ['海滩', '热带', '度假'], description: '中国最美的热带海滨风景区之一。',
    coverImage: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400',
    location: { lat: 18.2200, lng: 109.6700, address: '海南省三亚市亚龙湾国家旅游度假区', city: '三亚' },
    hotScore: 7800, rating: 4.5, ratingCount: 5400, visitCount: 78000
  },
  {
    id: 'dest-007', name: '桂林漓江风景区', type: 'scenic', category: '山水',
    tags: ['山水画', '喀斯特', '竹筏'], description: '桂林山水甲天下，漓江两岸峰峦叠嶂。',
    coverImage: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400',
    location: { lat: 25.2745, lng: 110.2990, address: '广西壮族自治区桂林市', city: '桂林' },
    hotScore: 7600, rating: 4.6, ratingCount: 5800, visitCount: 76000
  },
  {
    id: 'dest-008', name: '峨眉山风景区', type: 'scenic', category: '山岳',
    tags: ['佛教圣地', 'UNESCO', '金顶'], description: '中国四大佛教名山之一，最高峰万佛顶海拔3099米。',
    coverImage: 'https://images.unsplash.com/photo-1596395819076-6fecd7e96e59?w=400',
    location: { lat: 29.5153, lng: 103.3372, address: '四川省乐山市峨眉山市', city: '乐山' },
    hotScore: 7200, rating: 4.7, ratingCount: 4900, visitCount: 72000
  },
  {
    id: 'dest-009', name: '武夷山风景名胜区', type: 'scenic', category: '山水',
    tags: ['UNESCO', '茶文化', '朱子文化'], description: '世界文化与自然双遗产，中国茶文化发源地之一。',
    coverImage: 'https://images.unsplash.com/photo-1573408301185-9519f94815b8?w=400',
    location: { lat: 27.7264, lng: 118.0355, address: '福建省南平市武夷山市', city: '南平' },
    hotScore: 6900, rating: 4.6, ratingCount: 4200, visitCount: 69000
  },
  {
    id: 'dest-010', name: '泰山风景区', type: 'scenic', category: '山岳',
    tags: ['五岳之首', 'UNESCO', '日出'], description: '中国五岳之首，被誉为"五岳独尊"。',
    coverImage: 'https://images.unsplash.com/photo-1589308454676-22b5f2a50fd9?w=400',
    location: { lat: 36.2548, lng: 117.1009, address: '山东省泰安市泰山区', city: '泰安' },
    hotScore: 6700, rating: 4.5, ratingCount: 4000, visitCount: 67000
  },
  // --- 校园 ---
  {
    id: 'dest-011', name: '北京大学', type: 'campus', category: '综合大学',
    tags: ['985', '211', '双一流', '燕园'], description: '中国最著名的综合性研究型大学，建于1898年。',
    coverImage: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=400',
    location: { lat: 39.9920, lng: 116.3057, address: '北京市海淀区颐和园路5号', city: '北京' },
    hotScore: 8900, rating: 4.9, ratingCount: 6800, visitCount: 89000
  },
  {
    id: 'dest-012', name: '清华大学', type: 'campus', category: '理工大学',
    tags: ['985', '211', '双一流', '水木清华'], description: '中国最顶尖的理工科大学，建于1911年。',
    coverImage: 'https://images.unsplash.com/photo-1491975474562-1f4e30bc9468?w=400',
    location: { lat: 40.0043, lng: 116.3139, address: '北京市海淀区清华园1号', city: '北京' },
    hotScore: 8700, rating: 4.9, ratingCount: 6500, visitCount: 87000
  },
  {
    id: 'dest-013', name: '武汉大学', type: 'campus', category: '综合大学',
    tags: ['985', '211', '樱花', '珞珈山'], description: '被誉为"中国最美大学"，武大樱花驰名中外。',
    coverImage: 'https://images.unsplash.com/photo-1605649461784-c3f93e9c4793?w=400',
    location: { lat: 30.5395, lng: 114.3663, address: '湖北省武汉市武昌区八一路299号', city: '武汉' },
    hotScore: 8400, rating: 4.8, ratingCount: 5900, visitCount: 84000
  },
  {
    id: 'dest-014', name: '厦门大学', type: 'campus', category: '综合大学',
    tags: ['985', '211', '海景大学', '白城沙滩'], description: '背山面海，依山傍海，被誉为"中国最美大学"之一。',
    coverImage: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=400',
    location: { lat: 24.4414, lng: 118.0976, address: '福建省厦门市思明区思明南路422号', city: '厦门' },
    hotScore: 8100, rating: 4.8, ratingCount: 5600, visitCount: 81000
  },
  {
    id: 'dest-015', name: '浙江大学', type: 'campus', category: '综合大学',
    tags: ['985', '211', '双一流', '西溪'], description: '中国历史最悠久的高等学府之一，华东地区顶尖大学。',
    coverImage: 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=400',
    location: { lat: 30.2606, lng: 120.1235, address: '浙江省杭州市西湖区余杭塘路866号', city: '杭州' },
    hotScore: 7600, rating: 4.7, ratingCount: 4800, visitCount: 76000
  },
  {
    id: 'dest-016', name: '复旦大学', type: 'campus', category: '综合大学',
    tags: ['985', '211', '双一流', '邯郸路'], description: '中国顶尖综合性研究型大学，以文理科见长。',
    coverImage: 'https://images.unsplash.com/photo-1580582932707-520aed937b7b?w=400',
    location: { lat: 31.2981, lng: 121.5019, address: '上海市杨浦区邯郸路220号', city: '上海' },
    hotScore: 7400, rating: 4.7, ratingCount: 4600, visitCount: 74000
  },
  {
    id: 'dest-017', name: '中山大学', type: 'campus', category: '综合大学',
    tags: ['985', '211', '南校区', '红楼'], description: '由孙中山先生创建，华南地区最知名的综合性大学。',
    coverImage: 'https://images.unsplash.com/photo-1607237138185-eedd9c632b0b?w=400',
    location: { lat: 23.0978, lng: 113.2917, address: '广东省广州市海珠区新港西路135号', city: '广州' },
    hotScore: 7100, rating: 4.6, ratingCount: 4200, visitCount: 71000
  },
  {
    id: 'dest-018', name: '南京大学', type: 'campus', category: '综合大学',
    tags: ['985', '211', '鼓楼校区', '百年名校'], description: '中国著名综合性研究型大学，坐落于六朝古都南京。',
    coverImage: 'https://images.unsplash.com/photo-1562774053-701939374585?w=400',
    location: { lat: 32.0587, lng: 118.7780, address: '江苏省南京市鼓楼区汉口路22号', city: '南京' },
    hotScore: 6900, rating: 4.6, ratingCount: 3900, visitCount: 69000
  },
  {
    id: 'dest-019', name: '同济大学', type: 'campus', category: '理工大学',
    tags: ['985', '211', '四平路', '建筑名校'], description: '以工科见长，建筑、土木、汽车等专业世界知名。',
    coverImage: 'https://images.unsplash.com/photo-1610484826967-09c5720778c7?w=400',
    location: { lat: 31.2857, lng: 121.4983, address: '上海市杨浦区四平路1239号', city: '上海' },
    hotScore: 6600, rating: 4.5, ratingCount: 3600, visitCount: 66000
  },
  {
    id: 'dest-020', name: '四川大学', type: 'campus', category: '综合大学',
    tags: ['985', '211', '华西坝', '医学名校'], description: '西部高等教育的重镇，医学、化工等学科享誉全国。',
    coverImage: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=400',
    location: { lat: 30.6307, lng: 104.0763, address: '四川省成都市武侯区望江路29号', city: '成都' },
    hotScore: 6300, rating: 4.5, ratingCount: 3400, visitCount: 63000
  },
];

// ===== 设施数据（每个目的地5~8条）=====
export const FACILITIES: Facility[] = [
  // 故宫
  { id: 'fac-001', destinationId: 'dest-001', name: '太和殿', category: 'scenic_spot', lat: 39.9180, lng: 116.3980, hotScore: 950 },
  { id: 'fac-002', destinationId: 'dest-001', name: '御花园', category: 'scenic_spot', lat: 39.9220, lng: 116.3972, hotScore: 820 },
  { id: 'fac-003', destinationId: 'dest-001', name: '故宫餐厅（东路）', category: 'restaurant', lat: 39.9165, lng: 116.3990, hotScore: 620 },
  { id: 'fac-004', destinationId: 'dest-001', name: '东华门卫生间', category: 'restroom', lat: 39.9155, lng: 116.4010 },
  { id: 'fac-005', destinationId: 'dest-001', name: '宫内便利店', category: 'supermarket', lat: 39.9170, lng: 116.3975 },
  { id: 'fac-006', destinationId: 'dest-001', name: '神武门停车场', category: 'parking', lat: 39.9240, lng: 116.3965 },
  { id: 'fac-007', destinationId: 'dest-001', name: '故宫文创纪念品店', category: 'supermarket', lat: 39.9185, lng: 116.3968, hotScore: 780 },
  { id: 'fac-008', destinationId: 'dest-001', name: '故宫急救站', category: 'firstaid', lat: 39.9160, lng: 116.3950 },
  // 西湖
  { id: 'fac-021', destinationId: 'dest-002', name: '断桥残雪', category: 'scenic_spot', lat: 30.2588, lng: 120.1553, hotScore: 890 },
  { id: 'fac-022', destinationId: 'dest-002', name: '雷峰塔', category: 'scenic_spot', lat: 30.2313, lng: 120.1492, hotScore: 820 },
  { id: 'fac-023', destinationId: 'dest-002', name: '苏堤春晓', category: 'scenic_spot', lat: 30.2450, lng: 120.1380, hotScore: 750 },
  { id: 'fac-024', destinationId: 'dest-002', name: '楼外楼餐厅', category: 'restaurant', lat: 30.2570, lng: 120.1460, hotScore: 680 },
  { id: 'fac-025', destinationId: 'dest-002', name: '西湖游客服务中心', category: 'building', lat: 30.2490, lng: 120.1510 },
  { id: 'fac-026', destinationId: 'dest-002', name: '西湖卫生间（断桥旁）', category: 'restroom', lat: 30.2580, lng: 120.1540 },
  // 黄山
  { id: 'fac-031', destinationId: 'dest-003', name: '迎客松', category: 'scenic_spot', lat: 30.1383, lng: 118.1784, hotScore: 980 },
  { id: 'fac-032', destinationId: 'dest-003', name: '光明顶', category: 'scenic_spot', lat: 30.1285, lng: 118.1652, hotScore: 870 },
  { id: 'fac-033', destinationId: 'dest-003', name: '天海山庄餐厅', category: 'restaurant', lat: 30.1290, lng: 118.1660, hotScore: 560 },
  { id: 'fac-034', destinationId: 'dest-003', name: '北海宾馆小卖部', category: 'supermarket', lat: 30.1340, lng: 118.1720 },
  { id: 'fac-035', destinationId: 'dest-003', name: '黄山急救站', category: 'firstaid', lat: 30.1300, lng: 118.1680 },
  { id: 'fac-036', destinationId: 'dest-003', name: '黄山顶部卫生间', category: 'restroom', lat: 30.1295, lng: 118.1665 },
  // 北京大学
  { id: 'fac-011', destinationId: 'dest-011', name: '图书馆', category: 'building', lat: 39.9993, lng: 116.3049, hotScore: 720 },
  { id: 'fac-012', destinationId: 'dest-011', name: '未名湖', category: 'scenic_spot', lat: 39.9987, lng: 116.3085, hotScore: 890 },
  { id: 'fac-013', destinationId: 'dest-011', name: '百年讲堂', category: 'building', lat: 39.9924, lng: 116.3054, hotScore: 680 },
  { id: 'fac-014', destinationId: 'dest-011', name: '燕园食堂', category: 'restaurant', lat: 39.9930, lng: 116.3060, hotScore: 550 },
  { id: 'fac-015', destinationId: 'dest-011', name: '校医院', category: 'firstaid', lat: 39.9940, lng: 116.3070 },
  { id: 'fac-016', destinationId: 'dest-011', name: '北大博雅塔', category: 'scenic_spot', lat: 39.9968, lng: 116.3102, hotScore: 810 },
  { id: 'fac-017', destinationId: 'dest-011', name: '北大超市', category: 'supermarket', lat: 39.9926, lng: 116.3048 },
  { id: 'fac-018', destinationId: 'dest-011', name: '北大停车场（东门）', category: 'parking', lat: 39.9921, lng: 116.3125 },
  // 清华大学
  { id: 'fac-041', destinationId: 'dest-012', name: '清华大礼堂', category: 'building', lat: 40.0024, lng: 116.3233, hotScore: 850 },
  { id: 'fac-042', destinationId: 'dest-012', name: '荷花池', category: 'scenic_spot', lat: 40.0031, lng: 116.3245, hotScore: 760 },
  { id: 'fac-043', destinationId: 'dest-012', name: '清华食堂（紫荆园）', category: 'restaurant', lat: 40.0018, lng: 116.3218, hotScore: 620 },
  { id: 'fac-044', destinationId: 'dest-012', name: '清华超市', category: 'supermarket', lat: 40.0020, lng: 116.3220 },
  { id: 'fac-045', destinationId: 'dest-012', name: '清华校医院', category: 'firstaid', lat: 40.0030, lng: 116.3215 },
  { id: 'fac-046', destinationId: 'dest-012', name: '清华图书馆', category: 'building', lat: 40.0026, lng: 116.3228, hotScore: 720 },
  // 武汉大学
  { id: 'fac-051', destinationId: 'dest-013', name: '樱花大道', category: 'scenic_spot', lat: 30.5395, lng: 114.3650, hotScore: 980 },
  { id: 'fac-052', destinationId: 'dest-013', name: '武大老图书馆', category: 'building', lat: 30.5385, lng: 114.3663, hotScore: 830 },
  { id: 'fac-053', destinationId: 'dest-013', name: '武大樱顶广场', category: 'scenic_spot', lat: 30.5375, lng: 114.3660, hotScore: 920 },
  { id: 'fac-054', destinationId: 'dest-013', name: '樱园食堂', category: 'restaurant', lat: 30.5402, lng: 114.3655, hotScore: 680 },
  { id: 'fac-055', destinationId: 'dest-013', name: '武大校医院', category: 'firstaid', lat: 30.5410, lng: 114.3670 },
  { id: 'fac-056', destinationId: 'dest-013', name: '武大超市', category: 'supermarket', lat: 30.5400, lng: 114.3648 },
  // 厦门大学
  { id: 'fac-061', destinationId: 'dest-014', name: '厦大芙蓉湖', category: 'scenic_spot', lat: 24.4427, lng: 118.0955, hotScore: 880 },
  { id: 'fac-062', destinationId: 'dest-014', name: '厦大群贤楼群', category: 'building', lat: 24.4432, lng: 118.0963, hotScore: 790 },
  { id: 'fac-063', destinationId: 'dest-014', name: '厦大食堂（学生第一餐厅）', category: 'restaurant', lat: 24.4419, lng: 118.0970, hotScore: 610 },
  { id: 'fac-064', destinationId: 'dest-014', name: '白城沙滩', category: 'scenic_spot', lat: 24.4380, lng: 118.0940, hotScore: 950 },
  { id: 'fac-065', destinationId: 'dest-014', name: '厦大超市', category: 'supermarket', lat: 24.4415, lng: 118.0960 },
  // 张家界
  { id: 'fac-071', destinationId: 'dest-004', name: '天子山', category: 'scenic_spot', lat: 29.3650, lng: 110.4250, hotScore: 920 },
  { id: 'fac-072', destinationId: 'dest-004', name: '金鞭溪', category: 'scenic_spot', lat: 29.3200, lng: 110.4500, hotScore: 870 },
  { id: 'fac-073', destinationId: 'dest-004', name: '袁家界餐厅', category: 'restaurant', lat: 29.3450, lng: 110.4350, hotScore: 530 },
  { id: 'fac-074', destinationId: 'dest-004', name: '张家界游客服务卫生间', category: 'restroom', lat: 29.3180, lng: 110.4340 },
  { id: 'fac-075', destinationId: 'dest-004', name: '武陵源景区超市', category: 'supermarket', lat: 29.3172, lng: 110.4330 },
  // 九寨沟 dest-005
  { id: 'fac-081', destinationId: 'dest-005', name: '五花海', category: 'scenic_spot', lat: 33.1500, lng: 103.9200, hotScore: 950 },
  { id: 'fac-082', destinationId: 'dest-005', name: '诺日朗瀑布', category: 'scenic_spot', lat: 33.1490, lng: 103.9220, hotScore: 880 },
  { id: 'fac-083', destinationId: 'dest-005', name: '九寨沟餐厅', category: 'restaurant', lat: 33.1460, lng: 103.9160, hotScore: 480 },
  // 三亚亚龙湾 dest-006
  { id: 'fac-084', destinationId: 'dest-006', name: '亚龙湾海滩', category: 'scenic_spot', lat: 18.2210, lng: 109.6720, hotScore: 920 },
  { id: 'fac-085', destinationId: 'dest-006', name: '亚龙湾度假酒店群', category: 'building', lat: 18.2190, lng: 109.6710 },
  { id: 'fac-086', destinationId: 'dest-006', name: '海鲜广场', category: 'restaurant', lat: 18.2180, lng: 109.6690, hotScore: 650 },
  // 桂林漓江 dest-007
  { id: 'fac-087', destinationId: 'dest-007', name: '漓江观景台', category: 'scenic_spot', lat: 25.2755, lng: 110.3000, hotScore: 870 },
  { id: 'fac-088', destinationId: 'dest-007', name: '漓江米粉馆', category: 'restaurant', lat: 25.2735, lng: 110.2980, hotScore: 730 },
  { id: 'fac-089', destinationId: 'dest-007', name: '游客服务中心', category: 'building', lat: 25.2730, lng: 110.2970 },
  // 峨眉山 dest-008
  { id: 'fac-090', destinationId: 'dest-008', name: '金顶', category: 'scenic_spot', lat: 29.5253, lng: 103.3372, hotScore: 990 },
  { id: 'fac-091', destinationId: 'dest-008', name: '报国寺', category: 'scenic_spot', lat: 29.5130, lng: 103.3310, hotScore: 780 },
  { id: 'fac-092', destinationId: 'dest-008', name: '峨眉山餐厅', category: 'restaurant', lat: 29.5140, lng: 103.3320, hotScore: 450 },
  // 武夷山 dest-009
  { id: 'fac-093', destinationId: 'dest-009', name: '天游峰', category: 'scenic_spot', lat: 27.7284, lng: 118.0380, hotScore: 910 },
  { id: 'fac-094', destinationId: 'dest-009', name: '九曲溪竹筏码头', category: 'scenic_spot', lat: 27.7250, lng: 118.0340, hotScore: 860 },
  { id: 'fac-095', destinationId: 'dest-009', name: '武夷山茶馆', category: 'restaurant', lat: 27.7240, lng: 118.0330, hotScore: 620 },
  // 泰山 dest-010
  { id: 'fac-096', destinationId: 'dest-010', name: '玉皇顶', category: 'scenic_spot', lat: 36.2600, lng: 117.1020, hotScore: 940 },
  { id: 'fac-097', destinationId: 'dest-010', name: '南天门', category: 'scenic_spot', lat: 36.2560, lng: 117.1000, hotScore: 870 },
  { id: 'fac-098', destinationId: 'dest-010', name: '泰山餐厅', category: 'restaurant', lat: 36.2550, lng: 117.0990, hotScore: 510 },
  // 浙江大学 dest-015
  { id: 'fac-100', destinationId: 'dest-015', name: '启真湖', category: 'scenic_spot', lat: 30.2620, lng: 120.1245, hotScore: 830 },
  { id: 'fac-101', destinationId: 'dest-015', name: '浙大图书馆', category: 'building', lat: 30.2610, lng: 120.1230, hotScore: 720 },
  { id: 'fac-102', destinationId: 'dest-015', name: '浙大食堂', category: 'restaurant', lat: 30.2600, lng: 120.1220, hotScore: 540 },
  // 复旦大学 dest-016
  { id: 'fac-110', destinationId: 'dest-016', name: '光华楼', category: 'building', lat: 31.2990, lng: 121.5030, hotScore: 860 },
  { id: 'fac-111', destinationId: 'dest-016', name: '复旦图书馆', category: 'building', lat: 31.2980, lng: 121.5020, hotScore: 750 },
  { id: 'fac-112', destinationId: 'dest-016', name: '复旦食堂', category: 'restaurant', lat: 31.2975, lng: 121.5010, hotScore: 520 },
  // 中山大学 dest-017
  { id: 'fac-120', destinationId: 'dest-017', name: '怀士堂', category: 'building', lat: 23.0988, lng: 113.2925, hotScore: 810 },
  { id: 'fac-121', destinationId: 'dest-017', name: '中大图书馆', category: 'building', lat: 23.0975, lng: 113.2910, hotScore: 700 },
  { id: 'fac-122', destinationId: 'dest-017', name: '中大食堂', category: 'restaurant', lat: 23.0965, lng: 113.2900, hotScore: 490 },
  // 南京大学 dest-018
  { id: 'fac-130', destinationId: 'dest-018', name: '北大楼', category: 'building', lat: 32.0597, lng: 118.7790, hotScore: 850 },
  { id: 'fac-131', destinationId: 'dest-018', name: '南大图书馆', category: 'building', lat: 32.0580, lng: 118.7780, hotScore: 720 },
  { id: 'fac-132', destinationId: 'dest-018', name: '南大食堂', category: 'restaurant', lat: 32.0575, lng: 118.7775, hotScore: 480 },
  // 同济大学 dest-019
  { id: 'fac-140', destinationId: 'dest-019', name: '同济大礼堂', category: 'building', lat: 31.2865, lng: 121.4990, hotScore: 800 },
  { id: 'fac-141', destinationId: 'dest-019', name: '同济图书馆', category: 'building', lat: 31.2855, lng: 121.4980, hotScore: 690 },
  { id: 'fac-142', destinationId: 'dest-019', name: '同济食堂', category: 'restaurant', lat: 31.2850, lng: 121.4975, hotScore: 470 },
  // 四川大学 dest-020
  { id: 'fac-150', destinationId: 'dest-020', name: '川大明德楼', category: 'building', lat: 30.6315, lng: 104.0770, hotScore: 780 },
  { id: 'fac-151', destinationId: 'dest-020', name: '川大图书馆', category: 'building', lat: 30.6300, lng: 104.0760, hotScore: 710 },
  { id: 'fac-152', destinationId: 'dest-020', name: '川大食堂', category: 'restaurant', lat: 30.6295, lng: 104.0755, hotScore: 500 },
  // ===== 大门节点（id以gate-开头，作为特殊设施参与导航图） =====
  // 故宫 - 午门（南门）
  { id: 'gate-001', destinationId: 'dest-001', name: '午门（南门）', category: 'other' as FacilityCategory, lat: 39.9130, lng: 116.3970 },
  // 西湖 - 断桥入口
  { id: 'gate-002', destinationId: 'dest-002', name: '断桥入口', category: 'other' as FacilityCategory, lat: 30.2600, lng: 120.1558 },
  // 黄山 - 云谷寺入口
  { id: 'gate-003', destinationId: 'dest-003', name: '云谷寺入口', category: 'other' as FacilityCategory, lat: 30.1370, lng: 118.1750 },
  // 张家界 - 武陵源入口
  { id: 'gate-004', destinationId: 'dest-004', name: '武陵源入口', category: 'other' as FacilityCategory, lat: 29.3160, lng: 110.4320 },
  // 九寨沟 - 沟口入口
  { id: 'gate-009', destinationId: 'dest-005', name: '沟口入口', category: 'other' as FacilityCategory, lat: 33.1456, lng: 103.9150 },
  // 三亚亚龙湾 - 滨海入口
  { id: 'gate-010', destinationId: 'dest-006', name: '滨海入口', category: 'other' as FacilityCategory, lat: 18.2185, lng: 109.6680 },
  // 桂林漓江 - 竹江码头入口
  { id: 'gate-011', destinationId: 'dest-007', name: '竹江码头入口', category: 'other' as FacilityCategory, lat: 25.2765, lng: 110.3010 },
  // 峨眉山 - 报国寺入口
  { id: 'gate-012', destinationId: 'dest-008', name: '报国寺入口', category: 'other' as FacilityCategory, lat: 29.5103, lng: 103.3302 },
  // 武夷山 - 景区南入口
  { id: 'gate-013', destinationId: 'dest-009', name: '景区南入口', category: 'other' as FacilityCategory, lat: 27.7244, lng: 118.0325 },
  // 泰山 - 红门入口
  { id: 'gate-014', destinationId: 'dest-010', name: '红门入口', category: 'other' as FacilityCategory, lat: 36.2528, lng: 117.0989 },
  // 北京大学 - 东门
  { id: 'gate-005', destinationId: 'dest-011', name: '东门', category: 'other' as FacilityCategory, lat: 39.9910, lng: 116.3128 },
  // 清华大学 - 西门
  { id: 'gate-006', destinationId: 'dest-012', name: '西门', category: 'other' as FacilityCategory, lat: 40.0005, lng: 116.3200 },
  // 武汉大学 - 正门（东门）
  { id: 'gate-007', destinationId: 'dest-013', name: '正门（东门）', category: 'other' as FacilityCategory, lat: 30.5408, lng: 114.3668 },
  // 厦门大学 - 南门
  { id: 'gate-008', destinationId: 'dest-014', name: '南门', category: 'other' as FacilityCategory, lat: 24.4395, lng: 118.0985 },
  // 浙江大学 - 紫金港校区正门
  { id: 'gate-015', destinationId: 'dest-015', name: '紫金港正门', category: 'other' as FacilityCategory, lat: 30.2616, lng: 120.1225 },
  // 复旦大学 - 正门（邯郸路）
  { id: 'gate-016', destinationId: 'dest-016', name: '正门（邯郸路）', category: 'other' as FacilityCategory, lat: 31.2971, lng: 121.5009 },
  // 中山大学 - 南门
  { id: 'gate-017', destinationId: 'dest-017', name: '南门', category: 'other' as FacilityCategory, lat: 23.0968, lng: 113.2907 },
  // 南京大学 - 鼓楼校区正门
  { id: 'gate-018', destinationId: 'dest-018', name: '鼓楼正门', category: 'other' as FacilityCategory, lat: 32.0577, lng: 118.7770 },
  // 同济大学 - 四平路正门
  { id: 'gate-019', destinationId: 'dest-019', name: '四平路正门', category: 'other' as FacilityCategory, lat: 31.2847, lng: 121.4973 },
  // 四川大学 - 望江校区正门
  { id: 'gate-020', destinationId: 'dest-020', name: '望江正门', category: 'other' as FacilityCategory, lat: 30.6297, lng: 104.0753 },
];

// ===== 美食数据（15条）=====
export const FOODS: Food[] = [
  { id: 'food-001', destinationId: 'dest-001', name: '宫廷御膳套餐', cuisine: '北京菜', restaurant: '故宫餐厅', price: 158, rating: 4.3, hotScore: 620, facilityId: 'fac-003' },
  { id: 'food-002', destinationId: 'dest-001', name: '北京烤鸭', cuisine: '北京菜', restaurant: '午门食堂', price: 88, rating: 4.5, hotScore: 780 },
  { id: 'food-003', destinationId: 'dest-001', name: '故宫文创冰淇淋', cuisine: '甜点', restaurant: '宫内便利店', price: 30, rating: 4.7, hotScore: 850, facilityId: 'fac-007' },
  { id: 'food-004', destinationId: 'dest-002', name: '西湖醋鱼', cuisine: '浙江菜', restaurant: '楼外楼餐厅', price: 128, rating: 4.6, hotScore: 720, facilityId: 'fac-024' },
  { id: 'food-005', destinationId: 'dest-002', name: '龙井虾仁', cuisine: '浙江菜', restaurant: '楼外楼餐厅', price: 98, rating: 4.5, hotScore: 690, facilityId: 'fac-024' },
  { id: 'food-006', destinationId: 'dest-003', name: '黄山臭鳜鱼', cuisine: '徽菜', restaurant: '天海山庄餐厅', price: 78, rating: 4.4, hotScore: 580, facilityId: 'fac-033' },
  { id: 'food-007', destinationId: 'dest-011', name: '燕园红烧肉', cuisine: '家常菜', restaurant: '燕园食堂', price: 12, rating: 4.6, hotScore: 550, facilityId: 'fac-014' },
  { id: 'food-008', destinationId: 'dest-011', name: '北大校园卤面', cuisine: '面食', restaurant: '燕园食堂', price: 8, rating: 4.4, hotScore: 490, facilityId: 'fac-014' },
  { id: 'food-009', destinationId: 'dest-012', name: '清华紫荆园盖浇饭', cuisine: '家常菜', restaurant: '清华食堂（紫荆园）', price: 10, rating: 4.3, hotScore: 460, facilityId: 'fac-043' },
  { id: 'food-010', destinationId: 'dest-013', name: '武大热干面', cuisine: '湖北菜', restaurant: '樱园食堂', price: 6, rating: 4.7, hotScore: 720, facilityId: 'fac-054' },
  { id: 'food-011', destinationId: 'dest-013', name: '武大糊米酒', cuisine: '湖北菜', restaurant: '樱园食堂', price: 5, rating: 4.5, hotScore: 640, facilityId: 'fac-054' },
  { id: 'food-012', destinationId: 'dest-014', name: '厦大沙茶面', cuisine: '闽南菜', restaurant: '厦大食堂（学生第一餐厅）', price: 8, rating: 4.8, hotScore: 760, facilityId: 'fac-063' },
  { id: 'food-013', destinationId: 'dest-014', name: '海蛎煎', cuisine: '闽南菜', restaurant: '厦大食堂（学生第一餐厅）', price: 12, rating: 4.6, hotScore: 690, facilityId: 'fac-063' },
  { id: 'food-014', destinationId: 'dest-004', name: '土家族腊肉饭', cuisine: '湘菜', restaurant: '袁家界餐厅', price: 28, rating: 4.2, hotScore: 430, facilityId: 'fac-073' },
  { id: 'food-015', destinationId: 'dest-007', name: '桂林米粉', cuisine: '桂菜', restaurant: '漓江米粉馆', price: 15, rating: 4.7, hotScore: 810 },
];

// ===== 游览路线推荐 =====
export const TOUR_ROUTES: TourRoute[] = [
  {
    id: 'route-001', destinationId: 'dest-001', type: 'season', name: '春日故宫赏花路线',
    description: '感受皇家园林春日花海，御花园丁香最美',
    stops: ['fac-001', 'fac-002', 'fac-003'],
    estimatedTime: 180, season: '春', hotScore: 820
  },
  {
    id: 'route-002', destinationId: 'dest-001', type: 'popular', name: '故宫精华打卡路线',
    description: '最受游客欢迎的故宫经典路线',
    stops: ['fac-001', 'fac-002', 'fac-005', 'fac-004'],
    estimatedTime: 150, hotScore: 950
  },
  {
    id: 'route-003', destinationId: 'dest-011', type: 'popular', name: '燕园经典游览路线',
    description: '北大最受欢迎的游览路线，含未名湖、博雅塔',
    stops: ['fac-012', 'fac-016', 'fac-011', 'fac-013'],
    estimatedTime: 120, hotScore: 880
  },
  {
    id: 'route-004', destinationId: 'dest-013', type: 'season', name: '樱花季武大赏花路线',
    description: '三月樱花盛开，武大最美的赏花路线',
    stops: ['fac-051', 'fac-053', 'fac-052'],
    estimatedTime: 90, season: '春', hotScore: 960
  },
];

// ===== 道路网络数据 =====
// 每条道路连接两个设施/大门节点，distance 为实际步行距离
export const ROADS: Road[] = [
  // ===== 故宫 dest-001 =====
  { id: 'road-001', destinationId: 'dest-001', name: '午门—太和殿广场', fromFacilityId: 'gate-001', toFacilityId: 'fac-001', distance: 560, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-002', destinationId: 'dest-001', name: '太和殿—御花园', fromFacilityId: 'fac-001', toFacilityId: 'fac-002', distance: 480, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-003', destinationId: 'dest-001', name: '太和殿—故宫餐厅', fromFacilityId: 'fac-001', toFacilityId: 'fac-003', distance: 280, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-004', destinationId: 'dest-001', name: '太和殿—便利店', fromFacilityId: 'fac-001', toFacilityId: 'fac-005', distance: 150, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-005', destinationId: 'dest-001', name: '太和殿—文创店', fromFacilityId: 'fac-001', toFacilityId: 'fac-007', distance: 130, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-006', destinationId: 'dest-001', name: '太和殿—急救站', fromFacilityId: 'fac-001', toFacilityId: 'fac-008', distance: 310, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-007', destinationId: 'dest-001', name: '午门—东华门卫生间', fromFacilityId: 'gate-001', toFacilityId: 'fac-004', distance: 200, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-008', destinationId: 'dest-001', name: '御花园—神武门停车场', fromFacilityId: 'fac-002', toFacilityId: 'fac-006', distance: 350, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-009', destinationId: 'dest-001', name: '文创店—急救站', fromFacilityId: 'fac-007', toFacilityId: 'fac-008', distance: 220, transportTypes: ['walk'], isBidirectional: true },

  // ===== 西湖 dest-002 =====
  { id: 'road-011', destinationId: 'dest-002', name: '断桥入口—断桥残雪', fromFacilityId: 'gate-002', toFacilityId: 'fac-021', distance: 120, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-012', destinationId: 'dest-002', name: '断桥残雪—楼外楼餐厅', fromFacilityId: 'fac-021', toFacilityId: 'fac-024', distance: 380, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-013', destinationId: 'dest-002', name: '楼外楼—游客中心', fromFacilityId: 'fac-024', toFacilityId: 'fac-025', distance: 420, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-014', destinationId: 'dest-002', name: '游客中心—苏堤春晓', fromFacilityId: 'fac-025', toFacilityId: 'fac-023', distance: 650, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-015', destinationId: 'dest-002', name: '游客中心—雷峰塔', fromFacilityId: 'fac-025', toFacilityId: 'fac-022', distance: 820, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-016', destinationId: 'dest-002', name: '断桥残雪—卫生间', fromFacilityId: 'fac-021', toFacilityId: 'fac-026', distance: 100, transportTypes: ['walk'], isBidirectional: true },

  // ===== 黄山 dest-003 =====
  { id: 'road-021', destinationId: 'dest-003', name: '云谷寺—迎客松', fromFacilityId: 'gate-003', toFacilityId: 'fac-031', distance: 1800, transportTypes: ['walk', 'shuttle'], isBidirectional: true },
  { id: 'road-022', destinationId: 'dest-003', name: '迎客松—光明顶', fromFacilityId: 'fac-031', toFacilityId: 'fac-032', distance: 2200, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-023', destinationId: 'dest-003', name: '光明顶—天海山庄餐厅', fromFacilityId: 'fac-032', toFacilityId: 'fac-033', distance: 150, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-024', destinationId: 'dest-003', name: '迎客松—北海宾馆小卖部', fromFacilityId: 'fac-031', toFacilityId: 'fac-034', distance: 350, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-025', destinationId: 'dest-003', name: '天海山庄—急救站', fromFacilityId: 'fac-033', toFacilityId: 'fac-035', distance: 100, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-026', destinationId: 'dest-003', name: '天海山庄—卫生间', fromFacilityId: 'fac-033', toFacilityId: 'fac-036', distance: 120, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-027', destinationId: 'dest-003', name: '北海宾馆—卫生间', fromFacilityId: 'fac-034', toFacilityId: 'fac-036', distance: 800, transportTypes: ['walk'], isBidirectional: true },

  // ===== 张家界 dest-004 =====
  { id: 'road-031', destinationId: 'dest-004', name: '武陵源入口—金鞭溪', fromFacilityId: 'gate-004', toFacilityId: 'fac-072', distance: 350, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-032', destinationId: 'dest-004', name: '武陵源入口—超市', fromFacilityId: 'gate-004', toFacilityId: 'fac-075', distance: 80, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-033', destinationId: 'dest-004', name: '武陵源入口—卫生间', fromFacilityId: 'gate-004', toFacilityId: 'fac-074', distance: 100, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-034', destinationId: 'dest-004', name: '金鞭溪—袁家界餐厅', fromFacilityId: 'fac-072', toFacilityId: 'fac-073', distance: 2800, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-035', destinationId: 'dest-004', name: '袁家界餐厅—天子山', fromFacilityId: 'fac-073', toFacilityId: 'fac-071', distance: 1600, transportTypes: ['walk', 'shuttle'], isBidirectional: true },

  // ===== 北京大学 dest-011 =====
  { id: 'road-041', destinationId: 'dest-011', name: '东门—百年讲堂', fromFacilityId: 'gate-005', toFacilityId: 'fac-013', distance: 150, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-042', destinationId: 'dest-011', name: '百年讲堂—燕园食堂', fromFacilityId: 'fac-013', toFacilityId: 'fac-014', distance: 120, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-043', destinationId: 'dest-011', name: '百年讲堂—图书馆', fromFacilityId: 'fac-013', toFacilityId: 'fac-011', distance: 250, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-044', destinationId: 'dest-011', name: '百年讲堂—超市', fromFacilityId: 'fac-013', toFacilityId: 'fac-017', distance: 100, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-045', destinationId: 'dest-011', name: '图书馆—未名湖', fromFacilityId: 'fac-011', toFacilityId: 'fac-012', distance: 200, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-046', destinationId: 'dest-011', name: '未名湖—博雅塔', fromFacilityId: 'fac-012', toFacilityId: 'fac-016', distance: 300, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-047', destinationId: 'dest-011', name: '图书馆—博雅塔', fromFacilityId: 'fac-011', toFacilityId: 'fac-016', distance: 450, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-048', destinationId: 'dest-011', name: '百年讲堂—校医院', fromFacilityId: 'fac-013', toFacilityId: 'fac-015', distance: 280, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-049', destinationId: 'dest-011', name: '东门—停车场', fromFacilityId: 'gate-005', toFacilityId: 'fac-018', distance: 50, transportTypes: ['walk'], isBidirectional: true },

  // ===== 清华大学 dest-012 =====
  { id: 'road-051', destinationId: 'dest-012', name: '西门—清华大礼堂', fromFacilityId: 'gate-006', toFacilityId: 'fac-041', distance: 200, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-052', destinationId: 'dest-012', name: '大礼堂—清华图书馆', fromFacilityId: 'fac-041', toFacilityId: 'fac-046', distance: 100, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-053', destinationId: 'dest-012', name: '大礼堂—荷花池', fromFacilityId: 'fac-041', toFacilityId: 'fac-042', distance: 150, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-054', destinationId: 'dest-012', name: '大礼堂—食堂', fromFacilityId: 'fac-041', toFacilityId: 'fac-043', distance: 120, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-055', destinationId: 'dest-012', name: '大礼堂—超市', fromFacilityId: 'fac-041', toFacilityId: 'fac-044', distance: 80, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-056', destinationId: 'dest-012', name: '荷花池—校医院', fromFacilityId: 'fac-042', toFacilityId: 'fac-045', distance: 200, transportTypes: ['walk'], isBidirectional: true },

  // ===== 武汉大学 dest-013 =====
  { id: 'road-061', destinationId: 'dest-013', name: '正门—樱花大道', fromFacilityId: 'gate-007', toFacilityId: 'fac-051', distance: 80, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-062', destinationId: 'dest-013', name: '樱花大道—樱顶广场', fromFacilityId: 'fac-051', toFacilityId: 'fac-053', distance: 200, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-063', destinationId: 'dest-013', name: '樱顶广场—老图书馆', fromFacilityId: 'fac-053', toFacilityId: 'fac-052', distance: 100, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-064', destinationId: 'dest-013', name: '樱花大道—樱园食堂', fromFacilityId: 'fac-051', toFacilityId: 'fac-054', distance: 150, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-065', destinationId: 'dest-013', name: '正门—校医院', fromFacilityId: 'gate-007', toFacilityId: 'fac-055', distance: 300, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-066', destinationId: 'dest-013', name: '正门—超市', fromFacilityId: 'gate-007', toFacilityId: 'fac-056', distance: 250, transportTypes: ['walk'], isBidirectional: true },

  // ===== 厦门大学 dest-014 =====
  { id: 'road-071', destinationId: 'dest-014', name: '南门—芙蓉湖', fromFacilityId: 'gate-008', toFacilityId: 'fac-061', distance: 300, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-072', destinationId: 'dest-014', name: '芙蓉湖—群贤楼群', fromFacilityId: 'fac-061', toFacilityId: 'fac-062', distance: 200, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-073', destinationId: 'dest-014', name: '芙蓉湖—食堂', fromFacilityId: 'fac-061', toFacilityId: 'fac-063', distance: 250, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-074', destinationId: 'dest-014', name: '南门—超市', fromFacilityId: 'gate-008', toFacilityId: 'fac-065', distance: 200, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-075', destinationId: 'dest-014', name: '芙蓉湖—白城沙滩', fromFacilityId: 'fac-061', toFacilityId: 'fac-064', distance: 550, transportTypes: ['walk', 'bicycle'], isBidirectional: true },

  // ===== 九寨沟 dest-005 =====
  { id: 'road-081', destinationId: 'dest-005', name: '沟口入口—五花海', fromFacilityId: 'gate-009', toFacilityId: 'fac-081', distance: 1200, transportTypes: ['walk', 'shuttle'], isBidirectional: true },
  { id: 'road-082', destinationId: 'dest-005', name: '五花海—诺日朗瀑布', fromFacilityId: 'fac-081', toFacilityId: 'fac-082', distance: 600, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-083', destinationId: 'dest-005', name: '沟口入口—餐厅', fromFacilityId: 'gate-009', toFacilityId: 'fac-083', distance: 200, transportTypes: ['walk'], isBidirectional: true },

  // ===== 三亚亚龙湾 dest-006 =====
  { id: 'road-084', destinationId: 'dest-006', name: '滨海入口—海滩', fromFacilityId: 'gate-010', toFacilityId: 'fac-084', distance: 350, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-085', destinationId: 'dest-006', name: '海滩—酒店群', fromFacilityId: 'fac-084', toFacilityId: 'fac-085', distance: 300, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-086', destinationId: 'dest-006', name: '滨海入口—海鲜广场', fromFacilityId: 'gate-010', toFacilityId: 'fac-086', distance: 250, transportTypes: ['walk'], isBidirectional: true },

  // ===== 桂林漓江 dest-007 =====
  { id: 'road-087', destinationId: 'dest-007', name: '竹江码头—观景台', fromFacilityId: 'gate-011', toFacilityId: 'fac-087', distance: 800, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-088', destinationId: 'dest-007', name: '竹江码头—米粉馆', fromFacilityId: 'gate-011', toFacilityId: 'fac-088', distance: 400, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-089', destinationId: 'dest-007', name: '米粉馆—游客中心', fromFacilityId: 'fac-088', toFacilityId: 'fac-089', distance: 150, transportTypes: ['walk'], isBidirectional: true },

  // ===== 峨眉山 dest-008 =====
  { id: 'road-090', destinationId: 'dest-008', name: '报国寺入口—报国寺', fromFacilityId: 'gate-012', toFacilityId: 'fac-091', distance: 200, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-091', destinationId: 'dest-008', name: '报国寺—金顶', fromFacilityId: 'fac-091', toFacilityId: 'fac-090', distance: 8000, transportTypes: ['walk', 'shuttle'], isBidirectional: true },
  { id: 'road-092', destinationId: 'dest-008', name: '报国寺入口—餐厅', fromFacilityId: 'gate-012', toFacilityId: 'fac-092', distance: 300, transportTypes: ['walk'], isBidirectional: true },

  // ===== 武夷山 dest-009 =====
  { id: 'road-093', destinationId: 'dest-009', name: '南入口—天游峰', fromFacilityId: 'gate-013', toFacilityId: 'fac-093', distance: 1500, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-094', destinationId: 'dest-009', name: '南入口—竹筏码头', fromFacilityId: 'gate-013', toFacilityId: 'fac-094', distance: 800, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-095', destinationId: 'dest-009', name: '竹筏码头—茶馆', fromFacilityId: 'fac-094', toFacilityId: 'fac-095', distance: 200, transportTypes: ['walk'], isBidirectional: true },

  // ===== 泰山 dest-010 =====
  { id: 'road-096', destinationId: 'dest-010', name: '红门入口—南天门', fromFacilityId: 'gate-014', toFacilityId: 'fac-097', distance: 6000, transportTypes: ['walk', 'shuttle'], isBidirectional: true },
  { id: 'road-097', destinationId: 'dest-010', name: '南天门—玉皇顶', fromFacilityId: 'fac-097', toFacilityId: 'fac-096', distance: 800, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-098', destinationId: 'dest-010', name: '红门入口—餐厅', fromFacilityId: 'gate-014', toFacilityId: 'fac-098', distance: 250, transportTypes: ['walk'], isBidirectional: true },

  // ===== 浙江大学 dest-015 =====
  { id: 'road-100', destinationId: 'dest-015', name: '紫金港正门—启真湖', fromFacilityId: 'gate-015', toFacilityId: 'fac-100', distance: 350, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-101', destinationId: 'dest-015', name: '启真湖—图书馆', fromFacilityId: 'fac-100', toFacilityId: 'fac-101', distance: 250, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-102', destinationId: 'dest-015', name: '紫金港正门—食堂', fromFacilityId: 'gate-015', toFacilityId: 'fac-102', distance: 200, transportTypes: ['walk'], isBidirectional: true },

  // ===== 复旦大学 dest-016 =====
  { id: 'road-110', destinationId: 'dest-016', name: '正门—光华楼', fromFacilityId: 'gate-016', toFacilityId: 'fac-110', distance: 300, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-111', destinationId: 'dest-016', name: '光华楼—图书馆', fromFacilityId: 'fac-110', toFacilityId: 'fac-111', distance: 200, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-112', destinationId: 'dest-016', name: '正门—食堂', fromFacilityId: 'gate-016', toFacilityId: 'fac-112', distance: 180, transportTypes: ['walk'], isBidirectional: true },

  // ===== 中山大学 dest-017 =====
  { id: 'road-120', destinationId: 'dest-017', name: '南门—怀士堂', fromFacilityId: 'gate-017', toFacilityId: 'fac-120', distance: 350, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-121', destinationId: 'dest-017', name: '怀士堂—图书馆', fromFacilityId: 'fac-120', toFacilityId: 'fac-121', distance: 250, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-122', destinationId: 'dest-017', name: '南门—食堂', fromFacilityId: 'gate-017', toFacilityId: 'fac-122', distance: 200, transportTypes: ['walk'], isBidirectional: true },

  // ===== 南京大学 dest-018 =====
  { id: 'road-130', destinationId: 'dest-018', name: '鼓楼正门—北大楼', fromFacilityId: 'gate-018', toFacilityId: 'fac-130', distance: 200, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-131', destinationId: 'dest-018', name: '北大楼—图书馆', fromFacilityId: 'fac-130', toFacilityId: 'fac-131', distance: 250, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-132', destinationId: 'dest-018', name: '鼓楼正门—食堂', fromFacilityId: 'gate-018', toFacilityId: 'fac-132', distance: 150, transportTypes: ['walk'], isBidirectional: true },

  // ===== 同济大学 dest-019 =====
  { id: 'road-140', destinationId: 'dest-019', name: '四平路正门—大礼堂', fromFacilityId: 'gate-019', toFacilityId: 'fac-140', distance: 250, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-141', destinationId: 'dest-019', name: '大礼堂—图书馆', fromFacilityId: 'fac-140', toFacilityId: 'fac-141', distance: 200, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-142', destinationId: 'dest-019', name: '四平路正门—食堂', fromFacilityId: 'gate-019', toFacilityId: 'fac-142', distance: 180, transportTypes: ['walk'], isBidirectional: true },

  // ===== 四川大学 dest-020 =====
  { id: 'road-150', destinationId: 'dest-020', name: '望江正门—明德楼', fromFacilityId: 'gate-020', toFacilityId: 'fac-150', distance: 300, transportTypes: ['walk', 'bicycle'], isBidirectional: true },
  { id: 'road-151', destinationId: 'dest-020', name: '明德楼—图书馆', fromFacilityId: 'fac-150', toFacilityId: 'fac-151', distance: 200, transportTypes: ['walk'], isBidirectional: true },
  { id: 'road-152', destinationId: 'dest-020', name: '望江正门—食堂', fromFacilityId: 'gate-020', toFacilityId: 'fac-152', distance: 180, transportTypes: ['walk'], isBidirectional: true },
];

// ===== 大门节点数据 =====
export const GATES: GateNode[] = [
  { id: 'gate-001', destinationId: 'dest-001', name: '午门（南门）', lat: 39.9130, lng: 116.3970, isOpen: true },
  { id: 'gate-002', destinationId: 'dest-002', name: '断桥入口', lat: 30.2600, lng: 120.1558, isOpen: true },
  { id: 'gate-003', destinationId: 'dest-003', name: '云谷寺入口', lat: 30.1370, lng: 118.1750, isOpen: true },
  { id: 'gate-004', destinationId: 'dest-004', name: '武陵源入口', lat: 29.3160, lng: 110.4320, isOpen: true },
  { id: 'gate-009', destinationId: 'dest-005', name: '沟口入口', lat: 33.1456, lng: 103.9150, isOpen: true },
  { id: 'gate-010', destinationId: 'dest-006', name: '滨海入口', lat: 18.2185, lng: 109.6680, isOpen: true },
  { id: 'gate-011', destinationId: 'dest-007', name: '竹江码头入口', lat: 25.2765, lng: 110.3010, isOpen: true },
  { id: 'gate-012', destinationId: 'dest-008', name: '报国寺入口', lat: 29.5103, lng: 103.3302, isOpen: true },
  { id: 'gate-013', destinationId: 'dest-009', name: '景区南入口', lat: 27.7244, lng: 118.0325, isOpen: true },
  { id: 'gate-014', destinationId: 'dest-010', name: '红门入口', lat: 36.2528, lng: 117.0989, isOpen: true },
  { id: 'gate-005', destinationId: 'dest-011', name: '东门', lat: 39.9910, lng: 116.3128, isOpen: true },
  { id: 'gate-006', destinationId: 'dest-012', name: '西门', lat: 40.0005, lng: 116.3200, isOpen: true },
  { id: 'gate-007', destinationId: 'dest-013', name: '正门（东门）', lat: 30.5408, lng: 114.3668, isOpen: true },
  { id: 'gate-008', destinationId: 'dest-014', name: '南门', lat: 24.4395, lng: 118.0985, isOpen: true },
  { id: 'gate-015', destinationId: 'dest-015', name: '紫金港正门', lat: 30.2616, lng: 120.1225, isOpen: true },
  { id: 'gate-016', destinationId: 'dest-016', name: '正门（邯郸路）', lat: 31.2971, lng: 121.5009, isOpen: true },
  { id: 'gate-017', destinationId: 'dest-017', name: '南门', lat: 23.0968, lng: 113.2907, isOpen: true },
  { id: 'gate-018', destinationId: 'dest-018', name: '鼓楼正门', lat: 32.0577, lng: 118.7770, isOpen: true },
  { id: 'gate-019', destinationId: 'dest-019', name: '四平路正门', lat: 31.2847, lng: 121.4973, isOpen: true },
  { id: 'gate-020', destinationId: 'dest-020', name: '望江正门', lat: 30.6297, lng: 104.0753, isOpen: true },
];

// ===== 旅游日记数据（8条）=====
export const DIARIES: TravelDiary[] = [
  {
    id: 'diary-001', authorId: 'user-001', authorName: '旅行者小李',
    title: '故宫一日游攻略 | 最全打卡指南',
    content: '今天终于去了故宫！人虽多但真的太壮观了。建议大家早上8点前入园，避开人流高峰。太和殿广场超级大，站在这里你能感受到皇家气势。御花园里的牡丹开得正好，春天来真是赚到了！文创店一定要去，冰淇淋超好吃，买了好多小东西送人。全程大概需要4~5小时，建议带上充电宝和水，里面补给比较贵。',
    destinationId: 'dest-001', destinationName: '故宫博物院',
    media: [
      { type: 'image', url: 'https://plus.unsplash.com/premium_photo-1672847740797-265f1e41eb39?w=600' },
      { type: 'image', url: 'https://images.unsplash.com/photo-1590559899731-a382839e5549?w=600' }
    ],
    tags: [
      { type: 'location', value: '故宫' }, { type: 'cost', value: '60元' },
      { type: 'weather', value: '晴' }, { type: 'highlight', value: '文创冰淇淋' }
    ],
    hotScore: 2450, rating: 4.5, ratingCount: 234, viewCount: 2450, voteCount: 128,
    createdAt: '2026-03-20T10:00:00Z', updatedAt: '2026-03-20T10:00:00Z', isAIGenerated: false
  },
  {
    id: 'diary-002', authorId: 'user-002', authorName: '摄影爱好者王芳',
    title: '西湖断桥残雪 | 绝美冬日打卡',
    content: '冬天的西湖别有一番韵味，断桥上的雪景真的太美了。建议清晨6点来，人少景美，光线最好。楼外楼的西湖醋鱼是必吃的，味道非常正宗。苏堤两边的柳树在雪中摇曳，很有意境。雷峰夕照也值得等一下，夕阳洒在塔上真的超美！',
    destinationId: 'dest-002', destinationName: '西湖风景名胜区',
    media: [
      { type: 'image', url: 'https://images.unsplash.com/photo-1599707367812-042bfd7e5793?w=600' },
      { type: 'image', url: 'https://plus.unsplash.com/premium_photo-1661964402899-51b4e2e6db65?w=600' }
    ],
    tags: [
      { type: 'location', value: '西湖' }, { type: 'weather', value: '雪后晴' },
      { type: 'highlight', value: '西湖醋鱼' }
    ],
    hotScore: 1820, rating: 4.8, ratingCount: 189, viewCount: 1820, voteCount: 96,
    createdAt: '2026-03-18T09:00:00Z', updatedAt: '2026-03-18T09:00:00Z', isAIGenerated: false
  },
  {
    id: 'diary-003', authorId: 'user-003', authorName: '大学游记达人',
    title: '武大樱花烂漫 | 全校拍照攻略',
    content: '三月武大的樱花真的太美了！樱花大道上粉色花海铺满整条路，摄影绝佳。建议工作日来人少一些，周末人太多了简直水泄不通。樱顶广场的角度最好出片，对面就是珞珈山，背景非常漂亮。热干面一定要在樱园食堂吃，正宗又便宜。',
    destinationId: 'dest-013', destinationName: '武汉大学',
    media: [
      { type: 'image', url: 'https://images.unsplash.com/photo-1522383225653-ed111181a951?w=600' },
      { type: 'image', url: 'https://images.unsplash.com/photo-1462275646964-a0e3c11f18a6?w=600' }
    ],
    tags: [
      { type: 'location', value: '武汉大学' }, { type: 'weather', value: '晴转多云' },
      { type: 'highlight', value: '樱花大道' }, { type: 'cost', value: '免费' }
    ],
    hotScore: 3100, rating: 4.9, ratingCount: 312, viewCount: 3100, voteCount: 215,
    createdAt: '2026-03-15T08:00:00Z', updatedAt: '2026-03-15T08:00:00Z', isAIGenerated: false
  },
  {
    id: 'diary-004', authorId: 'user-004', authorName: '爬山爱好者张伟',
    title: '黄山三日游 | 迎客松+云海全攻略',
    content: '终于完成了黄山三日游！第一天爬上山，在光明顶看日落，震撼无比。第二天清晨5点起来看日出，云海翻滚，迎客松在晨光中格外挺拔。建议住在山上的宾馆，贵但是值得。臭鳜鱼是徽菜必吃，在天海山庄吃的，味道超级好。温馨提示：山上卫生间不多，要提前规划！',
    destinationId: 'dest-003', destinationName: '黄山风景区',
    media: [
      { type: 'image', url: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600' },
      { type: 'image', url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=600' }
    ],
    tags: [
      { type: 'location', value: '黄山' }, { type: 'cost', value: '190元门票' },
      { type: 'weather', value: '晴有云' }, { type: 'complaint', value: '卫生间不足' },
      { type: 'highlight', value: '迎客松日出' }
    ],
    hotScore: 1650, rating: 4.7, ratingCount: 178, viewCount: 1650, voteCount: 87,
    createdAt: '2026-03-10T07:00:00Z', updatedAt: '2026-03-10T07:00:00Z', isAIGenerated: false
  },
  {
    id: 'diary-005', authorId: 'user-005', authorName: '美食博主陈小雨',
    title: '厦大沙茶面 | 学生食堂隐藏美食探索',
    content: '厦大的沙茶面真的绝了！食堂环境好，价格还超便宜。芙蓉湖边散步超级惬意，傍晚的夕阳倒映在湖面上美极了。白城沙滩就在学校门口，可以顺便玩沙看海！群贤楼群的建筑风格很有特色，南洋风格和闽南特色的融合。厦大绝对是中国最美大学之一，强烈推荐！',
    destinationId: 'dest-014', destinationName: '厦门大学',
    media: [
      { type: 'image', url: 'https://images.unsplash.com/photo-1569587112025-0d460e81a126?w=600' },
      { type: 'image', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600' }
    ],
    tags: [
      { type: 'location', value: '厦门大学' }, { type: 'cost', value: '8元沙茶面' },
      { type: 'weather', value: '阳光明媚' }, { type: 'highlight', value: '白城沙滩' }
    ],
    hotScore: 1380, rating: 4.8, ratingCount: 142, viewCount: 1380, voteCount: 73,
    createdAt: '2026-03-08T11:00:00Z', updatedAt: '2026-03-08T11:00:00Z', isAIGenerated: false
  },
  {
    id: 'diary-006', authorId: 'user-006', authorName: '背包客刘洋',
    title: '张家界阿凡达悬浮山 | 徒步全纪录',
    content: '终于来到了阿凡达取景地！天子山上的石柱群真的太震撼了，感觉自己置身潘多拉星球。金鞭溪徒步约5公里，溪水清澈，空气超好。土家腊肉饭填饱了肚子，很有地方特色。建议带雨衣，山里天气变化快。坐缆车上去体力消耗小很多，强烈推荐！',
    destinationId: 'dest-004', destinationName: '张家界国家森林公园',
    media: [
      { type: 'image', url: 'https://images.unsplash.com/photo-1536048810607-3dc7f86981cb?w=600' },
      { type: 'image', url: 'https://images.unsplash.com/photo-1548919973-5cef593c3a98?w=600' }
    ],
    tags: [
      { type: 'location', value: '张家界' }, { type: 'cost', value: '225元门票' },
      { type: 'weather', value: '多云' }, { type: 'highlight', value: '天子山石柱' }
    ],
    hotScore: 1220, rating: 4.6, ratingCount: 126, viewCount: 1220, voteCount: 64,
    createdAt: '2026-03-05T06:30:00Z', updatedAt: '2026-03-05T06:30:00Z', isAIGenerated: false
  },
  {
    id: 'diary-007', authorId: 'user-007', authorName: '学霸游记',
    title: '清华北大两日游 | 精华路线分享',
    content: '北京大学：未名湖+博雅塔的组合太出片了，建议傍晚来拍，金光打在水面上超美。图书馆宏伟大气，百年讲堂里有历史沉淀感。清华大学：大礼堂是经典拍照地，荷花池在夏天一定很美。两个学校步行距离不远，一天可以逛完两个！记得带有效证件入校，部分区域需要提前预约。',
    destinationId: 'dest-011', destinationName: '北京大学',
    media: [
      { type: 'image', url: 'https://images.unsplash.com/photo-1567521464027-f127ff144326?w=600' },
      { type: 'image', url: 'https://plus.unsplash.com/premium_photo-1664164629099-544625bef87b?w=600' }
    ],
    tags: [
      { type: 'location', value: '北京大学' }, { type: 'location', value: '清华大学' },
      { type: 'cost', value: '免费' }, { type: 'highlight', value: '未名湖博雅塔' }
    ],
    hotScore: 2780, rating: 4.9, ratingCount: 289, viewCount: 2780, voteCount: 156,
    createdAt: '2026-03-01T09:00:00Z', updatedAt: '2026-03-01T09:00:00Z', isAIGenerated: false
  },
  {
    id: 'diary-008', authorId: 'user-008', authorName: 'AI旅行小助手',
    title: '桂林漓江竹筏漂流 | AI生成游记',
    content: '漓江两岸的喀斯特山峰如诗如画，坐着竹筏漂流其上，感受"桂林山水甲天下"的无尽美好。沿途可见象鼻山、九马画山等奇特地貌。桂林米粉是必吃的地道美食，一碗下肚满足感十足。最佳游览季节是4月到10月，雨水滋润后山水更加秀美。',
    destinationId: 'dest-007', destinationName: '桂林漓江风景区',
    media: [
      { type: 'image', url: 'https://images.unsplash.com/photo-1537531693375-3aff48ae1636?w=600' },
      { type: 'image', url: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=600' }
    ],
    tags: [
      { type: 'location', value: '桂林' }, { type: 'cost', value: '210元竹筏' },
      { type: 'weather', value: '阴转晴' }, { type: 'highlight', value: '喀斯特山峰' }
    ],
    hotScore: 980, rating: 4.5, ratingCount: 98, viewCount: 980, voteCount: 42,
    createdAt: '2026-02-28T12:00:00Z', updatedAt: '2026-02-28T12:00:00Z', isAIGenerated: true
  },
];

// ===== 评论初始数据 =====
export const INITIAL_COMMENTS: DiaryComment[] = [
  // diary-001 故宫
  { id: 'comment-001', diaryId: 'diary-001', authorId: 'user-005', authorName: '美食博主陈小雨', content: '故宫的文创冰淇淋真的超好吃！去年去的时候也买了，排队排了好久但值得 😋', createdAt: '2026-03-20T14:00:00Z', likeCount: 23 },
  { id: 'comment-002', diaryId: 'diary-001', authorId: 'user-007', authorName: '学霸游记', content: '补充一下，故宫现在可以网上预约，不用现场排队买票了，很方便', createdAt: '2026-03-20T16:30:00Z', likeCount: 15 },
  { id: 'comment-003', diaryId: 'diary-001', authorId: 'user-006', authorName: '背包客刘洋', content: '充电宝真的很重要！我上次去手机就没电了，好多照片没拍到', createdAt: '2026-03-21T09:00:00Z', likeCount: 8 },
  { id: 'comment-004', diaryId: 'diary-001', authorId: 'user-002', authorName: '摄影爱好者王芳', content: '推荐下午3点左右在太和门拍，光线特别好看！', createdAt: '2026-03-21T15:00:00Z', likeCount: 31, replyToId: 'comment-001', replyToName: '美食博主陈小雨' },
  // diary-002 西湖
  { id: 'comment-005', diaryId: 'diary-002', authorId: 'user-001', authorName: '旅行者小李', content: '西湖的雪景真的绝了！可惜我去的时候没下雪，下次冬天再去一次', createdAt: '2026-03-18T14:00:00Z', likeCount: 19 },
  { id: 'comment-006', diaryId: 'diary-002', authorId: 'user-003', authorName: '大学游记达人', content: '楼外楼的西湖醋鱼确实是必吃的！不过建议提前去，饭点排队很久', createdAt: '2026-03-19T10:00:00Z', likeCount: 12 },
  // diary-003 武大樱花
  { id: 'comment-007', diaryId: 'diary-003', authorId: 'user-005', authorName: '美食博主陈小雨', content: '武大樱花真的太美了！每年三月必去打卡，今年打算工作日去', createdAt: '2026-03-15T12:00:00Z', likeCount: 45 },
  { id: 'comment-008', diaryId: 'diary-003', authorId: 'user-001', authorName: '旅行者小李', content: '樱园食堂的热干面是真的好吃又便宜，才4块钱一碗', createdAt: '2026-03-15T15:30:00Z', likeCount: 38 },
  { id: 'comment-009', diaryId: 'diary-003', authorId: 'user-008', authorName: 'AI旅行小助手', content: '温馨提示：樱花季期间武大会限流，需要提前在公众号预约入校哦', createdAt: '2026-03-16T08:00:00Z', likeCount: 67 },
  { id: 'comment-010', diaryId: 'diary-003', authorId: 'user-007', authorName: '学霸游记', content: '樱顶广场确实出片率最高，建议带长焦镜头', createdAt: '2026-03-16T11:00:00Z', likeCount: 22, replyToId: 'comment-007', replyToName: '美食博主陈小雨' },
  // diary-004 黄山
  { id: 'comment-011', diaryId: 'diary-004', authorId: 'user-002', authorName: '摄影爱好者王芳', content: '黄山日出真的太震撼了！不过5点起床真的需要毅力哈哈', createdAt: '2026-03-11T08:00:00Z', likeCount: 16 },
  { id: 'comment-012', diaryId: 'diary-004', authorId: 'user-006', authorName: '背包客刘洋', content: '臭鳜鱼确实是徽菜的灵魂！推荐问鼎楼的，味道更正宗', createdAt: '2026-03-11T14:00:00Z', likeCount: 9 },
  // diary-005 厦大
  { id: 'comment-013', diaryId: 'diary-005', authorId: 'user-003', authorName: '大学游记达人', content: '厦大真的太美了！芙蓉湖的夕阳是我见过最美的校园风景', createdAt: '2026-03-09T10:00:00Z', likeCount: 28 },
  { id: 'comment-014', diaryId: 'diary-005', authorId: 'user-004', authorName: '爬山爱好者张伟', content: '白城沙滩夏天去最好，可以游泳！不过注意防晒', createdAt: '2026-03-09T16:00:00Z', likeCount: 11 },
  // diary-006 张家界
  { id: 'comment-015', diaryId: 'diary-006', authorId: 'user-001', authorName: '旅行者小李', content: '金鞭溪徒步确实很舒服，空气特别清新', createdAt: '2026-03-06T09:00:00Z', likeCount: 14 },
  // diary-007 清华北大
  { id: 'comment-016', diaryId: 'diary-007', authorId: 'user-003', authorName: '大学游记达人', content: '两校联游的路线规划得很好！未名湖的秋天也很美', createdAt: '2026-03-02T10:00:00Z', likeCount: 21 },
  { id: 'comment-017', diaryId: 'diary-007', authorId: 'user-005', authorName: '美食博主陈小雨', content: '清华的食堂对外开放吗？听说食堂的饭菜很好吃', createdAt: '2026-03-02T14:00:00Z', likeCount: 8 },
  { id: 'comment-018', diaryId: 'diary-007', authorId: 'user-007', authorName: '学霸游记', content: '现在清华部分食堂可以用临时卡就餐，不过建议提前问好哪些食堂可以进', createdAt: '2026-03-03T08:00:00Z', likeCount: 15, replyToId: 'comment-017', replyToName: '美食博主陈小雨' },
];

// ===== 侧窗消息初始数据 =====
export const INITIAL_MESSAGES: SidePanelMessage[] = [
  {
    id: 'msg-001', type: 'clickable', title: '欢迎使用 Tracel！',
    content: '点击查看为你推荐的热门目的地',
    targetRoute: '/', createdAt: new Date().toISOString(),
    thumbsUp: 0, thumbsDown: 0, userVote: null, isRead: false, recommendScore: 0.9
  }
];
