import mysql from 'mysql2/promise';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

export async function initDB() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '123456',
    charset: 'utf8mb4',
    multipleStatements: true,
  });

  console.log('⏳ 正在初始化数据库...');

  const sql = fs.readFileSync(path.resolve(__dirname, '../schema.sql'), 'utf-8');

  await conn.query(sql);

  await conn.end();
  console.log('✅ 数据库 tracel 就绪');
}

// 直接运行时执行初始化
if (require.main === module) {
  initDB().catch(err => {
    console.error('❌ 初始化失败:', err.message);
    process.exit(1);
  });
}
