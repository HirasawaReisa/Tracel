// 简单启动脚本，输出日志到控制台
const { execSync } = require('child_process');
const path = require('path');

console.log('Starting Tracel Server...');
console.log('PORT=' + (process.env.PORT || 3001));

const child = require('child_process').spawn(
  process.execPath,
  [path.join(__dirname, 'node_modules', 'tsx', 'dist', 'cli.mjs'), path.join(__dirname, 'src', 'index.ts')],
  { stdio: 'inherit', cwd: __dirname }
);

child.on('error', (err) => {
  console.error('Failed to start:', err);
});

child.on('exit', (code) => {
  console.log('Server exited with code:', code);
});
