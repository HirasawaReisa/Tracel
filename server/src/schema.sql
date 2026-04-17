-- ============================================================
-- Tracel 数据库建表脚本
-- ============================================================
-- 首次运行: node node_modules/tsx/dist/cli.mjs src/scripts/initDB.ts
-- 数据迁移: npm run seed
-- ============================================================

CREATE DATABASE IF NOT EXISTS tracel
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE tracel;

-- 1. 目的地（景区/校园）
CREATE TABLE IF NOT EXISTS destinations (
  id          VARCHAR(20)  PRIMARY KEY COMMENT '目的地ID (dest-xxx)',
  name        VARCHAR(100) NOT NULL COMMENT '名称',
  type        ENUM('scenic', 'campus') NOT NULL COMMENT '类型',
  category    VARCHAR(50)  NOT NULL DEFAULT '' COMMENT '分类',
  description TEXT         NOT NULL COMMENT '描述',
  cover_image VARCHAR(500) NOT NULL DEFAULT '' COMMENT '封面图URL',
  lat         DOUBLE       NOT NULL COMMENT '纬度 (WGS-84)',
  lng         DOUBLE       NOT NULL COMMENT '经度 (WGS-84)',
  address     VARCHAR(200) NOT NULL DEFAULT '' COMMENT '详细地址',
  city        VARCHAR(50)  NOT NULL DEFAULT '' COMMENT '城市',
  hot_score   INT          NOT NULL DEFAULT 0 COMMENT '热度分',
  rating      DECIMAL(2,1) NOT NULL DEFAULT 0.0 COMMENT '评分 1~5',
  rating_count INT         NOT NULL DEFAULT 0 COMMENT '评分人数',
  visit_count INT          NOT NULL DEFAULT 0 COMMENT '浏览量',
  INDEX idx_city (city),
  INDEX idx_type (type),
  INDEX idx_hot (hot_score DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='目的地';

-- 2. 目的地标签（多对多）
CREATE TABLE IF NOT EXISTS destination_tags (
  destination_id VARCHAR(20) NOT NULL,
  tag            VARCHAR(30) NOT NULL,
  PRIMARY KEY (destination_id, tag),
  CONSTRAINT fk_tags_dest FOREIGN KEY (destination_id)
    REFERENCES destinations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='目的地标签';

-- 3. 设施（含大门，通过 is_gate 区分）
CREATE TABLE IF NOT EXISTS facilities (
  id              VARCHAR(20)  PRIMARY KEY COMMENT '设施ID (fac-xxx / gate-xxx)',
  destination_id  VARCHAR(20)  NOT NULL COMMENT '所属目的地ID',
  name            VARCHAR(100) NOT NULL COMMENT '名称',
  category        VARCHAR(30)  NOT NULL DEFAULT 'other' COMMENT '类型',
  lat             DOUBLE       NOT NULL COMMENT '纬度',
  lng             DOUBLE       NOT NULL COMMENT '经度',
  floor           INT          DEFAULT NULL COMMENT '楼层（室内）',
  building_id     VARCHAR(20)  DEFAULT NULL COMMENT '所属建筑ID',
  hot_score       INT          NOT NULL DEFAULT 0 COMMENT '热度分',
  is_open         TINYINT(1)   NOT NULL DEFAULT 1 COMMENT '是否开放',
  is_gate         TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '是否为大门',
  INDEX idx_dest (destination_id),
  INDEX idx_category (category),
  CONSTRAINT fk_fac_dest FOREIGN KEY (destination_id)
    REFERENCES destinations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='设施（含大门）';

-- 4. 道路
CREATE TABLE IF NOT EXISTS roads (
  id                VARCHAR(20)  PRIMARY KEY COMMENT '道路ID (road-xxxx)',
  destination_id    VARCHAR(20)  NOT NULL COMMENT '所属目的地ID',
  name              VARCHAR(100) NOT NULL DEFAULT '' COMMENT '道路名称',
  from_facility_id  VARCHAR(20)  NOT NULL COMMENT '起点设施ID',
  to_facility_id    VARCHAR(20)  NOT NULL COMMENT '终点设施ID',
  distance          DOUBLE       NOT NULL DEFAULT 0 COMMENT '距离（米）',
  transport_types   JSON         NOT NULL COMMENT '交通方式 ["walk","bicycle"]',
  is_bidirectional  TINYINT(1)   NOT NULL DEFAULT 1 COMMENT '是否双向',
  polyline          JSON         DEFAULT NULL COMMENT '路径点 [{lat,lng}]',
  INDEX idx_dest (destination_id),
  INDEX idx_from (from_facility_id),
  INDEX idx_to (to_facility_id),
  CONSTRAINT fk_road_dest FOREIGN KEY (destination_id)
    REFERENCES destinations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='道路';

-- 5. 美食
CREATE TABLE IF NOT EXISTS foods (
  id              VARCHAR(20)  PRIMARY KEY COMMENT '美食ID (food-xxx)',
  destination_id  VARCHAR(20)  NOT NULL COMMENT '所属目的地ID',
  name            VARCHAR(100) NOT NULL COMMENT '菜品名称',
  cuisine         VARCHAR(50)  NOT NULL DEFAULT '' COMMENT '菜系',
  restaurant      VARCHAR(100) NOT NULL DEFAULT '' COMMENT '餐厅/窗口名',
  price           DECIMAL(8,2) NOT NULL DEFAULT 0 COMMENT '价格',
  rating          DECIMAL(2,1) NOT NULL DEFAULT 0.0 COMMENT '评分',
  hot_score       INT          NOT NULL DEFAULT 0 COMMENT '热度分',
  image           VARCHAR(500) NOT NULL DEFAULT '' COMMENT '图片URL',
  facility_id     VARCHAR(20)  DEFAULT NULL COMMENT '关联设施ID',
  INDEX idx_dest (destination_id),
  CONSTRAINT fk_food_dest FOREIGN KEY (destination_id)
    REFERENCES destinations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='美食';

-- 6. 游览路线
CREATE TABLE IF NOT EXISTS tour_routes (
  id              VARCHAR(20)  PRIMARY KEY COMMENT '路线ID (route-xxx)',
  destination_id  VARCHAR(20)  NOT NULL COMMENT '所属目的地ID',
  type            VARCHAR(20)  NOT NULL DEFAULT 'custom' COMMENT '类型 (season/popular/custom)',
  name            VARCHAR(100) NOT NULL COMMENT '路线名称',
  description     TEXT         NOT NULL COMMENT '描述',
  stops           JSON         NOT NULL COMMENT '途经设施ID列表',
  estimated_time  INT          NOT NULL DEFAULT 0 COMMENT '预计时长（分钟）',
  season          VARCHAR(20)  DEFAULT NULL COMMENT '适用季节',
  hot_score       INT          NOT NULL DEFAULT 0 COMMENT '热度分',
  INDEX idx_dest (destination_id),
  CONSTRAINT fk_route_dest FOREIGN KEY (destination_id)
    REFERENCES destinations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='游览路线';
